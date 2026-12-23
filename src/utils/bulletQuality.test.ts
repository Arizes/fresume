import { describe, expect, it } from 'vitest';
import { createDefaultDocument } from '../data/defaultDocument';
import { analyzeResumeAts, generateBulletSuggestions } from './atsAnalyzer';
import { hasMeasurableNumber, startsWithStrongVerb } from './bulletQuality';

describe('numbers in bullets', () => {
  it.each([
    'Handle 20–40 member calls a day',
    'Answer 15-30 tickets a day',
    'Resolved 15–30 Tier 1 escalations a day',
    'Closed 34 new accounts in 2023',
    'Processed 2000 orders a week',
    'Processed 1,250 claims',
    'Cut costs by 12%',
    'Managed a $40,000 budget',
    'Won a contract worth EUR 90,000',
    'Made pages load 3x faster',
    'Trained 5 new hires on Windows 11',
    'Led a team of four nurses',
    'Served hundreds of guests each night',
  ])('counts "%s"', (text) => expect(hasMeasurableNumber(text)).toBe(true));

  it.each([
    'Handled customer calls for the claims team',
    'Provided Tier 2 modem support',
    'Joined the claims team in 2021',
    'Moved staff to Windows 11 and Office 365',
    'Prepared the ISO 9001 audit',
    'Built pages in HTML5 and stored files in S3',
    'Explained 401(k) and W-2 forms',
    'Covered the phones 24/7',
    'Set up two-factor sign-in',
    'Upgraded the server to 10.4.2',
  ])('does not count "%s"', (text) => expect(hasMeasurableNumber(text)).toBe(false));
});

describe('opening verbs', () => {
  it('accepts everyday jobs and the present tense', () => {
    for (const text of ['Guided clients', 'Manage a front desk', 'Restored service', 'Trained staff', 'Lead tours'])
      expect(startsWithStrongVerb(text)).toBe(true);
    for (const text of ['Responsible for clients', 'Helped staff', 'Worked on tours', '']) expect(startsWithStrongVerb(text)).toBe(false);
  });
});

it('scores a support resume that uses ranges', () => {
  const base = createDefaultDocument();
  const bullets = ['Handle 20–40 member calls a day for the plan', 'Guide members through enrollment questions'];
  const doc = { ...base, sections: { ...base.sections, projects: [], education: [], experience: [{ id: 'a', title: 'Agent', subtitle: 'Carrier', startDate: '2024-01', endDate: 'present', bullets }] } };
  const report = analyzeResumeAts(doc);
  expect([report.quantifiedBullets, report.totalBullets]).toEqual([1, 2]);
  for (const id of ['metrics', 'verbs']) expect(report.checks.find((c) => c.id === id)?.passed).toBe(true);
  expect(generateBulletSuggestions(doc).map((s) => s.original)).toEqual([bullets[1]]);
});
