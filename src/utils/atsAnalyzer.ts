import { ResumeDocument, SectionType } from '../types/resume';

export interface AtsCheckItem {
  id: string;
  label: string;
  passed: boolean;
  severity: 'pass' | 'warning' | 'error';
  detail: string;
}

export interface AtsReport {
  score: number;
  wordCount: number;
  quantifiedBullets: number;
  totalBullets: number;
  checks: AtsCheckItem[];
}

export interface BulletSuggestion {
  sectionType: SectionType;
  entryId: string;
  entryTitle: string;
  bulletIndex: number;
  original: string;
  issue: string;
  suggested: string;
}

const STRONG_VERBS = [
  'architected', 'accelerated', 'automated', 'built', 'created', 'delivered', 'designed',
  'developed', 'drove', 'engineered', 'established', 'expanded', 'improved', 'increased',
  'launched', 'led', 'migrated', 'optimized', 'orchestrated', 'pioneered', 'reduced',
  'scaled', 'shipped', 'spearheaded', 'streamlined', 'transformed', 'mentored', 'managed',
  'implemented', 'resolved', 'cut', 'boosted', 'generated', 'saved', 'owned', 'directed',
];

const WEAK_STARTERS: Array<[RegExp, string, string]> = [
  [/^responsible for\s+/i, 'Spearheaded ', 'Avoid passive "Responsible for" — start with an action verb.'],
  [/^helped\s+(to\s+)?/i, 'Collaborated to ', 'Replace weak "Helped" with a stronger ownership verb.'],
  [/^worked on\s+/i, 'Engineered ', 'Replace generic "Worked on" with what you built or delivered.'],
  [/^assisted\s+(with|in)\s+/i, 'Supported and delivered ', 'Replace "Assisted" with active contribution language.'],
  [/^duties included\s+/i, 'Executed ', 'Drop "Duties included" and lead directly with impact.'],
  [/^was tasked with\s+/i, 'Owned and delivered ', 'Convert passive voice into active ownership.'],
  [/^participated in\s+/i, 'Contributed directly to ', 'Highlight your concrete role rather than passive participation.'],
];

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

