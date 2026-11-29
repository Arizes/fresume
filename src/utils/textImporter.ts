import { createId } from '../data/defaultDocument';
import { ResumeDocument, SectionEntry, SectionType } from '../types/resume';

/**
 * Turns plain resume text (pasted, or extracted from PDF/DOCX) into a fresh,
 * fully populated document. Layout/template/theme settings are kept from
 * `baseDoc`; every piece of content is replaced so no sample data survives.
 */

type Bucket =
  | 'contact'
  | 'summary'
  | 'experience'
  | 'education'
  | 'skills'
  | 'technical-skills'
  | 'soft-skills'
  | 'projects'
  | 'achievements'
  | 'awards'
  | 'certificates'
  | 'languages'
  | 'interests'
  | 'volunteer'
  | 'organizations'
  | 'publications'
  | 'references'
  | 'conferences'
  | 'teaching'
  | 'freelance';

const HEADINGS: Array<[Bucket, string[]]> = [
  ['contact', ['contact', 'contacts', 'contact me', 'contact info', 'contact information', 'contact details', 'personal details', 'personal information', 'personal info', 'details', 'get in touch']],
  ['summary', ['summary', 'professional summary', 'career summary', 'executive summary', 'profile', 'professional profile', 'about', 'about me', 'objective', 'career objective', 'overview', 'introduction']],
  ['experience', ['experience', 'work experience', 'professional experience', 'relevant experience', 'employment', 'employment history', 'work history', 'career history', 'professional background', 'experience highlights', 'internships', 'internship experience']],
  ['education', ['education', 'education and training', 'education & training', 'academic background', 'academics', 'academic history', 'training']],
  ['technical-skills', ['technical skills', 'technical proficiencies', 'technologies', 'tools', 'tools and technologies', 'tools & technologies', 'tech stack', 'software', 'computer skills']],
  ['soft-skills', ['soft skills', 'interpersonal skills']],
  ['skills', ['skills', 'key skills', 'core skills', 'core competencies', 'competencies', 'areas of expertise', 'expertise', 'skills and abilities', 'skills & abilities', 'qualifications', 'skill highlights', 'strengths']],
  ['projects', ['projects', 'selected projects', 'key projects', 'personal projects', 'academic projects', 'portfolio']],
  ['achievements', ['achievements', 'key achievements', 'accomplishments', 'highlights']],
  ['awards', ['awards', 'honors', 'honours', 'awards and honors', 'awards & honors', 'honors and awards', 'honors & awards', 'recognition']],
  ['certificates', ['certifications', 'certificates', 'certification', 'licenses', 'licenses and certifications', 'licenses & certifications', 'certifications and licenses', 'certifications & licenses', 'credentials', 'courses and certifications']],
  ['languages', ['languages', 'language skills', 'spoken languages']],
  ['interests', ['interests', 'hobbies', 'hobbies and interests', 'hobbies & interests', 'personal interests', 'activities']],
  ['volunteer', ['volunteer', 'volunteering', 'volunteer experience', 'volunteer work', 'community involvement', 'community service']],
  ['organizations', ['organizations', 'affiliations', 'memberships', 'professional affiliations', 'professional memberships', 'leadership', 'leadership experience', 'leadership and activities', 'extracurricular activities', 'extracurriculars']],
  ['publications', ['publications', 'research', 'research experience', 'papers']],
  ['references', ['references', 'referees']],
  ['conferences', ['conferences', 'courses', 'coursework', 'relevant coursework', 'professional development', 'continuing education']],
  ['teaching', ['teaching', 'teaching experience']],
  ['freelance', ['freelance', 'freelance experience', 'freelance work', 'consulting']],
];

const HEADING_LOOKUP = new Map<string, Bucket>();
for (const [bucket, names] of HEADINGS) for (const n of names) HEADING_LOOKUP.set(n, bucket);

const TIMELINE: Bucket[] = ['experience', 'education', 'projects', 'volunteer', 'organizations', 'teaching', 'freelance'];
const LEFT_ORDER: SectionType[] = ['experience', 'freelance', 'projects', 'education', 'teaching', 'volunteer', 'organizations', 'publications'];
const RIGHT_ORDER: SectionType[] = ['skills', 'technical-skills', 'soft-skills', 'certificates', 'awards', 'achievements', 'conferences', 'languages', 'interests', 'references'];

