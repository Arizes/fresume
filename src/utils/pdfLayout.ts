/**
 * Rebuilds reading order from positioned PDF text.
 *
 * Resume PDFs are often two-column (main column + sidebar). Reading them
 * line-by-line across the page interleaves both columns ("WORK EXPERIENCE |
 * SKILLS"), which destroys every section heading. This module:
 *   1. groups glyph runs into visual lines and splits lines into segments at
 *      wide gaps (pills, icons, right-aligned dates),
 *   2. finds a vertical gutter (an x position almost no text crosses),
 *   3. emits the header (everything above the first section heading) in
 *      natural order, then each column top-to-bottom,
 *   4. re-joins wrapped paragraph lines and marks indented paragraphs as
 *      bullets so the text parser can build entries from them.
 */

export interface PdfItem {
  str: string;
  x: number;
  y: number; // baseline, PDF space (grows upward)
  w: number;
  size: number;
}

export interface PdfPage {
  width: number;
  items: PdfItem[];
}

interface Seg {
  x: number;
  end: number;
  y: number;
  size: number;
  text: string;
}

interface Row {
  y: number;
  size: number;
  segs: Seg[];
}

const BULLET_START = /^[•\-*▪●◦‣⁃○■□➢➤►▶✓✔·–—\uE000-\uF8FF]/;

function buildRows(items: PdfItem[]): Row[] {
  const sorted = items
    .filter((it) => it.str.length > 0)
    .sort((a, b) => b.y - a.y || a.x - b.x);

  const rows: { y: number; size: number; parts: PdfItem[] }[] = [];
  for (const it of sorted) {
    const tol = Math.max(2, it.size * 0.35);
    let row = rows.find((r) => Math.abs(r.y - it.y) < tol);
    if (!row) {
      row = { y: it.y, size: it.size, parts: [] };
      rows.push(row);
    }
    row.parts.push(it);
    if (it.str.trim()) row.size = Math.max(row.size, it.size);
  }

  const out: Row[] = [];
  for (const row of rows) {
    row.parts.sort((a, b) => a.x - b.x);
    const segs: Seg[] = [];
    let cur: Seg | null = null;
    for (const p of row.parts) {
      if (!p.str.trim()) {
        // Whitespace run: only matters as a word separator.
        if (cur && !cur.text.endsWith(' ')) cur.text += ' ';
        continue;
      }
      const gap = cur ? p.x - cur.end : Infinity;
      if (!cur || gap > Math.max(p.size, row.size) * 1.5) {
        cur = { x: p.x, end: p.x + p.w, y: row.y, size: p.size, text: p.str };
        segs.push(cur);
        continue;
      }
      if (gap > p.size * 0.18 && !cur.text.endsWith(' ') && !p.str.startsWith(' ')) cur.text += ' ';
      cur.text += p.str;
      cur.end = Math.max(cur.end, p.x + p.w);
      cur.size = Math.max(cur.size, p.size);
    }
    for (const s of segs) s.text = s.text.replace(/\s+/g, ' ').trim();
    const kept = segs.filter((s) => s.text);
    if (kept.length) out.push({ y: row.y, size: row.size, segs: kept });
  }
  return out.sort((a, b) => b.y - a.y);
}

/** Finds an x position that splits the page into two text columns, or null. */
function findGutter(rows: Row[], width: number): number | null {
  const segs = rows.flatMap((r) => r.segs);
  if (segs.length < 8) return null;

  let best: { x: number; crossings: number; run: number } | null = null;
  let runStart = -1;
  let prevCross = -1;
  for (let x = Math.round(width * 0.2); x <= Math.round(width * 0.8); x++) {
    const crossings = segs.filter((s) => s.x < x - 1 && s.end > x + 1).length;
    if (crossings !== prevCross) runStart = x;
    prevCross = crossings;
    const run = x - runStart;
    if (!best || crossings < best.crossings || (crossings === best.crossings && run > best.run)) {
      best = { x: runStart + run / 2, crossings, run };
    }
  }
  if (!best || best.run < 6) return null;

  const allowed = Math.max(1, Math.floor(rows.length * 0.06));
  if (best.crossings > allowed) return null;

  const g = best.x;
  const left = segs.filter((s) => s.end <= g);
  const right = segs.filter((s) => s.x >= g);
  if (left.length < 4 || right.length < 4) return null;

  // Right-aligned dates in a single-column layout are not a column.
  const wordy = right.filter((s) => !/\d{4}/.test(s.text) && /[a-z]{3}/i.test(s.text)).length;
  if (wordy < 3) return null;

  // And the right column has a shared left edge (not scattered right-aligned dates).
  const minRight = Math.min(...right.map((s) => s.x));
  const aligned = right.filter((s) => s.x - minRight < 12).length;
  if (aligned < 3) return null;

  return g;
}

