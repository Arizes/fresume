import { describe, expect, it } from 'vitest';
import { SectionEntry } from '../types/resume';
import { clearMatch, companyKey, isOutdated, needsLookup, readCompanies, withCompany, withoutCompany } from './companySearch';

const list = (...pairs: Array<[string, string]>) => pairs.map(([name, domain]) => ({ name, domain }));

it('sees through legal endings, accents, punctuation and notes', () => {
  expect(companyKey('The Acme Co., Inc.')).toBe('acme');
  expect(companyKey("Nestlé")).toBe('nestle');
  expect(companyKey('NRTC (via ShyftOff)')).toBe('nrtc');
  expect(companyKey("Lowe's")).toBe('lowes');
  expect(companyKey('AT&T')).toBe(companyKey('AT and T'));
  expect(companyKey('Company')).toBe('company');
  expect(companyKey(undefined)).toBe('');
});

describe('filling in without asking', () => {
  it.each([
    ['Starbucks', list(['Starbucks', 'starbucks.com'], ['Starbucks Reserve', 'starbucksreserve.com']), 'starbucks.com'],
    ['York Solutions, Inc.', list(['York Solutions', 'york.io'], ['York Solutions', 'yorksolutions.net']), 'yorksolutions.net'],
    ['Costco Wholesale', list(['Costco Wholesale', 'costco.com'], ['Costco Wholesale Canada', 'costco.ca']), 'costco.com'],
    ['AT&T', list(['AT&T', 'att.com'], ['Attorneys at Law', 'roberts-stevens.com']), 'att.com'],
    ['Texas Tech University', list(['Texas Tech University', 'ttu.edu'], ['Texas Tech University System', 'texastech.edu']), 'ttu.edu'],
    ['US Army', list(['US Army Basic', 'usarmybasic.com']), 'army.mil'],
    ['Smith and Sons', list(['Smith & Sons', 'smithsons.com']), 'smithsons.com'],
    ['Ambetter Health', list(['Ambetter', 'ambetterhealth.com']), 'ambetterhealth.com'],
  ])('accepts %s', (name, found, domain) => expect(clearMatch(name, found)?.domain).toBe(domain));

  it.each([
    ['a short name shared by others', 'NRTC', list(['NRTC Communications', 'nrtco.net'], ['National Radio & Telecommunication', 'nrtc.com.pk'])],
    ['a local business with a common name', "Joe's Plumbing", list(["Joe's Plumbing&", 'joesplumbingnv.com'])],
    ['two places with one name', 'Corner Bistro', list(['Corner Bistro', 'cornerbistrony.com'], ['Corner Bistro', 'montgomeryhospital.org'])],
    ['work without an employer', 'Freelancer', list(['Freelancer', 'freelancer.com'])],
    ['the same name in another country', 'Apex Solutions', list(['APEX Solutions', 'apexsolutions.com.br'], ['APEX Solutions', 'apex-solutions.fr'])],
    ['a well-known name that is not the best result', "Tony's Pizza", list(["Tony's Pizza", 'tonystakeout.net'], ["Tony's Pizza", 'tonys.com'])],
    ['a shared name with a shortened address', 'Pinnacle Construction', list(['Pinnacle Construction', 'pinnaclecons.com'], ['Pinnacle Construction', 'pinnacleak.com'])],
    ['nothing found', 'Acme', []],
    ['an empty name', '', list(['', 'acme.com'])],
  ])('leaves out %s', (_why, name, found) => expect(clearMatch(name, found)).toBeNull());
});

it('reads only names with public domains', () => {
  expect(
    readCompanies([{ name: 'Acme', domain: 'www.acme.com', logo: null }, { name: 'Acme again', domain: 'acme.com' }, { name: 'Bad', domain: '127.0.0.1' }, { name: 5, domain: 'x.com' }, null])
  ).toEqual([{ name: 'Acme', domain: 'acme.com' }]);
  expect(readCompanies({ error: 'x' })).toEqual([]);
});

describe('when to look a company up', () => {
  const job: SectionEntry = { id: 'a', title: 'Cook', subtitle: 'Acme' };
  const filled = withCompany(job, { name: 'Acme', domain: 'acme.com' }, 'data:image/png;base64,AA==', true);

  it('looks up a new name once', () => {
    expect(needsLookup(job)).toBe(true);
    expect(needsLookup({ ...job, subtitle: '' })).toBe(false);
    expect(filled).toMatchObject({ url: 'https://acme.com', logoAsk: true });
    expect(needsLookup(filled)).toBe(false);
  });

  it('does not bring back what was removed', () => {
    const removed = withoutCompany(filled);
    expect([removed.url, removed.logoDataUrl, needsLookup(removed)]).toEqual([undefined, undefined, false]);
  });

  it('starts again when the company changes, but not for a small correction', () => {
    expect(isOutdated({ ...filled, subtitle: 'ACME, Inc.' })).toBe(false);
    expect(needsLookup({ ...filled, subtitle: 'Bistro' })).toBe(true);
    expect(needsLookup({ ...withoutCompany(filled), subtitle: 'Bistro' })).toBe(true);
  });

  it('never replaces a link or logo someone added', () => {
    expect(needsLookup({ ...job, url: 'https://other.com' })).toBe(false);
    expect(needsLookup({ ...job, logoDataUrl: 'data:image/png;base64,AA==', subtitle: 'Bistro' })).toBe(false);
  });
});