const BULLET_RE = /^[•\-*▪●◦‣⁃○■□➢➤►▶✓✔·–—]\s*/;
const MONTHS: Record<string, string> = {
  jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
  jul: '07', aug: '08', sep: '09', sept: '09', oct: '10', nov: '11', dec: '12',
};
const MONTH_WORD = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?';
const SEASON = '(?:spring|summer|fall|autumn|winter)';
const DATE_TOKEN = `(?:${MONTH_WORD}\\s*,?\\s*\\d{4}|${SEASON}\\s+\\d{4}|\\d{1,2}\\s*[/.-]\\s*\\d{4}|\\d{4}\\s*[/.-]\\s*\\d{1,2}|\\d{4})`;
const PRESENT = '(?:present|current|now|today|ongoing)';
const RANGE_RE = new RegExp(`(${DATE_TOKEN})\\s*(?:-|–|—|to|until|through|~)\\s*(${DATE_TOKEN}|${PRESENT})`, 'i');
const SINGLE_DATE_RE = new RegExp(`(?:^|[\\s(|,])(${DATE_TOKEN}|expected\\s+${DATE_TOKEN})(?=$|[\\s)|,.])`, 'i');
const LOCATION_RE = /^(?:remote|hybrid|on-?site|[A-Z][a-zA-Z.'-]+(?: [A-Z][a-zA-Z.'-]+){0,2},\s*(?:[A-Z]{2,3}|[A-Z][a-z]+(?: [A-Z][a-z]+)?)(?:,\s*(?:USA|US|U\.S\.A?\.?|United States|Canada|UK|United Kingdom))?)(?:\s*\((?:remote|hybrid|on-?site)\))?$/;
const DEGREE_RE = /bachelor|master|b\.?s\.?\b|b\.?a\.?\b|m\.?s\.?\b|m\.?b\.?a|ph\.?d|associate|diploma|degree|ged\b/i;

