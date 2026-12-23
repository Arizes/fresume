import { describe, expect, it } from 'vitest';
import { createBlankDocument } from '../../data/defaultDocument';
import { ResumeOp } from '../../types/assistant';
import { SectionEntry } from '../../types/resume';
import { blankDraftFrom, draftAsNewDocument, isBlankResume, missingDetails } from './draft';
import { skippedEntries } from './engine';
import { groundOps } from './grounding';
import { parseAssistantOutput, visibleReply } from './output';
import { applyOps, validateOps } from './protocol';

const NOW = new Date('2026-12-22T12:00:00Z');
const ground = (ops: ResumeOp[], said: string) =>
  groundOps(ops, said, { history: [{ role: 'user', content: said }], now: NOW });
const job = (fields: Record<string, unknown>, bullets?: string[]) =>
  ({ op: 'upsertEntry', section: 'experience', fields, bullets }) as ResumeOp;
const fieldsOf = (op: ResumeOp) => (op as { fields: Record<string, unknown> }).fields;
const titles = (entries?: SectionEntry[]) => entries?.map((e) => e.title);

describe('reading the model output', () => {
  it('splits the reply from the update', () => {
    const out = parseAssistantOutput(
      'Added it.\n<resume_update>{"ops":[{"op":"setHeader","fields":{"fullName":"Ana Ruiz"}}],"chips":["Skip that"]}</resume_update>'
    );
    expect(out.reply).toBe('Added it.');
    expect(out.ops).toHaveLength(1);
    expect(out.chips).toEqual(['Skip that']);
    expect(out.damaged).toBe(false);
  });

  it('never shows a partly streamed tag or JSON', () => {
    const raw = 'Hello there\n<resume_update>{"ops":[]}</resume_update>';
    for (let i = 1; i <= raw.length; i++) {
      expect('Hello there').toContain(visibleReply(raw.slice(0, i)).trim());
    }
  });

  it('reports a cut-off update instead of half applying it', () => {
    const out = parseAssistantOutput('Done.\n<resume_update>{"ops":[{"op":"setHeader","fie');
    expect(out).toMatchObject({ reply: 'Done.', ops: [], damaged: true });
  });

  it.each([
    ['an extra bracket', '{"ops":[{"op":"setHeader","fields":{"title":"Cook {A}"}}},{"op":"setSkills","items":[{"title":"Baking"}],"mode":"merge"}],"chips":[]}'],
    ['a bracket too early', '{"ops":[{"op":"setHeader","fields":{"title":"Cook {A}"}},"bullets":[]},{"op":"setSkills","items":[{"title":"Baking"}],"mode":"merge"}]}'],
  ])('still reads every change after %s', (_name, json) => {
    const out = parseAssistantOutput(`Done.\n<resume_update>${json}</resume_update>`);
    expect(out.ops.map((o) => o.op)).toEqual(['setHeader', 'setSkills']);
    expect(out.damaged).toBe(false);
  });

  it('drops operations it does not know', () => {
    expect(validateOps([{ op: 'deleteEverything' }, null, 'x'])).toEqual([]);
  });

  it('understands renamed sections and missing wrappers', () => {
    const ops = validateOps([
      { op: 'upsertEntry', section: 'Work Experience', fields: { title: 'Cook' } },
      { op: 'upsertEntry', section: 'experience', title: 'Porter', subtitle: 'Bistro', bullets: ['Carried trays'] },
    ]);
    expect(ops).toMatchObject([
      { section: 'experience', fields: { title: 'Cook' } },
      { section: 'experience', fields: { title: 'Porter', subtitle: 'Bistro' }, bullets: ['Carried trays'] },
    ]);
  });

  it('keeps text after the update and drops questions offered as answers', () => {
    const out = parseAssistantOutput('Added.\n<resume_update>{"ops":[],"chips":["What is your email?","Skip that"]}</resume_update>\nWhere is it?');
    expect(out.reply).toBe('Added.\n\nWhere is it?');
    expect(out.chips).toEqual(['Skip that']);
  });

  it('keeps a bullet whose verb is a shorter form of what they said', () => {
    const [op] = groundOps(
      [job({ title: 'Kitchen Porter', subtitle: 'Bistro Nine' }, ['Wash dishes', 'Prep vegetables', 'Fostered synergy'])],
      'I was a kitchen porter at Bistro Nine, I washed up and prepped vegetables'
    );
    expect(op).toMatchObject({ bullets: ['Wash dishes', 'Prep vegetables'] });
  });

  it('notices a summary that came without its job', () => {
    const summary = { op: 'setHeader', fields: { summary: 'Cook at Bistro.' } } as ResumeOp;
    expect(skippedEntries([summary], createBlankDocument())).toBe(true);
    expect(skippedEntries([summary, job({ title: 'Cook' })], createBlankDocument())).toBe(false);
    expect(skippedEntries([summary], applyOps(createBlankDocument(), [job({ title: 'Cook' })]).doc)).toBe(false);
  });

  it('ignores placeholders and empty names', () => {
    const [op] = validateOps([
      { op: 'upsertEntry', section: 'experience', fields: { title: '[job title]', subtitle: 'Tesco' } },
    ]);
    expect(fieldsOf(op)).toEqual({ subtitle: 'Tesco' });
  });
});

