import { ResumeOp } from '../../types/assistant';

/**
 * Checks what a model wrote against what the person actually said. Employers, schools,
 * contact details, dates, degrees and numbers that appear nowhere in the source text are
 * removed (or become "[X]"), so a made-up fact can never reach the resume.
 */

const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60,
  seventy: 70, eighty: 80, ninety: 90, hundred: 100, thousand: 1000, million: 1000000,
  dozen: 12, half: 50, double: 2, doubled: 2, triple: 3, tripled: 3,
};

const MULTIPLIERS: Record<string, number> = {
  k: 1e3, thousand: 1e3, m: 1e6, million: 1e6, b: 1e9, billion: 1e9,
};

// Numbers glued to a preceding letter ("B2B", "HTML5") are part of a name, not a metric.
const NUMBER_RE = /(?<![\p{L}\d.,])(\d[\d,]*(?:\.\d+)?)(?:\s?(k|m|b|thousand|million|billion)\b)?/giu;

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

const DEGREES: Array<[RegExp, RegExp]> = [
  [/\b(?:bachelor(?:'?s)?|b\.?\s?sc?\.?|b\.?a\.?|b\.?eng\.?)(?=\W|$)/iu, /\b(?:bachelor|undergrad|degree|b\.?\s?sc?\b|b\.?a\b|b\.?eng\b)/iu],
  [/\b(?:master(?:'?s)?|m\.?\s?sc?\.?|m\.?a\.?|mba)(?=\W|$)/iu, /\b(?:master|mba|m\.?\s?sc?\b|m\.?a\b|postgrad)/iu],
  [/\b(?:ph\.?\s?d\.?|doctorate|doctor of)(?=\W|$)/iu, /\b(?:ph\.?\s?d|doctor)/iu],
  [/\bassociate(?:'?s)?(?: degree)?(?=\W|$)/iu, /\bassociate/iu],
];

function variants(numeral: string, suffix?: string): number[] {
  const n = Number(numeral.replace(/,/g, ''));
  if (!Number.isFinite(n)) return [];
  return suffix ? [n, n * MULTIPLIERS[suffix.toLowerCase()]] : [n];
}

export class Source {
  readonly text: string;
  private readonly numbers = new Set<number>();
  private readonly words: Set<string>;
  private readonly years: Set<string>;
  private stems?: string[];

  constructor(text: string, now = new Date()) {
    this.text = text.toLowerCase();
    for (const m of text.matchAll(NUMBER_RE)) {
      for (const n of variants(m[1], m[2])) this.numbers.add(n);
    }
    this.words = new Set(this.text.match(/[\p{L}\d]+/gu) ?? []);
    for (const w of this.words) {
      if (Object.hasOwn(NUMBER_WORDS, w)) this.numbers.add(NUMBER_WORDS[w]);
    }

    // Years they wrote, plus years that follow directly from "last year" or "3 years ago".
    this.years = new Set(text.match(/(?:19|20)\d{2}/g) ?? []);
    for (const m of text.matchAll(/['’](\d{2})\b/g)) {
      this.years.add(`${Number(m[1]) > 50 ? 19 : 20}${m[1]}`);
    }
    const year = now.getFullYear();
    if (/\blast year\b/.test(this.text)) this.years.add(String(year - 1));
    if (/\b(?:this|earlier this) year\b/.test(this.text)) this.years.add(String(year));
    for (const m of this.text.matchAll(/\b(\w+) years? ago\b/g)) {
      const n = /^\d+$/.test(m[1]) ? Number(m[1]) : m[1] === 'a' ? 1 : NUMBER_WORDS[m[1]];
      if (n) this.years.add(String(year - n));
    }
  }

  /** True when a name shares a real word, or its initials, with what the person said. */
  mentions(name: string): boolean {
    const words = name.match(/[\p{L}\d]+/gu) ?? [];
    if (words.length === 0) return true;
    const minor = /^(?:the|of|and|at|for|in|a|an|inc|ltd|llc|co|corp|company|group|university|college|school|institute)$/i;
    const major = words.filter((w) => !minor.test(w));
    if ((major.length ? major : words).some((w) => this.words.has(w.toLowerCase()))) return true;
    const initials = words.filter((w) => !/^(?:the|of|and|at|for|in|a|an)$/i.test(w)).map((w) => w[0]).join('');
    return initials.length >= 2 && this.words.has(initials.toLowerCase());
  }

  /** Keeps the parts of "Leeds, UK" they said. A state code stays when the state follows the city. */
  place(value: string): string | undefined {
    const parts = value.split(',').map((p) => p.trim()).filter(Boolean);
    const kept = parts.filter((part, i) => {
      if (this.mentions(part)) return true;
      const city = i > 0 ? parts[i - 1].toLowerCase().replace(/[^\p{L}\s]/gu, '') : '';
      return /^[A-Z]{2}$/.test(part) && new RegExp(`\\b${city},?\\s+${part[0].toLowerCase()}`).test(this.text);
    });
    return kept.join(', ') || undefined;
  }

  contact(value: string): boolean {
    const digits = value.replace(/\D/g, '');
    if (/^[\d\s()+.-]+$/.test(value)) {
      return digits.length >= 6 && this.text.replace(/\D/g, '').includes(digits.slice(-7));
    }
    const core = value.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, '');
    return this.text.includes(core);
  }

  date(value: string): string | undefined {
    if (/^(?:present|current|now)$/i.test(value)) return 'present';
    const m = value.match(/((?:19|20)\d{2})(?:-(\d{2}))?/);
    if (!m || !this.years.has(m[1])) return undefined;
    const month = Number(m[2]);
    if (!(month >= 1 && month <= 12)) return m[1];
    const said =
      new RegExp(`\\b${MONTHS[month - 1]}`).test(this.text) ||
      new RegExp(`${m[1]}-0?${month}\\b|\\b0?${month}[/.-](?:\\d{1,2}[/.-])?(?:${m[1]}|${m[1].slice(2)})\\b`).test(this.text);
    return said ? `${m[1]}-${m[2]}` : m[1];
  }

  /** Replaces every number the person never gave with "[X]". */
  prose(value: string): string {
    return value.replace(NUMBER_RE, (whole, numeral: string, suffix?: string) =>
      variants(numeral, suffix).some((n) => this.numbers.has(n)) ? whole : '[X]'
    );
  }

  /** Share of a sentence's content words (0 to 1) that the person used, compared by word stem. */
  overlap(value: string): number {
    const stems = (value.toLowerCase().match(/[\p{L}\d]{4,}/gu) ?? []).map((w) => w.slice(0, 5));
    if (stems.length === 0) return 1;
    this.stems ??= [...new Set([...this.words].filter((w) => w.length >= 4).map((w) => w.slice(0, 5)))];
    // Either may be the shorter form: "wash" and "washed", "cook" and "cooking".
    const said = (s: string) => this.stems!.some((w) => w.startsWith(s) || s.startsWith(w));
    return stems.filter(said).length / stems.length;
  }

  /**
   * Removes filler bullets that share almost nothing with what the person said. Only applies when
   * most of the list does match, so a resume written in another language than the chat is kept.
   */
  bullets(list: string[]): string[] {
    const supported = list.filter((b) => this.overlap(b) >= 0.25);
    return (supported.length * 2 >= list.length ? supported : list).map((b) => this.prose(b));
  }

  degree(value: string): string {
    let out = value;
    for (const [claimed, evidence] of DEGREES) {
      if (claimed.test(out) && !evidence.test(this.text)) out = out.replace(claimed, '');
    }
    return out === value ? value : out.replace(/^\W*(?:degree\s+)?(?:of|in)?\s*/i, '').trim();
  }
}

interface Said {
  role: 'user' | 'assistant';
  content: string;
}

/**
 * True when they placed this job or school there: in the same sentence, in the one after it, or
 * in answer to a question about where it was. Otherwise their home town lands on every job.
 */
function saidWhere(place: string, employer: string, history: Said[]): boolean {
  return history.some((message, i) => {
    if (message.role !== 'user' || !new Source(message.content).mentions(place)) return false;
    const sentences = message.content.split(/[.!?;\n]+\s*/).map((s) => new Source(s));
    if (sentences.some((s, n) => s.mentions(place) && (s.mentions(employer) || sentences[n - 1]?.mentions(employer)))) {
      return true;
    }
    const before = history[i - 1];
    return (
      before?.role === 'assistant' &&
      before.content
        .split(/(?<=[.!?\n])\s*/)
        .some((q) => /\b(?:where|city|town|location|located|based|region)\b/i.test(q) && new Source(q).mentions(employer))
    );
  });
}

export function groundOps(
  ops: ResumeOp[],
  sourceText: string,
  { history, now = new Date() }: { history?: Said[]; now?: Date } = {}
): ResumeOp[] {
  const source = new Source(sourceText, now);
  const out: ResumeOp[] = [];

  for (const op of ops) {
    if (op.op === 'setHeader') {
      const fields = { ...op.fields };
      for (const key of ['email', 'phone', 'website', 'linkedin', 'github'] as const) {
        if (fields[key] && !source.contact(fields[key])) delete fields[key];
      }
      if (fields.fullName && !source.mentions(fields.fullName)) delete fields.fullName;
      if (fields.location) {
        const place = source.place(fields.location);
        if (place) fields.location = place;
        else delete fields.location;
      }
      if (fields.summary) fields.summary = source.prose(fields.summary);
      if (Object.keys(fields).length > 0) out.push({ ...op, fields });
    } else if (op.op === 'upsertEntry') {
      const fields = { ...op.fields };
      for (const key of ['startDate', 'endDate'] as const) {
        if (fields[key] === undefined) continue;
        const date = source.date(fields[key]);
        if (date) fields[key] = date;
        else delete fields[key];
      }
      if (fields.subtitle && !source.mentions(fields.subtitle)) delete fields.subtitle;
      if (fields.location) {
        const place = source.place(fields.location);
        const employer = fields.subtitle || fields.title;
        if (place && (!history || !employer || saidWhere(place, employer, history))) fields.location = place;
        else delete fields.location;
      }
      if (fields.url && !source.contact(fields.url)) delete fields.url;
      if (fields.description) fields.description = source.prose(fields.description);
      // "Stacking shelves" supports "Shelf stacker", but nothing supports a role they never hinted at.
      if (op.section === 'experience' && fields.title && !source.mentions(fields.title) && !source.overlap(fields.title)) {
        delete fields.title;
      }
      if (op.section === 'education' && fields.title) {
        fields.title = source.degree(fields.title);
        if (!fields.title) delete fields.title;
      }
      // A school, certificate or language they never mentioned is an invented entry.
      if (['languages', 'certificates'].includes(op.section) && fields.title && !source.mentions(fields.title)) {
        continue;
      }
      const bullets = op.bullets && source.bullets(op.bullets);
      if (Object.keys(fields).length > 0 || bullets?.length) out.push({ ...op, fields, bullets });
    } else if (op.op === 'setBullets' || op.op === 'addBullets') {
      out.push({ ...op, bullets: source.bullets(op.bullets) });
    } else if (op.op === 'editBullet') {
      out.push({ ...op, text: source.prose(op.text) });
    } else {
      out.push(op);
    }
  }
  return out;
}
