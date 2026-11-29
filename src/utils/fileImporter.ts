/**
 * Client-side resume text extraction. Nothing leaves the browser.
 *  - .txt / .md → read as text
 *  - .docx      → unzip word/document.xml with the native DecompressionStream
 *  - .pdf       → Mozilla pdf.js (lazy-loaded), lines rebuilt from glyph positions
 */

async function inflate(bytes: Uint8Array, format: 'deflate' | 'deflate-raw'): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Your browser cannot unzip files. Try a current Chrome, Edge, Firefox or Safari.');
  }
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  // Pipe instead of write-then-read: writing before reading deadlocks on large inputs.
  const stream = new Blob([copy]).stream().pipeThrough(new DecompressionStream(format));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function decodeXmlEntities(xml: string): string {
  return xml
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&amp;/g, '&');
}

async function readZipEntry(buffer: ArrayBuffer, wanted: string): Promise<string | null> {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const utf8 = new TextDecoder('utf-8');

  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i--) {
    if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06) {
      eocd = i;
      break;
    }
  }
  if (eocd === -1) throw new Error('This .docx file looks damaged (no ZIP directory found).');

  const count = view.getUint16(eocd + 10, true);
  let p = view.getUint32(eocd + 16, true);
  for (let i = 0; i < count; i++) {
    if (view.getUint32(p, true) !== 0x02014b50) break;
    const method = view.getUint16(p + 10, true);
    const compSize = view.getUint32(p + 20, true);
    const nameLen = view.getUint16(p + 28, true);
    const extraLen = view.getUint16(p + 30, true);
    const commentLen = view.getUint16(p + 32, true);
    const localOffset = view.getUint32(p + 42, true);
    const name = utf8.decode(bytes.subarray(p + 46, p + 46 + nameLen));
    if (name === wanted) {
      const lNameLen = view.getUint16(localOffset + 26, true);
      const lExtraLen = view.getUint16(localOffset + 28, true);
      const start = localOffset + 30 + lNameLen + lExtraLen;
      const data = bytes.subarray(start, start + compSize);
      if (method === 0) return utf8.decode(data);
      if (method === 8) return utf8.decode(await inflate(data, 'deflate-raw'));
      throw new Error('Unsupported compression inside .docx file.');
    }
    p += 46 + nameLen + extraLen + commentLen;
  }
  return null;
}

export async function extractTextFromDocx(buffer: ArrayBuffer): Promise<string> {
  const xml = await readZipEntry(buffer, 'word/document.xml');
  if (!xml) throw new Error('Could not find the document text inside this .docx file.');

  const body = xml.replace(/<w:br\b[^>]*\/>/g, '\n').replace(/<w:tab\b[^>]*\/>/g, '\t');
  const lines: string[] = [];
  for (const para of body.split(/<\/w:p>/i)) {
    const text = [...para.matchAll(/<w:t\b[^>]*>([\s\S]*?)<\/w:t>/gi)]
      .map((m) => decodeXmlEntities(m[1]))
      .join('')
      .replace(/[  ]+/g, ' ')
      .trim();
    if (!text) continue;
    // Word list items carry their bullet in numbering, not in the text.
    const isListItem = /<w:numPr\b/.test(para);
    for (const piece of text.split('\n')) {
      const t = piece.trim();
      if (t) lines.push(isListItem && !/^[•\-*▪●◦]/.test(t) ? `• ${t}` : t);
    }
  }
  return lines.join('\n');
}

type PdfTextItem = { str: string; transform: number[]; width: number; height: number };

export async function extractTextFromPdf(buffer: ArrayBuffer): Promise<string> {
  const pdfjs = await import('pdfjs-dist');
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

  const pdf = await pdfjs.getDocument({ data: new Uint8Array(buffer) }).promise;
  const out: string[] = [];

  for (let pageNo = 1; pageNo <= pdf.numPages; pageNo++) {
    const page = await pdf.getPage(pageNo);
    const content = await page.getTextContent();
    const items = (content.items as unknown[]).filter(
      (it): it is PdfTextItem => typeof (it as PdfTextItem).str === 'string'
    );

    // Group glyph runs into visual lines by baseline.
    type Line = { y: number; size: number; parts: { x: number; end: number; str: string }[] };
    const lines: Line[] = [];
    for (const it of items) {
      if (!it.str.trim() && it.str !== ' ') continue;
      const x = it.transform[4];
      const y = it.transform[5];
      const size = Math.abs(it.transform[3]) || it.height || 10;
      let line = lines.find((l) => Math.abs(l.y - y) < Math.max(2, size * 0.35));
      if (!line) {
        line = { y, size, parts: [] };
        lines.push(line);
      }
      line.parts.push({ x, end: x + it.width, str: it.str });
    }

    lines.sort((a, b) => b.y - a.y);
    for (const line of lines) {
      line.parts.sort((a, b) => a.x - b.x);
      let text = '';
      let prevEnd: number | null = null;
      for (const part of line.parts) {
        if (prevEnd !== null) {
          const gap = part.x - prevEnd;
          // Wide gaps usually separate a title from a right-aligned date.
          if (gap > line.size * 2.5) text += ' | ';
          else if (gap > line.size * 0.18 && !text.endsWith(' ') && !part.str.startsWith(' ')) text += ' ';
        }
        text += part.str;
        prevEnd = part.end;
      }
      const clean = text.replace(/\s+/g, ' ').replace(/(\s*\|\s*)+/g, ' | ').trim();
      if (clean && clean !== '|') out.push(clean);
    }
  }

  if (out.join('').replace(/\s/g, '').length < 20) {
    throw new Error(
      'This PDF has no selectable text (it is probably a scanned image). Upload the original .docx, or paste the text below.'
    );
  }
  return out.join('\n');
}

export async function extractResumeTextFromFile(file: File): Promise<string> {
  const ext = file.name.toLowerCase().split('.').pop() || '';
  if (ext === 'txt' || ext === 'md' || file.type.startsWith('text/')) {
    return file.text();
  }
  const buffer = await file.arrayBuffer();
  if (ext === 'docx') return extractTextFromDocx(buffer);
  if (ext === 'pdf') return extractTextFromPdf(buffer);
  if (ext === 'doc') {
    throw new Error('Old .doc files are not supported. Save it as .docx or PDF in Word, then import again.');
  }
  throw new Error(`".${ext}" files are not supported. Use PDF, DOCX, TXT, MD or a Fresumey JSON file.`);
}
