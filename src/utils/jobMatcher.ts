import { ResumeDocument, SectionType } from '../types/resume';
import { visibleSections } from './sectionOrder';

export interface JobMatchFix {
  id: string;
  priority: 'high' | 'medium' | 'low';
  category: 'skills' | 'headline' | 'requirements' | 'cover-letter';
  title: string;
  detail: string;
  actionLabel?: string;
  actionType?: 'add-skill' | 'update-title' | 'open-cover-letter';
  actionPayload?: string;
}

export interface JobMatchReport {
  overallScore: number;
  tier: 'Good Foundation' | 'Weak Alignment' | 'Significant Gaps';
  skillsScore: number;
  hardRequirementsScore: number;
  seniorityScore: number;
  keywordCoverageScore: number;
  detectedJobTitle: string | null;
  requiredYears: number | null;
  estimatedResumeYears: number;
  matchedSkills: string[];
  partialSkills: string[];
  missingSkills: string[];
  matchedRequirements: string[];
  missingRequirements: string[];
  seniorityDetail: string;
  fixes: JobMatchFix[];
}

// Curated technical, business, product, design, and domain skill lexicon
const SKILL_LEXICON: Array<{ label: string; aliases: string[] }> = [
  { label: 'JavaScript', aliases: ['javascript', 'js', 'es6', 'ecmascript'] },
  { label: 'TypeScript', aliases: ['typescript', 'ts'] },
  { label: 'React', aliases: ['react', 'reactjs', 'react.js'] },
  { label: 'Next.js', aliases: ['next.js', 'nextjs'] },
  { label: 'Vue.js', aliases: ['vue', 'vue.js', 'vuejs'] },
  { label: 'Angular', aliases: ['angular', 'angularjs'] },
  { label: 'Node.js', aliases: ['node.js', 'nodejs', 'node'] },
  { label: 'Python', aliases: ['python', 'py'] },
  { label: 'Java', aliases: ['java'] },
  { label: 'C#', aliases: ['c#', 'csharp', '.net', 'dotnet'] },
  { label: 'C++', aliases: ['c++', 'cpp'] },
  { label: 'Go', aliases: ['golang', 'go'] },
  { label: 'Rust', aliases: ['rust'] },
  { label: 'SQL', aliases: ['sql', 'mysql', 'postgresql', 'postgres', 'sqlite', 'tsql'] },
  { label: 'PostgreSQL', aliases: ['postgresql', 'postgres'] },
  { label: 'MongoDB', aliases: ['mongodb', 'mongo', 'nosql'] },
  { label: 'Redis', aliases: ['redis'] },
  { label: 'GraphQL', aliases: ['graphql'] },
  { label: 'REST APIs', aliases: ['rest', 'rest api', 'restful', 'apis', 'api design'] },
  { label: 'HTML / CSS', aliases: ['html', 'html5', 'css', 'css3'] },
  { label: 'Tailwind CSS', aliases: ['tailwind', 'tailwindcss', 'tailwind css'] },
  { label: 'AWS', aliases: ['aws', 'amazon web services', 'ec2', 's3', 'lambda'] },
  { label: 'Azure', aliases: ['azure', 'microsoft azure'] },
  { label: 'Google Cloud (GCP)', aliases: ['gcp', 'google cloud', 'bigquery'] },
  { label: 'Docker', aliases: ['docker', 'containers', 'containerization'] },
  { label: 'Kubernetes', aliases: ['kubernetes', 'k8s'] },
  { label: 'Terraform', aliases: ['terraform', 'iac', 'infrastructure as code'] },
  { label: 'CI/CD', aliases: ['ci/cd', 'cicd', 'github actions', 'jenkins', 'gitlab ci'] },
  { label: 'Git', aliases: ['git', 'github', 'gitlab'] },
  { label: 'Linux', aliases: ['linux', 'unix', 'bash'] },
  { label: 'Microservices', aliases: ['microservices', 'distributed systems', 'system design'] },
  { label: 'Testing / QA', aliases: ['jest', 'cypress', 'playwright', 'unit testing', 'automated testing', 'qa'] },
  { label: 'Accessibility (WCAG)', aliases: ['accessibility', 'wcag', 'a11y', 'aria'] },
  { label: 'Web Performance', aliases: ['web performance', 'core web vitals', 'lighthouse', 'optimization'] },
  { label: 'Machine Learning', aliases: ['machine learning', 'ml', 'deep learning', 'pytorch', 'tensorflow', 'scikit-learn'] },
  { label: 'AI / LLMs', aliases: ['llm', 'llms', 'generative ai', 'genai', 'openai', 'anthropic', 'rag', 'prompt engineering'] },
  { label: 'Data Analysis', aliases: ['data analysis', 'analytics', 'tableau', 'power bi', 'looker', 'excel', 'pandas'] },
  { label: 'Figma', aliases: ['figma', 'sketch', 'adobe xd'] },
  { label: 'Design Systems', aliases: ['design system', 'design systems', 'component library', 'storybook'] },
  { label: 'UX Research', aliases: ['ux research', 'user research', 'usability testing', 'wireframing', 'prototyping'] },
  { label: 'Product Strategy', aliases: ['product strategy', 'roadmap', 'product roadmap', 'product management', 'prd'] },
  { label: 'Agile / Scrum', aliases: ['agile', 'scrum', 'kanban', 'jira', 'sprint'] },
  { label: 'A/B Testing', aliases: ['a/b testing', 'ab testing', 'experimentation', 'conversion optimization'] },
  { label: 'SEO / SEM', aliases: ['seo', 'sem', 'google analytics', 'ga4', 'content strategy', 'paid search'] },
  { label: 'CRM / Salesforce', aliases: ['salesforce', 'hubspot', 'crm'] },
  { label: 'Stakeholder Management', aliases: ['stakeholder', 'stakeholders', 'cross-functional', 'executive communication'] },
  { label: 'Leadership / Mentoring', aliases: ['leadership', 'mentoring', 'mentored', 'team lead', 'people management', 'coaching'] },
  { label: 'Security / Compliance', aliases: ['security', 'owasp', 'soc2', 'gdpr', 'oauth', 'sso'] },
  { label: 'Financial Modeling', aliases: ['financial modeling', 'forecasting', 'budgeting', 'valuation', 'p&l'] },
  { label: 'Project Management', aliases: ['project management', 'pmp', 'risk management', 'delivery'] },
];

