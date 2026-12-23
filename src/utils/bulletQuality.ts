/** Checks on one plain-text bullet point, shared by the ATS score and the rewriting tools. */

/** Numbers with a sign that only makes sense for a result or an amount: 40%, $5, 30+, 3x. */
const SURE_NUMBER = /\d\s?%|[$€£¥]\s?\d|\d\+|\b\d[\d,.]*x\b/i;

/** Numbers that name something instead of counting it. */
const NAMING_NUMBERS: RegExp[] = [
  /\b(?:19\d\d|20(?!00)\d\d)\b/g, // years; "2000 orders" still counts
  /\b\d{1,4}(?:\/\d{1,4})+\b/g, // 24/7, 05/2021
  /\b\d+\s?\([a-z]\)/gi, // 401(k)
  /\b\d+(?:\.\d+){2,}\b/g, // version numbers and IP addresses
  /\b(?:tier|level|grade|phase|stage|step|version|type|class|series|section|form|rule|title|part|page|chapter|unit|room|route|no\.?|number)\s*#?\d+(?:\s?[-–/&]\s?\d+)*\b/gi,
  /(?<=\S\s)(?!(?:USD|EUR|GBP|SEK|NOK|DKK|CAD|AUD|CHF|INR|JPY)\b)\p{Lu}[\p{L}\d.+#&]*\s\d+(?:\.\d+)*(?![\d,]|\s?[-–])/gu, // Windows 11, ISO 9001
  /[\p{L}_][-–]?\d[\p{L}\d]*/gu, // HTML5, W-2, S3
];

const COUNT_WORD =
  /\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|dozens?|hundreds?|thousands?|millions?|doubled?|tripled?|halved)\b(?!-)/i;

/** True when the text has an amount in it, such as "20–40 calls a day", but not just "Tier 2" or "2021". */
export function hasMeasurableNumber(text: string): boolean {
  if (SURE_NUMBER.test(text) || COUNT_WORD.test(text)) return true;
  return /\d/.test(NAMING_NUMBERS.reduce((rest, re) => rest.replace(re, ' '), text));
}

/** Present and past form of each verb, because a current job is written in the present tense. */
const STRONG_VERBS = new Set(
  `accelerate accelerated achieve achieved advise advised analyze analyzed architect architected audit audited
  automate automated boost boosted build built close closed coach coached coordinate coordinated create created
  cut deliver delivered design designed develop developed diagnose diagnosed direct directed drive drove earn earned
  engineer engineered establish established exceed exceeded expand expanded generate generated grow grew
  guide guided implement implemented improve improved increase increased install installed launch launched lead led
  manage managed meet met mentor mentored migrate migrated negotiate negotiated operate operated optimize optimized
  orchestrate orchestrated organize organized own owned pioneer pioneered plan planned prepare prepared
  present presented produce produced raise raised recruit recruited reduce reduced repair repaired research researched
  resolve resolved restore restored save saved scale scaled secure secured sell sold ship shipped
  simplify simplified spearhead spearheaded streamline streamlined supervise supervised teach taught train trained
  transform transformed treat treated win won write wrote`.split(/\s+/)
);

export function startsWithStrongVerb(text: string): boolean {
  return STRONG_VERBS.has(text.trim().split(/\s+/)[0].toLowerCase().replace(/[^a-z]/g, ''));
}
