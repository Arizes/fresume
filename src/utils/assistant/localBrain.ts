import { TEMPLATES } from '../../data/presets';
import { AssistantTurn, InterviewPhase, ResumeOp } from '../../types/assistant';
import { ResumeDocument } from '../../types/resume';
import { analyzeResumeAts } from '../atsAnalyzer';
import { analyzeJobMatch } from '../jobMatcher';
import { recommendTemplatesForDoc, stripHtmlClean } from './protocol';

const KNOWN_SKILLS = [
  'TypeScript', 'JavaScript', 'React', 'Next.js', 'Vue', 'Angular', 'Node.js', 'Express',
  'Python', 'Django', 'FastAPI', 'Flask', 'Java', 'Spring Boot', 'Go', 'Golang', 'Rust',
  'C++', 'C#', '.NET', 'SQL', 'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'GraphQL', 'REST APIs',
  'AWS', 'Azure', 'GCP', 'Docker', 'Kubernetes', 'Terraform', 'CI/CD', 'Git', 'Linux',
  'Tailwind CSS', 'HTML', 'CSS', 'Figma', 'Sketch', 'Adobe XD', 'UI/UX Design', 'Design Systems',
  'Prototyping', 'User Research', 'Product Management', 'Agile', 'Scrum', 'Jira', 'Roadmapping',
  'A/B Testing', 'SQL Analytics', 'Tableau', 'Power BI', 'Excel', 'Machine Learning', 'PyTorch',
  'TensorFlow', 'LLMs', 'NLP', 'Data Engineering', 'Spark', 'Airflow', 'Snowflake', 'dbt',
  'SEO', 'SEM', 'Google Analytics', 'Content Strategy', 'Copywriting', 'HubSpot', 'Salesforce',
  'CRM', 'Financial Modeling', 'Accounting', 'Budgeting', 'Project Management', 'Stakeholder Management',
  'Team Leadership', 'Public Speaking', 'Technical Writing', 'Customer Success', 'B2B Sales',
  'Negotiation', 'Cybersecurity', 'Penetration Testing', 'Networking', 'QA Automation', 'Playwright',
  'Cypress', 'Jest', 'Vitest', 'Swift', 'Kotlin', 'React Native', 'Flutter',
];

const WEAK_STARTERS: Array<[RegExp, string]> = [
  [/^i\s+was\s+responsible\s+for\s+/i, 'Spearheaded '],
  [/^responsible\s+for\s+/i, 'Spearheaded '],
  [/^i\s+helped\s+(?:to\s+)?/i, 'Partnered to deliver '],
  [/^helped\s+(?:to\s+)?/i, 'Partnered to deliver '],
  [/^i\s+worked\s+on\s+/i, 'Engineered '],
  [/^worked\s+on\s+/i, 'Engineered '],
  [/^i\s+built\s+/i, 'Architected and built '],
  [/^i\s+created\s+/i, 'Designed and launched '],
  [/^i\s+managed\s+/i, 'Directed '],
  [/^i\s+led\s+/i, 'Led '],
  [/^i\s+improved\s+/i, 'Accelerated '],
  [/^i\s+reduced\s+/i, 'Reduced '],
  [/^i\s+increased\s+/i, 'Increased '],
  [/^assisted\s+(?:with|in)\s+/i, 'Delivered '],
];

const MONTH_MAP: Record<string, string> = {
  jan: '01', january: '01',
  feb: '02', february: '02',
  mar: '03', march: '03',
  apr: '04', april: '04',
  may: '05',
  jun: '06', june: '06',
  jul: '07', july: '07',
  aug: '08', august: '08',
  sep: '09', sept: '09', september: '09',
  oct: '10', october: '10',
  nov: '11', november: '11',
  dec: '12', december: '12',
};

function polishBullet(raw: string): string {
  let clean = raw.replace(/^[-•*]\s*/, '').trim();
  for (const [re, rep] of WEAK_STARTERS) {
    if (re.test(clean)) {
      clean = clean.replace(re, rep);
      break;
    }
  }
  clean = clean.replace(/^i\s+/i, '');
  clean = clean.charAt(0).toUpperCase() + clean.slice(1);
  if (!/[.!?]$/.test(clean)) clean += '.';
  return clean;
}

