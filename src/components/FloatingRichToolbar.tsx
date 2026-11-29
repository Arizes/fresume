import React, { useEffect, useState } from 'react';
import {
  AlignJustify,
  AlignLeft,
  Bold,
  Italic,
  Link2,
  RemoveFormatting,
  Subscript,
  Superscript,
  Underline,
  Unlink,
} from 'lucide-react';

interface FloatingRichToolbarProps {
  targetEl: HTMLElement | null;
  onDismiss: () => void;
}

export const FloatingRichToolbar: React.FC<FloatingRichToolbarProps> = ({
  targetEl,
  onDismiss,
}) => {
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => {
    if (!targetEl) {
      setPos(null);
      return;
    }

    const updatePos = () => {
      if (!document.body.contains(targetEl)) {
        setPos(null);
        return;
      }
      const rect = targetEl.getBoundingClientRect();
      const top = Math.max(64, rect.top - 46);
      const left = Math.min(window.innerWidth - 360, Math.max(80, rect.left));
      setPos({ top, left });
    };

    updatePos();
    window.addEventListener('scroll', updatePos, true);
    window.addEventListener('resize', updatePos);
    return () => {
      window.removeEventListener('scroll', updatePos, true);
      window.removeEventListener('resize', updatePos);
    };
  }, [targetEl]);

  if (!targetEl || !pos) return null;

  const exec = (cmd: string, value?: string) => {
    document.execCommand(cmd, false, value);
    targetEl.dispatchEvent(new Event('input', { bubbles: true }));
  };

  const handleLink = () => {
    const url = window.prompt('Enter URL (https://...):', 'https://');
    if (url && url.trim()) {
      exec('createLink', url.trim());
    }
  };

  const btnClass =
    'p-1.5 rounded-md text-slate-700 hover:bg-teal-50 hover:text-teal-700 transition-colors cursor-pointer';

  return (
    <div
      role="dialog"
      aria-label="Rich text formatting toolbar"
      className="no-print fixed z-50 flex items-center gap-0.5 rounded-xl border border-slate-200 bg-white/95 px-2 py-1.5 shadow-lg backdrop-blur-md"
      style={{ top: pos.top, left: pos.left }}
      onMouseDown={(e) => e.preventDefault()}
    >
      <button type="button" title="Bold (Ctrl+B)" onClick={() => exec('bold')} className={btnClass}>
        <Bold className="h-3.5 w-3.5" />
      </button>
      <button type="button" title="Italic (Ctrl+I)" onClick={() => exec('italic')} className={btnClass}>
        <Italic className="h-3.5 w-3.5" />
      </button>
      <button type="button" title="Underline (Ctrl+U)" onClick={() => exec('underline')} className={btnClass}>
        <Underline className="h-3.5 w-3.5" />
      </button>
      <div className="mx-1 h-4 w-px bg-slate-200" />
      <button type="button" title="Subscript" onClick={() => exec('subscript')} className={btnClass}>
        <Subscript className="h-3.5 w-3.5" />
      </button>
      <button type="button" title="Superscript" onClick={() => exec('superscript')} className={btnClass}>
        <Superscript className="h-3.5 w-3.5" />
      </button>
      <div className="mx-1 h-4 w-px bg-slate-200" />
      <button type="button" title="Insert Link" onClick={handleLink} className={btnClass}>
        <Link2 className="h-3.5 w-3.5" />
      </button>
      <button type="button" title="Remove Link" onClick={() => exec('unlink')} className={btnClass}>
        <Unlink className="h-3.5 w-3.5" />
      </button>
      <div className="mx-1 h-4 w-px bg-slate-200" />
      <button type="button" title="Align Left" onClick={() => exec('justifyLeft')} className={btnClass}>
        <AlignLeft className="h-3.5 w-3.5" />
      </button>
      <button type="button" title="Justify" onClick={() => exec('justifyFull')} className={btnClass}>
        <AlignJustify className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="Clear Formatting"
        onClick={() => exec('removeFormat')}
        className={btnClass}
      >
        <RemoveFormatting className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="Close toolbar"
        onClick={onDismiss}
        className="ml-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-slate-400 hover:bg-slate-100 hover:text-slate-600"
      >
        ×
      </button>
    </div>
  );
};
