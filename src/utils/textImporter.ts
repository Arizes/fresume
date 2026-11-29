import { createId } from '../data/defaultDocument';
import { ResumeDocument, SectionEntry } from '../types/resume';

/**
 * Parses raw pasted resume text into structured header & section updates
 * without requiring an external backend.
 */
export function parseRawResumeText(
  rawText: string,
  baseDoc: ResumeDocument
): ResumeDocument {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return baseDoc;

  const emailMatch = rawText.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  const phoneMatch = rawText.match(/(\+?\d[\d\s().-]{7,}\d)/);
  const linkedinMatch = rawText.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[^\s|,]+/i);
  const githubMatch = rawText.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[^\s|,]+/i);

  const next: ResumeDocument = structuredClone(baseDoc);
  next.updatedAt = new Date().toISOString();

  // First non-contact line as full name
  if (lines[0] && !lines[0].includes('@') && lines[0].length < 60) {
    next.header.fullName = lines[0];
  }
  if (lines[1] && !lines[1].includes('@') && !lines[1].match(/^\d/) && lines[1].length < 80) {
    next.header.title = lines[1];
  }
  if (emailMatch) next.header.email = emailMatch[0];
  if (phoneMatch) next.header.phone = phoneMatch[0].trim();
  if (linkedinMatch) next.header.linkedin = linkedinMatch[0].replace(/^https?:\/\//i, '');
  if (githubMatch) next.header.github = githubMatch[0].replace(/^https?:\/\//i, '');

  // Partition by common section headers
  const headingPatterns: Array<{ key: 'summary' | 'experience' | 'education' | 'skills' | 'projects'; re: RegExp }> = [
    { key: 'summary', re: /^(summary|profile|about me|professional summary)$/i },
    { key: 'experience', re: /^(experience|work experience|employment|work history)$/i },
    { key: 'education', re: /^(education|academic background)$/i },
    { key: 'skills', re: /^(skills|technical skills|core competencies)$/i },
    { key: 'projects', re: /^(projects|selected projects|key projects)$/i },
  ];

  let currentBucket: string | null = null;
  const buckets: Record<string, string[]> = {};

  for (let i = 2; i < lines.length; i++) {
    const line = lines[i];
    const cleanHeading = line.replace(/[:\-_]+$/, '').trim();
    const matched = headingPatterns.find((h) => h.re.test(cleanHeading));
    if (matched) {
      currentBucket = matched.key;
      if (!buckets[currentBucket]) buckets[currentBucket] = [];
      continue;
    }
    if (currentBucket) {
      buckets[currentBucket].push(line);
    }
  }

  if (buckets.summary?.length) {
    next.header.summary = buckets.summary.join(' ');
  }

  if (buckets.skills?.length) {
    const skillTokens = buckets.skills
      .join(',')
      .split(/[,•|·]+/)
      .map((s) => s.replace(/^[-*]\s*/, '').trim())
      .filter((s) => s.length > 0 && s.length < 40);
    if (skillTokens.length) {
      next.sections.skills = skillTokens.slice(0, 18).map((s) => ({
        id: createId(),
        title: s,
        level: 4,
      }));
    }
  }

  const parseEntries = (bucketLines: string[]): SectionEntry[] => {
    const entries: SectionEntry[] = [];
    let active: SectionEntry | null = null;
    for (const line of bucketLines) {
      if (/^[-•*▪]/.test(line)) {
        const bullet = line.replace(/^[-•*▪]\s*/, '').trim();
        if (!active) {
          active = { id: createId(), title: 'Role / Item', subtitle: '', bullets: [] };
          entries.push(active);
        }
        active.bullets = [...(active.bullets || []), bullet];
      } else {
        const [left, right] = line.split(/\s+[|@–—-]\s+/);
        active = {
          id: createId(),
          title: left?.trim() || line,
          subtitle: right?.trim() || '',
          bullets: [],
        };
        entries.push(active);
      }
    }
    return entries;
  };

  if (buckets.experience?.length) {
    const parsed = parseEntries(buckets.experience);
    if (parsed.length) next.sections.experience = parsed;
  }
  if (buckets.education?.length) {
    const parsed = parseEntries(buckets.education);
    if (parsed.length) next.sections.education = parsed;
  }
  if (buckets.projects?.length) {
    const parsed = parseEntries(buckets.projects);
    if (parsed.length) next.sections.projects = parsed;
  }

  return next;
}
