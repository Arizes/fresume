import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, Search, Trash2 } from 'lucide-react';
import { SectionEntry } from '../types/resume';
import { entryLogo, logoDomain, websiteUrl } from '../utils/companyLink';
import { findLogo, readLogo } from '../utils/logoImage';

interface CompanyLinkPopupProps {
  entry: SectionEntry;
  /** "company", "school" or "organization" */
  noun: string;
  onChange: (fields: Pick<SectionEntry, 'url' | 'logoDataUrl'>) => void;
  onClose: () => void;
}

/** Edits the web address and logo of one job, school or other entry. */
export const CompanyLinkPopup: React.FC<CompanyLinkPopupProps> = ({ entry, noun, onChange, onClose }) => {
  const [address, setAddress] = useState(entry.url || '');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const logo = entryLogo(entry);
  const url = websiteUrl(address);

  /** False when the address can't be used, which is explained instead. */
  const saveAddress = (): boolean => {
    if (address.trim() && !url) {
      setMessage('That doesn’t look like a website. Try something like company.com.');
      return false;
    }
    if ((url ?? undefined) !== entry.url) onChange({ url: url ?? undefined });
    return true;
  };

  const finish = () => {
    if (saveAddress()) onClose();
  };
  const finishRef = useRef(finish);
  finishRef.current = finish;

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Element;
      if (!boxRef.current?.contains(target) && !target.closest('[data-logo-button]')) finishRef.current();
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);

  const applyLogo = async (blob: Blob) => {
    const { dataUrl, size } = await readLogo(blob);
    onChange({ logoDataUrl: dataUrl });
    setMessage(size < 64 ? 'This logo is small, so it may print a little soft. Upload a sharper one if you have it.' : null);
  };

  const lookUp = async () => {
    if (!saveAddress() || !url) return;
    const domain = logoDomain(url);
    if (!domain) {
      setMessage(`Your link is saved. To find the logo, use the ${noun}’s own website instead of a profile page.`);
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const blob = await findLogo(domain);
      if (blob) await applyLogo(blob);
      else setMessage('Your link is saved, but that website has no logo to use. You can upload one.');
    } catch {
      setMessage('Your link is saved, but the logo lookup isn’t working right now. Try again, or upload one.');
    } finally {
      setBusy(false);
    }
  };

  const upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      await applyLogo(file);
    } catch {
      setMessage('That picture couldn’t be opened. Try a PNG or JPG.');
    }
  };

  return (
    <div
      ref={boxRef}
      role="dialog"
      aria-label={`Logo and link for this ${noun}`}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      className="no-print absolute left-0 top-12 z-40 w-72 rounded-xl border border-slate-200 bg-white p-3 text-left text-xs font-normal leading-normal text-slate-700 shadow-xl"
    >
      <div className="mb-2 flex items-center justify-between font-semibold">
        <span>Logo and link</span>
        <button type="button" onClick={finish} className="text-slate-500 hover:text-slate-700 cursor-pointer">
          Done
        </button>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void lookUp();
        }}
      >
        <label className="block">
          <span className="block text-slate-500">Website of the {noun}</span>
          <input
            autoFocus
            type="text"
            inputMode="url"
            value={address}
            placeholder="company.com"
            onChange={(e) => {
              setAddress(e.target.value);
              setMessage(null);
            }}
            onBlur={() => (url || !address.trim()) && saveAddress()}
            className="mt-0.5 w-full rounded border border-slate-200 px-2 py-1.5"
          />
        </label>
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          <button
            type="submit"
            disabled={busy || !address.trim()}
            className="inline-flex items-center justify-center gap-1 rounded-lg bg-teal-700 px-2 py-1.5 font-semibold text-white hover:bg-teal-800 disabled:opacity-50 cursor-pointer"
          >
            <Search className="h-3 w-3" /> {busy ? 'Looking…' : 'Find logo'}
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 px-2 py-1.5 font-semibold hover:bg-slate-50 cursor-pointer"
          >
            <ImagePlus className="h-3 w-3" /> Upload
          </button>
        </div>
      </form>
      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={upload} className="hidden" />
      {message && <p role="status" className="mt-2 rounded-lg bg-amber-50 px-2 py-1.5 text-amber-900">{message}</p>}
      {logo && (
        <button
          type="button"
          onClick={() => onChange({ logoDataUrl: undefined })}
          className="mt-2 inline-flex items-center gap-1 text-slate-500 hover:text-rose-600 cursor-pointer"
        >
          <Trash2 className="h-3 w-3" /> Remove logo
        </button>
      )}
      <p className="mt-2 text-[11px] text-slate-500">
        The name becomes a link in your PDF and Word file. Finding a logo sends only the web address or company name.
      </p>
    </div>
  );
};
