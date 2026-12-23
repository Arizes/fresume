import { AiProviderConfig, ResumeDocument, SectionType } from '../../types/resume';
import { callLlmChat } from '../aiEngine';
import { askHosted, AssistantError, usesOwnProvider } from '../assistant/engine';
import { stripHtmlClean } from '../assistant/protocol';
import { visibleSections } from '../sectionOrder';
import { PROOFREAD_LIMITS, PROOFREAD_PROMPT, proofreadMessage } from './prompt';

/** Where a piece of text lives in the document. */
export type TextSpot =
  | { kind: 'title' }
  | { kind: 'summary' }
  | { kind: 'letter'; index: number }
  | { kind: 'entry'; section: SectionType; entryId: string; field: 'title' | 'description' }
  | { kind: 'bullet'; section: SectionType; entryId: string; index: number };

export interface SpellingFix {
  spot: TextSpot;
  wrong: string;
  right: string;
  /** The words around the mistake, so the person can judge the fix. */
  before: string;
  after: string;
}

/** Text worth checking. Leaves out the name, contact details, employers and schools. */
export function collectTexts(doc: ResumeDocument): Array<{ spot: TextSpot; text: string }> {
  const out: Array<{ spot: TextSpot; text: string }> = [];
  const add = (spot: TextSpot, html: string | undefined) => {
    const text = stripHtmlClean(html || '');
    if (text) out.push({ spot, text });
  };
  if (doc.layout.showTitle) add({ kind: 'title' }, doc.header.title);
  if (doc.type === 'cover-letter') {
    doc.coverLetter.bodyParagraphs.forEach((p, index) => add({ kind: 'letter', index }, p));
    return out;
  }
  if (doc.layout.showSummary) add({ kind: 'summary' }, doc.header.summary);
  for (const section of visibleSections(doc)) {
    if (section === 'references') continue;
    for (const e of doc.sections[section] || []) {
      add({ kind: 'entry', section, entryId: e.id, field: 'title' }, e.title);
      add({ kind: 'entry', section, entryId: e.id, field: 'description' }, e.description);
      (e.bullets || []).forEach((b, index) => add({ kind: 'bullet', section, entryId: e.id, index }, b));
    }
  }
  return out;
}

/** Runs `edit` on the text at `spot`; returns the same document when nothing changed. */
function editSpot(doc: ResumeDocument, spot: TextSpot, edit: (html: string) => string): ResumeDocument {
  let changed = false;
  const run = (html: string) => {
    const next = edit(html);
    if (next !== html) changed = true;
    return next;
  };
  let next: ResumeDocument;
  if (spot.kind === 'title' || spot.kind === 'summary') {
    next = { ...doc, header: { ...doc.header, [spot.kind]: run(doc.header[spot.kind]) } };
  } else if (spot.kind === 'letter') {
    const bodyParagraphs = doc.coverLetter.bodyParagraphs.map((p, i) => (i === spot.index ? run(p) : p));
    next = { ...doc, coverLetter: { ...doc.coverLetter, bodyParagraphs } };
  } else {
    const entries = (doc.sections[spot.section] || []).map((e) => {
      if (e.id !== spot.entryId) return e;
      if (spot.kind === 'bullet') return { ...e, bullets: (e.bullets || []).map((b, i) => (i === spot.index ? run(b) : b)) };
      return e[spot.field] ? { ...e, [spot.field]: run(e[spot.field]!) } : e;
    });
    next = { ...doc, sections: { ...doc.sections, [spot.section]: entries } };
  }
  return changed ? { ...next, updatedAt: new Date().toISOString() } : doc;
}

/** Position of `wrong` as whole words, or -1. */
function findWhole(text: string, wrong: string, from = 0): number {
  const isWord = (c: string | undefined) => Boolean(c && /[\p{L}\p{N}]/u.test(c));
  for (let at = text.indexOf(wrong, from); at >= 0; at = text.indexOf(wrong, at + 1)) {
    const splitsStart = isWord(wrong[0]) && isWord(text[at - 1]);
    const splitsEnd = isWord(wrong[wrong.length - 1]) && isWord(text[at + wrong.length]);
    if (!splitsStart && !splitsEnd) return at;
  }
  return -1;
}

export function applySpellingFix(doc: ResumeDocument, fix: SpellingFix): ResumeDocument {
  return editSpot(doc, fix.spot, (html) => {
    const at = findWhole(html, fix.wrong);
    return at < 0 ? html : html.slice(0, at) + fix.right + html.slice(at + fix.wrong.length);
  });
}

