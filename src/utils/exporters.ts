import { SECTION_MAP } from '../data/presets';
import { ResumeDocument, SectionType } from '../types/resume';
import { formatDateRange } from './dateFormat';

function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+\n/g, '\n')
    .trim();
}

function safeFileSlug(title: string): string {
  return (title || 'fresumey')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'fresumey';
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Generates an ATS-style linear plain-text representation of the document
 * so users can inspect exactly how legacy parsers read their resume or export .txt.
 */
export function buildPlainTextResume(doc: ResumeDocument): string {
  const lines: string[] = [];

  lines.push(doc.header.fullName.toUpperCase());
  if (doc.layout.showTitle && doc.header.title) {
    lines.push(doc.header.title);
  }

  const contacts = [
    doc.header.email,
    doc.header.phone,
    doc.header.location,
    doc.header.website,
    doc.header.linkedin,
    doc.header.github,
    doc.header.twitter,
    doc.header.stackoverflow,
    doc.header.dribbble,
    doc.header.medium,
  ].filter((v) => Boolean(v && v.trim()));

  if (contacts.length > 0) {
    lines.push(contacts.join(' | '));
  }

  if (doc.type === 'cover-letter') {
    lines.push('');
    lines.push(doc.coverLetter.date);
    lines.push('');
    if (doc.coverLetter.recipientName) lines.push(doc.coverLetter.recipientName);
    if (doc.coverLetter.recipientTitle) lines.push(doc.coverLetter.recipientTitle);
    if (doc.coverLetter.companyName) lines.push(doc.coverLetter.companyName);
    if (doc.coverLetter.companyAddress) lines.push(doc.coverLetter.companyAddress);
    lines.push('');
    lines.push(doc.coverLetter.salutation);
    lines.push('');
    for (const p of doc.coverLetter.bodyParagraphs) {
      lines.push(stripHtml(p));
      lines.push('');
    }
    lines.push(doc.coverLetter.signOff);
    lines.push(doc.header.fullName);
    return lines.join('\n');
  }

  if (doc.layout.showSummary && doc.header.summary) {
    lines.push('');
    lines.push('PROFESSIONAL SUMMARY');
    lines.push('----------------------------------------');
    lines.push(stripHtml(doc.header.summary));
  }

  const orderedSections: SectionType[] = [
    ...doc.layout.leftSections,
    ...(doc.layout.singleColumn ? [] : doc.layout.rightSections),
  ];

  for (const sec of orderedSections) {
    const entries = doc.sections[sec] || [];
    if (entries.length === 0) continue;
    const customDef = (doc.customSections || []).find((c) => c.id === sec);
    const meta = SECTION_MAP[sec] || (customDef ? { label: customDef.label, kind: customDef.kind } : undefined);
    const heading = (doc.sectionTitles[sec] || meta?.label || sec).toUpperCase();

    lines.push('');
    lines.push(heading);
    lines.push('----------------------------------------');

    if (meta?.kind === 'skills' || meta?.kind === 'tags') {
      lines.push(entries.map((e) => e.title).filter(Boolean).join(', '));
      continue;
    }

    if (meta?.kind === 'languages') {
      for (const e of entries) {
        lines.push(`${e.title}${e.proficiency ? ` — ${e.proficiency}` : ''}`);
      }
      continue;
    }

    for (const e of entries) {
      const dateRange = formatDateRange(e.startDate, e.endDate, doc.preferences);
      const headerLine = [e.title, e.subtitle, e.location, dateRange].filter(Boolean).join(' | ');
      lines.push(headerLine);
      if (e.description) {
        lines.push(`  ${stripHtml(e.description)}`);
      }
      if (e.contactName || e.contactEmail) {
        lines.push(`  ${[e.contactName, e.contactEmail].filter(Boolean).join(' | ')}`);
      }
      for (const b of e.bullets || []) {
        const clean = stripHtml(b);
        if (clean) lines.push(`  - ${clean}`);
      }
      lines.push('');
    }
  }

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function exportPlainText(doc: ResumeDocument) {
  const txt = buildPlainTextResume(doc);
  const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
  triggerDownload(blob, `${safeFileSlug(doc.title)}.txt`);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Exports a clean, ATS-safe Word document (.doc) compatible with Microsoft Word,
 * Google Docs, and LibreOffice Writer without requiring any server or paid tier.
 */
export function exportWordDocument(doc: ResumeDocument) {
  const contacts = [
    doc.header.email,
    doc.header.phone,
    doc.header.location,
    doc.header.website,
    doc.header.linkedin,
    doc.header.github,
  ].filter((v) => Boolean(v && v.trim()));

  let bodyHtml = `
    <div style="border-bottom: 2px solid #1e293b; padding-bottom: 10pt; margin-bottom: 14pt;">
      <h1 style="margin: 0; font-size: 20pt; color: #0f172a;">${escapeHtml(doc.header.fullName)}</h1>
      ${
        doc.layout.showTitle && doc.header.title
          ? `<p style="margin: 3pt 0 6pt; font-size: 12pt; color: #0f766e; font-weight: bold;">${escapeHtml(doc.header.title)}</p>`
          : ''
      }
      <p style="margin: 0; font-size: 9.5pt; color: #475569;">${contacts.map(escapeHtml).join(' &nbsp;|&nbsp; ')}</p>
    </div>
  `;

  if (doc.type === 'cover-letter') {
    bodyHtml += `
      <p style="font-size: 10pt; color: #475569;">${escapeHtml(doc.coverLetter.date)}</p>
      <p style="font-size: 10.5pt; margin-top: 12pt;">
        <strong>${escapeHtml(doc.coverLetter.recipientName)}</strong><br/>
        ${escapeHtml(doc.coverLetter.recipientTitle)}<br/>
        ${escapeHtml(doc.coverLetter.companyName)}<br/>
        ${escapeHtml(doc.coverLetter.companyAddress)}
      </p>
      <p style="font-size: 10.5pt; margin-top: 14pt;">${escapeHtml(doc.coverLetter.salutation)}</p>
      ${doc.coverLetter.bodyParagraphs
        .map((p) => `<p style="font-size: 10.5pt; line-height: 1.5; margin-top: 10pt;">${escapeHtml(stripHtml(p))}</p>`)
        .join('')}
      <p style="font-size: 10.5pt; margin-top: 16pt;">${escapeHtml(doc.coverLetter.signOff)}<br/><strong>${escapeHtml(doc.header.fullName)}</strong></p>
    `;
  } else {
    if (doc.layout.showSummary && doc.header.summary) {
      bodyHtml += `
        <h2 style="font-size: 11pt; text-transform: uppercase; letter-spacing: 0.8pt; color: #0f766e; border-bottom: 1px solid #cbd5e1; padding-bottom: 3pt; margin-top: 14pt;">Professional Summary</h2>
        <p style="font-size: 10pt; line-height: 1.45; color: #1e293b;">${escapeHtml(stripHtml(doc.header.summary))}</p>
      `;
    }

    const orderedSections: SectionType[] = [
      ...doc.layout.leftSections,
      ...(doc.layout.singleColumn ? [] : doc.layout.rightSections),
    ];

    for (const sec of orderedSections) {
      const entries = doc.sections[sec] || [];
      if (entries.length === 0) continue;
      const customDef = (doc.customSections || []).find((c) => c.id === sec);
      const meta = SECTION_MAP[sec] || (customDef ? { label: customDef.label, kind: customDef.kind } : undefined);
      const heading = doc.sectionTitles[sec] || meta?.label || sec;

      bodyHtml += `<h2 style="font-size: 11pt; text-transform: uppercase; letter-spacing: 0.8pt; color: #0f766e; border-bottom: 1px solid #cbd5e1; padding-bottom: 3pt; margin-top: 14pt;">${escapeHtml(heading)}</h2>`;

      if (meta?.kind === 'skills' || meta?.kind === 'tags') {
        bodyHtml += `<p style="font-size: 10pt; color: #1e293b;">${entries
          .map((e) => escapeHtml(e.title))
          .join(' &bull; ')}</p>`;
      } else if (meta?.kind === 'languages') {
        bodyHtml += `<p style="font-size: 10pt; color: #1e293b;">${entries
          .map((e) => `<strong>${escapeHtml(e.title)}</strong>${e.proficiency ? ` (${escapeHtml(e.proficiency)})` : ''}`)
          .join(' &nbsp;|&nbsp; ')}</p>`;
      } else {
        for (const e of entries) {
          const dateRange = formatDateRange(e.startDate, e.endDate, doc.preferences);
          bodyHtml += `
            <div style="margin-top: 8pt;">
              <div style="font-size: 10.5pt;"><strong>${escapeHtml(e.title)}</strong>${
                e.subtitle ? ` — ${escapeHtml(e.subtitle)}` : ''
              }</div>
              ${
                dateRange || e.location
                  ? `<div style="font-size: 9pt; color: #64748b; font-style: italic;">${[dateRange, e.location]
                      .filter(Boolean)
                      .map((v) => escapeHtml(v!))
                      .join(' · ')}</div>`
                  : ''
              }
              ${
                e.description
                  ? `<p style="font-size: 10pt; margin: 3pt 0;">${escapeHtml(stripHtml(e.description))}</p>`
                  : ''
              }
              ${
                (e.bullets || []).length > 0
                  ? `<ul style="margin: 4pt 0 6pt 16pt; padding: 0; font-size: 10pt; line-height: 1.42;">${(e.bullets || [])
                      .map((b) => `<li>${escapeHtml(stripHtml(b))}</li>`)
                      .join('')}</ul>`
                  : ''
              }
            </div>
          `;
        }
      }
    }
  }

  const wordHtml = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(doc.title)}</title>
<style>
  body { font-family: Calibri, Arial, sans-serif; color: #1e293b; margin: 36pt; }
</style>
</head>
<body>${bodyHtml}</body>
</html>`;

  const blob = new Blob(['\ufeff', wordHtml], { type: 'application/msword;charset=utf-8' });
  triggerDownload(blob, `${safeFileSlug(doc.title)}.doc`);
}