const RELATED_SKILL_GROUPS: string[][] = [
  ['React', 'Next.js', 'Vue.js', 'Angular', 'TypeScript', 'JavaScript'],
  ['AWS', 'Azure', 'Google Cloud (GCP)', 'Docker', 'Kubernetes', 'Terraform'],
  ['SQL', 'PostgreSQL', 'MongoDB', 'Redis', 'Data Analysis'],
  ['Figma', 'Design Systems', 'UX Research', 'HTML / CSS', 'Tailwind CSS'],
  ['Product Strategy', 'Agile / Scrum', 'A/B Testing', 'Stakeholder Management'],
  ['Machine Learning', 'AI / LLMs', 'Python', 'Data Analysis'],
];

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'you', 'your', 'our', 'will', 'are', 'that', 'this', 'from',
  'have', 'has', 'had', 'not', 'but', 'all', 'can', 'who', 'more', 'about', 'work', 'working',
  'team', 'teams', 'role', 'position', 'company', 'experience', 'years', 'year', 'strong',
  'ability', 'skills', 'skill', 'using', 'used', 'including', 'across', 'within', 'such',
  'well', 'high', 'new', 'help', 'build', 'building', 'make', 'best', 'good', 'great',
  'looking', 'seeking', 'join', 'must', 'should', 'preferred', 'required', 'requirements',
  'responsibilities', 'qualifications', 'benefits', 'salary', 'remote', 'hybrid', 'onsite',
  'full', 'time', 'part', 'equal', 'opportunity', 'employer', 'what', 'how', 'their', 'they',
]);

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsTerm(haystackLower: string, term: string): boolean {
  const escaped = escapeRegex(term.toLowerCase());
  // Use word boundaries for alphanumeric terms, looser boundary for symbols like C# / C++ / .NET
  const startsWord = /^[a-z0-9]/i.test(term);
  const endsWord = /[a-z0-9]$/i.test(term);
  const pattern = `${startsWord ? '(?<![a-z0-9])' : ''}${escaped}${endsWord ? '(?![a-z0-9])' : ''}`;
  try {
    return new RegExp(pattern, 'i').test(haystackLower);
  } catch {
    return haystackLower.includes(term.toLowerCase());
  }
}

