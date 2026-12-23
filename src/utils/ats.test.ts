import { describe, expect, it } from 'vitest';
import { createBlankDocument, createDefaultDocument, STARTER_TEMPLATE } from '../data/defaultDocument';
import { ResumeDocument } from '../types/resume';
import { COLOR_THEMES, TEMPLATES } from '../data/presets';
import { contrastRatio, readableOnWhite } from './contrast';
import { applyTemplate } from './applyTemplate';
import { analyzeResumeAts, generateBulletSuggestions } from './atsAnalyzer';
import { buildDocx } from './docx';
import { buildPlainTextResume, buildWordParagraphs } from './exporters';
import { extractTextFromDocx } from './fileImporter';
import { analyzeJobMatch, detectJobTitleFromJD, extractResumePlainText } from './jobMatcher';
import { visibleSections } from './sectionOrder';
import { parseRawResumeText } from './textImporter';

const base = createDefaultDocument();
const check = (doc: typeof base, id: string) => analyzeResumeAts(doc).checks.find((c) => c.id === id);

describe('every template', () => {
  it.each(TEMPLATES.map((t) => [t.id, t] as const))('%s keeps all sections in exports and checks', async (_id, tpl) => {
    const doc = applyTemplate(base, tpl);
    const wordText = await extractTextFromDocx(buildDocx(buildWordParagraphs(doc)).buffer);
    const shown = [...doc.layout.leftSections, ...doc.layout.rightSections].filter((s) => doc.sections[s]?.length);
    expect(visibleSections(doc)).toHaveLength(new Set([...doc.layout.leftSections, ...doc.layout.rightSections]).size);
    for (const sec of shown) {
      const title = doc.sections[sec]![0].title;
      for (const text of [buildPlainTextResume(doc), wordText, extractResumePlainText(doc)]) expect(text).toContain(title);
    }
    expect(check(doc, 'core-sections')?.passed).toBe(true);
  });
});

describe('Word export', () => {
  it('reads back through the importer with contact details and jobs intact', async () => {
    const parsed = parseRawResumeText(await extractTextFromDocx(buildDocx(buildWordParagraphs(base)).buffer), base);
    expect(parsed.header.fullName).toBe(base.header.fullName);
    expect(parsed.header.email).toBe(base.header.email);
    const pick = (d: typeof base) =>
      d.sections.experience!.map((e) => [e.title, e.subtitle, e.startDate, e.endDate, e.bullets?.length ?? 0]);
    expect(pick(parsed)).toEqual(pick(base));
  });

  it('escapes markup and drops control characters', async () => {
    const bytes = buildDocx([{ style: 'Normal', runs: [{ text: 'R&D <b>\u0001 "x"' }] }]);
    expect(await extractTextFromDocx(bytes.buffer)).toBe('R&D <b> "x"');
  });
});

describe('ATS checks', () => {
  const withJobs = (dates: Array<[string, string]>): ResumeDocument => ({
    ...base,
    sections: { ...base.sections, projects: [], experience: dates.map(([startDate, endDate], i) => ({ id: `${i}`, title: `Job ${i}`, startDate, endDate })) },
  });

  it('spots date problems', () => {
    expect(check(withJobs([['2019-01', 'present'], ['2017-03', '2018-12']]), 'dates')?.passed).toBe(true);
    expect(check(withJobs([['2019', '2021']]), 'dates')?.passed).toBe(true);
    expect(check(withJobs([['2019-01', 'present'], ['2017', '2018']]), 'dates')?.detail).toMatch(/others only a year/);
    expect(check(withJobs([["January '19", 'present']]), 'dates')?.passed).toBe(false);
    expect(check(withJobs([['2021-05', '2020-01']]), 'dates')?.detail).toMatch(/ends before/);
    expect(check(withJobs([['', '']]), 'dates')?.detail).toMatch(/Add dates/);
  });

  it('flags creative headings but not normal ones', () => {
    const titled = (experience: string) => ({ ...base, sectionTitles: { ...base.sectionTitles, experience } });
    expect(check(titled('My Journey'), 'headings')?.passed).toBe(false);
    expect(check(titled('Professional Experience'), 'headings')?.passed).toBe(true);
  });

  it('never invents a number and flags blanks left behind', () => {
    const doc = withJobs([['2019-01', 'present']]);
    doc.sections.experience = [{ ...doc.sections.experience![0], bullets: ['Handled customer calls for the claims team'] }];
    const [suggestion] = generateBulletSuggestions(doc);
    expect(suggestion.suggested).not.toMatch(/\d/);
    doc.sections.experience = [{ ...doc.sections.experience![0], bullets: [suggestion.suggested] }];
    expect(check(doc, 'placeholders')?.passed).toBe(false);
    expect(generateBulletSuggestions(doc)).toHaveLength(0);
  });
});