function normalizeHeading(line: string): string {
  return line
    .toLowerCase()
    .replace(/&/g, ' & ')
    .replace(/[^a-z& ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** True when the line is a resume section heading (used by the PDF layout pass). */
export function isSectionHeading(line: string): boolean {
  return detectHeading(line) !== null;
}

/** Per-entry list captions such as "Accomplishments / Tasks" or "Key Achievements:". */
const LIST_WORD = '(?:key\\s+)?(?:accomplishments?|achievements?|responsibilities|duties|tasks|highlights|contributions|key results|results|impact|relevant coursework|coursework|courses)';
const LIST_LABEL_RE = new RegExp(`^${LIST_WORD}(?:\\s*(?:/|&|,|and)\\s*${LIST_WORD})*\\s*:?$`, 'i');

function detectHeading(line: string): Bucket | null {
  if (line.length > 48 || BULLET_RE.test(line)) return null;
  const norm = normalizeHeading(line.replace(/[:|]+\s*$/, ''));
  if (!norm || norm.split(' ').length > 6) return null;
  return HEADING_LOOKUP.get(norm) ?? HEADING_LOOKUP.get(norm.replace(/ & /g, ' and ')) ?? null;
}

function toYearMonth(raw: string): string {
  const s = raw.toLowerCase().replace(/expected\s+/, '').trim();
  if (new RegExp(`^${PRESENT}$`).test(s)) return 'present';
  let m = s.match(new RegExp(`^(${MONTH_WORD})\\s*,?\\s*(\\d{4})$`));
  if (m) {
    const key = m[1].replace('.', '').slice(0, m[1].startsWith('sept') ? 4 : 3);
    return `${m[2]}-${MONTHS[key] ?? MONTHS[key.slice(0, 3)] ?? '01'}`;
  }
  m = s.match(new RegExp(`^(${SEASON})\\s+(\\d{4})$`));
  if (m) {
    const month = { spring: '03', summer: '06', fall: '09', autumn: '09', winter: '12' }[m[1]] ?? '01';
    return `${m[2]}-${month}`;
  }
  m = s.match(/^(\d{1,2})\s*[/.-]\s*(\d{4})$/);
  if (m) return `${m[2]}-${m[1].padStart(2, '0')}`;
  m = s.match(/^(\d{4})\s*[/.-]\s*(\d{1,2})$/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}`;
  m = s.match(/^(\d{4})$/);
  if (m) return m[1];
  return '';
}

/** Pulls a date or date range out of a line; returns the line without it. */
function takeDates(line: string): { rest: string; start?: string; end?: string } {
  const range = line.match(RANGE_RE);
  if (range) {
    return {
      rest: cleanup(line.replace(range[0], ' ')),
      start: toYearMonth(range[1]),
      end: toYearMonth(range[2]),
    };
  }
  const single = line.match(SINGLE_DATE_RE);
  if (single) {
    const year = Number(single[1].match(/\d{4}/)?.[0]);
    if (year >= 1950 && year <= 2100) {
      return { rest: cleanup(line.replace(single[1], ' ')), end: toYearMonth(single[1]) };
    }
  }
  return { rest: line };
}

function cleanup(s: string): string {
  return s
    .replace(/\(\s*\)/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s|,–—•·-]+|[\s|,–—•·-]+$/g, '')
    .trim();
}

function splitParts(line: string, splitAllCommas = false): string[] {
  if (splitAllCommas) {
    return line.split(/\s+\|\s+|\s+[–—]\s+|\s+-\s+|\t+|\s{3,}|,\s+/).map(cleanup).filter(Boolean);
  }
  return line
    .split(/\s+\|\s+|\s+[–—]\s+|\s+-\s+|\s+·\s+|\t+|\s{3,}|,\s+(?=[A-Z][a-z]+(?:\s|$))(?![A-Z]{2}\b)|\s+at\s+/)
    .map(cleanup)
    .filter(Boolean);
}

function isLocation(s: string): boolean {
  const t = s.trim();
  return LOCATION_RE.test(t) && !DEGREE_RE.test(t);
}

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE_RE = /(?:\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/;
const URL_RE = /(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|net|org|io|dev|me|co|app|ai|xyz|info|site|tech|us|ca|uk)(?:\/[^\s|,]*)?/gi;

function isContactLine(line: string): boolean {
  return EMAIL_RE.test(line) || PHONE_RE.test(line) || /linkedin\.com|github\.com/i.test(line);
}

const LANGUAGE_LEVELS: Array<[RegExp, number, string]> = [
  [/native|mother tongue|bilingual/i, 5, 'Native or Bilingual Proficiency'],
  [/fluent|full professional|advanced|c2|c1/i, 5, 'Full Professional Proficiency'],
  [/professional|upper|b2/i, 4, 'Professional Working Proficiency'],
  [/intermediate|conversational|b1|limited working/i, 3, 'Limited Working Proficiency'],
  [/basic|beginner|elementary|a1|a2/i, 2, 'Elementary Proficiency'],
];

function splitList(lines: string[]): string[] {
  return lines
    .flatMap((l) => {
      const body = l.replace(BULLET_RE, '');
      // "Languages: Python, Go" → keep the items, drop the category label
      const withoutLabel = /^[^,:]{2,30}:\s+\S/.test(body) ? body.replace(/^[^:]+:\s*/, '') : body;
      return withoutLabel.split(/\s*[,;•|·▪●]\s*|\s{2,}|\t/);
    })
    .map((s) => cleanup(s.replace(/^and\s+/i, '')))
    .filter((s) => s.length > 1 && s.length <= 70);
}

function dedupe(items: string[]): string[] {
  const seen = new Set<string>();
  return items.filter((s) => {
    const k = s.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function parseTimeline(lines: string[], bucket: Bucket): SectionEntry[] {
  const entries: SectionEntry[] = [];
  let cur: SectionEntry | null = null;
  let headerLines = 0; // non-bullet lines consumed by the current entry header

  const start = (title: string) => {
    cur = { id: createId(), title, subtitle: '', bullets: [] };
    entries.push(cur);
    headerLines = 1;
  };

  for (const raw of lines) {
    const isBullet = BULLET_RE.test(raw);
    const text = raw.replace(BULLET_RE, '').trim();
    if (!text) continue;
    const c = cur as SectionEntry | null;

    if (!isBullet && c && LIST_LABEL_RE.test(text)) {
      c.listLabel = text.replace(/:\s*$/, '');
      headerLines = 99; // anything after the caption is body text
      continue;
    }

    // Plain paragraph under a captioned entry → one bullet per paragraph.
    if (!isBullet && c && headerLines === 99 && (!c.bullets?.length || (text.length > 40 && !/^[a-z0-9(]/.test(text)))) {
      c.bullets!.push(text);
      continue;
    }

    if (isBullet) {
      if (!c) start(bucket === 'education' ? 'Degree' : 'Role');
      (cur as unknown as SectionEntry).bullets!.push(text);
      continue;
    }

    // Wrapped continuation of the previous bullet (PDFs break long lines).
    if (c && c.bullets && c.bullets.length && /^[a-z0-9(]/.test(text)) {
      c.bullets[c.bullets.length - 1] += ` ${text}`;
      continue;
    }

    const { rest, start: s, end: e } = takeDates(text);
    const parts = splitParts(rest, bucket === 'education');
    const location = parts.find(isLocation);
    const named = parts.filter((p) => p !== location);

    const entryHasBody = c && c.bullets && c.bullets.length > 0;
    const looksLikeSentence = rest.length > 90 || /[.;]$/.test(rest);

    // Long prose under an entry with no bullets yet → treat as a bullet/description.
    if (c && looksLikeSentence && !s) {
      c.bullets!.push(text);
      continue;
    }

    const canExtend =
      c && !entryHasBody && headerLines < 3 && (!c.subtitle || !c.startDate && !c.endDate || !c.location);

    if (canExtend && c) {
      let used = false;
      if (named[0] && !c.subtitle) {
        c.subtitle = location || s || e ? named.slice(0, 2).join(', ') : rest;
        used = true;
      }
      if (location && !c.location) {
        c.location = location;
        used = true;
      }
      if (s && !c.startDate) {
        c.startDate = s;
        used = true;
      }
      if (e && !c.endDate) {
        c.endDate = e;
        used = true;
      }
      if (used) {
        headerLines++;
        continue;
      }
      // Nothing to fill in: it is body text, not part of the entry header.
      if (text.length > 25) {
        c.bullets!.push(text);
        continue;
      }
    }

    if (!named.length && (s || e) && c) {
      if (!c.startDate && s) c.startDate = s;
      if (!c.endDate && e) c.endDate = e;
      continue;
    }

    // A new entry's first line: split only on strong separators, so
    // "Charge Nurse, Emergency Department" stays one job title.
    const titleParts =
      bucket === 'education'
        ? named
        : rest.split(/\s+\|\s+|\s+[–—]\s+|\s+-\s+|\t+|\s{3,}|\s+at\s+/).map(cleanup).filter((p) => p && p !== location);
    start(titleParts[0] || rest || text);
    const entry = cur as unknown as SectionEntry;
    if (titleParts[1]) entry.subtitle = titleParts.slice(1, 3).join(', ');
    if (location) entry.location = location;
    if (s) entry.startDate = s;
    if (e) entry.endDate = e;
  }

  for (const entry of entries) {
    // Education usually lists the school first; resume templates show degree as title.
    if (bucket === 'education' && entry.subtitle && /universit|college|school|institut|academy/i.test(entry.title) &&
        DEGREE_RE.test(entry.subtitle)) {
      [entry.title, entry.subtitle] = [entry.subtitle, entry.title];
    }
    // "Frontend Engineer, Figma" with no separate company line → split it.
    if (!entry.subtitle && bucket !== 'education' && /, /.test(entry.title)) {
      const i = entry.title.lastIndexOf(', ');
      const tail = entry.title.slice(i + 2);
      if (!isLocation(tail) && tail.split(' ').length <= 4) {
        entry.subtitle = tail;
        entry.title = entry.title.slice(0, i);
      }
    }
    if (!entry.location && entry.subtitle) {
      const loc = entry.subtitle.match(/,\s*([A-Z][a-zA-Z.' -]+,\s*[A-Z]{2})$/);
      if (loc) {
        entry.location = loc[1];
        entry.subtitle = entry.subtitle.slice(0, loc.index).trim();
      }
    }
    // A lone date (no range) is a graduation/completion date for education,
    // and a single point in time for everything else.
    if (!entry.startDate && entry.endDate && entry.endDate !== 'present' && bucket !== 'education') {
      entry.startDate = entry.endDate;
      entry.endDate = undefined;
    }
  }
  return entries.filter((e) => e.title || e.bullets?.length);
}

function parseSimple(lines: string[]): SectionEntry[] {
  const entries: SectionEntry[] = [];
  for (const raw of lines) {
    const isBullet = BULLET_RE.test(raw);
    const text = raw.replace(BULLET_RE, '').trim();
    if (!text) continue;
    const last = entries[entries.length - 1];
    if (last && !isBullet && /^[a-z(]/.test(text)) {
      last.description = last.description ? `${last.description} ${text}` : text;
      continue;
    }
    const { rest, start, end } = takeDates(text);
    const parts = splitParts(rest);
    const entry: SectionEntry = { id: createId(), title: parts[0] || rest || text };
    if (parts.length > 1) {
      const tail = parts.slice(1).join(', ');
      if (tail.length > 60) entry.description = tail;
      else entry.subtitle = tail;
    }
    if (start || end) entry.startDate = start || end;
    entries.push(entry);
  }
  return entries;
}

export function parseRawResumeText(rawText: string, baseDoc: ResumeDocument): ResumeDocument {
  const lines = rawText
    .replace(/ /g, ' ')
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  if (lines.length === 0) return baseDoc;

  // 1. Split into header + sections.
  const headerLines: string[] = [];
  const buckets = new Map<Bucket, string[]>();
  let current: Bucket | null = null;
  for (const line of lines) {
    let heading = detectHeading(line);
    // "Accomplishments:" / "Highlights" under a job is a list caption, not a new section
    // (section headings are usually set in capitals).
    if (
      heading &&
      current &&
      TIMELINE.includes(current) &&
      LIST_LABEL_RE.test(line) &&
      line !== line.toUpperCase()
    ) {
      heading = null;
    }
    if (heading) {
      current = heading;
      if (!buckets.has(heading)) buckets.set(heading, []);
      continue;
    }
    // "Skills: Python, SQL" on one line
    const inline = line.match(/^([A-Za-z &]{3,30}):\s+(.+)$/);
    const inSkillList = current === 'skills' || current === 'technical-skills' || current === 'soft-skills';
    if (inline && !inSkillList) {
      const h = detectHeading(inline[1]);
      if (h && h !== 'summary' && !TIMELINE.includes(h)) {
        if (!buckets.has(h)) buckets.set(h, []);
        buckets.get(h)!.push(inline[2]);
        continue;
      }
    }
    if (current && current !== 'contact') buckets.get(current)!.push(line);
    else headerLines.push(line);
  }

  // 2. Header / contact details (search the header block first, then the whole text).
  const headerText = headerLines.join('\n');
  const findIn = (re: RegExp) => headerText.match(re)?.[0] ?? rawText.match(re)?.[0] ?? '';
  const email = findIn(EMAIL_RE);
  const phone = findIn(PHONE_RE).trim();
  const linkedin = findIn(/(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/[^\s|,)]+/i).replace(/^https?:\/\/(www\.)?/i, '');
  const github = findIn(/(?:https?:\/\/)?(?:www\.)?github\.com\/[^\s|,)]+/i).replace(/^https?:\/\/(www\.)?/i, '');
  const website =
    (headerText.match(URL_RE) || [])
      .map((u) => u.replace(/^https?:\/\/(www\.)?/i, ''))
      .find((u) => !/linkedin|github|@/i.test(u) && !email.endsWith(u)) || '';

  let fullName = '';
  let title = '';
  let location = '';
  const summaryFromHeader: string[] = [];
  for (const line of headerLines) {
    const pieces = line.split(/\s*[|•·]\s*|\s{2,}/).map(cleanup).filter(Boolean);
    for (const piece of pieces) {
      if (EMAIL_RE.test(piece) || PHONE_RE.test(piece) || URL_RE.test(piece)) {
        URL_RE.lastIndex = 0;
        continue;
      }
      URL_RE.lastIndex = 0;
      if (!location && isLocation(piece) && !/^(remote|hybrid)$/i.test(piece)) {
        location = piece;
        continue;
      }
      if (!fullName && piece.length <= 40 && /^[\p{L}'’.\- ]+$/u.test(piece) && piece.split(' ').length <= 5) {
        fullName = piece;
        continue;
      }
      if (fullName && !title && piece.length <= 80 && !/[.!?]$/.test(piece)) {
        title = piece;
        continue;
      }
      if (piece.length > 40 || (fullName && title && /[a-z]{2}/i.test(piece))) summaryFromHeader.push(piece);
    }
  }
  if (!fullName && lines[0] && !isContactLine(lines[0]) && lines[0].length <= 40) fullName = lines[0];
  const unshout = (t: string) =>
    t === t.toUpperCase() && /[A-Z]{3}/.test(t)
      ? t.toLowerCase().replace(/(^|[\s'’.-])(\p{L})/gu, (_, sep, ch) => sep + ch.toUpperCase())
      : t;
  fullName = unshout(fullName);
  title = unshout(title);

  const summary = (buckets.get('summary') || summaryFromHeader)
    .map((l) => l.replace(BULLET_RE, ''))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();

  // 3. Sections.
  const sections: ResumeDocument['sections'] = {};
  for (const [bucket, bLines] of buckets) {
    if (bucket === 'summary' || bucket === 'contact' || bLines.length === 0) continue;
    let entries: SectionEntry[] = [];
    if (TIMELINE.includes(bucket)) {
      entries = parseTimeline(bLines, bucket);
    } else if (bucket === 'skills' || bucket === 'technical-skills' || bucket === 'soft-skills') {
      entries = dedupe(splitList(bLines)).slice(0, 40).map((s) => ({ id: createId(), title: s, level: 4 }));
    } else if (bucket === 'interests') {
      entries = dedupe(splitList(bLines)).slice(0, 16).map((s) => ({ id: createId(), title: s }));
    } else if (bucket === 'languages') {
      entries = dedupe(splitList(bLines.map((l) => l.replace(/\s*[–—-]\s*/g, ' (').replace(/\(([^)]*)$/, '($1)'))))
        .slice(0, 10)
        .map((item) => {
          const m = item.match(/^([^(:]+?)\s*[(:]\s*([^)]*)\)?$/);
          const name = cleanup(m ? m[1] : item);
          const note = m ? m[2] : '';
          const lvl = LANGUAGE_LEVELS.find(([re]) => re.test(note));
          return {
            id: createId(),
            title: name,
            level: lvl ? lvl[1] : 4,
            proficiency: lvl ? lvl[2] : note || 'Professional Working Proficiency',
          };
        });
    } else if (bucket === 'references') {
      entries = /available upon request/i.test(bLines.join(' ')) ? [] : parseSimple(bLines);
    } else {
      entries = parseSimple(bLines);
    }
    if (entries.length) sections[bucket] = entries;
  }

  // Merge skill variants into the main Skills section when only one list exists.
  if (!sections.skills && sections['technical-skills'] && !sections['soft-skills']) {
    sections.skills = sections['technical-skills'];
    delete sections['technical-skills'];
  }

  const present = new Set(Object.keys(sections) as SectionType[]);
  const leftSections = LEFT_ORDER.filter((s) => present.has(s));
  const rightSections = RIGHT_ORDER.filter((s) => present.has(s));

  const next: ResumeDocument = structuredClone(baseDoc);
  const now = new Date().toISOString();
  next.updatedAt = now;
  next.createdAt = now;
  next.title = fullName ? `${fullName} — Resume` : 'Imported Resume';
  next.header = {
    fullName,
    title,
    summary,
    email,
    phone,
    location,
    website,
    linkedin,
    github,
  };
  next.sections = sections;
  next.customSections = [];
  next.sectionTitles = {};
  next.layout = {
    ...next.layout,
    showPhoto: false,
    showSummary: Boolean(summary),
    showTitle: Boolean(title),
    // If the template is single-column the canvas still reads both lists in order.
    leftSections: leftSections.length ? leftSections : ['experience', 'education'],
    rightSections,
  };
  return next;
}
