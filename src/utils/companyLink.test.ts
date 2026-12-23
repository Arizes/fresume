import { describe, expect, it } from 'vitest';
import { createDefaultDocument } from '../data/defaultDocument';
import { serializeDocForLlm } from './assistant/protocol';
import { cleanDomain, entryLogo, logoDomain, websiteUrl } from './companyLink';
import { buildDocx } from './docx';
import { buildWordParagraphs } from './exporters';
import { extractTextFromDocx } from './fileImporter';

describe('websites', () => {
  it.each([
    ['acme.com', 'https://acme.com'],
    [' www.acme.co.uk/ ', 'https://www.acme.co.uk'],
    ['http://acme.com/careers?a=1', 'http://acme.com/careers?a=1'],
  ])('reads "%s"', (input, url) => expect(websiteUrl(input)).toBe(url));

  it.each(['', 'Acme Inc', 'acme', 'javascript:alert(1)', 'javascript://acme.com/%0aalert(1)', 'data:text/html,x', 'mailto:a@acme.com', 'ftp://acme.com', 'https://a:b@acme.com', 'localhost:3000', '127.0.0.1', undefined])(
    'refuses "%s"',
    (input) => expect(websiteUrl(input)).toBeNull()
  );

  it('looks logos up by company site, not by profile page', () => {
    expect(logoDomain('https://www.acme.com/about')).toBe('acme.com');
    expect(logoDomain('https://www.linkedin.com/company/acme')).toBeNull();
    expect(logoDomain('https://netflix.com')).toBe('netflix.com');
    for (const bad of ['10.0.0.1', 'localhost', 'acme.com/x', 'a b.com', '[::1]']) expect(cleanDomain(bad)).toBeNull();
  });
});

const logo = 'data:image/png;base64,iVBORw0KGgo=';

it('shows only plain pictures as logos', () => {
  const read = (logoDataUrl?: string) => entryLogo({ id: 'a', title: '', logoDataUrl });
  expect(read(logo)).toBe(logo);
  for (const bad of [undefined, 'https://track.example/x.png', 'data:image/svg+xml;base64,PHN2Zz4=', 'data:text/html;base64,eA==']) expect(read(bad)).toBeNull();
});

describe('exports', () => {
  const base = createDefaultDocument();
  const doc = {
    ...base,
    sections: { ...base.sections, experience: [{ id: 'a', title: 'Cook', subtitle: 'Bistro', startDate: '2020-01', endDate: 'present', url: 'bistro.com/?a=1&b="2"', logoDataUrl: logo }] },
  };

  it('links the company name in Word without printing the address', async () => {
    const meta = buildWordParagraphs(doc).find((p) => p.runs[0].text === 'Bistro')!;
    expect(meta.runs[0].link).toMatch(/^https:\/\/bistro\.com\//);
    const bytes = buildDocx([meta]);
    const raw = new TextDecoder().decode(bytes);
    expect(raw).toContain('<w:hyperlink r:id="link1">');
    expect(raw).toMatch(/Id="link1"[^>]+Target="https:\/\/bistro\.com\/\?a=1&amp;b=[^"<]+" TargetMode="External"/);
    expect(await extractTextFromDocx(bytes.buffer)).toBe('Bistro | Jan 2020 – Present');
  });

  it('keeps logos and links out of what the AI is sent', () => {
    expect(serializeDocForLlm(doc)).not.toMatch(/base64|bistro\.com/);
  });
});
