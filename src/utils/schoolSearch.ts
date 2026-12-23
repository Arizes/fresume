import { Company, clearMatch, searchCompanies } from './companySearch';

interface School extends Company {
  words: string[];
  key: string;
  us: boolean;
}

/**
 * Names people use that the list lacks, only has with a campus, or has with an old address. Used instead of its entry.
 * A third part is the full name to suggest: employers' systems know schools by that, not by a nickname.
 */
const EXTRA = [
  'Caltech\tcaltech.edu\tCalifornia Institute of Technology',
  'Dallas Baptist University\tdbu.edu',
  'DeVry University\tdevry.edu',
  'East Texas A&M University\tetamu.edu',
  'Embry-Riddle Aeronautical University\terau.edu',
  'Full Sail University\tfullsail.edu',
  'Georgia Tech\tgatech.edu\tGeorgia Institute of Technology',
  'Indiana University\tiu.edu',
  'Johns Hopkins University\tjhu.edu',
  'Lone Star College\tlonestar.edu',
  'Louisiana State University\tlsu.edu',
  'Miami University\tmiamioh.edu',
  'Northeastern University\tnortheastern.edu',
  'Ohio State University\tosu.edu',
  'Ole Miss\tolemiss.edu\tUniversity of Mississippi',
  'Penn State\tpsu.edu\tPennsylvania State University',
  'Penn State University\tpsu.edu\tPennsylvania State University',
  'San Jacinto College\tsanjac.edu',
  'Stony Brook University\tstonybrook.edu',
  'Texas A&M\ttamu.edu\tTexas A&M University',
  'Texas A&M University\ttamu.edu',
  'Texas Tech\tttu.edu\tTexas Tech University',
  'University at Buffalo\tbuffalo.edu',
  'University of Alaska\talaska.edu',
  'University of Arkansas\tuark.edu',
  'University of Colorado\tcolorado.edu\tUniversity of Colorado Boulder',
  'University of Illinois\tillinois.edu\tUniversity of Illinois Urbana-Champaign',
  'University of Illinois Urbana-Champaign\tillinois.edu',
  'University of Maryland\tumd.edu',
  'University of Maryland Global Campus\tumgc.edu',
  'University of Michigan\tumich.edu',
  'University of Minnesota Twin Cities\tumn.edu',
  'University of Nebraska\tnebraska.edu',
  'University of North Carolina\tunc.edu\tUniversity of North Carolina at Chapel Hill',
  'University of Tennessee\tutk.edu\tUniversity of Tennessee, Knoxville',
  'University of Texas\tutexas.edu\tUniversity of Texas at Austin',
  'University of Texas Rio Grande Valley\tutrgv.edu',
  'University of Virginia\tvirginia.edu',
  'University of Washington\twashington.edu',
  'University of Wisconsin\twisc.edu',
  'UT Southwestern Medical Center\tutsouthwestern.edu',
];
const EXTRA_WORLD = ['University of Rwanda\tur.ac.rw'];

const SMALL_WORDS = new Set(['the', 'at', 'of', 'in', 'and', 'for', 'main', 'campus']);
const LONG_FORMS: Record<string, string[]> = { st: ['saint'], mt: ['mount'], univ: ['university'], u: ['university'], coll: ['college'], tech: ['tech'] };