describe('job details', () => {
  const withJob = (over: object): ResumeDocument => ({
    ...base,
    sections: { ...base.sections, experience: [{ id: 'a', title: 'Cook', subtitle: 'Bistro', startDate: '2020', endDate: 'present', ...over }] },
  });

  it('needs a title and a company', () => {
    expect(check(withJob({}), 'job-details')?.passed).toBe(true);
    expect(check(withJob({ subtitle: '' }), 'job-details')?.detail).toMatch(/"Cook" has no company/);
    expect(check(withJob({ title: '' }), 'job-details')?.detail).toMatch(/"Bistro" has no job title/);
  });

  it('spells out shortened titles only', () => {
    expect(check(withJob({ title: 'Sr. Account Exec' }), 'full-titles')?.detail).toContain('"Senior Account Executive"');
    expect(check(withJob({ title: 'Executive Assistant, Repairs' }), 'full-titles')?.passed).toBe(true);
  });

  it('warns about an uploaded photo, not the empty placeholder', () => {
    const photo = (photoDataUrl?: string) => ({ ...base, layout: { ...base.layout, showPhoto: true }, header: { ...base.header, photoDataUrl } });
    expect(check(photo('data:image/png;base64,x'), 'photo')?.passed).toBe(false);
    expect(check(photo(), 'photo')?.passed).toBe(true);
  });
});

describe('safe defaults', () => {
  it('starts a new resume in one column without a photo', () => {
    const { layout, templateId } = createBlankDocument();
    expect([templateId, layout.singleColumn, layout.showPhoto]).toEqual([STARTER_TEMPLATE, true, false]);
  });

  it.each(TEMPLATES.map((t) => [t.id, t] as const))('%s is one column with no photo, icons or rating dots', (_id, tpl) => {
    const old = createDefaultDocument();
    old.layout = { ...old.layout, singleColumn: false, showPhoto: true, showListLabels: true };
    old.sectionSettings = { languages: { ratingStyle: 'dots', showIcons: true } };
    const { layout, sectionSettings } = applyTemplate(old, tpl);
    expect([layout.singleColumn, layout.showPhoto, layout.showListLabels, sectionSettings]).toEqual([true, false, false, {}]);
  });
});

describe('job title from the posting', () => {
  it.each([
    ['Senior Product Manager (Remote)\nAcme is hiring', 'Senior Product Manager'],
    ['Line Cook - Full-time\nJoin us', 'Line Cook'],
    ['About the job\nWe are looking for a Claims Adjuster to join us.', 'Claims Adjuster'],
    ['Job Title: Data Analyst | Austin, TX\nDetails', 'Data Analyst'],
    ['We are a growing company that needs help with many things.', null],
  ])('%s', (jd, expected) => expect(detectJobTitleFromJD(jd)).toBe(expected));

  it('asks for the exact title only when it is missing', () => {
    const jd = 'Senior Product Manager\nLead the roadmap and work with engineers on delivery.';
    const fix = (title: string) =>
      analyzeJobMatch({ ...base, header: { ...base.header, title } }, jd).fixes.some((f) => f.id === 'align-headline');
    expect(fix('Product Lead')).toBe(true);
    expect(fix('Senior Product Manager, Payments')).toBe(false);
  });
});

describe('text colours', () => {
  it.each(COLOR_THEMES.map((t) => [t.id, t] as const))('%s is readable on white', (_id, theme) => {
    for (const hex of [theme.main, theme.accent]) {
      expect(contrastRatio(readableOnWhite(hex), '#ffffff')).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('template designs', () => {
  it('gives every template its own header, headings and entry layout', () => {
    const looks = TEMPLATES.map((t) =>
      [t.header, t.heading, t.headingSize, t.align, t.entry, t.body, t.page, t.display?.family].join('/')
    );
    expect(new Set(looks).size).toBe(TEMPLATES.length);
    // No heading treatment is used by more than a few templates.
    for (const t of TEMPLATES) {
      expect(TEMPLATES.filter((o) => o.header === t.header && o.heading === t.heading).length).toBeLessThanOrEqual(2);
    }
  });
});
