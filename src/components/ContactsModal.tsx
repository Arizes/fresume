import React from 'react';
import {
  BookOpen,
  Code2,
  Dribbble,
  Github,
  Globe,
  Linkedin,
  Mail,
  MapPin,
  Phone,
  Twitter,
  X,
} from 'lucide-react';
import { HeaderData } from '../types/resume';

interface ContactsModalProps {
  open: boolean;
  onClose: () => void;
  header: HeaderData;
  onUpdateHeader: (field: keyof HeaderData, value: string) => void;
}

const FIELDS: Array<{
  key: keyof HeaderData;
  label: string;
  placeholder: string;
  icon: React.ReactNode;
}> = [
  { key: 'email', label: 'Email', placeholder: 'alex@example.com', icon: <Mail className="h-4 w-4" /> },
  { key: 'phone', label: 'Phone', placeholder: '+1 (555) 234-8910', icon: <Phone className="h-4 w-4" /> },
  { key: 'location', label: 'Location', placeholder: 'Austin, TX', icon: <MapPin className="h-4 w-4" /> },
  { key: 'website', label: 'Website / Portfolio', placeholder: 'alexrivera.dev', icon: <Globe className="h-4 w-4" /> },
  { key: 'linkedin', label: 'LinkedIn', placeholder: 'linkedin.com/in/alexrivera', icon: <Linkedin className="h-4 w-4" /> },
  { key: 'github', label: 'GitHub', placeholder: 'github.com/alexrivera', icon: <Github className="h-4 w-4" /> },
  { key: 'twitter', label: 'X / Twitter', placeholder: 'x.com/alexrivera', icon: <Twitter className="h-4 w-4" /> },
  { key: 'stackoverflow', label: 'Stack Overflow', placeholder: 'stackoverflow.com/users/...', icon: <Code2 className="h-4 w-4" /> },
  { key: 'dribbble', label: 'Dribbble / Behance', placeholder: 'dribbble.com/alexrivera', icon: <Dribbble className="h-4 w-4" /> },
  { key: 'medium', label: 'Medium / Blog', placeholder: 'medium.com/@alexrivera', icon: <BookOpen className="h-4 w-4" /> },
];

/** The right phone keyboard and autofill for each field. */
const INPUT: Partial<Record<keyof HeaderData, { type?: string; mode?: 'url' | 'email' | 'tel'; autoComplete?: string }>> = {
  email: { mode: 'email', autoComplete: 'email' },
  phone: { type: 'tel', mode: 'tel', autoComplete: 'tel' },
  website: { mode: 'url', autoComplete: 'url' },
  linkedin: { mode: 'url' },
  github: { mode: 'url' },
  twitter: { mode: 'url' },
  stackoverflow: { mode: 'url' },
  dribbble: { mode: 'url' },
  medium: { mode: 'url' },
};

export const ContactsModal: React.FC<ContactsModalProps> = ({
  open,
  onClose,
  header,
  onUpdateHeader,
}) => {
  if (!open) return null;

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs phone:items-end phone:p-0">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="contacts-modal-title"
        className="phone-panel w-full max-w-lg rounded-2xl phone:flex phone:max-h-[92dvh] phone:flex-col phone:rounded-b-none border border-slate-200 bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <div>
            <h3 id="contacts-modal-title" className="text-sm font-bold text-slate-900">
              Contact &amp; Social Links
            </h3>
            <p className="text-[11px] text-slate-500">
              Leave any optional field blank to hide it from your resume header.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="panel-scroll grid max-h-[65vh] phone:max-h-none phone:flex-1 grid-cols-1 gap-3 overflow-y-auto p-5 sm:grid-cols-2">
          {FIELDS.map((f) => (
            <label key={f.key} className="block text-xs">
              <span className="mb-1 flex items-center gap-1.5 font-medium text-slate-700">
                <span className="text-teal-600">{f.icon}</span>
                {f.label}
              </span>
              <input
                type={INPUT[f.key]?.type ?? 'text'}
                inputMode={INPUT[f.key]?.mode}
                autoComplete={INPUT[f.key]?.autoComplete ?? 'off'}
                autoCapitalize={f.key === 'location' ? 'words' : 'none'}
                spellCheck={false}
                value={(header[f.key] as string) || ''}
                onChange={(e) => onUpdateHeader(f.key, e.target.value)}
                placeholder={f.placeholder}
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-800 focus:border-teal-500 focus:outline-none"
              />
            </label>
          ))}
        </div>

        <div className="flex justify-end border-t border-slate-100 px-5 py-3 phone:pb-[max(0.75rem,env(safe-area-inset-bottom))] phone:[&>button]:w-full">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-teal-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