/** False once the text was edited or the fix is already in. */
export const isFixOpen = (doc: ResumeDocument, fix: SpellingFix) => applySpellingFix(doc, fix) !== doc;

/**
 * The model sometimes returns a whole corrected sentence. This cuts it down to the words that
 * changed, with a neighbour added when a word was only added or removed, or appears twice.
 */
export function splitFix(text: string, wrong: string, right: string): Array<{ wrong: string; right: string }> {
  const a = wrong.trim().split(/\s+/);
  const b = right.trim().split(/\s+/);
  const lcs = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);

  const out: Array<{ wrong: string; right: string }> = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    let [i0, j0] = [i, j];
    while ((i < a.length || j < b.length) && !(i < a.length && j < b.length && a[i] === b[j])) {
      if (j >= b.length || (i < a.length && lcs[i + 1][j] >= lcs[i][j + 1])) i++;
      else j++;
    }
    let [i1, j1] = [i, j];
    const piece = () => a.slice(i0, i1).join(' ');
    const repeated = () => findWhole(text, piece(), findWhole(text, piece()) + 1) >= 0;
    while (i0 === i1 || j0 === j1 || repeated()) {
      if (i0 > 0 && j0 > 0 && a[i0 - 1] === b[j0 - 1]) {
        i0--;
        j0--;
      } else if (i1 < a.length && j1 < b.length && a[i1] === b[j1]) {
        i1++;
        j1++;
      } else break;
    }
    out.push({ wrong: piece(), right: b.slice(j0, j1).join(' ') });
  }
  return out;
}

/** Keeps only small corrections that match the document and leave every number alone. */
export function readFixes(raw: string, doc: ResumeDocument, texts: ReturnType<typeof collectTexts>): SpellingFix[] {
  const start = raw.indexOf('[');
  const end = raw.lastIndexOf(']');
  let list: unknown;
  try {
    list = JSON.parse(raw.slice(start, end + 1));
  } catch {
    throw new AssistantError('incomplete', 'The check was cut off. Try again.');
  }
  if (!Array.isArray(list)) throw new AssistantError('failed');
  const digits = (s: string) => (s.match(/\d+/g) || []).join(' ');
  const words = (s: string) => s.trim().split(/\s+/).length;
  const seen = new Set<string>();
  const fixes: SpellingFix[] = [];
  for (const item of list) {
    const { id, wrong, right } = (item ?? {}) as Record<string, unknown>;
    if (typeof id !== 'number' || typeof wrong !== 'string' || typeof right !== 'string') continue;
    const source = texts[id];
    if (!source || !wrong.trim() || !right.trim() || /[<>]/.test(right) || digits(wrong) !== digits(right)) continue;
    for (const part of splitFix(source.text, wrong, right)) {
      if (!part.wrong || !part.right || digits(part.wrong) !== digits(part.right)) continue;
      if (Math.abs(words(part.right) - words(part.wrong)) > 2) continue;
      const at = findWhole(source.text, part.wrong);
      if (at < 0) continue;
      const fix: SpellingFix = {
        spot: source.spot,
        ...part,
        before: source.text.slice(0, at).split(' ').slice(-4).join(' '),
        after: source.text.slice(at + part.wrong.length).split(' ').slice(0, 4).join(' '),
      };
      const key = JSON.stringify(fix);
      if (seen.has(key) || !isFixOpen(doc, fix)) continue;
      seen.add(key);
      fixes.push(fix);
    }
  }
  return fixes;
}

export async function checkSpelling(
  doc: ResumeDocument,
  aiConfig: AiProviderConfig,
  signal: AbortSignal
): Promise<SpellingFix[]> {
  const texts = collectTexts(doc);
  if (texts.length === 0) return [];
  const plain = texts.map((t) => t.text);
  if (
    plain.length > PROOFREAD_LIMITS.texts ||
    plain.some((t) => t.length > PROOFREAD_LIMITS.textChars) ||
    plain.join('').length > PROOFREAD_LIMITS.totalChars
  ) {
    throw new AssistantError('too_long', 'This document is too long to check in one go.');
  }
  const raw = usesOwnProvider(aiConfig)
    ? await callLlmChat(aiConfig, {
        system: PROOFREAD_PROMPT,
        messages: [{ role: 'user', content: proofreadMessage(plain) }],
        maxTokens: 4000,
        temperature: 0,
        signal,
      })
    : await askHosted('/api/proofread', { texts: plain }, signal);
  return readFixes(raw, doc, texts);
}
