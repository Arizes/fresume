import { useEffect, useRef } from 'react';
import { ResumeDocument, SectionEntry } from '../types/resume';
import { clearMatch, companyKey, isOutdated, needsLookup, searchCompanies, withCompany } from './companySearch';
import { findLogoImage } from './logoImage';

const SECTIONS = ['experience', 'education'] as const;
const nameId = (entry: SectionEntry) => `${entry.id}|${companyKey(entry.subtitle)}`;

/**
 * Fills in the website and logo of jobs and schools as they are added: typed, written by the AI
 * chat or imported. Resumes in `known` when the page opens, and examples, are left as they are.
 * `apply` must not add an undo step, because the person did not make this change.
 */
export function useAutoLogos(
  doc: ResumeDocument,
  known: ResumeDocument[],
  apply: (docId: string, updater: (prev: ResumeDocument) => ResumeDocument) => void
) {
  const skip = useRef<Set<string> | null>(null);
  const leaveAlone = (docs: ResumeDocument[]) => {
    skip.current ??= new Set();
    for (const d of docs) for (const s of SECTIONS) for (const e of d.sections[s] || []) skip.current.add(nameId(e));
  };
  if (!skip.current) leaveAlone(known);

  // The same switch hides logos and stops the lookups.
  const enabled = doc.type === 'resume' && doc.layout.showLogos !== false;

  useEffect(() => {
    if (!enabled) return;
    const updateEntry = (id: string, change: (entry: SectionEntry) => SectionEntry) =>
      apply(doc.id, (prev) => {
        let changed = false;
        const sections = { ...prev.sections };
        for (const s of SECTIONS) {
          sections[s] = (sections[s] || []).map((e) => {
            const next = e.id === id ? change(e) : e;
            changed ||= next !== e;
            return next;
          });
        }
        return changed ? { ...prev, sections } : prev;
      });

    // Waits for a pause, so half-typed names and AI answers still being written are not looked up.
    const timer = window.setTimeout(() => {
      const typing = document.activeElement?.closest('[data-company-entry]')?.getAttribute('data-company-entry');
      for (const section of SECTIONS) {
        for (const entry of doc.sections[section] || []) {
          if (entry.id === typing || !needsLookup(entry) || skip.current?.has(nameId(entry))) continue;
          const name = entry.subtitle ?? '';
          if (isOutdated(entry)) {
            updateEntry(entry.id, (e) =>
              isOutdated(e) ? { ...e, url: undefined, logoDataUrl: undefined, logoFor: undefined, logoAsk: undefined } : e
            );
          }
          void searchCompanies(name).then(async (companies) => {
            const company = clearMatch(name, companies);
            if (!company) return;
            const logo = await findLogoImage(company.domain);
            updateEntry(entry.id, (e) => (e.subtitle === name && needsLookup(e) ? withCompany(e, company, logo, true) : e));
          });
        }
      }
    }, 900);
    return () => window.clearTimeout(timer);
  }, [doc.id, doc.sections, enabled, apply]);

  return leaveAlone;
}
