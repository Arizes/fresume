import { SECTION_MAP } from '../data/presets';
import { ResumeDocument } from '../types/resume';
import { formatDateRange } from './dateFormat';
import { websiteUrl } from './companyLink';
import { buildDocx, DocxParagraph } from './docx';
import { visibleSections } from './sectionOrder';

function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+\n/g, '\n')
    .trim();
}

function safeFileSlug(title: string): string {
  return (title || 'fresumey')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'fresumey';
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function contactLine(doc: ResumeDocument): string {
  const h = doc.header;
  return [h.email, h.phone, h.location, h.website, h.linkedin, h.github, h.twitter, h.stackoverflow, h.dribbble, h.medium]
    .filter((v) => Boolean(v && v.trim()))
    .join(' | ');
}

/**
 * Generates an ATS-style linear plain-text representation of the document
 * so users can inspect exactly how legacy parsers read their resume or export .txt.
 */
export function buildPlainTextResume(doc: ResumeDocument): string {
  const lines: string[] = [];

  lines.push(doc.header.fullName.toUpperCase());
  if (doc.layout.showTitle && doc.header.title) {
    lines.push(doc.header.title);
  }

  const contacts = contactLine(doc);
  if (contacts) lines.push(contacts);

  if (doc.type === 'cover-letter') {
    lines.push('');
    lines.push(doc.coverLetter.date);
    lines.push('');
    if (doc.coverLetter.recipientName) lines.push(doc.coverLetter.recipientName);
    if (doc.coverLetter.recipientTitle) lines.push(doc.coverLetter.recipientTitle);
    if (doc.coverLetter.companyName) lines.push(doc.coverLetter.companyName);
    if (doc.coverLetter.companyAddress) lines.push(doc.coverLetter.companyAddress);
    lines.push('');
    lines.push(doc.coverLetter.salutation);
    lines.push('');
    for (const p of doc.coverLetter.bodyParagraphs) {
      lines.push(stripHtml(p));
      lines.push('');
    }
    lines.push(doc.coverLetter.signOff);
    lines.push(doc.header.fullName);
    return lines.join('\n');
  }

  if (doc.layout.showSummary && doc.header.summary) {
    lines.push('');
    lines.push('PROFESSIONAL SUMMARY');
    lines.push('----------------------------------------');
    lines.push(stripHtml(doc.header.summary));
  }

  for (const sec of visibleSections(doc)) {
    const entries = doc.sections[sec] || [];
    if (entries.length === 0) continue;
    const customDef = (doc.customSections || []).find((c) => c.id === sec);
    const meta = SECTION_MAP[sec] || (customDef ? { label: customDef.label, kind: customDef.kind } : undefined);
    const heading = (doc.sectionTitles[sec] || meta?.label || sec).toUpperCase();

    lines.push('');
    lines.push(heading);
    lines.push('----------------------------------------');

    if (meta?.kind === 'skills' || meta?.kind === 'tags') {
      lines.push(entries.map((e) => e.title).filter(Boolean).join(', '));
      continue;
    }

    if (meta?.kind === 'languages') {
      for (const e of entries) {
        lines.push(`${e.title}${e.proficiency ? ` — ${e.proficiency}` : ''}`);
      }
      continue;
    }

    for (const e of entries) {
      const dateRange = formatDateRange(e.startDate, e.endDate, doc.preferences);
      const headerLine = [e.title, e.subtitle, e.location, dateRange].filter(Boolean).join(' | ');
      lines.push(headerLine);
      if (e.description) {
        lines.push(`  ${stripHtml(e.description)}`);
      }
      if (e.contactName || e.contactEmail) {
        lines.push(`  ${[e.contactName, e.contactEmail].filter(Boolean).join(' | ')}`);
      }
      for (const b of e.bullets || []) {
        const clean = stripHtml(b);
        if (clean) lines.push(`  - ${clean}`);
      }
      lines.push('');
    }
  }

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function exportPlainText(doc: ResumeDocument) {
  const txt = buildPlainTextResume(doc);
  const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
  triggerDownload(blob, `${safeFileSlug(doc.title)}.txt`);
}

/**
 * The document as Word paragraphs: contact details in the body, standard headings,
 * one column, no tables, so any parser reads it top to bottom.
 */
export function buildWordParagraphs(doc: ResumeDocument): DocxParagraph[] {
  const out: DocxParagraph[] = [];
  const add = (style: DocxParagraph['style'], text: string | undefined, bold = false, link?: string | null) => {
    if (text && text.trim()) out.push({ style, runs: [{ text: text.trim(), bold, link: link || undefined }] });
  };

  add('Title', doc.header.fullName);
  if (doc.layout.showTitle) add('Subtitle', doc.header.title);
  add('Normal', contactLine(doc));

  if (doc.type === 'cover-letter') {
    const letter = doc.coverLetter;
    add('Normal', letter.date);
    add('Normal', [letter.recipientName, letter.recipientTitle, letter.companyName, letter.companyAddress].filter(Boolean).join('\n'));
    add('Normal', letter.salutation);
    for (const p of letter.bodyParagraphs) add('Normal', stripHtml(p));
    add('Normal', letter.signOff);
    add('Normal', doc.header.fullName, true);
    return out;
  }

  if (doc.layout.showSummary && stripHtml(doc.header.summary || '')) {
    add('Heading1', 'Professional Summary');
    add('Normal', stripHtml(doc.header.summary));
  }

  for (const sec of visibleSections(doc)) {
    const entries = doc.sections[sec] || [];
    if (entries.length === 0) continue;
    const customDef = (doc.customSections || []).find((c) => c.id === sec);
    const meta = SECTION_MAP[sec] || customDef;
    add('Heading1', doc.sectionTitles[sec] || meta?.label || sec);

    if (meta?.kind === 'skills' || meta?.kind === 'tags') {
      add('Normal', entries.map((e) => stripHtml(e.title)).filter(Boolean).join(', '));
      continue;
    }
    if (meta?.kind === 'languages') {
      add('Normal', entries.map((e) => `${e.title}${e.proficiency ? ` (${e.proficiency})` : ''}`).join(', '));
      continue;
    }
    for (const e of entries) {
      const link = websiteUrl(e.url);
      const company = (e.subtitle || '').trim();
      add('Entry', stripHtml(e.title), true, company ? undefined : link);
      const dates = formatDateRange(e.startDate, e.endDate, doc.preferences);
      const details = [e.location, dates, e.gpa ? `GPA: ${e.gpa}` : ''].filter(Boolean).join(' | ');
      if (company && link) {
        out.push({ style: 'Meta', runs: [{ text: company, link }, ...(details ? [{ text: ` | ${details}` }] : [])] });
      } else {
        add('Meta', [company, details].filter(Boolean).join(' | '));
      }
      add('Normal', stripHtml(e.description || ''));
      add('Normal', [e.contactName, e.contactEmail, link ? '' : e.url].filter(Boolean).join(' | '));
      for (const b of e.bullets || []) add('ListBullet', stripHtml(b));
    }
  }
  return out;
}

/** Downloads a real .docx that Word, Google Docs, LibreOffice and applicant tracking systems can open. */
export function exportWordDocument(doc: ResumeDocument) {
  const blob = new Blob([buildDocx(buildWordParagraphs(doc))], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
  triggerDownload(blob, `${safeFileSlug(doc.title)}.docx`);
}
