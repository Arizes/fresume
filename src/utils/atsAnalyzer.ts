import { isBlankEntry } from './assistant/protocol';
import { ResumeDocument, SectionEntry, SectionType } from '../types/resume';
import { analyzeJobMatch, resumeShowsJobTitle } from './jobMatcher';
import { visibleSections } from './sectionOrder';
import { isSectionHeading } from './textImporter';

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

const STANDARD_HEADING_SECTIONS: SectionType[] = ['experience', 'education', 'skills', 'technical-skills', 'projects', 'certificates'];

const PLACEHOLDER = /\[(?:x|#|number|metric|result|your|insert|company|role|name)[^\]\n]{0,40}\]/gi;

const SHORT_TITLES: Array<[RegExp, string]> = [
  [/\bSr\b\.?/g, 'Senior'],
  [/\bJr\b\.?/g, 'Junior'],
  [/\bMgr\b\.?/g, 'Manager'],
  [/\bAsst\b\.?/g, 'Assistant'],
  [/\bAssoc\b\.?/g, 'Associate'],
  [/\bExec\b\.?/g, 'Executive'],
  [/\bCoord\b\.?/g, 'Coordinator'],
  [/\bSupv\b\.?/g, 'Supervisor'],
  [/\bEngr\b\.?/g, 'Engineer'],
  [/\bRep\b\.?/g, 'Representative'],
];

/** "Sr. Account Exec" -> "Senior Account Executive" */
export function spellOutTitle(title: string): string {
  return SHORT_TITLES.reduce((t, [short, full]) => t.replace(short, full), title);
}

/** First problem with the job dates, in words, or null when they are fine. */
function findDateProblem(jobs: SectionEntry[]): string | null {
  const name = (e: SectionEntry) => stripHtml(e.title) || 'one job';
  const kinds = new Set<string>();
  for (const job of jobs) {
    if (!job.startDate && !job.endDate) return `Add dates to "${name(job)}". Without them, software can't count that experience.`;
    for (const date of [job.startDate, job.endDate]) {
      if (!date || date.toLowerCase() === 'present') continue;
      const kind = /^\d{4}-\d{1,2}$/.test(date) ? 'month' : /^\d{4}$/.test(date) ? 'year' : null;
      if (!kind) return `"${date}" on "${name(job)}" is hard for software to read. Use a month and year, such as Jan 2020.`;
      kinds.add(kind);
    }
    if (job.startDate && job.endDate && /^\d/.test(job.endDate) && job.endDate.slice(0, job.startDate.length) < job.startDate.slice(0, job.endDate.length)) {
      return `"${name(job)}" ends before it starts. Check the dates.`;
    }
  }
  return kinds.size > 1 ? 'Some jobs show a month and others only a year. Use a month and year on all of them, such as Jan 2020 – Mar 2023.' : null;
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

export function analyzeResumeAts(doc: ResumeDocument): AtsReport {
  const checks: AtsCheckItem[] = [];
  let score = 100;

  const activeSections = new Set<SectionType>(visibleSections(doc));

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
  if (!doc.layout.singleColumn) score -= 5;
  checks.push({
    id: 'ats-layout',
    label: doc.layout.singleColumn ? 'Single-column reading order' : 'Two-column reading order',
    passed: doc.layout.singleColumn,
    severity: doc.layout.singleColumn ? 'pass' : 'warning',
    detail: doc.layout.singleColumn
      ? 'Single-column layout — screening software reads your resume top to bottom in the right order.'
      : 'Text is selectable, but some ATS read two columns side by side, mixing sidebar text (skills, contacts) into your work history. For online applications, turn on Single Column in Layout or pick a template marked ATS-SAFE.',
  });

  // 8. Headings a parser can file under the right field
  const oddHeadings = [...activeSections]
    .filter((sec) => STANDARD_HEADING_SECTIONS.includes(sec) && doc.sections[sec]?.length)
    .map((sec) => doc.sectionTitles[sec]?.trim() || '')
    .filter((title) => title && !isSectionHeading(title));
  if (oddHeadings.length) score -= 8;
  checks.push({
    id: 'headings',
    label: 'Standard Section Headings',
    passed: oddHeadings.length === 0,
    severity: oddHeadings.length ? 'warning' : 'pass',
    detail: oddHeadings.length
      ? `Rename ${oddHeadings.map((h) => `"${h}"`).join(', ')} to a common heading such as "Work Experience", "Education" or "Skills", so software knows what the section is. (Only English headings are recognised here.)`
      : 'Your main sections use headings that software and recruiters recognise.',
  });

  // 9. Dates
  const dateProblem = findDateProblem(activeSections.has('experience') ? doc.sections.experience || [] : []);
  if (dateProblem) score -= 8;
  checks.push({
    id: 'dates',
    label: 'Clear, Consistent Dates',
    passed: !dateProblem,
    severity: dateProblem ? 'warning' : 'pass',
    detail: dateProblem || 'Your job dates share one format, so your years of experience can be worked out.',
  });

  const jobs = (activeSections.has('experience') ? doc.sections.experience || [] : []).filter((j) => !isBlankEntry(j));

  // 10. Every job names a role and an employer
  const incomplete = jobs.filter((j) => !stripHtml(j.title) || !stripHtml(j.subtitle || ''));
  if (incomplete.length) score -= 8;
  checks.push({
    id: 'job-details',
    label: 'Job Title And Company On Every Job',
    passed: incomplete.length === 0,
    severity: incomplete.length ? 'warning' : 'pass',
    detail: incomplete.length
      ? incomplete
          .slice(0, 3)
          .map((j) => {
            const known = stripHtml(j.title) || stripHtml(j.subtitle || '');
            return known ? `"${known}" has no ${stripHtml(j.title) ? 'company' : 'job title'}.` : 'One job has no title and no company.';
          })
          .join(' ') + ' Software files each job by both. If you worked for yourself, write "Self-employed".'
      : jobs.length
        ? 'Every job shows a role and an employer.'
        : 'No jobs added yet.',
  });

  // 11. Shortened job titles
  const shortTitles = [doc.layout.showTitle ? doc.header.title : '', ...jobs.map((j) => j.title)]
    .map(stripHtml)
    .filter((t) => spellOutTitle(t) !== t);
  if (shortTitles.length) score -= 5;
  checks.push({
    id: 'full-titles',
    label: 'Job Titles Written In Full',
    passed: shortTitles.length === 0,
    severity: shortTitles.length ? 'warning' : 'pass',
    detail: shortTitles.length
      ? `Write ${[...new Set(shortTitles)].slice(0, 3).map((t) => `"${spellOutTitle(t)}" instead of "${t}"`).join(', ')}. Some systems don't recognise short forms.`
      : 'No shortened titles such as "Sr." or "Mgr".',
  });

  // 12. Photo (the empty placeholder never prints)
  const hasPhoto = doc.layout.showPhoto && Boolean(doc.header.photoDataUrl);
  if (hasPhoto) score -= 5;
  checks.push({
    id: 'photo',
    label: 'No Photo',
    passed: !hasPhoto,
    severity: hasPhoto ? 'warning' : 'pass',
    detail: hasPhoto
      ? 'Pictures can stop software from reading a resume, and US employers are advised not to ask for them. Turn the photo off unless it is normal where you are applying.'
      : 'No picture that could get in the way of reading your resume.',
  });

  // 13. Unfilled placeholders
  const placeholders = [...new Set(allTextParts.join('\n').match(PLACEHOLDER) || [])];
  if (placeholders.length) score -= 15;
  checks.push({
    id: 'placeholders',
    label: 'No Unfilled Blanks',
    passed: placeholders.length === 0,
    severity: placeholders.length ? 'error' : 'pass',
    detail: placeholders.length
      ? `Replace ${placeholders.slice(0, 4).join(', ')} with your real details before you send this.`
      : 'No leftover [X] style blanks in the text.',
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

  const targetTitle = jobMatchReport?.detectedJobTitle;
  if (targetTitle) {
    const shown = resumeShowsJobTitle(doc, targetTitle);
    checks.unshift({
      id: 'job-title',
      label: 'Job Title From The Posting',
      passed: shown,
      severity: shown ? 'pass' : 'warning',
      detail: shown
        ? `"${targetTitle}" is in your headline or summary.`
        : `The posting says "${targetTitle}", but your headline and summary don't. If the role fits you, use the same words. Job Match can do it in one click.`,
    });
  }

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
        if (!hasMetric && plain.length > 30 && plain.search(PLACEHOLDER) === -1) {
          suggestions.push({
            sectionType: sec,
            entryId: entry.id,
            entryTitle: entry.title || 'Untitled Entry',
            bulletIndex: idx,
            original: plain,
            issue: 'No number here. If you have a real one, apply this and fill in the [blanks].',
            suggested: `${plain.replace(/\.$/, '')}, improving [result] by [X]%.`,
          });
        }
      });
    }
  }

  return suggestions;
}