/** The words that tell schools apart: "The University of Texas at Austin" is university, texas, austin. */
function schoolWords(name: string): string[] {
  const words = name
    .normalize('NFKD')
    .replace(/\([^)]*\)/g, ' ')
    .toLowerCase()
    .replace(/[\u0300-\u036f'’.&]/g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w && !SMALL_WORDS.has(w));
  if (words[0] === 'ut') words.splice(0, 1, 'university', 'texas');
  else if (words[0] === 'uc') words.splice(0, 1, 'university', 'california');
  else if (words[0] === 'unc' && words.length > 1) words.splice(0, 1, 'university', 'north', 'carolina');
  else if (words[0] === 'suny' && words.length > 1) words.splice(0, 1, 'state', 'university', 'new', 'york');
  else if (words[0] === 'cal' && words[1] === 'state') words.splice(0, 2, 'california', 'state', 'university');
  return words.flatMap((w) => LONG_FORMS[w] ?? [w]);
}

let schools: Promise<School[]> | undefined;

/** The list comes with the site and is only loaded once a school is looked up. */
function loadSchools(): Promise<School[]> {
  schools ??= import('../data/schools.json').then(({ default: data }) => {
    const read = (us: boolean) => (line: string): School => {
      const [name, domain, fullName = name] = line.split('\t');
      const words = schoolWords(name);
      return { name: fullName, domain, words, key: words.join(' '), us };
    };
    const extra = [...EXTRA.map(read(true)), ...EXTRA_WORLD.map(read(false))];
    const replaced = new Set(extra.map((s) => s.key));
    return [...extra, ...[...data.us.map(read(true)), ...data.world.map(read(false))].filter((s) => !s.us || !replaced.has(s.key))];
  });
  // Tried again next time, for example after a lost connection.
  schools.catch(() => (schools = undefined));
  return schools;
}

/** True for "UTSA" and utsa.edu. Only .edu, whose short names belong to real schools. */
const isInitials = (school: School, key: string) => key.length >= 3 && school.us && school.domain === `${key}.edu`;

/** Schools whose name fits, best first. Nothing is sent anywhere. */
export async function searchSchools(name: string): Promise<Company[]> {
  // "Ohio St" is on its way to State, not Saint.
  const words = schoolWords(name.replace(/(\S\s+)st$/i, '$1sta'));
  const key = words.join(' ');
  if (key.length < 2) return [];
  const ranked: Array<{ school: School; rank: number }> = [];
  for (const school of await loadSchools()) {
    const rank =
      school.key === key ? 0
      : isInitials(school, key) ? 1
      : school.key.startsWith(key) ? 2
      : key.length >= 3 && words.every((w) => school.words.some((s) => s.startsWith(w))) ? 3
      : -1;
    if (rank >= 0) ranked.push({ school, rank });
  }
  ranked.sort((a, b) => a.rank - b.rank || Number(b.school.us) - Number(a.school.us) || a.school.name.length - b.school.name.length);
  const out: Company[] = [];
  for (const { school } of ranked) {
    if (!out.some((c) => c.domain === school.domain)) out.push({ name: school.name, domain: school.domain });
    if (out.length === 5) break;
  }
  return out;
}

/** The school with exactly this name, 'several' when more than one has it, or null. */
async function clearSchool(name: string): Promise<Company | 'several' | null> {
  const list = await loadSchools();
  const find = (text: string): Company | 'several' | null => {
    const key = schoolWords(text).join(' ');
    if (!key) return null;
    const same = list.filter((s) => s.key === key);
    const initials = list.find((s) => isInitials(s, key));
    // Schools abroad can share a name with one in the US, which most resumes here mean.
    const best = same.some((s) => s.us) ? same.filter((s) => s.us) : same.length ? same : initials ? [initials] : [];
    if (!best.length) return null;
    return best.every((s) => s.domain === best[0].domain) ? best[0] : 'several';
  };
  const whole = find(name);
  if (whole) return whole;
  // "McCombs School of Business, University of Texas at Austin"
  const parts = name.split(/\s*[,|–—]\s*|\s+-\s+/).filter((part) => part && part !== name);
  const found = parts.map(find).filter((s) => s !== null && s !== 'several');
  return found.length && found.every((s) => s.domain === found[0].domain) ? found[0] : null;
}

/** A place that teaches, by its name. */
const SCHOOL_NAME = /\b(?:univ|universi\w*|college|polytechnic|institute of technology)\b/i;
/** Hundreds share a name, and there is no list of their websites. The rest are not schools. */
const UNCLEAR_SCHOOL = /^\s*(?:(?:ged|hiset)\b|(?:community )?college\s*$|(?:state )?university\s*$|school\s*$)|\b(?:high|middle|elementary|primary|secondary|junior|grammar) school\b|\bacademy\b/i;

/** Suggestions for a company or, in Education, a school. */
export async function searchPlaces(name: string, education: boolean): Promise<Company[]> {
  if (education || SCHOOL_NAME.test(name)) {
    const found = await searchSchools(name).catch(() => []);
    if (found.length) return found;
  }
  return searchCompanies(name);
}

/** The company or school to fill in without asking, or null when it isn't clear. */
export async function findPlace(name: string, education: boolean): Promise<Company | null> {
  if (education || SCHOOL_NAME.test(name)) {
    const school = await clearSchool(name).catch(() => null);
    if (school === 'several' || (!school && UNCLEAR_SCHOOL.test(name))) return null;
    if (school) return school;
  }
  return clearMatch(name, await searchCompanies(name));
}
