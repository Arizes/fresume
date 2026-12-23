import { SectionEntry } from '../types/resume';
import { cleanDomain } from './companyLink';

export interface Company {
  name: string;
  domain: string;
}

/** Longest company name that is looked up. */
export const COMPANY_QUERY_MAX = 80;

/**
 * A company name reduced to what identifies it, so "Acme, Inc." and "acme" are the same,
 * and so are "&" and "and".
 * Notes in brackets, such as "(via Agency)", are left out.
 */
export function companyKey(name: string | undefined): string {
  return companyWords(name).join('');
}

function companyWords(name: string | undefined): string[] {
  return (name ?? '')
    .normalize('NFKD')
    .replace(/\([^)]*\)/g, ' ')
    .toLowerCase()
    .replace(/[\u0300-\u036f'’.]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/^\s*the /, '')
    .replace(/ and (?=.)/g, ' ')
    .trim()
    .replace(/( (?:inc|incorporated|llc|ltd|limited|corp|corporation|co|company|plc|gmbh))+$/, '')
    .split(' ')
    .filter(Boolean);
}

/** Reads a lookup answer, keeping only entries with a name and a real public domain. */
export function readCompanies(data: unknown): Company[] {
  if (!Array.isArray(data)) return [];
  const out: Company[] = [];
  for (const item of data) {
    const { name, domain } = (item ?? {}) as Record<string, unknown>;
    if (typeof name !== 'string' || !name.trim() || typeof domain !== 'string') continue;
    const clean = cleanDomain(domain);
    if (clean && !out.some((c) => c.domain === clean)) out.push({ name: name.trim().slice(0, COMPANY_QUERY_MAX), domain: clean });
  }
  return out.slice(0, 5);
}

/** Large employers the lookup misses or gets wrong. */
const KNOWN: Company[] = [
  { name: 'Amazon Web Services', domain: 'aws.amazon.com' },
  { name: 'AWS', domain: 'aws.amazon.com' },
  { name: 'Bank of America', domain: 'bankofamerica.com' },
  { name: 'Dell Technologies', domain: 'dell.com' },
  { name: 'Ernst & Young', domain: 'ey.com' },
  { name: 'Ford Motor Company', domain: 'ford.com' },
  { name: 'GE', domain: 'ge.com' },
  { name: 'Hilton', domain: 'hilton.com' },
  { name: 'KPMG', domain: 'kpmg.us' },
  { name: 'Lockheed Martin', domain: 'lockheedmartin.com' },
  { name: 'U.S. Air Force', domain: 'airforce.com' },
  { name: 'U.S. Army', domain: 'army.mil' },
  { name: 'U.S. Marine Corps', domain: 'marines.com' },
  { name: 'U.S. Navy', domain: 'navy.com' },
  { name: 'United States Postal Service', domain: 'usps.com' },
  { name: 'University of Texas at Austin', domain: 'utexas.edu' },
  { name: 'USPS', domain: 'usps.com' },
  { name: 'Verizon', domain: 'verizon.com' },
  { name: 'Verizon Wireless', domain: 'verizon.com' },
];

/** Written in the company field, but not the name of a company. */
const NOT_A_COMPANY = /^(?:selfemployed|freelancer?|independentcontractor|contractor|consultant|confidential|various\w*|multiple\w*|familybusiness|personalprojects?|volunteer|unemployed|na|none)$/;
/** Endings used by companies in general. Country endings are mostly another company, or another branch. */
const USUAL_ENDING = /^[^.]+\.(?:com|org|net|io|co|ai|us|coop|edu|gov|mil)$/;
/** Endings only real schools and public bodies can get. */
const OFFICIAL_ENDING = /\.(?:edu|gov|mil)$/;

/**
 * The company to fill in without asking, or null when it isn't clear. Many small businesses share a
 * name, so the web address has to fit the name too: "Corner Bistro" is not whichever one comes first.
 */
export function clearMatch(name: string, companies: Company[]): Company | null {
  const key = companyKey(name);
  if (key.length < 2 || NOT_A_COMPANY.test(key)) return null;
  const known = KNOWN.find((c) => companyKey(c.name) === key);
  if (known) return known;
  const usual = companies.filter((c) => USUAL_ENDING.test(c.domain));
  const site = (c: Company) => companyKey(c.domain.split('.')[0].replace(/-/g, ''));
  const sameName = (c: Company) => companyKey(c.name) === key;

  // Short names are shared by many companies, so for those the name has to be the same as well.
  const own = usual.find((c) => site(c) === key && (sameName(c) || key.length >= 8));
  if (own) return own;
  const official = usual.find((c) => OFFICIAL_ENDING.test(c.domain) && sameName(c));
  if (official) return official;
  // Well-known companies often use only the start of their name: Costco Wholesale is costco.com.
  const words = companyWords(name);
  const starts = words.map((_, i) => words.slice(0, i + 1).join(''));
  const first = companies[0];
  return first && usual.includes(first) && sameName(first) && site(first).length >= 4 && starts.includes(site(first)) ? first : null;
}

/** True when the name was changed after a logo and link were found for it. */
export function isOutdated(entry: SectionEntry): boolean {
  return Boolean(entry.logoFor && (entry.url || entry.logoDataUrl) && companyKey(entry.logoFor) !== companyKey(entry.subtitle));
}

/** True when this entry names a company that has not been looked up, and has no link or logo yet. */
export function needsLookup(entry: SectionEntry): boolean {
  const key = companyKey(entry.subtitle);
  if (key.length < 2 || (entry.subtitle ?? '').length > COMPANY_QUERY_MAX) return false;
  if (isOutdated(entry)) return true;
  return !entry.url && !entry.logoDataUrl && companyKey(entry.logoFor) !== key;
}

/** The entry with a found link and logo. `ask` shows "Right company?" beside it in the editor. */
export function withCompany(entry: SectionEntry, company: Company, logoDataUrl: string | undefined, ask: boolean): SectionEntry {
  return { ...entry, url: `https://${company.domain}`, logoDataUrl, logoFor: entry.subtitle, logoAsk: ask || undefined };
}

/** The entry without link and logo. The name is remembered, so they are not filled in again. */
export function withoutCompany(entry: SectionEntry): SectionEntry {
  return { ...entry, url: undefined, logoDataUrl: undefined, logoFor: entry.subtitle, logoAsk: undefined };
}

const answers = new Map<string, Promise<Company[]>>();

/** Companies whose name fits, best first. Empty when the lookup is unavailable: it is only a help. */
export function searchCompanies(name: string): Promise<Company[]> {
  const query = name.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim().slice(0, COMPANY_QUERY_MAX);
  if (query.length < 2) return Promise.resolve([]);
  const id = query.toLowerCase();
  let answer = answers.get(id);
  if (!answer) {
    answer = fetch(`/api/company?q=${encodeURIComponent(query)}`)
      .then(async (res) => {
        if (!res.ok) throw new Error(`Company lookup failed: ${res.status}`);
        return readCompanies(await res.json());
      })
      .catch(() => {
        answers.delete(id);
        return [];
      });
    answers.set(id, answer);
  }
  const key = companyKey(query);
  const known = KNOWN.filter((c) => companyKey(c.name) === key || (key.length >= 4 && companyKey(c.name).startsWith(key)));
  return answer.then((found) => readCompanies([...known, ...found]));
}