describe('checking facts against what was said', () => {
  it('removes invented employers, contact details and dates', () => {
    const [header, entry] = ground(
      [
        { op: 'setHeader', fields: { fullName: 'Ana Ruiz', email: 'ana@gmail.com', phone: '+1 555 010 9999' } } as ResumeOp,
        job({ title: 'Cook', subtitle: 'Hilton', startDate: '2019-04' }),
      ],
      'I am Ana Ruiz and I have been a cook since 2021'
    );
    expect(fieldsOf(header)).toEqual({ fullName: 'Ana Ruiz' });
    expect(fieldsOf(entry)).toEqual({ title: 'Cook' });
  });

  it('keeps a year but not a month nobody mentioned', () => {
    const [entry] = ground([job({ title: 'Cook', startDate: '2021-01', endDate: 'present' })], 'Cook since 2021');
    expect(fieldsOf(entry)).toMatchObject({ startDate: '2021', endDate: 'present' });
  });

  it('replaces invented numbers with a placeholder', () => {
    const [entry] = ground([job({ title: 'Cook' }, ['Cooked 80 meals a day', 'Trained 3 cooks'])], 'Cook. I trained three cooks and cooked meals');
    expect((entry as { bullets: string[] }).bullets).toEqual(['Cooked [X] meals a day', 'Trained 3 cooks']);
  });

  it('removes a degree level nobody mentioned', () => {
    const [entry] = ground(
      [{ op: 'upsertEntry', section: 'education', fields: { title: 'Bachelor of History' } } as ResumeOp],
      'I studied history'
    );
    expect(fieldsOf(entry).title).toBe('History');
  });

  it('removes a job title nobody hinted at', () => {
    const said = 'I was at Tesco stacking shelves';
    expect(fieldsOf(ground([job({ title: 'Retail Assistant', subtitle: 'Tesco' })], said)[0])).toEqual({ subtitle: 'Tesco' });
    expect(fieldsOf(ground([job({ title: 'Shelf stacker', subtitle: 'Tesco' })], said)[0]).title).toBe('Shelf stacker');
  });

  it('does not put the home town on a job', () => {
    const said = '07700 900123, Leeds. Tesco was 2018 to 2020.';
    const [entry] = ground([job({ title: 'Shelf stacker', subtitle: 'Tesco', location: 'Leeds' })], said);
    expect(fieldsOf(entry)).not.toHaveProperty('location');
  });

  it('keeps a job location that was stated or given as an answer', () => {
    const op = job({ title: 'Barista', subtitle: 'Kiln Coffee', location: 'Leeds' });
    expect(fieldsOf(ground([op], 'I work at Kiln Coffee in Leeds')[0]).location).toBe('Leeds');
    const answered = groundOps([op], 'Barista at Kiln Coffee\nLeeds', {
      now: NOW,
      history: [
        { role: 'user', content: 'Barista at Kiln Coffee' },
        { role: 'assistant', content: 'Nice. Which city is Kiln Coffee in?' },
        { role: 'user', content: 'Leeds' },
      ],
    });
    expect(fieldsOf(answered[0]).location).toBe('Leeds');
  });

  it('does not add a country, but keeps the short form of a stated state', () => {
    const header = (location: string) => [{ op: 'setHeader', fields: { location } } as ResumeOp];
    expect(fieldsOf(ground(header('Leeds, UK'), 'I live in Leeds')[0]).location).toBe('Leeds');
    expect(fieldsOf(ground(header('Austin, TX'), 'I live in Austin, Texas')[0]).location).toBe('Austin, TX');
  });
});

describe('building the draft', () => {
  it('fills a blank resume without touching the original', () => {
    const blank = createBlankDocument();
    const { doc } = applyOps(blank, [
      { op: 'setHeader', fields: { fullName: 'Ana Ruiz' } } as ResumeOp,
      job({ title: 'Porter', startDate: '2015', endDate: '2017' }),
      job({ title: 'Cook', startDate: '2018', endDate: 'present' }),
    ]);
    expect(doc.header.fullName).toBe('Ana Ruiz');
    expect(titles(doc.sections.experience)).toEqual(['Cook', 'Porter']);
    expect(isBlankResume(blank)).toBe(true);
    expect(isBlankResume(doc)).toBe(false);
  });

  it('updates a job that is already there instead of adding it twice', () => {
    const first = applyOps(createBlankDocument(), [job({ title: 'Cook', subtitle: 'Bistro' })]).doc;
    const second = applyOps(first, [job({ title: 'Cook', subtitle: 'Bistro', startDate: '2018' })]).doc;
    expect(second.sections.experience).toHaveLength(1);
    expect(second.sections.experience?.[0].startDate).toBe('2018');
  });

  it('matches language dots to the stated level', () => {
    const { doc } = applyOps(createBlankDocument(), [
      { op: 'upsertEntry', section: 'languages', fields: { title: 'Spanish', proficiency: 'Limited Working Proficiency' } } as ResumeOp,
    ]);
    expect(doc.sections.languages?.[0].level).toBe(3);
  });

  it('lists what is still missing', () => {
    const missing = missingDetails(applyOps(createBlankDocument(), [job({ title: 'Cook', subtitle: 'Bistro' })]).doc);
    expect(missing).toEqual(expect.arrayContaining(['Your name', 'Email or phone', 'Dates for Bistro', 'What you did at Bistro']));
  });

  it('keeps the look when starting blank and gives a new resume its own id', () => {
    const doc = applyOps({ ...createBlankDocument(), templateId: 'minimalist' }, [job({ title: 'Cook' })]).doc;
    const blank = blankDraftFrom(doc);
    expect(isBlankResume(blank)).toBe(true);
    expect(blank.templateId).toBe('minimalist');
    expect(draftAsNewDocument(doc).id).not.toBe(doc.id);
  });
});
