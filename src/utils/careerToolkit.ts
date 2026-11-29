import { CoverLetterData, ExperienceLevel, ResumeDocument } from '../types/resume';
import { estimateResumeExperienceYears } from './jobMatcher';

export type BulletTag = 'High Impact' | 'ATS-Friendly' | 'Leadership Signal' | 'Technical Depth';

export interface GeneratedBullet {
  id: string;
  category: string;
  kind: 'responsibility' | 'achievement';
  tag: BulletTag;
  text: string;
}

export interface GeneratedSummary {
  id: string;
  label: string;
  style: 'impact' | 'concise' | 'career-pivot';
  text: string;
}

export type CoverLetterTone = 'professional' | 'enthusiastic' | 'executive' | 'career-pivot';

export type BioPlatform = 'linkedin' | 'speaker' | 'short-social' | 'portfolio';
export type BioTone = 'professional' | 'approachable' | 'executive';

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function getTopSkills(doc: ResumeDocument, limit = 6): string[] {
  const skills = [
    ...(doc.sections.skills || []),
    ...(doc.sections['technical-skills'] || []),
  ]
    .map((s) => s.title.trim())
    .filter(Boolean);
  return [...new Set(skills)].slice(0, limit);
}

function getQuantifiedHighlights(doc: ResumeDocument, limit = 3): string[] {
  const allBullets: string[] = [];
  for (const sec of ['experience', 'projects', 'freelance'] as const) {
    for (const entry of doc.sections[sec] || []) {
      for (const b of entry.bullets || []) {
        const clean = stripHtml(b);
        if (clean) allBullets.push(clean);
      }
    }
  }
  const quantified = allBullets.filter((b) => /\d+%|\$\d+|\d+\+|\d+x|\d+\s*(k|m|ms|users|clients|engineers)/i.test(b));
  return (quantified.length > 0 ? quantified : allBullets).slice(0, limit);
}

function getSeniorityVerbs(level: ExperienceLevel): { lead: string; build: string; improve: string; collab: string } {
  switch (level) {
    case 'student':
    case 'graduate':
      return {
        lead: 'Coordinated',
        build: 'Developed',
        improve: 'Improved',
        collab: 'Collaborated with',
      };
    case 'intermediate':
      return {
        lead: 'Owned and delivered',
        build: 'Engineered',
        improve: 'Optimized',
        collab: 'Partnered with',
      };
    case 'freelancer':
      return {
        lead: 'Delivered end-to-end',
        build: 'Built custom',
        improve: 'Increased client',
        collab: 'Advised',
      };
    case 'senior':
    default:
      return {
        lead: 'Architected and spearheaded',
        build: 'Designed and scaled',
        improve: 'Accelerated',
        collab: 'Led cross-functional',
      };
  }
}

/**
 * Generates categorized Responsibility & Achievement bullets with [X] placeholders,
 * tuned to experience level and tagged by strength (High Impact, ATS-Friendly, Leadership Signal, Technical Depth).
 */
