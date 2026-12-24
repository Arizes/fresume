import React, { useEffect, useRef, useState } from 'react';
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
  /** Sits above the on-screen keyboard with bigger buttons, and leaves with the cursor. */
  phone?: boolean;
}

/** Height of the bottom bar, which the keyboard covers while it is open. */
const PHONE_NAV_PX = 56;

export const FloatingRichToolbar: React.FC<FloatingRichToolbarProps> = ({
  targetEl,
  onDismiss,
  phone = false,
}) => {
  const latest = useRef({ targetEl, onDismiss });
  latest.current = { targetEl, onDismiss };
  // The cursor may have moved on to another field, whose toolbar should stay.
  const dismissRef = useRef((el: HTMLElement) => latest.current.targetEl === el && latest.current.onDismiss());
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
      if (phone) {
        const view = window.visualViewport;
        const height = view?.height ?? window.innerHeight;
        const keyboardOpen = height < window.innerHeight - 120;
        setPos({ top: (view?.offsetTop ?? 0) + height - 52 - (keyboardOpen ? 0 : PHONE_NAV_PX), left: 0 });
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
    const view = phone ? window.visualViewport : null;
    view?.addEventListener('resize', updatePos);
    view?.addEventListener('scroll', updatePos);
    // Adding a link moves the focus for a moment, so look again before closing.
    const onBlur = () => window.setTimeout(() => document.activeElement !== targetEl && dismissRef.current(targetEl), 250);
    if (phone) targetEl.addEventListener('blur', onBlur);
    return () => {
      view?.removeEventListener('resize', updatePos);
      view?.removeEventListener('scroll', updatePos);
      targetEl.removeEventListener('blur', onBlur);
      window.removeEventListener('scroll', updatePos, true);
      window.removeEventListener('resize', updatePos);
    };
  }, [targetEl, phone]);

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

  if (phone) {
    const phoneButton = 'grid h-11 min-w-11 flex-1 place-items-center rounded-lg text-slate-700 active:bg-teal-50 cursor-pointer';
    const phoneButtons: Array<[string, React.ReactNode, () => void]> = [
      ['Bold', <Bold className="h-5 w-5" />, () => exec('bold')],
      ['Italic', <Italic className="h-5 w-5" />, () => exec('italic')],
      ['Underline', <Underline className="h-5 w-5" />, () => exec('underline')],
      ['Add link', <Link2 className="h-5 w-5" />, handleLink],
      ['Clear formatting', <RemoveFormatting className="h-5 w-5" />, () => exec('removeFormat')],
    ];
    return (
      <div
        role="toolbar"
        aria-label="Text formatting"
        className="no-print fixed inset-x-0 z-40 flex h-13 items-center gap-1 border-t border-slate-200 bg-white px-2"
        style={{ top: pos.top }}
        onPointerDown={(e) => e.preventDefault()}
        onMouseDown={(e) => e.preventDefault()}
      >
        {phoneButtons.map(([label, icon, action]) => (
          <button key={label} type="button" aria-label={label} onClick={action} className={phoneButton}>
            {icon}
          </button>
        ))}
        <button
          type="button"
          onClick={() => targetEl.blur()}
          className="h-11 rounded-lg px-4 text-sm font-semibold text-teal-800 active:bg-teal-50 cursor-pointer"
        >
          Done
        </button>
      </div>
    );
  }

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
