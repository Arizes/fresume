import { describe, expect, it } from 'vitest';
import { createDefaultDocument } from '../../data/defaultDocument';
import { ResumeDocument } from '../../types/resume';
import { applySpellingFix, collectTexts, isFixOpen, readFixes, splitFix } from './proofread';

const doc: ResumeDocument = {
  ...createDefaultDocument(),
  sections: { experience: [{ id: 'a', title: 'Cook', subtitle: 'Bistro Recieve', bullets: ['Recieved <b>40</b> orders and and packed them'] }] },
};
doc.header = { ...doc.header, title: 'Cook', summary: 'I art good at art.' };
const texts = collectTexts(doc);
const id = (part: string) => texts.findIndex((t) => t.text.includes(part));
const read = (...items: object[]) => readFixes(JSON.stringify(items), doc, texts);

describe('spelling check', () => {
  it('leaves out the name, contact details and employers', () => {
    const all = texts.map((t) => t.text).join('\n');
    for (const secret of [doc.header.fullName, doc.header.email, doc.header.phone, 'Bistro']) expect(all).not.toContain(secret);
  });

  it('applies a fix and keeps formatting', () => {
    const [fix] = read({ id: id('Recieved'), wrong: 'Recieved', right: 'Received' });
    const next = applySpellingFix(doc, fix);
    expect(next.sections.experience![0].bullets).toEqual(['Received <b>40</b> orders and and packed them']);
    expect(isFixOpen(next, fix)).toBe(false);
  });

  it('matches whole words only', () => {
    const [fix] = read({ id: id('art good'), wrong: 'art', right: 'am' });
    expect(applySpellingFix(doc, fix).header.summary).toBe('I am good at art.');
    expect(read({ id: id('Recieved'), wrong: 'cieved', right: 'ceived' })).toEqual([]);
  });

  it('drops changed numbers, rewrites, markup and text that is not there', () => {
    const at = id('Recieved');
    expect(
      read(
        { id: at, wrong: 'orders and and packed them', right: 'orders, 25% faster, and packed them' },
        { id: at, wrong: 'orders', right: 'orders with great care every day' },
        { id: at, wrong: 'orders', right: '<i>orders</i>' },
        { id: at, wrong: 'missing', right: 'text' },
        { id: 99, wrong: 'a', right: 'b' }
      )
    ).toEqual([]);
  });

  it('cuts a corrected sentence down to the words that changed', () => {
    const wrong = 'Recieved 40 orders and and packed them';
    expect(splitFix(wrong, wrong, 'Received 40 orders and packed them')).toEqual([
      { wrong: 'Recieved', right: 'Received' },
      { wrong: 'and and', right: 'and' },
    ]);
    const twice = 'their van and their were 3';
    expect(splitFix(twice, twice, 'their van and there were 3')).toEqual([{ wrong: 'and their', right: 'and there' }]);
    const fixes = read({ id: id('Recieved'), wrong, right: 'Received 40 orders and packed them' });
    expect(fixes.reduce(applySpellingFix, doc).sections.experience![0].bullets).toEqual(['Received <b>40</b> orders and packed them']);
  });

  it('reports an unreadable answer', () => {
    expect(() => readFixes('[{"id":0,', doc, texts)).toThrow(/cut off/);
    expect(readFixes('[]', doc, texts)).toEqual([]);
  });
});