export function extractResumePlainText(doc: ResumeDocument): string {
  const parts: string[] = [
    doc.header.fullName,
    doc.layout.showTitle ? doc.header.title : '',
    stripHtml(doc.header.summary),
    doc.header.location,
  ];
  for (const sec of visibleSections(doc)) {
    const entries = doc.sections[sec] || [];
    for (const entry of entries) {
      parts.push(
        entry.title,
        entry.subtitle || '',
        entry.location || '',
        stripHtml(entry.description || ''),
        ...(entry.bullets || []).map(stripHtml)
      );
    }
  }
  return parts.filter(Boolean).join('\n');
}

export function estimateResumeExperienceYears(doc: ResumeDocument): number {
  const expEntries = doc.sections.experience || [];
  let earliestYear: number | null = null;
  let latestYear: number | null = null;
  const nowYear = new Date().getFullYear();

  for (const entry of expEntries) {
    const startMatch = entry.startDate?.match(/(\d{4})/);
    if (startMatch) {
      const y = Number(startMatch[1]);
      if (y >= 1970 && y <= nowYear) {
        earliestYear = earliestYear === null ? y : Math.min(earliestYear, y);
      }
    }
    if (entry.endDate === 'present') {
      latestYear = nowYear;
    } else {
      const endMatch = entry.endDate?.match(/(\d{4})/);
      if (endMatch) {
        const y = Number(endMatch[1]);
        if (y >= 1970 && y <= nowYear + 1) {
          latestYear = latestYear === null ? y : Math.max(latestYear, y);
        }
      }
    }
  }

  // Also check explicit "X+ years" mention in summary
  const summaryYearsMatch = stripHtml(doc.header.summary).match(/(\d{1,2})\+?\s*years?/i);
  const summaryYears = summaryYearsMatch ? Number(summaryYearsMatch[1]) : 0;

  if (earliestYear !== null && latestYear !== null && latestYear >= earliestYear) {
    return Math.max(summaryYears, Math.max(1, latestYear - earliestYear));
  }
  return summaryYears;
}

const NOT_A_TITLE =
  /^(about|job (description|summary|details)|description|overview|summary|company|who we are|what you|responsibilities|requirements|qualifications|apply|location|salary|the (role|job|team|company)|full[- ]time|part[- ]time|remote|hybrid)\b/i;

