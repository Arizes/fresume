/**
 * Pure client-side multi-format resume text extractor supporting:
 *  - .txt / .md (plain text)
 *  - .docx (OOXML ZIP extraction using browser DecompressionStream — zero dependencies)
 *  - .pdf (text-layer stream extraction for standard ATS-readable PDFs)
 */

function decodeXmlEntities(xml: string): string {
  return xml
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

async function inflateRawBytes(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Browser DecompressionStream API not available');
  }
  const ds = new DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  const copy = new Uint8Array(compressed.byteLength);
  copy.set(compressed);
  await writer.write(copy);
  await writer.close();
  const out = await new Response(ds.readable).arrayBuffer();
  return new Uint8Array(out);
}

async function inflateZlibBytes(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Browser DecompressionStream API not available');
  }
  const ds = new DecompressionStream('deflate');
  const writer = ds.writable.getWriter();
  const copy = new Uint8Array(compressed.byteLength);
  copy.set(compressed);
  await writer.write(copy);
  await writer.close();
  const out = await new Response(ds.readable).arrayBuffer();
  return new Uint8Array(out);
}

/**
 * Reads `word/document.xml` from a .docx ZIP archive purely in the browser.
 */
export async function extractTextFromDocx(buffer: ArrayBuffer): Promise<string> {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const decoder = new TextDecoder('utf-8');

  // Walk ZIP local file headers (PK\x03\x04) or Central Directory (PK\x01\x02)
  // Find End of Central Directory (PK\x05\x06) scanning backwards
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i--) {
    if (
      bytes[i] === 0x50 &&
      bytes[i + 1] === 0x4b &&
      bytes[i + 2] === 0x05 &&
      bytes[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }

  if (eocdOffset === -1) {
    throw new Error('Invalid DOCX archive (missing ZIP directory)');
  }

  const cdEntries = view.getUint16(eocdOffset + 10, true);
  let cdOffset = view.getUint32(eocdOffset + 16, true);

  let xmlText = '';

  for (let i = 0; i < cdEntries; i++) {
    if (
      cdOffset + 46 > bytes.length ||
      bytes[cdOffset] !== 0x50 ||
      bytes[cdOffset + 1] !== 0x4b ||
      bytes[cdOffset + 2] !== 0x01 ||
      bytes[cdOffset + 3] !== 0x02
    ) {
      break;
    }

    const compressionMethod = view.getUint16(cdOffset + 10, true);
    const compressedSize = view.getUint32(cdOffset + 20, true);
    const fileNameLen = view.getUint16(cdOffset + 28, true);
    const extraLen = view.getUint16(cdOffset + 30, true);
    const commentLen = view.getUint16(cdOffset + 32, true);
    const localHeaderOffset = view.getUint32(cdOffset + 42, true);

    const fileName = decoder.decode(bytes.subarray(cdOffset + 46, cdOffset + 46 + fileNameLen));

    if (fileName === 'word/document.xml') {
      const localNameLen = view.getUint16(localHeaderOffset + 26, true);
      const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
      const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
      const slice = bytes.subarray(dataStart, dataStart + compressedSize);

      if (compressionMethod === 0) {
        xmlText = decoder.decode(slice);
      } else if (compressionMethod === 8) {
        const inflated = await inflateRawBytes(slice);
        xmlText = decoder.decode(inflated);
      }
      break;
    }

    cdOffset += 46 + fileNameLen + extraLen + commentLen;
  }

  if (!xmlText) {
    throw new Error('Could not locate word/document.xml inside DOCX');
  }

  // Convert Word paragraphs (<w:p>) and line breaks (<w:br/>) into clean newlines
  const paragraphs = xmlText
    .replace(/<w:br\b[^>]*\/>/g, '\n')
    .replace(/<w:tab\b[^>]*\/>/g, ' ')
    .split(/<\/w:p>/i)
    .map((p) => {
      const runs = [...p.matchAll(/<w:t\b[^>]*>([\s\S]*?)<\/w:t>/gi)].map((m) =>
        decodeXmlEntities(m[1])
      );
      return runs.join('').trim();
    })
    .filter(Boolean);

  return paragraphs.join('\n');
}

function extractPdfOperatorsText(content: string): string[] {
  const lines: string[] = [];
  const btBlocks = content.match(/BT[\s\S]*?ET/g) || [];
  for (const block of btBlocks) {
    let current = '';
    // Match TJ arrays [(...) -12 (...)] TJ and Tj strings (...) Tj
    const tokens = block.match(/\[[^\]]*\]\s*TJ|\((?:\\.|[^\\)])*\)\s*Tj|T\*|TD|Td/g) || [];
    for (const tok of tokens) {
      if (tok === 'T*' || tok === 'TD' || tok === 'Td') {
        if (current.trim()) {
          lines.push(current.trim());
          current = '';
        }
        continue;
      }
      const strParts = tok.match(/\((?:\\.|[^\\)])*\)/g) || [];
      for (const raw of strParts) {
        const inner = raw
          .slice(1, -1)
          .replace(/\\n/g, '\n')
          .replace(/\\r/g, '')
          .replace(/\\t/g, ' ')
          .replace(/\\\(/g, '(')
          .replace(/\\\)/g, ')')
          .replace(/\\\\/g, '\\');
        current += inner;
      }
      if (tok.endsWith('TJ') || tok.endsWith('Tj')) {
        current += ' ';
      }
    }
    if (current.trim()) lines.push(current.trim());
  }
  return lines;
}

