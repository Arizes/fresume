import { ResumeDocument, SectionType } from '../types/resume';
import { analyzeJobMatch } from './jobMatcher';

export interface AtsCheckItem {
  id: string;
  label: string;
  passed: boolean;
  severity: 'pass' | 'warning' | 'error';
  detail: string;
}

export interface AtsAreaScore {
  id: 'format' | 'job-match' | 'content' | 'sections' | 'technical';
  label: string;
  score: number;
  note: string;
}

export interface AtsReport {
  score: number;
  tier: 'Good Foundation' | 'Weak Alignment' | 'Significant Gaps';
  wordCount: number;
  quantifiedBullets: number;
  totalBullets: number;
  areas: AtsAreaScore[];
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
    detail: `Current length: ${wordCount} words. Most ATS-friendly resumes sit between 180 and 950 words.`,
  });

  // 7. Real Text PDF Layer & Layout Tip
  checks.push({
    id: 'ats-layout',
    label: doc.layout.singleColumn ? 'Single-column reading order' : 'Two-column reading order',
    passed: doc.layout.singleColumn,
    severity: doc.layout.singleColumn ? 'pass' : 'warning',
    detail: doc.layout.singleColumn
      ? 'Single-column layout — screening software reads your resume top to bottom in the right order.'
      : 'Text is selectable, but some ATS read two columns side by side, mixing sidebar text (skills, contacts) into your work history. For online applications, turn on Single Column in Layout or pick a template marked ATS-SAFE.',
  });

  // Compute NovoResume-style 5-Area ATS Breakdown
  const formatScore = (doc.layout.singleColumn ? 100 : 88) - (lengthPass ? 0 : 12);
  const contentScore = Math.max(
    25,
    Math.min(
      100,
      Math.round(
        (summaryPass ? 30 : 14) +
          (quantPass ? 38 : Math.round(Math.min(1, quantRatio / 0.4) * 34)) +
          (verbPass ? 32 : Math.round(Math.min(1, verbRatio / 0.5) * 28))
      )
    )
  );
  const sectionOrgScore = Math.max(
    30,
    (hasExp ? 40 : 0) + (hasEdu ? 30 : 0) + (hasSkills ? 30 : 12)
  );
  const technicalScore = (contactPass ? 70 : 40) + 30; // real text layer + machine-readable contact

  const hasJd = Boolean(doc.targetJobDescription && doc.targetJobDescription.trim().length >= 30);
  const jobMatchReport = hasJd
    ? analyzeJobMatch(doc, doc.targetJobDescription!)
    : null;
  const jobMatchScore = jobMatchReport ? jobMatchReport.overallScore : 75;

  const areas: AtsAreaScore[] = [
    {
      id: 'format',
      label: 'Format & Structure',
      score: Math.max(20, Math.min(100, formatScore)),
      note: doc.layout.singleColumn ? 'Single-column ATS-optimal' : '2 columns: some ATS read out of order',
    },
    {
      id: 'job-match',
      label: 'Job Match',
      score: jobMatchScore,
      note: jobMatchReport
        ? `${jobMatchReport.matchedSkills.length} exact skill matches`
        : 'Paste a job description to score fit',
    },
    {
      id: 'content',
      label: 'Content Quality',
      score: contentScore,
      note: `${quantifiedBullets}/${totalBullets} quantified bullets`,
    },
    {
      id: 'sections',
      label: 'Section Organization',
      score: sectionOrgScore,
      note: sectionsPass ? 'All core sections present' : 'Missing core section(s)',
    },
    {
      id: 'technical',
      label: 'Technical Elements',
      score: technicalScore,
      note: contactPass ? 'Real text PDF + valid contacts' : 'Complete email/phone/location',
    },
  ];

  const finalScore = jobMatchReport
    ? Math.max(15, Math.min(100, Math.round(score * 0.72 + jobMatchReport.overallScore * 0.28)))
    : Math.max(15, Math.min(100, score));

  const tier: AtsReport['tier'] =
    finalScore >= 80
      ? 'Good Foundation'
      : finalScore >= 50
      ? 'Weak Alignment'
      : 'Significant Gaps';

  return {
    score: finalScore,
    tier,
    wordCount,
    quantifiedBullets,
    totalBullets,
    areas,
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
