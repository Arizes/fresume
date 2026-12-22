import { createId } from '../../data/defaultDocument';
import { SECTION_MAP, TEMPLATES, COLOR_THEMES, LANGUAGE_PROFICIENCIES } from '../../data/presets';
import { OpDiffItem, ResumeOp, TemplateRecommendation } from '../../types/assistant';
import { ResumeDocument, SectionEntry, SectionType, TemplateId } from '../../types/resume';
import { applyTemplate } from '../applyTemplate';

const VALID_TEMPLATE_IDS = new Set<string>(TEMPLATES.map((t) => t.id));
const VALID_THEME_IDS = new Set<string>(COLOR_THEMES.map((t) => t.id));
const VALID_HEADER_KEYS = new Set<string>([
  'fullName',
  'title',
  'summary',
  'email',
  'phone',
  'location',
  'website',
  'linkedin',
  'github',
]);

export function stripHtmlClean(text: string): string {
  return String(text || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isBlankEntry(entry: SectionEntry): boolean {
  return (
    !stripHtmlClean(entry.title) &&
    !stripHtmlClean(entry.subtitle || '') &&
    !stripHtmlClean(entry.description || '') &&
    !entry.startDate &&
    !entry.endDate &&
    !(entry.bullets || []).some((b) => stripHtmlClean(b))
  );
}

function clampText(val: unknown, maxLen = 600): string | undefined {
  if (typeof val !== 'string') return undefined;
  const cleaned = stripHtmlClean(val);
  return cleaned.slice(0, maxLen);
}

/** Models sometimes write "[job title]" instead of leaving a field out. */
const isPlaceholder = (text: string) => /^\[.*\]$/.test(text.trim());

function isValidSection(section: unknown): section is SectionType {
  if (typeof section !== 'string') return false;
  return Boolean(SECTION_MAP[section]) || section.startsWith('custom-');
}

const SECTION_ALIASES: Record<string, SectionType> = {
  work: 'experience', workexperience: 'experience', employment: 'experience', jobs: 'experience', job: 'experience',
  language: 'languages', project: 'projects', certificate: 'certificates', certifications: 'certificates',
  volunteering: 'volunteer', school: 'education', skill: 'skills',
};

/** Models sometimes rename a section or leave out the "fields" wrapper. Neither should lose a job. */
function normalizeOp(raw: Record<string, unknown>): Record<string, unknown> {
  const op = { ...raw };
  if (typeof op.section === 'string' && !isValidSection(op.section)) {
    const key = op.section.toLowerCase().replace(/[^a-z]/g, '');
    op.section = SECTION_ALIASES[key] ?? (isValidSection(key) ? key : op.section);
  }
  if ((op.op === 'upsertEntry' || op.op === 'setHeader') && op.fields === undefined) op.fields = raw;
  return op;
}

export function validateOps(rawOps: unknown): ResumeOp[] {
  if (!Array.isArray(rawOps)) return [];
  const valid: ResumeOp[] = [];

  for (const item of rawOps.slice(0, 40)) {
    if (!item || typeof item !== 'object') continue;
    const op = normalizeOp(item as Record<string, unknown>);

    switch (op.op) {
      case 'setHeader': {
        if (!op.fields || typeof op.fields !== 'object') break;
        const fields: Record<string, string> = {};
        for (const [k, v] of Object.entries(op.fields as Record<string, unknown>)) {
          if (!VALID_HEADER_KEYS.has(k) || typeof v !== 'string' || isPlaceholder(v)) continue;
          const maxLen = k === 'summary' ? 900 : 180;
          fields[k] = stripHtmlClean(v).slice(0, maxLen);
        }
        if (Object.keys(fields).length > 0) {
          valid.push({ op: 'setHeader', fields });
        }
        break;
      }

      case 'upsertEntry': {
        if (!isValidSection(op.section) || !op.fields || typeof op.fields !== 'object') break;
        const rawFields = op.fields as Record<string, unknown>;
        const fields: Partial<Omit<SectionEntry, 'id' | 'bullets'>> = {};
        const title = clampText(rawFields.title, 160);
        const subtitle = clampText(rawFields.subtitle, 160);
        const location = clampText(rawFields.location, 120);
        const startDate = clampText(rawFields.startDate, 30);
        const endDate = clampText(rawFields.endDate, 30);
        const description = clampText(rawFields.description, 500);
        const url = clampText(rawFields.url, 220);
        const proficiency = clampText(rawFields.proficiency, 80);

        // An empty title or employer means "unknown", so it must not erase one that is there.
        if (title && !isPlaceholder(title)) fields.title = title;
        if (subtitle && !isPlaceholder(subtitle)) fields.subtitle = subtitle;
        if (location !== undefined && !isPlaceholder(location)) fields.location = location;
        if (startDate !== undefined) fields.startDate = startDate;
        if (endDate !== undefined) fields.endDate = endDate;
        if (description !== undefined) fields.description = description;
        if (url !== undefined) fields.url = url;
        if (proficiency !== undefined) fields.proficiency = proficiency;
        if (typeof rawFields.level === 'number' && rawFields.level >= 1 && rawFields.level <= 5) {
          fields.level = Math.round(rawFields.level);
        }

        const bullets = Array.isArray(op.bullets)
          ? op.bullets
              .filter((b): b is string => typeof b === 'string' && stripHtmlClean(b).length > 0)
              .map((b) => stripHtmlClean(b).slice(0, 360))
              .slice(0, 8)
          : undefined;

        const matchObj =
          op.match && typeof op.match === 'object'
            ? {
                title: clampText((op.match as Record<string, unknown>).title, 160),
                subtitle: clampText((op.match as Record<string, unknown>).subtitle, 160),
              }
            : undefined;

        if (Object.keys(fields).length > 0 || (bullets && bullets.length > 0)) {
          valid.push({
            op: 'upsertEntry',
            section: op.section,
            id: typeof op.id === 'string' ? op.id : undefined,
            match: matchObj,
            fields,
            bullets,
          });
        }
        break;
      }

      case 'setBullets':
      case 'addBullets': {
        if (!isValidSection(op.section) || typeof op.id !== 'string' || !Array.isArray(op.bullets)) {
          break;
        }
        const bullets = op.bullets
          .filter((b): b is string => typeof b === 'string' && stripHtmlClean(b).length > 0)
          .map((b) => stripHtmlClean(b).slice(0, 360))
          .slice(0, 8);
        if (bullets.length > 0) {
          if (op.op === 'setBullets') {
            valid.push({ op: 'setBullets', section: op.section, id: op.id, bullets });
          } else {
            valid.push({ op: 'addBullets', section: op.section, id: op.id, bullets });
          }
        }
        break;
      }

      case 'editBullet': {
        if (
          !isValidSection(op.section) ||
          typeof op.id !== 'string' ||
          typeof op.index !== 'number' ||
          typeof op.text !== 'string'
        ) {
          break;
        }
        const text = stripHtmlClean(op.text).slice(0, 360);
        if (text) {
          valid.push({
            op: 'editBullet',
            section: op.section,
            id: op.id,
            index: Math.max(0, Math.floor(op.index)),
            text,
          });
        }
        break;
      }

      case 'removeEntry': {
        if (!isValidSection(op.section) || typeof op.id !== 'string') break;
        valid.push({ op: 'removeEntry', section: op.section, id: op.id });
        break;
      }

      case 'reorderEntries': {
        if (!isValidSection(op.section) || !Array.isArray(op.ids)) break;
        const ids = op.ids.filter((x): x is string => typeof x === 'string');
        if (ids.length > 0) {
          valid.push({ op: 'reorderEntries', section: op.section, ids });
        }
        break;
      }

      case 'setSkills': {
        if (!Array.isArray(op.items)) break;
        const section: 'skills' | 'technical-skills' | 'soft-skills' =
          op.section === 'technical-skills' || op.section === 'soft-skills' ? op.section : 'skills';
        const mode: 'merge' | 'replace' = op.mode === 'replace' ? 'replace' : 'merge';
        const items = op.items
          .filter(
            (s): s is { title: string; level?: number } =>
              Boolean(s) && typeof s === 'object' && typeof (s as { title?: unknown }).title === 'string'
          )
          .map((s) => ({
            title: stripHtmlClean(s.title).slice(0, 60),
            level:
              typeof s.level === 'number' ? Math.max(1, Math.min(5, Math.round(s.level))) : 4,
          }))
          .filter((s) => s.title.length > 0)
          .slice(0, 24);
        if (items.length > 0) {
          valid.push({ op: 'setSkills', section, items, mode });
        }
        break;
      }

      case 'setTarget': {
        const targetJobTitle = clampText(op.targetJobTitle, 140);
        const targetCompany = clampText(op.targetCompany, 140);
        const targetJobDescription = clampText(op.targetJobDescription, 4000);
        if (targetJobTitle || targetCompany || targetJobDescription) {
          valid.push({ op: 'setTarget', targetJobTitle, targetCompany, targetJobDescription });
        }
        break;
      }

      case 'setTemplate': {
        if (typeof op.templateId !== 'string' || !VALID_TEMPLATE_IDS.has(op.templateId)) break;
        const themeId =
          typeof op.themeId === 'string' && VALID_THEME_IDS.has(op.themeId)
            ? op.themeId
            : undefined;
        const reason = clampText(op.reason, 220) || 'Recommended layout for your profile.';
        valid.push({
          op: 'setTemplate',
          templateId: op.templateId as TemplateId,
          themeId,
          reason,
        });
        break;
      }
    }
  }

  return valid;
}

function ensureSectionInLayout(doc: ResumeDocument, section: SectionType): void {
  if (
    doc.layout.leftSections.includes(section) ||
    doc.layout.rightSections.includes(section)
  ) {
    return;
  }
  const meta = SECTION_MAP[section];
  if (meta?.defaultColumn === 'right') {
    doc.layout.rightSections = [...doc.layout.rightSections, section];
  } else {
    doc.layout.leftSections = [...doc.layout.leftSections, section];
  }
}

function fuzzyMatchEntry(
  entries: SectionEntry[],
  id?: string,
  match?: { title?: string; subtitle?: string }
): number {
  if (id) {
    const byId = entries.findIndex((e) => e.id === id);
    if (byId >= 0) return byId;
  }
  if (!match) return -1;
  const mTitle = match.title?.toLowerCase().trim();
  const mSub = match.subtitle?.toLowerCase().trim();
  return entries.findIndex((e) => {
    const eTitle = stripHtmlClean(e.title).toLowerCase();
    const eSub = stripHtmlClean(e.subtitle || '').toLowerCase();
    if (mTitle && mSub) {
      return (
        (eTitle.includes(mTitle) || mTitle.includes(eTitle)) &&
        (eSub.includes(mSub) || mSub.includes(eSub))
      );
    }
    if (mTitle) return eTitle === mTitle || eTitle.includes(mTitle);
    if (mSub) return eSub === mSub || eSub.includes(mSub);
    return false;
  });
}

/** Sort key for "newest first"; empty when an entry has no dates. */
function recency(entry: SectionEntry): string {
  const end = entry.endDate === 'present' ? '9999' : entry.endDate || entry.startDate || '';
  return end && `${end} ${entry.startDate || ''}`;
}

export function applyOps(
  sourceDoc: ResumeDocument,
  ops: ResumeOp[]
): { doc: ResumeDocument; diffs: OpDiffItem[]; touchedEntryIds: string[] } {
  if (ops.length === 0) {
    return { doc: sourceDoc, diffs: [], touchedEntryIds: [] };
  }

  const next: ResumeDocument = structuredClone(sourceDoc);
  const diffs: OpDiffItem[] = [];
  const touchedEntryIds: string[] = [];

  for (const op of ops) {
    switch (op.op) {
      case 'setHeader': {
        for (const [key, value] of Object.entries(op.fields)) {
          if (value === undefined) continue;
          const k = key as keyof typeof op.fields;
          const prevVal = stripHtmlClean(String(next.header[k] || ''));
          if (prevVal === value) continue;
          next.header[k] = value;
          const labelMap: Record<string, string> = {
            fullName: 'Full Name',
            title: 'Headline / Role',
            summary: 'Professional Summary',
            email: 'Email',
            phone: 'Phone',
            location: 'Location',
            website: 'Website',
            linkedin: 'LinkedIn',
            github: 'GitHub',
          };
          diffs.push({
            id: createId(),
            label: `Updated ${labelMap[key] || key}`,
            section: 'header',
            entryId: 'header',
            before: prevVal || undefined,
            after: value,
          });
          touchedEntryIds.push('header');
        }
        break;
      }

      case 'upsertEntry': {
        ensureSectionInLayout(next, op.section);
        const fields = { ...op.fields };
        // Keep the dots in step with the stated proficiency.
        if (op.section === 'languages' && fields.proficiency && fields.level === undefined) {
          fields.level = [5, 5, 4, 3, 2][LANGUAGE_PROFICIENCIES.indexOf(fields.proficiency)];
        }
        // Drop the empty starter rows so new content does not sit under placeholders.
        const list = (next.sections[op.section] || []).filter((e) => !isBlankEntry(e));
        const idx = fuzzyMatchEntry(
          list,
          op.id,
          op.match ?? (op.fields.title ? { title: op.fields.title, subtitle: op.fields.subtitle } : undefined)
        );
        const sectionLabel = SECTION_MAP[op.section]?.label || op.section;

        if (idx >= 0) {
          const prevEntry = list[idx];
          const updated: SectionEntry = {
            ...prevEntry,
            ...fields,
            bullets: op.bullets ? op.bullets : prevEntry.bullets,
          };
          list[idx] = updated;
          next.sections[op.section] = list;
          diffs.push({
            id: createId(),
            label: `Updated ${sectionLabel}: ${updated.title || updated.subtitle || 'entry'}`,
            section: op.section,
            entryId: updated.id,
            before: prevEntry.title,
            after: `${updated.title}${updated.subtitle ? ` · ${updated.subtitle}` : ''}`,
          });
          touchedEntryIds.push(updated.id);
        } else {
          const newEntry: SectionEntry = {
            id: createId(),
            title: '',
            ...fields,
            bullets: op.bullets && op.bullets.length > 0 ? op.bullets : undefined,
          };
          // Newest first. Entries without dates keep the order they arrived in.
          const when = recency(newEntry);
          const older = when ? list.findIndex((e) => recency(e) && recency(e) < when) : -1;
          next.sections[op.section] =
            older >= 0 ? [...list.slice(0, older), newEntry, ...list.slice(older)] : [...list, newEntry];
          diffs.push({
            id: createId(),
            label: `Added to ${sectionLabel}: ${newEntry.title || newEntry.subtitle || 'entry'}`,
            section: op.section,
            entryId: newEntry.id,
            after: `${newEntry.title}${newEntry.subtitle ? ` at ${newEntry.subtitle}` : ''}`,
          });
          touchedEntryIds.push(newEntry.id);
        }
        break;
      }

      case 'setBullets': {
        const list = [...(next.sections[op.section] || [])];
        const idx = list.findIndex((e) => e.id === op.id);
        if (idx >= 0) {
          const entry = list[idx];
          const prevCount = entry.bullets?.length || 0;
          list[idx] = { ...entry, bullets: op.bullets };
          next.sections[op.section] = list;
          diffs.push({
            id: createId(),
            label: `Updated bullets for ${stripHtmlClean(entry.title)}`,
            section: op.section,
            entryId: entry.id,
            before: `${prevCount} bullet${prevCount === 1 ? '' : 's'}`,
            after: `${op.bullets.length} bullet${op.bullets.length === 1 ? '' : 's'}`,
          });
          touchedEntryIds.push(entry.id);
        }
        break;
      }

      case 'addBullets': {
        const list = [...(next.sections[op.section] || [])];
        const idx = list.findIndex((e) => e.id === op.id);
        if (idx >= 0) {
          const entry = list[idx];
          const existing = entry.bullets || [];
          const existingLower = new Set(existing.map((b) => stripHtmlClean(b).toLowerCase()));
          const additions = op.bullets.filter((b) => !existingLower.has(b.toLowerCase()));
          if (additions.length > 0) {
            list[idx] = { ...entry, bullets: [...existing, ...additions] };
            next.sections[op.section] = list;
            diffs.push({
              id: createId(),
              label: `Added ${additions.length} bullet${additions.length === 1 ? '' : 's'} to ${stripHtmlClean(entry.title)}`,
              section: op.section,
              entryId: entry.id,
              after: additions[0],
            });
            touchedEntryIds.push(entry.id);
          }
        }
        break;
      }

      case 'editBullet': {
        const list = [...(next.sections[op.section] || [])];
        const idx = list.findIndex((e) => e.id === op.id);
        if (idx >= 0) {
          const entry = list[idx];
          const bullets = [...(entry.bullets || [])];
          if (op.index >= 0 && op.index < bullets.length) {
            const before = stripHtmlClean(bullets[op.index]);
            bullets[op.index] = op.text;
            list[idx] = { ...entry, bullets };
            next.sections[op.section] = list;
            diffs.push({
              id: createId(),
              label: `Revised bullet in ${stripHtmlClean(entry.title)}`,
              section: op.section,
              entryId: entry.id,
              before,
              after: op.text,
            });
            touchedEntryIds.push(entry.id);
          }
        }
        break;
      }

      case 'removeEntry': {
        const list = [...(next.sections[op.section] || [])];
        const idx = list.findIndex((e) => e.id === op.id);
        if (idx >= 0) {
          const removed = list[idx];
          list.splice(idx, 1);
          next.sections[op.section] = list;
          diffs.push({
            id: createId(),
            label: `Removed ${stripHtmlClean(removed.title)}`,
            section: op.section,
            before: stripHtmlClean(removed.title),
          });
        }
        break;
      }

      case 'reorderEntries': {
        const list = [...(next.sections[op.section] || [])];
        const map = new Map(list.map((e) => [e.id, e]));
        const reordered: SectionEntry[] = [];
        for (const id of op.ids) {
          const found = map.get(id);
          if (found) {
            reordered.push(found);
            map.delete(id);
          }
        }
        for (const rest of map.values()) reordered.push(rest);
        next.sections[op.section] = reordered;
        diffs.push({
          id: createId(),
          label: `Reordered ${SECTION_MAP[op.section]?.label || op.section}`,
          section: op.section,
        });
        break;
      }

      case 'setSkills': {
        const section: SectionType = op.section || 'skills';
        ensureSectionInLayout(next, section);
        const existing = (next.sections[section] || []).filter((e) => !isBlankEntry(e));
        if (op.mode === 'replace') {
          next.sections[section] = op.items.map((item) => ({
            id: createId(),
            title: item.title,
            level: item.level ?? 4,
          }));
          diffs.push({
            id: createId(),
            label: `Replaced skills (${op.items.length})`,
            section,
            after: op.items.map((i) => i.title).join(', '),
          });
        } else {
          const seen = new Set(existing.map((e) => stripHtmlClean(e.title).toLowerCase()));
          const added: SectionEntry[] = [];
          for (const item of op.items) {
            if (!seen.has(item.title.toLowerCase())) {
              seen.add(item.title.toLowerCase());
              added.push({ id: createId(), title: item.title, level: item.level ?? 4 });
            }
          }
          if (added.length > 0) {
            next.sections[section] = [...existing, ...added];
            diffs.push({
              id: createId(),
              label: `Added ${added.length} skill${added.length === 1 ? '' : 's'}`,
              section,
              entryId: added[0].id,
              after: added.map((a) => a.title).join(', '),
            });
            touchedEntryIds.push(added[0].id);
          }
        }
        break;
      }

      case 'setTarget': {
        if (op.targetJobTitle !== undefined) next.targetJobTitle = op.targetJobTitle;
        if (op.targetCompany !== undefined) next.targetCompany = op.targetCompany;
        if (op.targetJobDescription !== undefined) {
          next.targetJobDescription = op.targetJobDescription;
        }
        diffs.push({
          id: createId(),
          label: `Set target role${op.targetJobTitle ? `: ${op.targetJobTitle}` : ''}`,
          section: 'target',
          after: [op.targetJobTitle, op.targetCompany].filter(Boolean).join(' @ ') || 'Job description saved',
        });
        break;
      }

      case 'setTemplate': {
        const tpl = TEMPLATES.find((t) => t.id === op.templateId);
        if (tpl) {
          const prevName = TEMPLATES.find((t) => t.id === next.templateId)?.name || next.templateId;
          Object.assign(next, applyTemplate(next, tpl));
          if (op.themeId) next.themeId = op.themeId;
          diffs.push({
            id: createId(),
            label: `Switched template to ${tpl.name}`,
            section: 'template',
            before: prevName,
            after: tpl.name,
          });
        }
        break;
      }
    }
  }

  if (diffs.length > 0) {
    next.updatedAt = new Date().toISOString();
  }

  return { doc: next, diffs, touchedEntryIds };
}

export function recommendTemplatesForDoc(
  doc: ResumeDocument,
  goalHint = ''
): TemplateRecommendation[] {
  const combined = `${doc.header.title} ${doc.targetJobTitle || ''} ${goalHint}`.toLowerCase();
  const expCount = (doc.sections.experience || []).length;
  const skillCount = (doc.sections.skills || []).length;

  const isTech =
    /engineer|developer|software|data|devops|cloud|cyber|architect|ml|ai|frontend|backend|fullstack|sre|qa|it\b/.test(
      combined
    );
  const isCreative =
    /design|ux|ui|creative|brand|marketing|content|video|art|product designer|copywriter/.test(
      combined
    );
  const isExec =
    /director|vp|vice president|chief|cto|ceo|cfo|head of|principal|staff|lead|manager|executive/.test(
      combined
    );
  const isStudent =
    doc.preferences.experienceLevel === 'student' ||
    doc.preferences.experienceLevel === 'graduate' ||
    /intern|student|graduate|entry|junior/.test(combined);

  const recs: TemplateRecommendation[] = [];

  if (isTech) {
    recs.push({
      templateId: 'precision',
      reason: 'Swiss-grid technical layout with crisp skill chips and 64/36 balance.',
    });
    recs.push({
      templateId: 'tech',
      reason: 'Built for engineering roles with strong project and technical skill hierarchy.',
    });
    recs.push({
      templateId: 'modern',
      reason: 'Clean two-column split that scans smoothly for both recruiters and ATS.',
    });
  } else if (isCreative) {
    recs.push({
      templateId: 'creative',
      reason: 'Expressive banner header that highlights portfolio links and visual craft.',
    });
    recs.push({
      templateId: 'pulse',
      reason: 'Modern ribbon accent with balanced whitespace for design and marketing roles.',
    });
    recs.push({
      templateId: 'impact',
      reason: 'Bold headline hierarchy that makes key campaign results stand out.',
    });
  } else if (isExec) {
    recs.push({
      templateId: 'heritage',
      reason: 'Editorial single-column serif layout suited for leadership and executive scope.',
    });
    recs.push({
      templateId: 'executive',
      reason: 'Classic executive framing with clear strategic summary and leadership timeline.',
    });
    recs.push({
      templateId: 'impact',
      reason: 'High-contrast modern executive style that emphasizes measurable outcomes.',
    });
  } else if (isStudent) {
    recs.push({
      templateId: 'college',
      reason: 'Prioritizes education, coursework, and projects for students and new grads.',
    });
    recs.push({
      templateId: 'simple',
      reason: 'Clean single-column ATS-safe layout that keeps a 1-page resume sharp.',
    });
    recs.push({
      templateId: 'foundation',
      reason: 'Structured 62/38 layout that balances projects with technical skills.',
    });
  } else if (expCount >= 4 || skillCount >= 10) {
    recs.push({
      templateId: 'foundation',
      reason: 'Compact 62/38 structure that fits rich experience without crowding.',
    });
    recs.push({
      templateId: 'professional',
      reason: 'Recruiter-favorite 3-zone header ideal for experienced multi-role careers.',
    });
    recs.push({
      templateId: 'minimalist',
      reason: 'ATS-friendly single-column flow that maximizes breathing room.',
    });
  } else {
    recs.push({
      templateId: 'modern',
      reason: 'Versatile modern split layout that works across most industries.',
    });
    recs.push({
      templateId: 'professional',
      reason: 'Polished corporate look with clear chronology and scannable skills.',
    });
    recs.push({
      templateId: 'minimalist',
      reason: 'Ultra-clean single-column design optimized for strict ATS parsers.',
    });
  }

  return recs.slice(0, 3);
}

export function serializeDocForLlm(doc: ResumeDocument): string {
  const compactSections: Record<string, unknown[]> = {};
  const activeSections = [...doc.layout.leftSections, ...doc.layout.rightSections];
  for (const sec of activeSections) {
    const entries = doc.sections[sec];
    const filled = (entries || []).filter((e) => !isBlankEntry(e));
    if (filled.length === 0) continue;
    compactSections[sec] = filled.slice(0, 24).map((e) => ({
      id: e.id,
      title: stripHtmlClean(e.title),
      subtitle: e.subtitle ? stripHtmlClean(e.subtitle) : undefined,
      location: e.location ? stripHtmlClean(e.location) : undefined,
      startDate: e.startDate,
      endDate: e.endDate,
      description: e.description ? stripHtmlClean(e.description) : undefined,
      proficiency: e.proficiency,
      bullets: e.bullets?.map((b) => stripHtmlClean(b)).filter(Boolean),
    }));
  }

  return JSON.stringify(
    {
      templateId: doc.templateId,
      targetJobTitle: doc.targetJobTitle || undefined,
      targetCompany: doc.targetCompany || undefined,
      header: {
        fullName: stripHtmlClean(doc.header.fullName),
        title: stripHtmlClean(doc.header.title),
        summary: stripHtmlClean(doc.header.summary),
        email: doc.header.email,
        phone: doc.header.phone,
        location: doc.header.location,
        linkedin: doc.header.linkedin,
        github: doc.header.github,
        website: doc.header.website,
      },
      sections: compactSections,
    },
    (_key, value) => (value === '' ? undefined : value)
  );
}