export function generateCategorizedBullets(params: {
  role: string;
  skills: string[];
  experienceLevel: ExperienceLevel;
  targetDomain?: string;
}): GeneratedBullet[] {
  const role = params.role.trim() || 'Specialist';
  const skills = params.skills.map((s) => s.trim()).filter(Boolean);
  const primarySkill = skills[0] || 'core workflows';
  const secondarySkill = skills[1] || 'cross-functional tools';
  const tertiarySkill = skills[2] || 'analytics';
  const domain = params.targetDomain?.trim() || 'production systems';
  const v = getSeniorityVerbs(params.experienceLevel);

  const bullets: GeneratedBullet[] = [
    // Category 1: Core Execution & Technical Depth
    {
      id: 'b-core-1',
      category: `${primarySkill} Execution`,
      kind: 'responsibility',
      tag: 'Technical Depth',
      text: `${v.build} scalable ${domain} solutions using ${primarySkill} and ${secondarySkill}, aligning architecture with long-term reliability standards.`,
    },
    {
      id: 'b-core-2',
      category: `${primarySkill} Execution`,
      kind: 'responsibility',
      tag: 'ATS-Friendly',
      text: `Implemented automated quality checks, documentation, and repeatable ${primarySkill} workflows to standardize delivery across the ${role} function.`,
    },
    {
      id: 'b-core-3',
      category: `${primarySkill} Execution`,
      kind: 'achievement',
      tag: 'High Impact',
      text: `Reduced processing latency and operational overhead by [X]% through targeted ${primarySkill} refactoring and ${secondarySkill} tuning, serving [X]+ active users.`,
    },
    {
      id: 'b-core-4',
      category: `${primarySkill} Execution`,
      kind: 'achievement',
      tag: 'High Impact',
      text: `Cut recurring defects and manual turnaround time by [X]% within [X] months by introducing ${primarySkill}-driven automation and observability.`,
    },

    // Category 2: Cross-Functional Leadership & Delivery
    {
      id: 'b-lead-1',
      category: 'Leadership & Strategy',
      kind: 'responsibility',
      tag: 'Leadership Signal',
      text: `${v.collab} product, design, and engineering stakeholders to scope quarterly priorities, define KPIs, and ship high-visibility ${role} initiatives on schedule.`,
    },
    {
      id: 'b-lead-2',
      category: 'Leadership & Strategy',
      kind: 'responsibility',
      tag: 'ATS-Friendly',
      text: `Translated ambiguous business requirements into actionable milestones, risk mitigations, and measurable delivery plans utilizing ${tertiarySkill}.`,
    },
    {
      id: 'b-lead-3',
      category: 'Leadership & Strategy',
      kind: 'achievement',
      tag: 'Leadership Signal',
      text: `${v.lead} a [X]-person initiative from discovery through launch, driving a [X]% lift in adoption and unlocking $[X]K in annual efficiency gains.`,
    },
    {
      id: 'b-lead-4',
      category: 'Leadership & Strategy',
      kind: 'achievement',
      tag: 'High Impact',
      text: `Mentored [X] teammates and established peer-review playbooks that improved team sprint velocity by [X]% and onboarding speed by [X]%.`,
    },
  ];

  // Add extra skill-specific bullets when 2+ skills provided
  if (skills.length >= 2) {
    bullets.push(
      {
        id: 'b-skill-1',
        category: `${secondarySkill} & Optimization`,
        kind: 'responsibility',
        tag: 'ATS-Friendly',
        text: `Applied ${secondarySkill} and ${tertiarySkill} best practices to diagnose bottlenecks, benchmark KPIs, and maintain compliance across key deliverables.`,
      },
      {
        id: 'b-skill-2',
        category: `${secondarySkill} & Optimization`,
        kind: 'achievement',
        tag: 'High Impact',
        text: `${v.improve} conversion and throughput by [X]% by redesigning core ${secondarySkill} touchpoints based on user data and iterative A/B testing.`,
      }
    );
  }

  return bullets;
}

/**
 * Generates 3 tailored Professional Summary / Career-Change Objective variants
 * grounded in the user's real active resume data.
 */
export function generateSummaryVariants(
  doc: ResumeDocument,
  targetRoleInput?: string
): GeneratedSummary[] {
  const role = targetRoleInput?.trim() || doc.targetJobTitle?.trim() || doc.header.title || 'Professional';
  const years = estimateResumeExperienceYears(doc);
  const yearsPhrase = years > 0 ? `${years}+ years of experience` : 'hands-on experience';
  const skills = getTopSkills(doc, 4);
  const skillList = skills.length > 0 ? skills.join(', ') : 'cross-functional execution and modern tooling';
  const latestExp = doc.sections.experience?.[0];
  const latestCompany = latestExp?.subtitle ? ` at ${latestExp.subtitle}` : '';
  const topHighlight = getQuantifiedHighlights(doc, 1)[0];
  const metricSnippet = topHighlight
    ? ` Proven track record including: ${topHighlight.replace(/\.$/, '').charAt(0).toLowerCase() + topHighlight.replace(/\.$/, '').slice(1)}.`
    : ' Track record of translating complex requirements into measurable business outcomes.';

  return [
    {
      id: 'sum-impact',
      label: 'Impact-Driven Summary',
      style: 'impact',
      text: `Results-oriented ${role} with ${yearsPhrase} specializing in ${skillList}.${metricSnippet} Known for pairing technical rigor with clear stakeholder communication to ship reliable, high-impact work.`,
    },
    {
      id: 'sum-concise',
      label: 'Concise Executive Summary',
      style: 'concise',
      text: `${role} bringing ${yearsPhrase} across ${skillList}${latestCompany}. Focused on scalable execution, measurable quality improvements, and cross-functional leadership in fast-paced environments.`,
    },
    {
      id: 'sum-pivot',
      label: 'Career-Pivot / Targeted Objective',
      style: 'career-pivot',
      text: `Transitioning ${doc.header.title || 'professional'} targeting a ${role} role where transferable strengths in ${skillList} can drive immediate impact. Combining ${yearsPhrase} of domain problem-solving with disciplined execution to help your team achieve its next milestone.`,
    },
  ];
}