/** "Senior Cook (Remote) - Full-time" -> "Senior Cook" */
function cleanJobTitle(raw: string): string | null {
  const title = raw
    .replace(/^(we are hiring|we're hiring|now hiring|hiring|open role)\s*[:-]?\s*(an?\s+)?/i, '')
    .replace(/\s*\|.*$/, '')
    .replace(/\s+(?:at|@)\s+[A-Z].*$/, '')
    .replace(/\s*[-–—,(]\s*(?:remote|hybrid|on-?site|full[- ]?time|part[- ]?time|contract|temporary|permanent)\b.*$/i, '')
    .replace(/\s*[([][^)\]]*[)\]]\s*$/, '')
    .trim();
  if (title.length < 3 || title.length > 65 || title.split(/\s+/).length > 9) return null;
  return /[.!?:]$/.test(title) || NOT_A_TITLE.test(title) ? null : title;
}

export function detectJobTitleFromJD(jd: string): string | null {
  const lines = jd.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  for (const line of lines) {
    const label = line.match(/^(?:job title|role|position|title)\s*[:-]\s*(.+)$/i);
    const title = label && cleanJobTitle(label[1]);
    if (title) return title;
  }
  const first = lines[0] && cleanJobTitle(lines[0]);
  if (first) return first;
  // "We are looking for a Senior Product Manager to..."
  const sentence = jd.match(/(?:looking for|seeking|hiring|searching for)\s+(?:an?\s+)?([A-Z][\w/&+-]*(?:\s+[A-Z][\w/&+-]*){0,5})/);
  return sentence ? cleanJobTitle(sentence[1]) : null;
}

/** True when the posting's exact title is in the visible headline or summary, where recruiters' searches look first. */
export function resumeShowsJobTitle(doc: ResumeDocument, jobTitle: string): boolean {
  const norm = (t: string) => ` ${stripHtml(t).toLowerCase().replace(/[^\p{L}\p{N}+#]+/gu, ' ').trim()} `;
  const wanted = norm(jobTitle);
  return (
    (doc.layout.showTitle && norm(doc.header.title).includes(wanted)) ||
    (doc.layout.showSummary && norm(doc.header.summary).includes(wanted))
  );
}

function inferSeniorityRank(text: string): { rank: number; label: string } {
  const lower = text.toLowerCase();
  if (/\b(vp|vice president|cto|ceo|cpo|chief|director|head of)\b/.test(lower)) {
    return { rank: 5, label: 'Executive / Director' };
  }
  if (/\b(principal|staff|architect|lead|engineering manager|manager)\b/.test(lower)) {
    return { rank: 4, label: 'Staff / Lead / Manager' };
  }
  if (/\b(senior|sr\.?)\b/.test(lower)) {
    return { rank: 3, label: 'Senior' };
  }
  if (/\b(mid[\s-]?level|intermediate|ii|iii)\b/.test(lower)) {
    return { rank: 2, label: 'Mid-Level' };
  }
  if (/\b(junior|jr\.?|entry[\s-]?level|intern|internship|graduate|new grad)\b/.test(lower)) {
    return { rank: 1, label: 'Entry / Junior' };
  }
  return { rank: 2, label: 'Mid-Level' };
}

export function analyzeJobMatch(doc: ResumeDocument, jobDescription: string): JobMatchReport {
  const jdClean = jobDescription.trim();
  const jdLower = jdClean.toLowerCase();
  const resumeText = extractResumePlainText(doc);
  const resumeLower = resumeText.toLowerCase();

  // 1. Identify skills in JD via curated lexicon + domain keyword fallback
  const jdSkills: string[] = [];
  for (const item of SKILL_LEXICON) {
    if (item.aliases.some((alias) => containsTerm(jdLower, alias))) {
      jdSkills.push(item.label);
    }
  }

  // Also capture capitalized acronyms/tools (e.g. Kafka, Snowflake, Swift, Flutter, SAP)
  const extraTokenMatches = jdClean.match(/\b(?:[A-Z]{2,6}|[A-Z][a-z]+[A-Z][a-zA-Z0-9]*)\b/g) || [];
  const seenLower = new Set(jdSkills.map((s) => s.toLowerCase()));
  for (const tok of extraTokenMatches) {
    const low = tok.toLowerCase();
    if (
      tok.length >= 2 &&
      !STOP_WORDS.has(low) &&
      !['THE', 'AND', 'FOR', 'WITH', 'YOU', 'OUR', 'USA', 'EST', 'PST', 'UTC', 'FAQ', 'USD', 'PTO'].includes(tok) &&
      !seenLower.has(low)
    ) {
      // Avoid duplicating lexicon aliases
      const inLex = SKILL_LEXICON.some((item) => item.aliases.includes(low));
      if (!inLex && jdSkills.length < 24) {
        jdSkills.push(tok);
        seenLower.add(low);
      }
    }
  }

  // Classify skills against resume: matched, partial (adjacent group), missing
  const matchedSkills: string[] = [];
  const partialSkills: string[] = [];
  const missingSkills: string[] = [];

  for (const skill of jdSkills) {
    const lex = SKILL_LEXICON.find((i) => i.label === skill);
    const aliases = lex ? lex.aliases : [skill.toLowerCase()];
    const hasExact = aliases.some((a) => containsTerm(resumeLower, a));
    if (hasExact) {
      matchedSkills.push(skill);
    } else {
      // Check if an adjacent skill from the same cluster exists on the resume
      const group = RELATED_SKILL_GROUPS.find((g) => g.includes(skill));
      const hasAdjacent =
        group &&
        group.some((neighbor) => {
          if (neighbor === skill) return false;
          const nLex = SKILL_LEXICON.find((i) => i.label === neighbor);
          return nLex ? nLex.aliases.some((a) => containsTerm(resumeLower, a)) : false;
        });
      if (hasAdjacent) {
        partialSkills.push(skill);
      } else {
        missingSkills.push(skill);
      }
    }
  }

  const skillsScore =
    jdSkills.length === 0
      ? 75
      : Math.round(((matchedSkills.length + partialSkills.length * 0.45) / jdSkills.length) * 100);

  // 2. Hard Requirements (Years of experience, degrees, certifications)
  const yearsMatches = [...jdLower.matchAll(/(\d{1,2})\+?\s*(?:-\s*\d{1,2}\s*)?years?(?:\s+of)?\s+(?:relevant\s+|professional\s+|industry\s+)?experience/g)];
  const requiredYears = yearsMatches.length > 0 ? Math.max(...yearsMatches.map((m) => Number(m[1]))) : null;
  const estimatedResumeYears = estimateResumeExperienceYears(doc);

  const matchedRequirements: string[] = [];
  const missingRequirements: string[] = [];
  let hardReqPoints = 0;
  let hardReqTotal = 0;

  if (requiredYears !== null) {
    hardReqTotal += 40;
    if (estimatedResumeYears >= requiredYears) {
      hardReqPoints += 40;
      matchedRequirements.push(`Experience: ~${estimatedResumeYears} yrs meets ${requiredYears}+ yrs requirement`);
    } else if (estimatedResumeYears >= Math.max(1, requiredYears - 2)) {
      hardReqPoints += 25;
      missingRequirements.push(`Experience gap: ~${estimatedResumeYears} yrs vs ${requiredYears}+ yrs requested`);
    } else {
      hardReqPoints += 10;
      missingRequirements.push(`Experience gap: ~${estimatedResumeYears} yrs vs ${requiredYears}+ yrs requested`);
    }
  }

  const asksDegree = /\b(bachelor|b\.s\.|b\.a\.|master|m\.s\.|mba|phd|degree)\b/i.test(jdLower);
  if (asksDegree) {
    hardReqTotal += 30;
    const hasEdu = (doc.sections.education?.length || 0) > 0;
    if (hasEdu) {
      hardReqPoints += 30;
      matchedRequirements.push('Education / Degree section present');
    } else {
      missingRequirements.push('Degree mentioned in job description — add Education section');
    }
  }

  const certChecks: Array<[string, RegExp]> = [
    ['AWS Certification', /\baws\s+certified|aws\s+certification/i],
    ['PMP Certification', /\bpmp\b/i],
    ['CPA / CFA', /\b(cpa|cfa)\b/i],
    ['Scrum / CSM', /\b(csm|certified scrum)/i],
    ['CISSP / Security+', /\b(cissp|security\+)/i],
  ];
  for (const [certName, re] of certChecks) {
    if (re.test(jdLower)) {
      hardReqTotal += 30;
      if (re.test(resumeLower)) {
        hardReqPoints += 30;
        matchedRequirements.push(`${certName} found`);
      } else {
        missingRequirements.push(`${certName} mentioned in posting`);
      }
    }
  }

  const hardRequirementsScore =
    hardReqTotal === 0 ? 85 : Math.round((hardReqPoints / hardReqTotal) * 100);

  // 3. Seniority Fit
  const detectedJobTitle = detectJobTitleFromJD(jdClean);
  const jdSeniority = inferSeniorityRank(detectedJobTitle || jdClean.slice(0, 300));
  const resumeSeniority = inferSeniorityRank(`${doc.header.title} ${doc.preferences.experienceLevel}`);
  const rankDiff = Math.abs(jdSeniority.rank - resumeSeniority.rank);
  const seniorityScore = rankDiff === 0 ? 100 : rankDiff === 1 ? 82 : rankDiff === 2 ? 58 : 35;
  const seniorityDetail =
    rankDiff === 0
      ? `Strong alignment: both your headline and the role target ${jdSeniority.label} level.`
      : `Your profile reads as ${resumeSeniority.label}, while the posting targets ${jdSeniority.label}.`;

  // 4. General domain keyword coverage
  const jdWords = (jdLower.match(/[a-z]{4,}/g) || []).filter((w) => !STOP_WORDS.has(w));
  const freq = new Map<string, number>();
  for (const w of jdWords) freq.set(w, (freq.get(w) || 0) + 1);
  const topTerms = [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20)
    .map(([w]) => w);
  const coveredTerms = topTerms.filter((t) => resumeLower.includes(t));
  const keywordCoverageScore =
    topTerms.length === 0 ? 70 : Math.round((coveredTerms.length / topTerms.length) * 100);

  // Weighted overall match score
  const overallScore = Math.max(
    12,
    Math.min(
      100,
      Math.round(
        skillsScore * 0.45 +
          hardRequirementsScore * 0.2 +
          seniorityScore * 0.15 +
          keywordCoverageScore * 0.2
      )
    )
  );

  const tier: JobMatchReport['tier'] =
    overallScore >= 80
      ? 'Good Foundation'
      : overallScore >= 50
      ? 'Weak Alignment'
      : 'Significant Gaps';

  // 5. Actionable Fix List
  const fixes: JobMatchFix[] = [];

  if (detectedJobTitle && !resumeShowsJobTitle(doc, detectedJobTitle)) {
    fixes.push({
      id: 'align-headline',
      priority: 'high',
      category: 'headline',
      title: `Use the exact title "${detectedJobTitle}"`,
      detail: `Your headline is "${doc.header.title || 'empty'}". Recruiters search by the title in the posting, so use the same words in your headline if the role fits you. Leave your past job titles as they were.`,
      actionLabel: 'Update Headline',
      actionType: 'update-title',
      actionPayload: detectedJobTitle,
    });
  }

  for (const miss of missingSkills.slice(0, 5)) {
    fixes.push({
      id: `add-skill-${miss}`,
      priority: 'high',
      category: 'skills',
      title: `Add missing skill: ${miss}`,
      detail: `"${miss}" appears in the job description but not in your active resume sections.`,
      actionLabel: `Add "${miss}"`,
      actionType: 'add-skill',
      actionPayload: miss,
    });
  }

  if (partialSkills.length > 0) {
    fixes.push({
      id: 'bridge-partial',
      priority: 'medium',
      category: 'skills',
      title: `Highlight transferable skills (${partialSkills.slice(0, 3).join(', ')})`,
      detail: 'You already list adjacent technologies. Explicitly mention these tools if you have hands-on familiarity, or address them in your cover letter.',
      actionLabel: 'Tailor Cover Letter',
      actionType: 'open-cover-letter',
    });
  }

  if (missingRequirements.length > 0) {
    fixes.push({
      id: 'address-reqs',
      priority: 'medium',
      category: 'cover-letter',
      title: 'Address requirement gaps in Cover Letter',
      detail: missingRequirements[0],
      actionLabel: 'Open Cover Letter Generator',
      actionType: 'open-cover-letter',
    });
  }

  return {
    overallScore,
    tier,
    skillsScore,
    hardRequirementsScore,
    seniorityScore,
    keywordCoverageScore,
    detectedJobTitle,
    requiredYears,
    estimatedResumeYears,
    matchedSkills,
    partialSkills,
    missingSkills,
    matchedRequirements,
    missingRequirements,
    seniorityDetail,
    fixes,
  };
}