/**
 * Extracts selectable text from standard text-layer PDFs directly in the browser.
 * Handles both uncompressed and FlateDecode-compressed content streams.
 */
export async function extractTextFromPdf(buffer: ArrayBuffer): Promise<string> {
  const bytes = new Uint8Array(buffer);
  const latin1 = new TextDecoder('latin1').decode(bytes);
  const collected: string[] = [];

  // 1. Direct uncompressed BT...ET text blocks
  collected.push(...extractPdfOperatorsText(latin1));

  // 2. Inflate FlateDecode streams
  const streamRegex = /stream\r?\n/g;
  let match: RegExpExecArray | null;
  while ((match = streamRegex.exec(latin1)) !== null) {
    const start = match.index + match[0].length;
    const endIdx = latin1.indexOf('endstream', start);
    if (endIdx === -1) break;
    let end = endIdx;
    while (end > start && (bytes[end - 1] === 0x0a || bytes[end - 1] === 0x0d)) {
      end--;
    }
    if (end - start > 8 && end - start < 2_500_000) {
      const slice = bytes.subarray(start, end);
      // Zlib header usually starts with 0x78
      if (slice[0] === 0x78) {
        try {
          const inflated = await inflateZlibBytes(slice);
          const text = new TextDecoder('latin1').decode(inflated);
          if (text.includes('BT') && text.includes('ET')) {
            collected.push(...extractPdfOperatorsText(text));
          }
        } catch {
          // Non-text or unsupported predictor stream; skip gracefully
        }
      }
    }
  }

  const cleaned = collected
    .map((l) => l.replace(/[^\x20-\x7E\u00A0-\u024F\n]/g, ' ').replace(/\s+/g, ' ').trim())
    .filter((l) => l.length > 1);

  if (cleaned.length === 0) {
    throw new Error(
      'No readable text layer found in this PDF (it may be scanned or use custom font encoding). Try copying & pasting the text below, or uploading a .docx / .txt file.'
    );
  }

  return cleaned.join('\n');
}

export async function extractResumeTextFromFile(file: File): Promise<string> {
  const ext = file.name.toLowerCase().split('.').pop() || '';
  if (ext === 'txt' || ext === 'md' || file.type.startsWith('text/')) {
    return file.text();
  }
  const buffer = await file.arrayBuffer();
  if (ext === 'docx') {
    return extractTextFromDocx(buffer);
  }
  if (ext === 'pdf') {
    return extractTextFromPdf(buffer);
  }
  throw new Error(`Unsupported file format ".${ext}". Use JSON, DOCX, PDF, TXT, or MD.`);
}