interface ColLine {
  x: number;
  end: number;
  y: number;
  size: number;
  text: string;
}

function rowToLine(segs: Seg[]): ColLine | null {
  if (!segs.length) return null;
  return {
    x: segs[0].x,
    end: segs[segs.length - 1].end,
    y: segs[0].y,
    size: Math.max(...segs.map((s) => s.size)),
    text: segs.map((s) => s.text).join(' | '),
  };
}

/**
 * Joins wrapped lines of one column back into paragraphs and prefixes
 * indented body paragraphs with a bullet.
 */
function reflowColumn(lines: ColLine[], isHeading: (t: string) => boolean): string[] {
  if (!lines.length) return [];
  const colEnd = Math.max(...lines.map((l) => l.end));
  const baseX = Math.min(...lines.map((l) => l.x));
  // Body text size = the most common line size; bigger lines are titles and never wrap-merge.
  const sizeCount = new Map<number, number>();
  for (const l of lines) sizeCount.set(Math.round(l.size * 2) / 2, (sizeCount.get(Math.round(l.size * 2) / 2) || 0) + 1);
  const bodySize = [...sizeCount.entries()].sort((a, b) => b[1] - a[1])[0][0];

  type Para = { line: ColLine; text: string; merged: boolean; last: ColLine };
  const paras: Para[] = [];
  for (const line of lines) {
    const prev = paras[paras.length - 1];
    if (prev && !line.text.includes(' | ') && !prev.text.includes(' | ')) {
      const p = prev.last;
      const startedWithBullet = BULLET_START.test(prev.text);
      const sameIndent =
        Math.abs(line.x - p.x) < 3 || (startedWithBullet && line.x > prev.line.x && line.x - prev.line.x < 22);
      // A line that starts lower-case continues the sentence above, however short that line was.
      const wrapped = p.end - p.x > 0.72 * (colEnd - p.x) || /^[a-z0-9%(]/.test(line.text);
      // Wrapped lines sit about 1.2–1.3 line-heights apart; separate paragraphs (bullets drawn as images) leave more.
      const close = p.y - line.y < Math.max(p.size, line.size) * 1.45;
      // Only prose wraps: short list items (skills, contacts) in narrow sidebars must stay apart.
      const prose = p.text.split(' ').length >= 5 || /^[a-z(]/.test(line.text);
      if (
        sameIndent &&
        wrapped &&
        prose &&
        close &&
        Math.abs(line.size - p.size) < 0.6 &&
        p.size <= bodySize + 0.75 &&
        !BULLET_START.test(line.text) &&
        !isHeading(line.text) &&
        !isHeading(prev.text)
      ) {
        prev.text = /-$/.test(prev.text) && /^[a-z]/.test(line.text)
          ? prev.text + line.text
          : `${prev.text} ${line.text}`;
        prev.merged = true;
        prev.last = line;
        continue;
      }
    }
    paras.push({ line, text: line.text, merged: false, last: line });
  }

  return paras.map((p, i) => {
    const indent = p.line.x - baseX;
    const bodyLike = p.merged || p.text.length > 40;
    // An entry title is followed by a short line at the same indent (company / school),
    // e.g. "Software Engineering Summer Apprenticeship" → "Infosys". Bullets are not.
    const next = paras[i + 1];
    const titleLike =
      !p.merged &&
      !/[.;:]$/.test(p.text) &&
      !!next &&
      !next.merged &&
      Math.abs(next.line.x - p.line.x) < 3 &&
      next.text.length <= 40 &&
      !BULLET_START.test(next.text) &&
      !isHeading(next.text);
    if (
      !titleLike &&
      indent > 4 &&
      indent < 40 &&
      bodyLike &&
      !/^[a-z]/.test(p.text) &&
      !BULLET_START.test(p.text) &&
      !p.text.includes(' | ') &&
      !isHeading(p.text)
    ) {
      return `• ${p.text}`;
    }
    return p.text;
  });
}

/**
 * Converts positioned text items from every page into ordered plain-text lines.
 * `isHeading` recognises section headings (used to find where the header ends
 * and to stop paragraph merging across headings).
 */
export function layoutPdfText(pages: PdfPage[], isHeading: (t: string) => boolean): string[] {
  const out: string[] = [];
  let lastGutter: number | null = null;

  pages.forEach((page, pageIdx) => {
    const rows = buildRows(page.items);
    if (!rows.length) return;

    // A full-width header (name, summary, contact bar) sits above the columns
    // and crosses the gutter, so look for columns only below the first heading.
    const firstHeading = pageIdx === 0 ? rows.findIndex((r) => r.segs.some((s) => isHeading(s.text))) : -1;
    let gutter = findGutter(firstHeading > 0 ? rows.slice(firstHeading) : rows, page.width);
    if (gutter === null && lastGutter !== null) {
      // Continuation pages often have too little text to detect on their own.
      const g: number = lastGutter;
      const crossings = rows.flatMap((r) => r.segs).filter((s) => s.x < g - 1 && s.end > g + 1).length;
      if (crossings <= Math.max(1, Math.floor(rows.length * 0.06))) gutter = g;
    }
    if (gutter !== null) lastGutter = gutter;

    // Header = rows above the first section heading (first page only).
    let bodyStart = 0;
    if (pageIdx === 0) {
      const idx = rows.findIndex((r) => r.segs.some((s) => isHeading(s.text)));
      bodyStart = idx > 0 ? idx : 0;
      for (let i = 0; i < bodyStart; i++) {
        const line = rowToLine(rows[i].segs);
        if (line) out.push(line.text);
      }
    }

    const body = rows.slice(bodyStart);
    if (gutter === null) {
      out.push(...reflowColumn(body.map((r) => rowToLine(r.segs)!).filter(Boolean), isHeading));
      return;
    }

    // Split into bands at full-width rows; inside a band read left column, then right.
    const g = gutter;
    let leftLines: ColLine[] = [];
    let rightLines: ColLine[] = [];
    let first = pageIdx === 0 && bodyStart === 0;
    const flush = () => {
      if (first) {
        // No full-width header: the name/title sit above the first heading of one
        // column (often the main column, beside a sidebar). Emit those lines first,
        // starting with the column that holds the biggest text (the name).
        first = false;
        const pre = (ls: ColLine[]) => {
          const i = ls.findIndex((l) => isHeading(l.text));
          return i === -1 ? 0 : i;
        };
        const cols = [leftLines, rightLines]
          .map((ls) => ({ ls, n: pre(ls), max: Math.max(0, ...ls.slice(0, pre(ls)).map((l) => l.size)) }))
          .sort((a, b) => b.max - a.max);
        for (const c of cols) out.push(...c.ls.slice(0, c.n).map((l) => l.text));
        leftLines = leftLines.slice(cols.find((c) => c.ls === leftLines)!.n);
        rightLines = rightLines.slice(cols.find((c) => c.ls === rightLines)!.n);
      }
      out.push(...reflowColumn(leftLines, isHeading), ...reflowColumn(rightLines, isHeading));
      leftLines = [];
      rightLines = [];
    };
    for (const row of body) {
      if (row.segs.some((s) => s.x < g - 1 && s.end > g + 1)) {
        flush();
        out.push(rowToLine(row.segs)!.text);
        continue;
      }
      const l = rowToLine(row.segs.filter((s) => s.end <= g));
      const r = rowToLine(row.segs.filter((s) => s.x >= g));
      if (l) leftLines.push(l);
      if (r) rightLines.push(r);
    }
    flush();
  });

  return out;
}
