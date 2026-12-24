import React from 'react';
import {
  Bookmark,
  Briefcase,
  Download,
  FileCode2,
  FileJson,
  FileText,
  FileUp,
  LayoutGrid,
  Mail,
  Menu,
  Palette,
  ShieldCheck,
  Sparkles,
  Target,
  Wand2,
} from 'lucide-react';
import { SidebarTool } from '../LeftSidebar';
import { Sheet } from './Sheet';

interface RowProps {
  icon: React.ReactNode;
  label: string;
  hint: string;
  onClick: () => void;
}

const Row: React.FC<RowProps> = ({ icon, label, hint, onClick }) => (
  <li>
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-14 w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left active:bg-slate-100 cursor-pointer"
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-teal-50 text-teal-700" aria-hidden="true">
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-[15px] font-semibold text-slate-900">{label}</span>
        <span className="block text-[13px] leading-snug text-slate-600">{hint}</span>
      </span>
    </button>
  </li>
);

const icon = 'h-5 w-5';

interface PhoneNavProps {
  atsScore: number;
  onOpenTool: (tool: Exclude<SidebarTool, null>) => void;
  onOpenDesign: () => void;
  onOpenAssistant: () => void;
  moreOpen: boolean;
  onMoreChange: (open: boolean) => void;
  onOpenJobTracker: () => void;
}

/** The bar along the bottom of the editor on phones. */
export const PhoneNav: React.FC<PhoneNavProps> = ({
  atsScore,
  onOpenTool,
  onOpenDesign,
  onOpenAssistant,
  moreOpen,
  onMoreChange,
  onOpenJobTracker,
}) => {
  const tab =
    'relative flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium text-slate-600 active:bg-slate-100 cursor-pointer';
  const pick = (action: () => void) => () => {
    onMoreChange(false);
    action();
  };

  return (
    <>
      <nav
        aria-label="Editor tools"
        className="no-print fixed inset-x-0 bottom-0 z-30 flex border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
      >
        <button type="button" className={tab} onClick={() => onOpenTool('templates')}>
          <LayoutGrid className={icon} aria-hidden="true" />
          Templates
        </button>
        <button type="button" className={tab} onClick={onOpenDesign}>
          <Palette className={icon} aria-hidden="true" />
          Design
        </button>
        <button type="button" className={`${tab} font-semibold !text-teal-800`} onClick={onOpenAssistant} aria-haspopup="dialog">
          <Sparkles className={icon} aria-hidden="true" />
          Ask AI
        </button>
        <button type="button" className={tab} onClick={() => onOpenTool('ats')}>
          <ShieldCheck className={icon} aria-hidden="true" />
          <span>
            Check <span className="font-semibold text-teal-800">{atsScore}</span>
          </span>
        </button>
        <button type="button" className={tab} onClick={() => onMoreChange(true)} aria-haspopup="dialog">
          <Menu className={icon} aria-hidden="true" />
          More
        </button>
      </nav>

      <Sheet open={moreOpen} onClose={() => onMoreChange(false)} title="More tools">
        <ul className="-mx-2">
          <Row icon={<FileUp className={icon} />} label="Import a resume" hint="PDF, Word or text file" onClick={pick(() => onOpenTool('import'))} />
          <Row icon={<Target className={icon} />} label="Match a job" hint="Compare your resume with a job post" onClick={pick(() => onOpenTool('job-match'))} />
          <Row icon={<Wand2 className={icon} />} label="Writing toolkit" hint="Stronger bullet points and wording" onClick={pick(() => onOpenTool('optimizer'))} />
          <Row icon={<Mail className={icon} />} label="Cover letter" hint="In the same style as your resume" onClick={pick(() => onOpenTool('cover-letter'))} />
          <Row icon={<Briefcase className={icon} />} label="Job tracker" hint="Keep track of where you applied" onClick={pick(onOpenJobTracker)} />
          <Row icon={<Bookmark className={icon} />} label="Saved content" hint="Entries you saved to reuse" onClick={pick(() => onOpenTool('saved'))} />
        </ul>
      </Sheet>
    </>
  );
};

interface DownloadSheetProps {
  open: boolean;
  onClose: () => void;
  onPdf: () => void;
  onWord: () => void;
  onPlainText: () => void;
  onJson: () => void;
}

const isApple = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** File formats. The PDF comes from the phone's print screen, so this says what to tap there. */
export const DownloadSheet: React.FC<DownloadSheetProps> = ({ open, onClose, onPdf, onWord, onPlainText, onJson }) => {
  const pick = (action: () => void) => () => {
    onClose();
    action();
  };
  return (
    <Sheet open={open} onClose={onClose} title="Download">
      <button
        type="button"
        onClick={pick(onPdf)}
        className="mt-1 flex min-h-13 w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-base font-semibold text-white active:bg-teal-800 cursor-pointer"
      >
        <Download className={icon} aria-hidden="true" />
        Get the PDF
      </button>
      <p className="mt-2 text-[13px] leading-snug text-slate-600">
        {isApple()
          ? 'Your print screen opens. Tap the Share button there, then Save to Files.'
          : 'Your print screen opens. Choose “Save as PDF” as the printer, then tap the PDF button.'}
      </p>
      <ul className="-mx-2 mt-3 border-t border-slate-200 pt-2">
        <Row icon={<FileText className={icon} />} label="Word" hint="A .docx file you can edit" onClick={pick(onWord)} />
        <Row icon={<FileCode2 className={icon} />} label="Plain text" hint="For pasting into application forms" onClick={pick(onPlainText)} />
        <Row icon={<FileJson className={icon} />} label="Backup" hint="A file you can import on another device" onClick={pick(onJson)} />
      </ul>
    </Sheet>
  );
};