/**
 * Generates a complete tailored Cover Letter from the user's active resume +
 * target company, role, optional JD keywords, and chosen tone.
 */
export function generateTailoredCoverLetter(params: {
  doc: ResumeDocument;
  companyName: string;
  targetRole: string;
  recipientName?: string;
  recipientTitle?: string;
  tone: CoverLetterTone;
  matchedSkills?: string[];
  missingSkillsToAddress?: string[];
}): CoverLetterData {
  const { doc, tone } = params;
  const company = params.companyName.trim() || doc.coverLetter.companyName || 'your organization';
  const role = params.targetRole.trim() || doc.targetJobTitle || doc.header.title || 'this role';
  const recipient = params.recipientName?.trim() || doc.coverLetter.recipientName || 'Hiring Manager';
  const recipientTitle = params.recipientTitle?.trim() || doc.coverLetter.recipientTitle || 'Hiring Team';
  const years = estimateResumeExperienceYears(doc);
  const skills = (params.matchedSkills && params.matchedSkills.length > 0
    ? params.matchedSkills
    : getTopSkills(doc, 4)
  ).slice(0, 4);
  const skillText = skills.length > 0 ? skills.join(', ') : 'product execution and collaboration';

  const latestExp = doc.sections.experience?.[0];
  const prevExp = doc.sections.experience?.[1];
  const highlights = getQuantifiedHighlights(doc, 2);

  const openingByTone: Record<CoverLetterTone, string> = {
    professional: `I am writing to express my strong interest in the ${role} position at ${company}. With ${years > 0 ? `over ${years} years` : 'proven hands-on experience'} specializing in ${skillText}, I bring a track record of delivering measurable outcomes and dependable execution.`,
    enthusiastic: `I was thrilled to see the opening for ${role} at ${company}. Your team's focus on quality and innovation aligns closely with my background in ${skillText}, and I would love the chance to contribute from day one.`,
    executive: `As a seasoned ${doc.header.title || role} with ${years > 0 ? `${years}+ years` : 'extensive experience'} leading high-impact initiatives across ${skillText}, I am excited to be considered for the ${role} role at ${company}.`,
    'career-pivot': `I am excited to apply for the ${role} role at ${company}. While my background spans ${doc.header.title || 'related domains'}, my core strengths in ${skillText} translate directly to the priorities and challenges of this position.`,
  };

  let bodyTwo = '';
  if (latestExp && highlights[0]) {
    bodyTwo = `Most recently as ${latestExp.title}${latestExp.subtitle ? ` at ${latestExp.subtitle}` : ''}, I ${highlights[0].charAt(0).toLowerCase()}${highlights[0].slice(1)}`;
    if (highlights[1]) {
      bodyTwo += ` Additionally${prevExp?.subtitle ? ` across my work at ${prevExp.subtitle}` : ''}, I ${highlights[1].charAt(0).toLowerCase()}${highlights[1].slice(1)}`;
    }
  } else {
    bodyTwo = `Throughout my career, I have consistently paired deep craft in ${skillText} with proactive cross-functional collaboration—turning ambiguous objectives into clean, reliable deliverables that move key metrics forward.`;
  }

  let bodyThree = '';
  if (params.missingSkillsToAddress && params.missingSkillsToAddress.length > 0) {
    const gapList = params.missingSkillsToAddress.slice(0, 2).join(' and ');
    bodyThree = `I also appreciate the role's emphasis on ${gapList}; my foundation in ${skills[0] || 'adjacent systems'} has enabled me to ramp up rapidly on new tools and deliver production impact quickly. I would welcome the opportunity to discuss how my background can support ${company}'s upcoming goals. Thank you for your time and consideration.`;
  } else {
    bodyThree = `I admire what ${company} is building and would welcome the opportunity to bring my experience in ${skillText} to your team. Thank you for considering my application—I look forward to speaking with you soon.`;
  }

  const signOff = tone === 'executive' ? 'Best regards,' : tone === 'enthusiastic' ? 'Warm regards,' : 'Sincerely,';

  return {
    recipientName: recipient,
    recipientTitle,
    companyName: company,
    companyAddress: doc.coverLetter.companyAddress || '',
    date: new Date().toISOString().slice(0, 10),
    salutation: `Dear ${recipient},`,
    bodyParagraphs: [openingByTone[tone], bodyTwo, bodyThree],
    signOff,
  };
}