function parseDateToken(token: string): string | undefined {
  const t = token.trim().toLowerCase();
  if (t === 'present' || t === 'current' || t === 'now') return 'present';
  const ym = t.match(/^(\d{4})-(\d{2})$/);
  if (ym) return `${ym[1]}-${ym[2]}`;
  const mYear = t.match(/^([a-z]+)\s+(\d{4})$/);
  if (mYear && MONTH_MAP[mYear[1]]) {
    return `${mYear[2]}-${MONTH_MAP[mYear[1]]}`;
  }
  const justYear = t.match(/^(\d{4})$/);
  if (justYear) return `${justYear[1]}-01`;
  return undefined;
}

function extractDateRange(text: string): { startDate?: string; endDate?: string } {
  const re =
    /\b((?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{4}|\d{4}(?:-\d{2})?)\s*(?:to|–|—|-|until)\s*((?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{4}|\d{4}(?:-\d{2})?|present|current|now)\b/i;
  const match = text.match(re);
  if (match) {
    return {
      startDate: parseDateToken(match[1]),
      endDate: parseDateToken(match[2]),
    };
  }
  const since = text.match(/\bsince\s+((?:[a-z]+\s+)?\d{4})\b/i);
  if (since) {
    return { startDate: parseDateToken(since[1]), endDate: 'present' };
  }
  const singleYear = text.match(/\b(20\d{2}|19\d{2})\b/);
  if (singleYear) {
    return { startDate: `${singleYear[1]}-01`, endDate: `${singleYear[1]}-12` };
  }
  return {};
}

function extractSkills(text: string): string[] {
  const found: string[] = [];
  const lower = text.toLowerCase();
  for (const skill of KNOWN_SKILLS) {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(?:^|[\\s,;/•|()])${escaped}(?:$|[\\s,;/•|().])`, 'i');
    if (re.test(text) || (skill.length >= 4 && lower.includes(skill.toLowerCase()))) {
      found.push(skill);
    }
  }
  // Also parse explicit "skills: a, b, c" lists
  const listMatch = text.match(/(?:skills?|tech stack|technologies|tools|proficient in|experienced in)\s*[:\-]?\s*([^\n.]+)/i);
  if (listMatch) {
    const parts = listMatch[1]
      .split(/[,;/•|]+|\band\b/i)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2 && s.length <= 36 && !/^(my|the|with|using|are|is)$/i.test(s));
    for (const p of parts) {
      if (!found.some((f) => f.toLowerCase() === p.toLowerCase())) {
        found.push(p.replace(/^\w/, (c) => c.toUpperCase()));
      }
    }
  }
  return Array.from(new Set(found)).slice(0, 16);
}

function detectNextGap(doc: ResumeDocument): InterviewPhase {
  const name = stripHtmlClean(doc.header.fullName);
  const isDefaultName = !name || /alex\s+rivera|your\s+name|jane\s+doe/i.test(name);
  if (isDefaultName) return 'basics';
  if (!doc.targetJobTitle && !stripHtmlClean(doc.header.title)) return 'target';
  const exps = doc.sections.experience || [];
  if (exps.length === 0) return 'experience';
  const edus = doc.sections.education || [];
  if (edus.length === 0) return 'education';
  const skills = doc.sections.skills || [];
  if (skills.length < 3) return 'skills';
  if (!stripHtmlClean(doc.header.summary)) return 'summary';
  return 'refine';
}

function generateAutoSummary(doc: ResumeDocument, goalHint?: string): string {
  const role = doc.targetJobTitle || stripHtmlClean(doc.header.title) || 'Results-driven Professional';
  const topSkills = (doc.sections.skills || [])
    .slice(0, 4)
    .map((s) => stripHtmlClean(s.title))
    .filter(Boolean);
  const expCount = (doc.sections.experience || []).length;
  const skillClause =
    topSkills.length > 0 ? ` specializing in ${topSkills.join(', ')}` : '';
  const scopeClause =
    expCount >= 2
      ? ' Proven track record of delivering high-impact initiatives across cross-functional teams.'
      : ' Focused on shipping clean, measurable work and solving high-value customer problems.';
  const goalClause = goalHint ? ` ${goalHint.trim().replace(/\.$/, '')}.` : '';
  return `${role}${skillClause}.${scopeClause}${goalClause}`.trim();
}

export function runLocalAssistantTurn(
  doc: ResumeDocument,
  userMessage: string,
  currentPhase: InterviewPhase
): AssistantTurn {
  const msg = userMessage.trim();
  const lower = msg.toLowerCase();
  const ops: ResumeOp[] = [];
  const notes: string[] = [];

  // 1. Handle explicit quick-start intents
  if (/^start from scratch$/i.test(msg)) {
    return {
      reply:
        "Let's build your resume step by step! First, what is your **full name**, **location** (city/state), and **target job title**? (Feel free to include your email or LinkedIn too.)",
      ops: [],
      followUps: ['What role or industry are you aiming for next?'],
      chips: [
        'Alex Chen, Seattle WA, Senior Frontend Engineer',
        'Maya Patel, Austin TX, Product Manager',
        "I'm a recent CS graduate",
      ],
      phase: 'basics',
      source: 'local',
      providerLabel: 'Local Assistant (Offline · $0)',
    };
  }

  if (/^improve what'?s here$/i.test(msg) || /review my resume|audit my resume|ats check/i.test(lower)) {
    const ats = analyzeResumeAts(doc);
    const topChecks = ats.checks.filter((c) => !c.passed).slice(0, 3);
    const summaryText =
      topChecks.length > 0
        ? topChecks.map((c) => `• **${c.label}**: ${c.detail}`).join('\n')
        : '• Your structure, contact fields, and section balance already look solid!';
    return {
      reply: `Your resume currently scores **${ats.score}/100** on ATS readiness.\n\nTop opportunities to strengthen it:\n${summaryText}\n\nTell me which area you want to revise, or ask me to rewrite your summary or recommend a template.`,
      ops: [],
      followUps: ['Would you like me to sharpen your professional summary or upgrade your experience bullets?'],
      chips: [
        'Rewrite my summary',
        'Strengthen my bullets',
        'Recommend a template',
        'Tailor to a job description',
      ],
      phase: 'refine',
      source: 'local',
      providerLabel: 'Local Assistant (Offline · $0)',
    };
  }

  if (/^tailor to a job/i.test(msg)) {
    return {
      reply:
        'Paste the **job description** (or the role title and key requirements) below. I will save it as your target role, analyze skill gaps, and align your summary and skills automatically.',
      ops: [],
      followUps: ['Paste the full JD or list the top 5 requirements.'],
      chips: ['Recommend a template', 'Rewrite my summary'],
      phase: 'target',
      source: 'local',
      providerLabel: 'Local Assistant (Offline · $0)',
    };
  }

  // 2. Template recommendation / switching requests
  const wantsTemplateRec =
    /recommend.*template|which template|best template|suggest.*template|change.*design|make it look more/i.test(
      lower
    );
  const explicitTemplate = TEMPLATES.find((t) =>
    new RegExp(`\\b(switch|use|try|apply|change)\\b.*\\b${t.id}\\b`, 'i').test(lower)
  );

  if (explicitTemplate) {
    ops.push({
      op: 'setTemplate',
      templateId: explicitTemplate.id,
      reason: `${explicitTemplate.name} (${explicitTemplate.category}) — ${explicitTemplate.description}`,
    });
    return {
      reply: `I staged a switch to the **${explicitTemplate.name}** template (${explicitTemplate.category}). Click **Apply** below to preview it live — you can undo anytime.`,
      ops,
      followUps: ['Want to adjust your summary or add another section after switching?'],
      chips: ['Recommend 3 templates', 'Rewrite my summary', 'Review my resume'],
      phase: 'template',
      source: 'local',
      providerLabel: 'Local Assistant (Offline · $0)',
    };
  }

  if (wantsTemplateRec) {
    const recs = recommendTemplatesForDoc(doc, msg);
    return {
      reply:
        'Based on your target role and content density, here are the **3 best-fit templates** from Fresume. Click any card below to preview it live on your canvas:',
      ops: [],
      templateRecommendations: recs,
      followUps: ['Want me to tailor your summary or bullets to match the template style?'],
      chips: ['Rewrite my summary', 'Strengthen my bullets', 'Review my resume'],
      phase: 'template',
      source: 'local',
      providerLabel: 'Local Assistant (Offline · $0)',
    };
  }

  // 3. Rewrite / strengthen summary or bullets on demand
  if (/rewrite.*summary|update.*summary|make.*summary.*(shorter|stronger|better|concise)/i.test(lower)) {
    const newSummary = generateAutoSummary(doc);
    ops.push({ op: 'setHeader', fields: { summary: newSummary } });
    return {
      reply:
        'I updated your **Professional Summary** to lead with your target role, core skills, and measurable impact positioning. Check the live canvas on the left!',
      ops,
      followUps: ['Would you like to include a specific career goal or metric in the summary?'],
      chips: ['Strengthen my bullets', 'Recommend a template', 'Add skills'],
      phase: 'refine',
      source: 'local',
      providerLabel: 'Local Assistant (Offline · $0)',
    };
  }

  if (/strengthen.*bullets|rewrite.*bullets|improve.*bullets/i.test(lower)) {
    const exps = doc.sections.experience || [];
    for (const entry of exps.slice(0, 2)) {
      if (entry.bullets && entry.bullets.length > 0) {
        const polished = entry.bullets.map((b) => polishBullet(stripHtmlClean(b)));
        ops.push({ op: 'setBullets', section: 'experience', id: entry.id, bullets: polished });
      }
    }
    if (ops.length > 0) {
      return {
        reply:
          'I tightened your recent experience bullets with stronger action verbs and cleaner phrasing. For even higher recruiter impact, reply with any real numbers (%, $, users, latency) and I will weave them in.',
        ops,
        followUps: ['What measurable results (revenue, speed, users, team size) can we add?'],
        chips: ['Rewrite my summary', 'Recommend a template', 'Review my resume'],
        phase: 'refine',
        source: 'local',
        providerLabel: 'Local Assistant (Offline · $0)',
      };
    }
  }

  // 4. Job description paste detection
  const looksLikeJd =
    msg.length >= 180 &&
    /responsibilities|qualifications|requirements|what you'?ll do|about the role|years of experience/i.test(
      lower
    );
  if (looksLikeJd) {
    const match = analyzeJobMatch(doc, msg);
    ops.push({
      op: 'setTarget',
      targetJobTitle: match.detectedJobTitle || doc.targetJobTitle,
      targetJobDescription: msg,
    });
    const missingTop = match.missingSkills.slice(0, 5);
    return {
      reply: `I saved that job description${match.detectedJobTitle ? ` for **${match.detectedJobTitle}**` : ''}. Your current match score is **${match.overallScore}%**.\n\n• **Matched skills:** ${match.matchedSkills.slice(0, 6).join(', ') || 'None yet'}\n• **Missing keywords to consider (only if you have them):** ${missingTop.join(', ') || 'Great coverage!'}\n\nTell me which of those skills you genuinely use and I'll add them and align your summary.`,
      ops,
      followUps: ['Which of the missing skills should I add to your resume?'],
      chips: [
        ...(missingTop.length > 0 ? [`Add skills: ${missingTop.slice(0, 3).join(', ')}`] : []),
        'Rewrite my summary',
        'Recommend a template',
      ].slice(0, 4),
      phase: 'refine',
      source: 'local',
      providerLabel: 'Local Assistant (Offline · $0)',
    };
  }

  // 5. General natural-language extraction (header, experience, education, skills, projects)
  const headerFields: Record<string, string> = {};

  const emailMatch = msg.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  if (emailMatch) headerFields.email = emailMatch[0];

  const phoneMatch = msg.match(/(?:\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/);
  if (phoneMatch) headerFields.phone = phoneMatch[0];

  const linkedinMatch = msg.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[A-Za-z0-9_-]+/i);
  if (linkedinMatch) headerFields.linkedin = linkedinMatch[0].replace(/^https?:\/\//i, '');

  const githubMatch = msg.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[A-Za-z0-9_-]+/i);
  if (githubMatch) headerFields.github = githubMatch[0].replace(/^https?:\/\//i, '');

  const nameMatch = msg.match(/(?:my name is|i am|i'm|name:)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z'-]+){1,2})/);
  if (nameMatch && !/student|graduate|engineer|manager|designer|developer|looking/i.test(nameMatch[1])) {
    headerFields.fullName = nameMatch[1].trim();
  } else if (currentPhase === 'basics') {
    const csvParts = msg.split(',').map((p) => p.trim()).filter(Boolean);
    if (csvParts.length >= 2 && /^[A-Z][a-z]+\s+[A-Z][a-z'-]+$/.test(csvParts[0])) {
      headerFields.fullName = csvParts[0];
      if (csvParts[1] && !csvParts[1].includes('@')) headerFields.location = csvParts[1];
      if (csvParts[2] && !csvParts[2].includes('@')) headerFields.title = csvParts[2];
    }
  }

  const locMatch = msg.match(/(?:based in|located in|live in|from)\s+([A-Z][A-Za-z\s]+(?:,\s*[A-Z]{2,})?)/);
  if (locMatch && !headerFields.location && !/university|college|school|institute/i.test(locMatch[1])) {
    headerFields.location = locMatch[1].trim().replace(/[.,]$/, '');
  }

  const targetMatch = msg.match(
    /(?:targeting|applying for|looking for|goal is|want to be|role:?|title:?)\s+(?:a\s+|an\s+)?([A-Za-z][A-Za-z0-9\s/&+-]{2,50}?)(?:\s+at\s+([A-Z][A-Za-z0-9\s&.-]{1,40}))?(?:[.,;\n]|$)/i
  );
  if (targetMatch) {
    const role = targetMatch[1].trim();
    const company = targetMatch[2]?.trim();
    if (!headerFields.title) headerFields.title = role;
    ops.push({ op: 'setTarget', targetJobTitle: role, targetCompany: company });
    notes.push(`target role **${role}**${company ? ` at **${company}**` : ''}`);
  }

  if (Object.keys(headerFields).length > 0) {
    ops.push({ op: 'setHeader', fields: headerFields });
    notes.push('header details');
  }

  // Experience extraction: "<Role> at <Company> ..."
  const expMatch = msg.match(
    /(?:worked as|currently|i'm a|i am a|role:?)?\s*([A-Z][A-Za-z0-9\s/&+-]{2,45}?)\s+(?:at|@)\s+([A-Z][A-Za-z0-9\s&.'-]{1,45}?)(?:\s*(?:\(|from|since|,|–|-|\b20\d{2}\b|\b19\d{2}\b)|[.\n]|$)/
  );
  if (expMatch && !/university|college|institute|school/i.test(expMatch[2])) {
    const roleTitle = expMatch[1].replace(/^(?:i\s+am|i'm|as|a|an)\s+/i, '').trim();
    const company = expMatch[2].trim().replace(/[.,]$/, '');
    const dates = extractDateRange(msg);

    // Turn remaining sentences into bullets if the user described accomplishments
    const sentences = msg
      .split(/[\n;]+|(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 22 && !s.toLowerCase().includes(company.toLowerCase()));
    const bullets = sentences.slice(0, 4).map(polishBullet);

    ops.push({
      op: 'upsertEntry',
      section: 'experience',
      match: { title: roleTitle, subtitle: company },
      fields: {
        title: roleTitle,
        subtitle: company,
        startDate: dates.startDate || '2023-01',
        endDate: dates.endDate || 'present',
      },
      bullets: bullets.length > 0 ? bullets : undefined,
    });
    if (!headerFields.title && !doc.targetJobTitle) {
      ops.push({ op: 'setHeader', fields: { title: roleTitle } });
    }
    notes.push(`experience **${roleTitle} at ${company}**`);
  }

  // Education extraction
  const eduMatch = msg.match(
    /\b(B\.?S\.?|B\.?A\.?|M\.?S\.?|M\.?A\.?|MBA|Ph\.?D\.?|Bachelor(?:'s)?|Master(?:'s)?|Associate(?:'s)?|Diploma)\s*(?:of|in)?\s*([A-Za-z\s&]+?)?\s*(?:from|at|,)\s*([A-Z][A-Za-z\s&.'-]{2,60}?)(?:\s*(?:\(|in|from|,|20\d{2}|19\d{2})|[.\n]|$)/i
  );
  if (eduMatch) {
    const degree = `${eduMatch[1].trim()}${eduMatch[2] ? ` in ${eduMatch[2].trim()}` : ''}`;
    const school = eduMatch[3].trim().replace(/[.,]$/, '');
    const dates = extractDateRange(msg);
    ops.push({
      op: 'upsertEntry',
      section: 'education',
      match: { subtitle: school },
      fields: {
        title: degree,
        subtitle: school,
        startDate: dates.startDate || '2018-09',
        endDate: dates.endDate || '2022-05',
      },
    });
    notes.push(`education **${degree}** at **${school}**`);
  }

  // Skills extraction
  const skills = extractSkills(msg);
  if (skills.length > 0) {
    ops.push({
      op: 'setSkills',
      section: 'skills',
      items: skills.map((title) => ({ title, level: 4 })),
      mode: 'merge',
    });
    notes.push(`${skills.length} skill${skills.length === 1 ? '' : 's'}`);
  }

  // Project extraction
  const projectMatch = msg.match(/(?:built|created|project:?)\s+([A-Z][A-Za-z0-9\s-]{2,40})\s*(?:—|-|:|,)\s*(.{15,240})/i);
  if (projectMatch && !expMatch) {
    ops.push({
      op: 'upsertEntry',
      section: 'projects',
      match: { title: projectMatch[1].trim() },
      fields: {
        title: projectMatch[1].trim(),
        subtitle: 'Featured Project',
        startDate: '2025-01',
        endDate: 'present',
      },
      bullets: [polishBullet(projectMatch[2])],
    });
    notes.push(`project **${projectMatch[1].trim()}**`);
  }

  // If user replied with accomplishment text while in experience phase (no "at Company" pattern)
  if (ops.length === 0 && currentPhase === 'experience' && msg.length >= 20) {
    const firstExp = (doc.sections.experience || [])[0];
    if (firstExp) {
      const bullets = msg
        .split(/[\n;]+|(?<=[.!?])\s+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 12)
        .slice(0, 4)
        .map(polishBullet);
      if (bullets.length > 0) {
        ops.push({ op: 'addBullets', section: 'experience', id: firstExp.id, bullets });
        notes.push(`${bullets.length} bullet${bullets.length === 1 ? '' : 's'} to **${stripHtmlClean(firstExp.title)}**`);
      }
    }
  }

  // Determine next logical interview phase & follow-up
  const nextGap = detectNextGap(doc);
  let nextPhase: InterviewPhase = nextGap;
  let followUp = 'Tell me what else you would like to add or refine.';
  let chips: string[] = ['Rewrite my summary', 'Recommend a template', 'Review my resume'];

  if (nextGap === 'basics' && !headerFields.fullName) {
    followUp = 'What is your full name, city/state, and email so I can complete your header?';
    chips = ['Alex Chen, Seattle WA, Senior Frontend Engineer', 'Skip to experience'];
  } else if (nextGap === 'experience' || (expMatch && notes.length > 0)) {
    nextPhase = 'experience';
    followUp = expMatch
      ? 'What were 2–3 measurable accomplishments or key projects in that role? (Numbers like % growth, latency, or team size work great!)'
      : 'Tell me about your most recent role — title, company, dates, and what you achieved.';
    chips = [
      'Led a team of 5 and cut load time by 40%',
      'Add my education next',
      'Recommend a template',
    ];
  } else if (nextGap === 'education') {
    nextPhase = 'education';
    followUp = 'What is your highest degree, school name, and graduation year?';
    chips = ['B.S. in Computer Science from University of Washington, 2018-2022', 'Skip education'];
  } else if (nextGap === 'skills') {
    nextPhase = 'skills';
    followUp = 'List your top 6–10 technical or domain skills (comma-separated is fine).';
    chips = ['Skills: TypeScript, React, Node.js, PostgreSQL, AWS, Docker', 'Recommend a template'];
  } else {
    nextPhase = 'refine';
    followUp =
      'Want me to generate a fresh summary, recommend the best template for your profile, or tailor this resume to a specific job description?';
    chips = ['Rewrite my summary', 'Recommend a template', 'Strengthen my bullets', 'Tailor to a job'];
  }

  if (ops.length > 0) {
    return {
      reply: `Got it — I updated your resume live with ${notes.join(', ')}.\n\n${followUp}`,
      ops,
      followUps: [followUp],
      chips: chips.slice(0, 4),
      phase: nextPhase,
      source: 'local',
      providerLabel: 'Local Assistant (Offline · $0)',
    };
  }

  // Graceful conversational fallback when message didn't match structured patterns
  return {
    reply: `I heard you! To apply that directly to your resume, you can tell me things like:\n• *"Senior Product Manager at Stripe from 2022 to Present. Launched checkout flow increasing conversion by 18%."*\n• *"Skills: Python, SQL, Tableau, Product Strategy"*\n• *"B.S. in Computer Science from UT Austin, 2017–2021"*\n• *"Recommend a template"* or *"Rewrite my summary"*\n\nFor deeper free-form conversation, you can also connect your own Claude, OpenAI, Gemini, or local Ollama key via the **AI Settings** icon above.`,
    ops: [],
    followUps: [followUp],
    chips: chips.slice(0, 4),
    phase: nextPhase,
    source: 'local',
    providerLabel: 'Local Assistant (Offline · $0)',
  };
}