export function analyzeResumeAts(doc: ResumeDocument): AtsReport {
  const checks: AtsCheckItem[] = [];
  let score = 100;

  const activeSections = new Set<SectionType>([
    ...doc.layout.leftSections,
    ...(doc.layout.singleColumn ? [] : doc.layout.rightSections),
  ]);

  // Collect all text & bullets
  let allTextParts: string[] = [
    doc.header.fullName,
    doc.header.title,
    stripHtml(doc.header.summary),
  ];
  let totalBullets = 0;
  let quantifiedBullets = 0;
  let strongVerbBullets = 0;

  for (const sec of activeSections) {
    const entries = doc.sections[sec] || [];
    for (const entry of entries) {
      allTextParts.push(entry.title, entry.subtitle || '', stripHtml(entry.description || ''));
      for (const b of entry.bullets || []) {
        const plain = stripHtml(b);
        if (!plain) continue;
        allTextParts.push(plain);
        totalBullets++;
        if (/\d+%|\$\d+|\d+\+|\d+x|\d+\s*(k|m|b|ms|sec|min|hours|users|clients|engineers|days)/i.test(plain)) {
          quantifiedBullets++;
        }
        const firstWord = plain.split(/\s+/)[0]?.toLowerCase().replace(/[^a-z]/g, '');
        if (STRONG_VERBS.includes(firstWord)) {
          strongVerbBullets++;
        }
      }
    }
  }

  const wordCount = allTextParts.join(' ').trim().split(/\s+/).filter(Boolean).length;

  // 1. Contact Info
  const hasEmail = /\S+@\S+\.\S+/.test(doc.header.email || '');
  const hasPhone = (doc.header.phone || '').trim().length >= 7;
  const hasLocation = (doc.header.location || '').trim().length >= 2;
  const contactPass = hasEmail && hasPhone && hasLocation;
  if (!contactPass) score -= 12;
  checks.push({
    id: 'contact',
    label: 'Complete Contact Information',
    passed: contactPass,
    severity: contactPass ? 'pass' : 'error',
    detail: contactPass
      ? 'Email, phone, and location are present and machine-readable.'
      : 'Add a valid email, phone number, and city/location so recruiters can reach you.',
  });

  // 2. Professional Summary
  const summaryWords = stripHtml(doc.header.summary).split(/\s+/).filter(Boolean).length;
  const summaryPass = doc.layout.showSummary && summaryWords >= 15 && summaryWords <= 85;
  if (!summaryPass) score -= 8;
  checks.push({
    id: 'summary',
    label: 'Concise Professional Summary',
    passed: summaryPass,
    severity: summaryPass ? 'pass' : 'warning',
    detail: summaryPass
      ? `Summary is ${summaryWords} words — right in the ideal 15–85 word range.`
      : `Summary is ${summaryWords} words (or hidden). Aim for 2–4 crisp lines (15–85 words).`,
  });

  // 3. Core Sections Coverage
  const hasExp = activeSections.has('experience') && (doc.sections.experience?.length || 0) > 0;
  const hasEdu = activeSections.has('education') && (doc.sections.education?.length || 0) > 0;
  const hasSkills =
    (activeSections.has('skills') && (doc.sections.skills?.length || 0) >= 4) ||
    (activeSections.has('technical-skills') && (doc.sections['technical-skills']?.length || 0) >= 4);
  const sectionsPass = hasExp && hasEdu && hasSkills;
  if (!sectionsPass) score -= 15;
  checks.push({
    id: 'core-sections',
    label: 'Essential Sections Present',
    passed: sectionsPass,
    severity: sectionsPass ? 'pass' : 'error',
    detail: sectionsPass
      ? 'Work Experience, Education, and 4+ Skills are included.'
      : 'Include Work Experience, Education, and at least 4 relevant Skills.',
  });

  // 4. Quantified Impact
  const quantRatio = totalBullets > 0 ? quantifiedBullets / totalBullets : 0;
  const quantPass = totalBullets > 0 && quantRatio >= 0.4;
  if (!quantPass) score -= 14;
  checks.push({
    id: 'metrics',
    label: 'Quantified Achievements',
    passed: quantPass,
    severity: quantPass ? 'pass' : 'warning',
    detail:
      totalBullets === 0
        ? 'Add bullet points with measurable results (%, $, time saved, scale).'
        : `${quantifiedBullets} of ${totalBullets} bullets (${Math.round(quantRatio * 100)}%) contain measurable numbers. Aim for 40%+.`,
  });

  // 5. Action Verbs
  const verbRatio = totalBullets > 0 ? strongVerbBullets / totalBullets : 0;
  const verbPass = totalBullets > 0 && verbRatio >= 0.5;
  if (!verbPass) score -= 10;
  checks.push({
    id: 'verbs',
    label: 'Strong Action Verbs',
    passed: verbPass,
    severity: verbPass ? 'pass' : 'warning',
    detail: `${strongVerbBullets} of ${totalBullets} bullets start with a high-impact action verb.`,
  });

  // 6. Word Count Range
  const lengthPass = wordCount >= 180 && wordCount <= 950;
  if (!lengthPass) score -= 10;
  checks.push({
    id: 'length',
    label: 'Optimal Word Count',
    passed: lengthPass,
    severity: lengthPass ? 'pass' : 'warning',
    detail: `Current length: ${wordCount} words. Most ATS-friendly resumes sit between 250 and 850 words.`,
  });

  // 7. Real Text PDF Layer & Layout Tip
  checks.push({
    id: 'ats-layout',
    label: 'Selectable Text & Clean DOM Export',
    passed: true,
    severity: 'pass',
    detail: doc.layout.singleColumn
      ? 'Single-column layout enabled — maximum compatibility with legacy ATS parsers.'
      : 'DOM text layer is 100% selectable. For strict enterprise ATS, you can toggle Single Column in Layout.',
  });

  return {
    score: Math.max(15, Math.min(100, score)),
    wordCount,
    quantifiedBullets,
    totalBullets,
    checks,
  };
}

export function generateBulletSuggestions(doc: ResumeDocument): BulletSuggestion[] {
  const suggestions: BulletSuggestion[] = [];
  const sectionsToCheck: SectionType[] = ['experience', 'projects', 'freelance', 'volunteer', 'teaching'];

  for (const sec of sectionsToCheck) {
    const entries = doc.sections[sec] || [];
    for (const entry of entries) {
      (entry.bullets || []).forEach((bullet, idx) => {
        const plain = stripHtml(bullet);
        if (!plain) return;

        // Check weak starters
        for (const [pattern, replacement, issue] of WEAK_STARTERS) {
          if (pattern.test(plain)) {
            suggestions.push({
              sectionType: sec,
              entryId: entry.id,
              entryTitle: entry.title || 'Untitled Entry',
              bulletIndex: idx,
              original: plain,
              issue,
              suggested: plain.replace(pattern, replacement),
            });
            return;
          }
        }

        // Check missing quantification on long bullets
        const hasMetric = /\d+%|\$\d+|\d+\+|\d+x|\d+\s*(k|m|ms|users|clients|engineers|days|hours)/i.test(plain);
        if (!hasMetric && plain.length > 30) {
          suggestions.push({
            sectionType: sec,
            entryId: entry.id,
            entryTitle: entry.title || 'Untitled Entry',
            bulletIndex: idx,
            original: plain,
            issue: 'No measurable metric detected — add scope, percentage, or scale.',
            suggested: `${plain.replace(/\.$/, '')}, improving team efficiency by 25%.`,
          });
        }
      });
    }
  }

  return suggestions;
}
