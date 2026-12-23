/** Minimal .docx writer: plain paragraphs, real headings and real bullet lists. No tables, text boxes, headers or footers. */

export interface DocxRun {
  text: string;
  bold?: boolean;
  /** Makes the text a link to this web address. */
  link?: string;
}

export interface DocxParagraph {
  style: 'Title' | 'Subtitle' | 'Heading1' | 'Normal' | 'Entry' | 'Meta' | 'ListBullet';
  runs: DocxRun[];
}

const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

function escapeXml(text: string): string {
  return text
    // Control characters are illegal in XML and make Word refuse the file.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function runXml(run: DocxRun, links: string[]): string {
  const text = run.text
    .split('\n')
    .map((line) => `<w:t xml:space="preserve">${escapeXml(line)}</w:t>`)
    .join('<w:br/>');
  const props = `${run.bold ? '<w:b/>' : ''}${run.link ? '<w:u w:val="single"/>' : ''}`;
  const xml = `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ''}${text}</w:r>`;
  return run.link ? `<w:hyperlink r:id="link${links.push(run.link)}">${xml}</w:hyperlink>` : xml;
}

function paragraphXml(p: DocxParagraph, links: string[]): string {
  const num = p.style === 'ListBullet' ? '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>' : '';
  return `<w:p><w:pPr><w:pStyle w:val="${p.style}"/>${num}</w:pPr>${p.runs.map((r) => runXml(r, links)).join('')}</w:p>`;
}

const style = (id: string, name: string, pPr: string, rPr: string) =>
  `<w:style w:type="paragraph" ${id === 'Normal' ? 'w:default="1" ' : ''}w:styleId="${id}"><w:name w:val="${name}"/>${
    id === 'Normal' ? '' : '<w:basedOn w:val="Normal"/>'
  }<w:qFormat/><w:pPr>${pPr}</w:pPr><w:rPr>${rPr}</w:rPr></w:style>`;

const STYLES = `${XML}<w:styles xmlns:w="${W_NS}"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:sz w:val="21"/><w:szCs w:val="21"/></w:rPr></w:rPrDefault></w:docDefaults>${[
  style('Normal', 'Normal', '<w:spacing w:after="60" w:line="264" w:lineRule="auto"/>', '<w:color w:val="1E293B"/>'),
  style('Title', 'Title', '<w:spacing w:after="20"/>', '<w:b/><w:color w:val="0F172A"/><w:sz w:val="40"/><w:szCs w:val="40"/>'),
  style('Subtitle', 'Subtitle', '<w:spacing w:after="40"/>', '<w:b/><w:color w:val="0F766E"/><w:sz w:val="24"/><w:szCs w:val="24"/>'),
  style(
    'Heading1',
    'heading 1',
    '<w:keepNext/><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="2" w:color="CBD5E1"/></w:pBdr><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="0"/>',
    '<w:b/><w:color w:val="0F766E"/><w:sz w:val="24"/><w:szCs w:val="24"/>'
  ),
  style('Entry', 'Entry', '<w:keepNext/><w:spacing w:before="120" w:after="0"/>', '<w:sz w:val="22"/><w:szCs w:val="22"/>'),
  style('Meta', 'Meta', '<w:keepNext/><w:spacing w:after="40"/>', '<w:color w:val="475569"/><w:sz w:val="20"/><w:szCs w:val="20"/>'),
  style('ListBullet', 'List Bullet', '<w:spacing w:after="30"/>', ''),
].join('')}</w:styles>`;

const NUMBERING = `${XML}<w:numbering xmlns:w="${W_NS}"><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="360" w:hanging="220"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`;

const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PKG_REL = 'http://schemas.openxmlformats.org/package/2006/relationships';
const WML = 'application/vnd.openxmlformats-officedocument.wordprocessingml';

const CONTENT_TYPES = `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${WML}.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${WML}.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="${WML}.numbering+xml"/></Types>`;

const crcTable = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Uncompressed ZIP; a resume is only a few KB of XML. */
function zip(files: Array<[string, string]>): Uint8Array<ArrayBuffer> {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const [path, content] of files) {
    const name = enc.encode(path);
    const data = enc.encode(content);
    // Shared fields: version, flags, method 0, time, date (1980-01-01), crc, sizes, name length, extra length.
    const common = new DataView(new ArrayBuffer(26));
    common.setUint16(0, 20, true);
    common.setUint16(8, 0x21, true);
    common.setUint32(10, crc32(data), true);
    common.setUint32(14, data.length, true);
    common.setUint32(18, data.length, true);
    common.setUint16(22, name.length, true);
    const shared = new Uint8Array(common.buffer);

    parts.push(Uint8Array.of(0x50, 0x4b, 3, 4), shared, name, data);

    const tail = new DataView(new ArrayBuffer(14));
    tail.setUint32(10, offset, true);
    central.push(Uint8Array.of(0x50, 0x4b, 1, 2, 20, 0), shared, new Uint8Array(tail.buffer), name);
    offset += 30 + name.length + data.length;
  }
  const centralSize = central.reduce((n, p) => n + p.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);

  const out = new Uint8Array(offset + centralSize + 22);
  let at = 0;
  for (const p of [...parts, ...central, new Uint8Array(end.buffer)]) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

export function buildDocx(paragraphs: DocxParagraph[]): Uint8Array<ArrayBuffer> {
  const links: string[] = [];
  const document = `${XML}<w:document xmlns:w="${W_NS}" xmlns:r="${REL}"><w:body>${paragraphs
    .map((p) => paragraphXml(p, links))
    .join('')}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1008" w:right="1008" w:bottom="1008" w:left="1008" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  return zip([
    ['[Content_Types].xml', CONTENT_TYPES],
    ['_rels/.rels', `${XML}<Relationships xmlns="${PKG_REL}"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="word/document.xml"/></Relationships>`],
    ['word/document.xml', document],
    ['word/_rels/document.xml.rels', `${XML}<Relationships xmlns="${PKG_REL}"><Relationship Id="rId1" Type="${REL}/styles" Target="styles.xml"/><Relationship Id="rId2" Type="${REL}/numbering" Target="numbering.xml"/>${links
      .map((url, i) => `<Relationship Id="link${i + 1}" Type="${REL}/hyperlink" Target="${escapeXml(url)}" TargetMode="External"/>`)
      .join('')}</Relationships>`],
    ['word/styles.xml', STYLES],
    ['word/numbering.xml', NUMBERING],
  ]);
}