/**
 * Generates platform-specific professional bios from the active resume
 * (LinkedIn About, Speaker Bio, Short Social Bio, Portfolio Intro).
 */
export function generateProfessionalBio(params: {
  doc: ResumeDocument;
  platform: BioPlatform;
  tone: BioTone;
}): string {
  const { doc, platform, tone } = params;
  const name = doc.header.fullName || 'This professional';
  const firstName = name.split(' ')[0] || name;
  const title = doc.header.title || 'Specialist';
  const years = estimateResumeExperienceYears(doc);
  const skills = getTopSkills(doc, 5);
  const skillStr = skills.join(', ') || 'modern digital products';
  const latestExp = doc.sections.experience?.[0];
  const companyStr = latestExp?.subtitle ? ` at ${latestExp.subtitle}` : '';
  const highlight = getQuantifiedHighlights(doc, 1)[0];
  const location = doc.header.location ? ` Based in ${doc.header.location}.` : '';

  if (platform === 'short-social') {
    const emojiPrefix = tone === 'approachable' ? 'Building ' : 'Focused on ';
    return `${title}${companyStr}. ${emojiPrefix}${skills.slice(0, 3).join(' · ') || 'high-impact products'}.${location}`.trim();
  }

  if (platform === 'speaker') {
    const thirdPersonHighlight = highlight
      ? ` Notable work includes ${highlight.charAt(0).toLowerCase()}${highlight.slice(1)}`
      : '';
    return `${name} is a ${title}${companyStr} with ${years > 0 ? `${years}+ years` : 'deep experience'} specializing in ${skillStr}.${thirdPersonHighlight} ${firstName} regularly collaborates with cross-functional teams to elevate craft, reliability, and measurable impact.${location}`.trim();
  }

  if (platform === 'portfolio') {
    const intro =
      tone === 'approachable'
        ? `Hi, I'm ${firstName} — a ${title}${companyStr} who loves turning complex ideas into clean, resilient experiences.`
        : `I'm ${name}, a ${title}${companyStr} specializing in ${skillStr}.`;
    return `${intro} Over the past ${years > 0 ? `${years}+ years` : 'several years'}, I've focused on ${skillStr}.${highlight ? ` Recently, I ${highlight.charAt(0).toLowerCase()}${highlight.slice(1)}` : ''}${location}`.trim();
  }

  // LinkedIn About (multi-paragraph)
  const hook =
    tone === 'executive'
      ? `${title}${companyStr} with ${years > 0 ? `${years}+ years` : 'proven experience'} driving measurable outcomes across ${skillStr}.`
      : tone === 'approachable'
      ? `I'm a ${title}${companyStr} passionate about building thoughtful, high-performing solutions with ${skills.slice(0, 3).join(', ') || 'modern technology'}.`
      : `Results-driven ${title}${companyStr} bringing ${years > 0 ? `${years}+ years` : 'hands-on experience'} in ${skillStr}.`;

  const proof = highlight
    ? `Recent highlight: ${highlight}`
    : `Across my roles, I focus on pairing crisp execution with strong cross-functional collaboration.`;

  const coreLine = skills.length > 0 ? `Core strengths: ${skills.join(' • ')}` : '';
  const cta = `Always happy to connect about ${skills[0] || 'new ideas'}, leadership, or exciting opportunities.${doc.header.website ? ` Portfolio: ${doc.header.website}` : ''}`;

  return [hook, proof, coreLine, cta].filter(Boolean).join('\n\n');
}
