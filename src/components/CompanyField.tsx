import React, { useEffect, useId, useRef, useState } from 'react';
import { Building2 } from 'lucide-react';
import { SectionEntry } from '../types/resume';
import { Company, companyKey, withCompany } from '../utils/companySearch';
import { findLogoImage } from '../utils/logoImage';
import { searchPlaces } from '../utils/schoolSearch';

interface CompanyFieldProps {
  entry: SectionEntry;
  /** Suggests schools first. */
  education: boolean;
  onChangeEntry: (updater: (entry: SectionEntry) => SectionEntry) => void;
  /** The editable company name. */
  children: React.ReactNode;
}

const CompanyIcon: React.FC<{ domain: string }> = ({ domain }) => {
  const [failed, setFailed] = useState(false);
  return (
    <span className="grid h-7 w-7 shrink-0 place-items-center overflow-hidden rounded border border-slate-200 bg-white">
      {failed ? (
        <Building2 className="h-3.5 w-3.5 text-slate-400" />
      ) : (
        <img src={`/api/logo?domain=${encodeURIComponent(domain)}`} alt="" onError={() => setFailed(true)} className="h-full w-full object-contain p-px" />
      )}
    </span>
  );
};

/** Suggests companies while a name is typed. Choosing one adds its logo and link. */
export const CompanyField: React.FC<CompanyFieldProps> = ({ entry, education, onChangeEntry, children }) => {
  const listId = useId();
  const boxRef = useRef<HTMLSpanElement | null>(null);
  const [query, setQuery] = useState('');
  const [companies, setCompanies] = useState<Company[]>([]);
  const [active, setActive] = useState(-1);
  const open = companies.length > 0;

  const close = () => {
    setQuery('');
    setCompanies([]);
    setActive(-1);
  };

  useEffect(() => {
    if (query.trim().length < 2) {
      setCompanies([]);
      return;
    }
    let current = true;
    const timer = window.setTimeout(async () => {
      const found = await searchPlaces(query, education);
      if (!current) return;
      setCompanies(found);
      setActive(-1);
    }, 250);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [query, education]);

  // The name is a contenteditable element, so its screen reader state is set here.
  useEffect(() => {
    const field = boxRef.current?.querySelector<HTMLElement>('[contenteditable]');
    if (!field) return;
    field.setAttribute('role', 'combobox');
    field.setAttribute('aria-autocomplete', 'list');
    field.setAttribute('aria-expanded', String(open));
    field.setAttribute('aria-controls', listId);
    if (active >= 0) field.setAttribute('aria-activedescendant', `${listId}-${active}`);
    else field.removeAttribute('aria-activedescendant');
  }, [open, active, listId]);

  const choose = async (company: Company) => {
    const field = boxRef.current?.querySelector<HTMLElement>('[contenteditable]');
    const typed = field?.textContent?.trim() ?? '';
    // Keep a fuller name someone typed, such as "Acme Health" for "Acme".
    const name = companyKey(typed).startsWith(companyKey(company.name)) ? typed : company.name;
    if (field) {
      field.textContent = name;
      field.blur();
    }
    close();
    onChangeEntry((e) => withCompany({ ...e, subtitle: name }, company, undefined, false));
    const logo = await findLogoImage(company.domain);
    if (logo) onChangeEntry((e) => (e.url === `https://${company.domain}` ? { ...e, logoDataUrl: logo } : e));
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((i) => (i < 0 && step < 0 ? companies.length - 1 : (i + step + companies.length) % companies.length));
    } else if (e.key === 'Enter' && active >= 0) void choose(companies[active]);
    else if (e.key === 'Escape') close();
    else return;
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    // Only positioned while the list is open: browsers write positioned text into the PDF out of order.
    <span
      ref={boxRef}
      data-company-entry={entry.id}
      onInput={(e) => setQuery((e.target as HTMLElement).textContent ?? '')}
      onKeyDownCapture={onKeyDown}
      onBlur={close}
      className={open ? 'relative print:static' : undefined}
    >
      {children}
      {open && (
        <span
          id={listId}
          role="listbox"
          aria-label={education ? 'Schools' : 'Companies'}
          className="no-print absolute left-0 top-full z-40 mt-1 block w-72 max-w-[80vw] overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-left text-xs font-normal leading-normal text-slate-700 shadow-xl"
        >
          {companies.map((c, i) => (
            <span
              key={c.domain}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              // Keeps the cursor in the name until the click lands.
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(i)}
              onClick={() => void choose(c)}
              className={`flex cursor-pointer items-center gap-2 px-2.5 py-1.5 ${i === active ? 'bg-teal-50' : ''}`}
            >
              <CompanyIcon domain={c.domain} />
              <span className="min-w-0">
                <span className="block truncate font-semibold text-slate-900">{c.name}</span>
                <span className="block truncate text-slate-500">{c.domain}</span>
              </span>
            </span>
          ))}
        </span>
      )}
    </span>
  );
};
