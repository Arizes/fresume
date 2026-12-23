import { createBlankDocument, createId } from '../../data/defaultDocument';
import { ResumeDocument, SectionEntry } from '../../types/resume';
import { isBlankEntry, stripHtmlClean } from './protocol';

/** The resume the chat is building. It only reaches the editor when the person applies it. */
export interface ResumeDraft {
  doc: ResumeDocument;
  /** `updatedAt` of the editor document this draft started from. */
  baseUpdatedAt: string;
}

/** True when nothing would be lost by replacing this resume. */
export function isBlankResume(doc: ResumeDocument): boolean {
  if (doc.type !== 'resume') return false;
  const { photoDataUrl, ...text } = doc.header;
  if (photoDataUrl || Object.values(text).some((v) => stripHtmlClean(String(v ?? '')))) return false;
  return Object.values(doc.sections).every((entries) => (entries || []).every(isBlankEntry));
}

/** What the chat should work from: the open resume, or a new one when a cover letter is open. */
export function baseForDraft(doc: ResumeDocument): ResumeDocument {
  if (doc.type === 'resume') return doc;
  const base = createBlankDocument();
  return { ...base, header: structuredClone(doc.header), templateId: doc.templateId, themeId: doc.themeId, fontId: doc.fontId };
}

export function blankDraftFrom(doc: ResumeDocument): ResumeDocument {
  const blank = createBlankDocument(doc.title);
  return {
    ...blank,
    templateId: doc.templateId,
    themeId: doc.themeId,
    customTheme: doc.customTheme,
    fontId: doc.fontId,
    typography: doc.typography,
    preferences: doc.preferences,
    layout: { ...doc.layout, leftSections: blank.layout.leftSections, rightSections: blank.layout.rightSections },
  };
}

/** The draft as a separate document, for people who want to keep the resume they have. */
export function draftAsNewDocument(draft: ResumeDocument): ResumeDocument {
  const now = new Date().toISOString();
  const name = stripHtmlClean(draft.header.fullName);
  return {
    ...structuredClone(draft),
    id: createId(),
    type: 'resume',
    title: name ? `${name} Resume` : 'New resume',
    createdAt: now,
    updatedAt: now,
  };
}

/** Plain-language list of what a recruiter would still miss. */
export function missingDetails(doc: ResumeDocument): string[] {
  const missing: string[] = [];
  const filled = (section: 'experience' | 'education' | 'skills' | 'languages') =>
    (doc.sections[section] || []).filter((e) => !isBlankEntry(e));
  const name = (e: SectionEntry) => stripHtmlClean(e.subtitle || '') || stripHtmlClean(e.title) || 'one entry';

  if (!stripHtmlClean(doc.header.fullName)) missing.push('Your name');
  if (!doc.header.email && !doc.header.phone) missing.push('Email or phone');
  if (!stripHtmlClean(doc.header.location)) missing.push('City');

  const jobs = filled('experience');
  if (jobs.length === 0) missing.push('Work experience');
  for (const job of jobs) {
    if (!stripHtmlClean(job.title)) missing.push(`Job title at ${name(job)}`);
    if (!stripHtmlClean(job.subtitle || '')) missing.push(`Employer for ${name(job)}`);
    if (!job.startDate) missing.push(`Dates for ${name(job)}`);
    if (!(job.bullets || []).some((b) => stripHtmlClean(b))) missing.push(`What you did at ${name(job)}`);
  }
  if (filled('education').length === 0) missing.push('Education');
  if (filled('skills').length === 0) missing.push('Skills');
  for (const lang of filled('languages')) {
    if (!lang.proficiency) missing.push(`How well you speak ${stripHtmlClean(lang.title)}`);
  }
  if (JSON.stringify(doc.sections).includes('[X]') || doc.header.summary.includes('[X]')) {
    missing.push('Real numbers where you see [X]');
  }
  return missing;
}
