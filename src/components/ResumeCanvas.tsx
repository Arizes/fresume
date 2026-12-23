import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  BookmarkPlus,
  BookOpen,
  Calendar,
  Code2,
  Dribbble,
  Github,
  Globe,
  GripVertical,
  Linkedin,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Settings2,
  Star,
  Trash2,
  Twitter,
  EyeOff,
  ImagePlus,
} from 'lucide-react';
import {
  BACKGROUNDS,
  COLOR_THEMES,
  FONTS,
  INTEREST_ICONS,
  LANGUAGE_PROFICIENCIES,
  SECTION_MAP,
  TEMPLATES,
} from '../data/presets';
import { createEmptyEntry } from '../data/defaultDocument';
import {
  ColumnId,
  HeaderData,
  RatingStyle,
  ResumeDocument,
  SectionEntry,
  SectionType,
  TemplateHeadingStyle,
} from '../types/resume';
import { isBlankEntry, stripHtmlClean } from '../utils/assistant/protocol';
import { contrastRatio, readableOnWhite } from '../utils/contrast';
import { formatDateRange } from '../utils/dateFormat';
import { EditableField } from './EditableField';
import { InterestIcon } from './InterestIcon';

interface ResumeCanvasProps {
  doc: ResumeDocument;
  onChangeDoc: (updater: (prev: ResumeDocument) => ResumeDocument) => void;
  onFocusRichElement?: (el: HTMLElement) => void;
  onSaveSnippet?: (sectionType: SectionType, entry: SectionEntry) => void;
  onOpenContactsModal?: () => void;
  readOnly?: boolean;
}

const DEFAULT_AVATAR_SVG = (bg: string, accent: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${bg}"/>
          <stop offset="100%" stop-color="${accent}"/>
        </linearGradient>
      </defs>
      <rect width="120" height="120" fill="url(#g)" fill-opacity="0.22"/>
      <circle cx="60" cy="44" r="21" fill="${bg}" fill-opacity="0.72"/>
      <path d="M22 114c4-24 20-36 38-36s34 12 38 36z" fill="${bg}" fill-opacity="0.72"/>
    </svg>`
  )}`;

export const ResumeCanvas: React.FC<ResumeCanvasProps> = ({
  doc,
  onChangeDoc,
  onFocusRichElement,
  onSaveSnippet,
  onOpenContactsModal,
  readOnly = false,
}) => {
  const [activeSection, setActiveSection] = useState<SectionType | null>(null);
  const [openSettingsSection, setOpenSettingsSection] = useState<SectionType | null>(null);
  const [editingDateKey, setEditingDateKey] = useState<string | null>(null);
  const [draggedSection, setDraggedSection] = useState<{ col: ColumnId; sectionType: SectionType } | null>(null);
  const [dragOverSection, setDragOverSection] = useState<SectionType | null>(null);
  const [pageCount, setPageCount] = useState(1);
  const articleRef = useRef<HTMLElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const template = TEMPLATES.find((t) => t.id === doc.templateId) || TEMPLATES[0];
  const presetTheme = COLOR_THEMES.find((c) => c.id === doc.themeId) || COLOR_THEMES[0];
  const theme = doc.customTheme
    ? {
        ...presetTheme,
        main: doc.customTheme.main,
        accent: doc.customTheme.accent,
        muted: `${doc.customTheme.main}16`,
        faint: `${doc.customTheme.main}0C`,
      }
    : presetTheme;
  const font = FONTS.find((f) => f.id === doc.fontId) || FONTS[0];
  const background = BACKGROUNDS.find((b) => b.id === doc.backgroundId) || BACKGROUNDS[0];

  const getSectionMeta = (sectionType: SectionType) => {
    const builtIn = SECTION_MAP[sectionType];
    if (builtIn) return builtIn;
    const custom = (doc.customSections || []).find((c) => c.id === sectionType);
    return {
      type: sectionType,
      label: custom?.label || doc.sectionTitles[sectionType] || 'Custom Section',
      core: false,
      kind: custom?.kind || ('timeline' as const),
      defaultColumn: 'left' as const,
    };
  };

  const mainText = readableOnWhite(theme.main);
  const accentText = readableOnWhite(theme.accent);

  // A page pattern or colour has to reach the paper edge, so those pages print without margins.
  const hasPageBackground = doc.applyColorToBackground || background.id !== 'none';
  const pageHeightPx = doc.layout.paperSize === 'a4' ? 1123 : 1056;
  const pageEdgePx = hasPageBackground ? 0 : Math.round(doc.layout.margins * 0.9);
  // The first page starts at the paper edge so a coloured header can reach it.
  const firstPagePx = pageHeightPx - pageEdgePx;
  const nextPagePx = pageHeightPx - 2 * pageEdgePx;

  // Track multi-page height so we can render subtle page-break indicators (hidden in print)
  useEffect(() => {
    if (readOnly || !articleRef.current) return;
    const el = articleRef.current;
    const measure = () => {
      // The empty space under the last section does not need a page of its own.
      const last = Math.max(...Array.from(el.querySelectorAll('.fresumey-body > *, header'), (n) => {
        const box = n as HTMLElement;
        return box.offsetHeight ? box.offsetTop + box.offsetHeight : 0;
      }));
      // Unfilled fields and sections show in the editor but not on paper.
      const unprinted = Array.from(el.querySelectorAll('header .print\\:hidden, .fresumey-body .print\\:hidden'), (n) =>
        n.parentElement?.closest('.print\\:hidden') || getComputedStyle(n).display.startsWith('inline')
          ? 0
          : (n as HTMLElement).offsetHeight
      ).reduce((sum, height) => sum + height, 0);
      const h = doc.type === 'resume' ? last - unprinted : el.scrollHeight - doc.layout.margins;
      setPageCount(Math.max(1, 1 + Math.ceil((h - firstPagePx) / nextPagePx)));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [readOnly, firstPagePx, nextPagePx, doc]);

  const pageLabel =
    doc.layout.pageNumberFormat === 'slash'
      ? 'counter(page) "/" counter(pages)'
      : '"Page " counter(page) " of " counter(pages)';
  const pageCss = `@media print {
    @page { margin: ${pageEdgePx}px 0; ${
      doc.layout.showPageNumber && pageCount > 1
        ? `@bottom-right { content: ${pageLabel}; font: 11px sans-serif; color: #64748b; padding-right: ${doc.layout.margins}px; }`
        : ''
    } }
    @page :first { margin-top: 0; }
  }`;

  const sidebarOnLeft = !doc.layout.leftSections.includes('experience') && doc.layout.rightSections.includes('experience');
  const computedLeftPct = Math.min(76, Math.max(26, (sidebarOnLeft ? 34 : 62) + doc.layout.columnBalance * 1.4));

  const bgImage = background.cssPattern(doc.applyColorToBackground ? theme.accent : theme.main);

  const canvasStyle: React.CSSProperties = {
    ['--d-color-main' as string]: theme.main,
    ['--d-color-accent' as string]: theme.accent,
    ['--d-color-main-muted' as string]: theme.muted,
    ['--d-color-main-faint' as string]: theme.faint,
    ['--d-color-text-on-main' as string]: theme.textOnMain,
    ['--d-page-margin' as string]: `${doc.layout.margins}px`,
    ['--d-content-spacing' as string]: `${doc.layout.contentSpacing}px`,
    ['--d-font-size-base' as string]: `${doc.typography.fontSize}px`,
    ['--d-word-spacing' as string]: `${doc.typography.wordSpacing}px`,
    ['--d-letter-spacing' as string]: `${doc.typography.letterSpacing}px`,
    ['--d-photo-size' as string]: `${doc.layout.photoSize}px`,
    ['--d-font-family' as string]: font.family,
    ['--d-left-width' as string]: `${computedLeftPct}%`,
    lineHeight: doc.typography.lineHeight ?? 1.46,
    backgroundImage: bgImage,
    backgroundSize: background.backgroundSize || 'auto',
    backgroundColor: doc.applyColorToBackground ? `${theme.main}08` : '#ffffff',
  };

  const noop = () => {};

  const updateHeader = (field: keyof HeaderData, value: string) => {
    if (readOnly) return;
    onChangeDoc((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      header: { ...prev.header, [field]: value },
    }));
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateHeader('photoDataUrl', reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const updateEntry = (
    sectionType: SectionType,
    entryId: string,
    updater: (entry: SectionEntry) => SectionEntry
  ) => {
    if (readOnly) return;
    onChangeDoc((prev) => {
      const list = prev.sections[sectionType] || [];
      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        sections: {
          ...prev.sections,
          [sectionType]: list.map((item) => (item.id === entryId ? updater(item) : item)),
        },
      };
    });
  };

  const addEntry = (sectionType: SectionType) => {
    if (readOnly) return;
    const customDef = (doc.customSections || []).find((c) => c.id === sectionType);
    onChangeDoc((prev) => {
      const list = prev.sections[sectionType] || [];
      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        sections: {
          ...prev.sections,
          [sectionType]: [...list, createEmptyEntry(sectionType, customDef?.kind)],
        },
      };
    });
  };

  const deleteEntry = (sectionType: SectionType, entryId: string) => {
    if (readOnly) return;
    onChangeDoc((prev) => {
      const list = prev.sections[sectionType] || [];
      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        sections: {
          ...prev.sections,
          [sectionType]: list.filter((item) => item.id !== entryId),
        },
      };
    });
  };

  const moveEntry = (sectionType: SectionType, entryId: string, dir: -1 | 1) => {
    if (readOnly) return;
    onChangeDoc((prev) => {
      const list = [...(prev.sections[sectionType] || [])];
      const idx = list.findIndex((item) => item.id === entryId);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= list.length) return prev;
      [list[idx], list[target]] = [list[target], list[idx]];
      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        sections: {
          ...prev.sections,
          [sectionType]: list,
        },
      };
    });
  };

  const dropSectionOnto = (targetCol: ColumnId, targetSection: SectionType) => {
    if (readOnly || !draggedSection) return;
    const { col: srcCol, sectionType: srcSec } = draggedSection;
    if (srcSec === targetSection) {
      setDraggedSection(null);
      setDragOverSection(null);
      return;
    }
    onChangeDoc((prev) => {
      const left = prev.layout.leftSections.filter((s) => s !== srcSec);
      const right = prev.layout.rightSections.filter((s) => s !== srcSec);
      const destList = targetCol === 'left' ? left : right;
      const insertIdx = destList.indexOf(targetSection);
      if (insertIdx >= 0) {
        destList.splice(insertIdx, 0, srcSec);
      } else {
        destList.push(srcSec);
      }
      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        layout: {
          ...prev.layout,
          leftSections: left,
          rightSections: right,
        },
      };
    });
    if (srcCol !== targetCol || srcSec !== targetSection) {
      setDraggedSection(null);
      setDragOverSection(null);
    }
  };

  // Drop zone at the end of a column: lets a section be dragged into an empty column
  // (sections themselves are the only other drop targets). Editor only, never printed.
  const [dragOverColumn, setDragOverColumn] = useState<ColumnId | null>(null);
  const renderColumnDropZone = (col: ColumnId, onDark = false) => {
    if (readOnly || doc.layout.singleColumn) return null;
    const list = col === 'left' ? doc.layout.leftSections : doc.layout.rightSections;
    const dragging = !!draggedSection;
    if (!dragging && list.length > 0) return null;
    const over = dragOverColumn === col;
    return (
      <div
        className={`no-print flex min-h-[64px] items-center justify-center rounded-xl border-2 border-dashed px-3 py-3 text-center text-[11px] font-medium transition-colors ${
          over
            ? 'border-teal-500 bg-teal-50 text-teal-800'
            : onDark
            ? 'border-white/30 text-white/70'
            : 'border-slate-300 text-slate-400'
        }`}
        onDragOver={(e) => {
          if (!draggedSection) return;
          e.preventDefault();
          if (dragOverColumn !== col) setDragOverColumn(col);
        }}
        onDragLeave={() => dragOverColumn === col && setDragOverColumn(null)}
        onDrop={(e) => {
          if (!draggedSection) return;
          e.preventDefault();
          const { sectionType: srcSec } = draggedSection;
          onChangeDoc((prev) => {
            const left = prev.layout.leftSections.filter((x) => x !== srcSec);
            const right = prev.layout.rightSections.filter((x) => x !== srcSec);
            (col === 'left' ? left : right).push(srcSec);
            return {
              ...prev,
              updatedAt: new Date().toISOString(),
              layout: { ...prev.layout, leftSections: left, rightSections: right },
            };
          });
          setDraggedSection(null);
          setDragOverSection(null);
          setDragOverColumn(null);
        }}
      >
        {dragging
          ? `Drop here to move it to the ${col} column`
          : `Empty ${col} column — drag a section here with its ⠿ handle, or use the ⇄ button`}
      </div>
    );
  };

  const moveSection = (col: ColumnId, sectionType: SectionType, dir: -1 | 1) => {
    if (readOnly) return;
    onChangeDoc((prev) => {
      const key = col === 'left' ? 'leftSections' : 'rightSections';
      const arr = [...prev.layout[key]];
      const idx = arr.indexOf(sectionType);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= arr.length) return prev;
      [arr[idx], arr[target]] = [arr[target], arr[idx]];
      return { ...prev, layout: { ...prev.layout, [key]: arr } };
    });
  };

  const swapSectionColumn = (col: ColumnId, sectionType: SectionType) => {
    if (readOnly) return;
    onChangeDoc((prev) => {
      const fromKey = col === 'left' ? 'leftSections' : 'rightSections';
      const toKey = col === 'left' ? 'rightSections' : 'leftSections';
      return {
        ...prev,
        layout: {
          ...prev.layout,
          [fromKey]: prev.layout[fromKey].filter((s) => s !== sectionType),
          [toKey]: [...prev.layout[toKey], sectionType],
        },
      };
    });
  };

  const removeSectionFromLayout = (col: ColumnId, sectionType: SectionType) => {
    if (readOnly) return;
    onChangeDoc((prev) => {
      const key = col === 'left' ? 'leftSections' : 'rightSections';
      return {
        ...prev,
        layout: { ...prev.layout, [key]: prev.layout[key].filter((s) => s !== sectionType) },
      };
    });
  };

  const updateSectionSetting = (
    sectionType: SectionType,
    patch: Partial<{ ratingStyle: RatingStyle; showIcons: boolean }>
  ) => {
    if (readOnly) return;
    onChangeDoc((prev) => {
      const current = prev.sectionSettings[sectionType] || {
        ratingStyle: 'pills' as RatingStyle,
        showIcons: true,
      };
      return {
        ...prev,
        sectionSettings: {
          ...prev.sectionSettings,
          [sectionType]: { ...current, ...patch },
        },
      };
    });
  };

  // Contact items catalog (core + extended socials)
  const contactItems: Array<{
    key: keyof HeaderData;
    icon: React.ReactNode;
    placeholder: string;
    alwaysShow?: boolean;
  }> = [
    { key: 'email', icon: <Mail className="h-3.5 w-3.5 shrink-0" />, placeholder: 'email@example.com', alwaysShow: true },
    { key: 'phone', icon: <Phone className="h-3.5 w-3.5 shrink-0" />, placeholder: '+1 (555) 000-0000', alwaysShow: true },
    { key: 'location', icon: <MapPin className="h-3.5 w-3.5 shrink-0" />, placeholder: 'City, State', alwaysShow: true },
    { key: 'website', icon: <Globe className="h-3.5 w-3.5 shrink-0" />, placeholder: 'portfolio.dev' },
    { key: 'linkedin', icon: <Linkedin className="h-3.5 w-3.5 shrink-0" />, placeholder: 'linkedin.com/in/you' },
    { key: 'github', icon: <Github className="h-3.5 w-3.5 shrink-0" />, placeholder: 'github.com/you' },
    { key: 'twitter', icon: <Twitter className="h-3.5 w-3.5 shrink-0" />, placeholder: 'x.com/you' },
    { key: 'stackoverflow', icon: <Code2 className="h-3.5 w-3.5 shrink-0" />, placeholder: 'stackoverflow.com/...' },
    { key: 'dribbble', icon: <Dribbble className="h-3.5 w-3.5 shrink-0" />, placeholder: 'dribbble.com/you' },
    { key: 'medium', icon: <BookOpen className="h-3.5 w-3.5 shrink-0" />, placeholder: 'medium.com/@you' },
  ];

  const visibleContacts = contactItems.filter(
    (c) => c.alwaysShow || Boolean((doc.header[c.key] as string)?.trim())
  );

  /** Contact details as one line of text: "email | phone | city". */
  const renderContactList = (centered: boolean, color: string) => {
    return (
      // Only positioned on hover, and no `opacity`: browsers write such text into the PDF out of order.
      <div
        className={`group/contacts flex flex-wrap gap-x-2 gap-y-0.5 text-[0.93em] hover:relative ${centered ? 'justify-center' : ''}`}
        style={{ color }}
      >
        {visibleContacts.map((item, idx) => {
          const val = (doc.header[item.key] as string) || '';
          if (readOnly && !val) return null;
          const separate = Boolean(val) && visibleContacts.slice(idx + 1).some((c) => doc.header[c.key]);
          return (
            <span key={item.key} className="flex gap-x-2">
              <EditableField
                tag="span"
                value={val}
                onChange={(v) => updateHeader(item.key, v)}
                richText={false}
                readOnly={readOnly}
                placeholder={item.placeholder}
              />
              {idx < visibleContacts.length - 1 && (separate || !readOnly) && (
                <span className={separate ? '' : 'print:hidden'} style={{ color: `${color}80` }}>
                  |
                </span>
              )}
            </span>
          );
        })}

        {!readOnly && onOpenContactsModal && (
          <button
            type="button"
            onClick={onOpenContactsModal}
            className="no-print absolute -right-2 -top-6 hidden items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-700 shadow-sm hover:bg-teal-50 hover:text-teal-700 group-hover/contacts:inline-flex cursor-pointer"
          >
            <Pencil className="h-2.5 w-2.5" /> Edit Socials
          </button>
        )}
      </div>
    );
  };

  const renderPhoto = (borderColor: string) => {
    const photoClass = `photo-${doc.layout.pictureStyle}`;
    const hasPhoto = Boolean(doc.header.photoDataUrl);
    const src = doc.header.photoDataUrl || DEFAULT_AVATAR_SVG(theme.main, theme.accent);
    const size = 'var(--d-photo-size)';
    const removePhoto = () =>
      onChangeDoc((prev) => ({ ...prev, updatedAt: new Date().toISOString(), header: { ...prev.header, photoDataUrl: undefined } }));
    const hidePhoto = () =>
      onChangeDoc((prev) => ({ ...prev, updatedAt: new Date().toISOString(), layout: { ...prev.layout, showPhoto: false } }));
    const toolBtn =
      'inline-flex items-center gap-1 rounded px-1.5 py-1 text-[10px] font-semibold leading-none text-slate-700 hover:bg-slate-100 cursor-pointer';

    return (
      <div className="group/photo relative shrink-0">
        {!readOnly && (
          <div
            className="no-print absolute left-1/2 top-[calc(100%-2px)] z-20 hidden -translate-x-1/2 items-center gap-0.5 whitespace-nowrap rounded-md border border-slate-200 bg-white p-0.5 shadow-md group-hover/photo:flex group-focus-within/photo:flex"
            role="toolbar"
            aria-label="Profile photo"
          >
            <button type="button" className={toolBtn} onClick={() => photoInputRef.current?.click()}>
              <ImagePlus className="h-3 w-3" /> {hasPhoto ? 'Change' : 'Upload'}
            </button>
            {hasPhoto && (
              <button type="button" className={`${toolBtn} hover:!text-rose-600`} onClick={removePhoto}>
                <Trash2 className="h-3 w-3" /> Remove
              </button>
            )}
            <button type="button" className={toolBtn} onClick={hidePhoto} title="Hide the photo (turn it back on with the Photo button above the page)">
              <EyeOff className="h-3 w-3" /> Hide
            </button>
          </div>
        )}
        {!readOnly && (
          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handlePhotoUpload}
          />
        )}
        <button
          type="button"
          disabled={readOnly}
          onClick={() => !readOnly && photoInputRef.current?.click()}
          className={`relative block overflow-hidden border-2 shadow-sm ${photoClass} ${
            readOnly ? '' : 'cursor-pointer'
          }`}
          style={{
            width: size,
            height: size,
            borderColor,
            backgroundColor: '#f8fafc',
          }}
          title={readOnly ? undefined : hasPhoto ? 'Click to change your photo' : 'Click to upload a photo (optional)'}
        >
          <img src={src} alt={doc.header.fullName} className="h-full w-full object-cover" />
        </button>
      </div>
    );
  };

  // =========================================================================
  // ALL 11 AUTHENTIC SECTION HEADING STYLES (with real icons & decorators)
  // =========================================================================
  const renderSectionHeading = (sectionType: SectionType) => {
    const title = doc.sectionTitles[sectionType] || getSectionMeta(sectionType).label;
    const updateTitle = (val: string) =>
      onChangeDoc((prev) => ({
        ...prev,
        sectionTitles: { ...prev.sectionTitles, [sectionType]: val },
      }));

    const look: Record<TemplateHeadingStyle, { className: string; style: React.CSSProperties }> = {
      plain: { className: '', style: { color: accentText } },
      rule: { className: 'border-b-[1.5px] pb-0.5', style: { color: mainText, borderColor: mainText } },
      'accent-rule': { className: 'border-b-[1.5px] pb-0.5', style: { color: accentText, borderColor: accentText } },
      hairline: { className: 'border-b border-slate-300 pb-0.5', style: { color: mainText } },
      'line-above': { className: 'border-t border-slate-400 pt-1.5', style: { color: mainText } },
      band: { className: 'px-2 py-1', style: { color: mainText, backgroundColor: 'var(--d-color-main-muted)' } },
      centered: { className: 'border-b border-slate-300 pb-0.5 text-center', style: { color: mainText } },
    };
    const { className, style } = look[template.heading];

    return (
      <div className={`mb-1.5 ${className}`} style={style}>
        <EditableField
          tag="h2"
          value={title}
          onChange={updateTitle}
          richText={false}
          readOnly={readOnly}
          className="font-bold uppercase"
          style={{ fontSize: '1.06em' }}
        />
      </div>
    );
  };

  // =========================================================================
  // RATING INDICATOR (for Skills / Languages overrides)
  // =========================================================================
  const renderRatingIndicator = (
    level: number,
    style: RatingStyle,
    onSetLevel: (next: number) => void
  ) => {
    if (style === 'minimal') return null;

    if (style === 'bars') {
      return (
        <div className="mt-1 flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              disabled={readOnly}
              onClick={() => onSetLevel(n)}
              className={`h-1.5 flex-1 rounded-full transition-colors ${readOnly ? '' : 'cursor-pointer'}`}
              style={{
                backgroundColor:
                  n <= level
                    ? 'var(--d-color-accent)'
                    : '#e2e8f0',
              }}
            />
          ))}
        </div>
      );
    }

    if (style === 'dots') {
      return (
        <div className="flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              disabled={readOnly}
              onClick={() => onSetLevel(n)}
              className={`h-2.5 w-2.5 rounded-full ${readOnly ? '' : 'cursor-pointer hover:scale-125'}`}
              style={{
                backgroundColor:
                  n <= level
                    ? 'var(--d-color-accent)'
                    : '#e2e8f0',
              }}
            />
          ))}
        </div>
      );
    }

    if (style === 'stars') {
      return (
        <div className="flex items-center gap-0.5">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              disabled={readOnly}
              onClick={() => onSetLevel(n)}
              className={readOnly ? '' : 'cursor-pointer'}
            >
              <Star
                className="h-3 w-3"
                style={{
                  color: n <= level ? 'var(--d-color-accent)' : '#cbd5e1',
                  fill: n <= level ? 'var(--d-color-accent)' : 'none',
                }}
              />
            </button>
          ))}
        </div>
      );
    }

    return null;
  };

  // =========================================================================
  // BULLET MARKER
  // =========================================================================
  // A real character, so the PDF text shows where each bullet starts.
  const bulletMarker = (
    <span className="shrink-0 select-none" style={{ color: accentText }}>
      {template.bullet === 'dash' ? '–' : '•'}
    </span>
  );

  // =========================================================================
  // SECTION CONTENT RENDERER (Skills, Languages, Tags, Timeline, Simple)
  // =========================================================================
  const renderSectionContent = (sectionType: SectionType) => {
    const meta = getSectionMeta(sectionType);
    const entries = doc.sections[sectionType] || [];
    const customSettings = doc.sectionSettings[sectionType];
    const ratingStyle: RatingStyle = customSettings?.ratingStyle || 'pills';
    const showIcons = customSettings?.showIcons ?? false;
    const isRated = ratingStyle === 'bars' || ratingStyle === 'dots' || ratingStyle === 'stars';

    /** Entries as running text: "Excel, Salesforce, Forecasting". */
    const renderInlineList = (renderItem: (entry: SectionEntry) => React.ReactNode) => (
      <div className="text-slate-800">
        {entries.map((entry, idx) => {
          const blank = !stripHtmlClean(entry.title);
          const last = !entries.slice(idx + 1).some((e) => stripHtmlClean(e.title));
          if (readOnly && blank) return null;
          return (
            <span key={entry.id} className={`group/item ${blank ? 'print:hidden' : ''}`}>
              {renderItem(entry)}
              {!readOnly && (
                <button
                  type="button"
                  aria-label={`Delete ${stripHtmlClean(entry.title) || 'entry'}`}
                  onClick={() => deleteEntry(sectionType, entry.id)}
                  className="no-print hidden px-0.5 text-slate-400 hover:text-rose-500 group-hover/item:inline cursor-pointer"
                >
                  ×
                </button>
              )}
              {!last && ', '}
            </span>
          );
        })}
      </div>
    );

    // 1. SKILLS (Respects explicit ratingStyle bars/dots/stars/minimal, OR template-native skillDisplay)
    if (meta?.kind === 'skills') {
      if (isRated) {
        return (
          <div className="space-y-2">
            {entries.map((entry) => (
              <div key={entry.id} className="group/item relative">
                <div className="flex items-center justify-between gap-2">
                  <EditableField
                    tag="span"
                    value={entry.title}
                    onChange={(v) => updateEntry(sectionType, entry.id, (e) => ({ ...e, title: v }))}
                    richText={false}
                    readOnly={readOnly}
                    className={`font-medium text-slate-800`}
                    placeholder="Skill"
                  />
                  <div className="flex items-center gap-1.5">
                    {ratingStyle !== 'bars' &&
                      renderRatingIndicator(
                        entry.level || 4,
                        ratingStyle,
                        (lvl) => updateEntry(sectionType, entry.id, (e) => ({ ...e, level: lvl }))
                      )}
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => deleteEntry(sectionType, entry.id)}
                        className="no-print hidden text-slate-400 hover:text-rose-500 group-hover/item:inline-flex cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
                {ratingStyle === 'bars' &&
                  renderRatingIndicator(
                    entry.level || 4,
                    'bars',
                    (lvl) => updateEntry(sectionType, entry.id, (e) => ({ ...e, level: lvl }))
                  )}
              </div>
            ))}
          </div>
        );
      }

      return renderInlineList((entry) => (
        <EditableField
          tag="span"
          value={entry.title}
          onChange={(v) => updateEntry(sectionType, entry.id, (e) => ({ ...e, title: v }))}
          richText={false}
          readOnly={readOnly}
          placeholder="Skill"
        />
      ));
    }

    // 2. LANGUAGES
    if (meta?.kind === 'languages') {
      const shortLevel = (p: string) => p.replace(/ Proficiency$/i, '');
      const levelOf = (entry: SectionEntry) =>
        entry.level ?? [5, 5, 4, 3, 2][LANGUAGE_PROFICIENCIES.indexOf(entry.proficiency || '')] ?? 0;
      const renderName = (entry: SectionEntry) => (
        <EditableField
          tag="span"
          value={entry.title}
          onChange={(v) => updateEntry(sectionType, entry.id, (e) => ({ ...e, title: v }))}
          richText={false}
          readOnly={readOnly}
          className="font-semibold text-slate-800"
          placeholder="Language"
        />
      );
      const renderLevel = (entry: SectionEntry) => {
        const level = entry.proficiency || '';
        if (readOnly) return level ? <span> ({shortLevel(level)})</span> : null;
        return (
          <>
            {level && <span className="hidden print:inline"> ({shortLevel(level)})</span>}
            <select
              value={level}
              aria-label="Language level"
              onChange={(e) =>
                updateEntry(sectionType, entry.id, (item) => ({
                  ...item,
                  proficiency: e.target.value,
                  level: undefined,
                }))
              }
              className="no-print ml-1 field-sizing-content appearance-none bg-transparent text-slate-600 focus:outline-none cursor-pointer"
            >
              {!level && <option value="">Choose a level</option>}
              {[...new Set([...(level ? [level] : []), ...LANGUAGE_PROFICIENCIES])].map((p) => (
                <option key={p} value={p}>
                  {shortLevel(p)}
                </option>
              ))}
            </select>
          </>
        );
      };

      if (!isRated) return renderInlineList((entry) => <>{renderName(entry)}{renderLevel(entry)}</>);

      return (
        <div className="space-y-1.5">
          {entries.map((entry) => (
            <div key={entry.id} className={`group/item ${isBlankEntry(entry) ? 'print:hidden' : ''}`}>
              <div className="flex items-center justify-between gap-2">
                <span>
                  {renderName(entry)}
                  {renderLevel(entry)}
                </span>
                <div className="flex items-center gap-1">
                  {ratingStyle !== 'bars' &&
                    renderRatingIndicator(levelOf(entry), ratingStyle, (lvl) =>
                      updateEntry(sectionType, entry.id, (e) => ({ ...e, level: lvl }))
                    )}
                  {!readOnly && (
                    <button
                      type="button"
                      aria-label="Delete language"
                      onClick={() => deleteEntry(sectionType, entry.id)}
                      className="no-print hidden text-slate-400 hover:text-rose-500 group-hover/item:inline-flex cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
              {ratingStyle === 'bars' &&
                renderRatingIndicator(levelOf(entry), 'bars', (lvl) =>
                  updateEntry(sectionType, entry.id, (e) => ({ ...e, level: lvl }))
                )}
            </div>
          ))}
        </div>
      );
    }

    // 3. TAGS (Interests & Causes with icons)
    if (meta?.kind === 'tags') {
      return renderInlineList((entry) => (
        <>
          {showIcons && (
            <button
              type="button"
              disabled={readOnly}
              title={readOnly ? undefined : 'Click to cycle icon'}
              onClick={() => {
                const idx = INTEREST_ICONS.indexOf(entry.icon || 'Compass');
                const nextIcon = INTEREST_ICONS[(idx + 1) % INTEREST_ICONS.length];
                updateEntry(sectionType, entry.id, (e) => ({ ...e, icon: nextIcon }));
              }}
              className={`mr-1 inline-block align-[-0.15em] ${readOnly ? '' : 'cursor-pointer'}`}
              style={{ color: accentText }}
            >
              <InterestIcon name={entry.icon} className="h-3.5 w-3.5" />
            </button>
          )}
          <EditableField
            tag="span"
            value={entry.title}
            onChange={(v) => updateEntry(sectionType, entry.id, (e) => ({ ...e, title: v }))}
            richText={false}
            readOnly={readOnly}
            placeholder="Interest"
          />
        </>
      ));
    }

    // 4. REFERENCES
    if (meta?.kind === 'references') {
      return (
        <div className="space-y-3">
          {entries.map((entry) => (
            <div key={entry.id} className="fresumey-entry group/item relative">
              <div className="flex items-start justify-between gap-2">
                <EditableField
                  tag="div"
                  value={entry.title}
                  onChange={(v) => updateEntry(sectionType, entry.id, (e) => ({ ...e, title: v }))}
                  richText={false}
                  readOnly={readOnly}
                  className={`font-semibold text-slate-900`}
                  placeholder="Reference Name"
                />
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => deleteEntry(sectionType, entry.id)}
                    className="no-print hidden text-slate-400 hover:text-rose-600 group-hover/item:inline cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <EditableField
                tag="div"
                value={entry.subtitle || ''}
                onChange={(v) => updateEntry(sectionType, entry.id, (e) => ({ ...e, subtitle: v }))}
                richText={false}
                readOnly={readOnly}
                className={`text-[0.9em] text-slate-600`}
              />
              <div
                className={`mt-0.5 flex flex-wrap gap-2 text-[0.84em] text-slate-500`}
              >
                <EditableField
                  tag="span"
                  value={entry.contactName || ''}
                  onChange={(v) => updateEntry(sectionType, entry.id, (e) => ({ ...e, contactName: v }))}
                  richText={false}
                  readOnly={readOnly}
                  placeholder="Contact Person"
                />
                <span>|</span>
                <EditableField
                  tag="span"
                  value={entry.contactEmail || ''}
                  onChange={(v) => updateEntry(sectionType, entry.id, (e) => ({ ...e, contactEmail: v }))}
                  richText={false}
                  readOnly={readOnly}
                  placeholder="email@company.com"
                />
              </div>
            </div>
          ))}
        </div>
      );
    }

    // 5. JOBS, EDUCATION, PROJECTS AND OTHER ENTRIES
    const isTimeline = meta?.kind === 'timeline';
    const datesRight = template.entry === 'dates-right';

    return (
      <div className="flex flex-col" style={{ gap: 'calc(var(--d-content-spacing) * 0.8)' }}>
        {entries.map((entry, entryIdx) => {
          const dateKey = `${sectionType}-${entry.id}`;
          const formattedDates = formatDateRange(entry.startDate, entry.endDate, doc.preferences);
          const hasBullets = (entry.bullets || []).some((x) => stripHtmlClean(x));
          const dates = (formattedDates || (isTimeline && !readOnly)) && (
                  // Only positioned while its popup is open: browsers write positioned elements into the
                  // PDF after the text around them, which separated the dates from the job.
                  <div className={`shrink-0 text-[0.94em] text-slate-600 ${!readOnly && editingDateKey === dateKey ? 'relative' : ''}`}>
                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() =>
                        !readOnly && setEditingDateKey(editingDateKey === dateKey ? null : dateKey)
                      }
                      className={`flex items-center gap-1 ${readOnly ? '' : 'cursor-pointer hover:underline'}`}
                    >
                      {!readOnly && <Calendar className="no-print h-3 w-3 opacity-70" />}
                      {formattedDates ? <span>{formattedDates}</span> : <span className="no-print">Add dates</span>}
                    </button>

                    {!readOnly && editingDateKey === dateKey && (
                      <div className={`no-print absolute ${datesRight ? 'right-0' : 'left-0'} top-6 z-40 w-60 rounded-xl border border-slate-200 bg-white p-3 text-left font-normal text-slate-800 shadow-xl`}>
                        <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-700">
                          <span>Edit Dates</span>
                          <button
                            type="button"
                            onClick={() => setEditingDateKey(null)}
                            className="text-slate-400 hover:text-slate-600 cursor-pointer"
                          >
                            Done
                          </button>
                        </div>
                        <div className="space-y-2 text-xs">
                          <label className="block">
                            <span className="text-slate-500">Start (YYYY-MM)</span>
                            <input
                              type="month"
                              value={entry.startDate || ''}
                              onChange={(e) =>
                                updateEntry(sectionType, entry.id, (item) => ({
                                  ...item,
                                  startDate: e.target.value,
                                }))
                              }
                              className="mt-0.5 w-full rounded border border-slate-200 px-2 py-1"
                            />
                          </label>
                          <label className="flex items-center gap-2 text-slate-700">
                            <input
                              type="checkbox"
                              checked={entry.endDate === 'present'}
                              onChange={(e) =>
                                updateEntry(sectionType, entry.id, (item) => ({
                                  ...item,
                                  endDate: e.target.checked ? 'present' : '2025-12',
                                }))
                              }
                            />
                            <span>Currently active ({doc.preferences.presentLabel})</span>
                          </label>
                          {entry.endDate !== 'present' && (
                            <label className="block">
                              <span className="text-slate-500">End (YYYY-MM)</span>
                              <input
                                type="month"
                                value={entry.endDate || ''}
                                onChange={(e) =>
                                  updateEntry(sectionType, entry.id, (item) => ({
                                    ...item,
                                    endDate: e.target.value,
                                  }))
                                }
                                className="mt-0.5 w-full rounded border border-slate-200 px-2 py-1"
                              />
                            </label>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );

          return (
            <div
              key={entry.id}
              className={`fresumey-entry group/entry relative ${isBlankEntry(entry) ? 'print:hidden' : ''}`}
            >
              {!readOnly && (
                <div className="no-print absolute -right-1 top-5 hidden items-center gap-0.5 rounded-md border border-slate-200 bg-white/95 p-0.5 shadow-sm group-hover/entry:flex">
                  {entries.length > 1 && (
                    <>
                      <button
                        type="button"
                        title="Move entry up"
                        disabled={entryIdx === 0}
                        onClick={() => moveEntry(sectionType, entry.id, -1)}
                        className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        title="Move entry down"
                        disabled={entryIdx === entries.length - 1}
                        onClick={() => moveEntry(sectionType, entry.id, 1)}
                        className="rounded p-1 text-slate-500 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                    </>
                  )}
                  {onSaveSnippet && (
                    <button
                      type="button"
                      title="Save entry to Saved Content"
                      onClick={() => onSaveSnippet(sectionType, entry)}
                      className="rounded p-1 text-slate-500 hover:bg-teal-50 hover:text-teal-700 cursor-pointer"
                    >
                      <BookmarkPlus className="h-3 w-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    title="Delete entry"
                    onClick={() => deleteEntry(sectionType, entry.id)}
                    className="rounded p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              )}

              <div className="flex items-baseline justify-between gap-4">
                <EditableField
                  tag="h3"
                  value={entry.title}
                  onChange={(v) => updateEntry(sectionType, entry.id, (e) => ({ ...e, title: v }))}
                  richText={false}
                  readOnly={readOnly}
                  placeholder={
                    sectionType === 'education' ? 'Degree or course' : sectionType === 'experience' ? 'Job title' : 'Title'
                  }
                  className="min-w-0 flex-1 font-bold leading-snug text-slate-900"
                  style={{ fontSize: '1.04em' }}
                />
                {datesRight && dates}
              </div>

              <div className="text-slate-700">
                <EditableField
                  tag="span"
                  value={entry.subtitle || ''}
                  onChange={(v) => updateEntry(sectionType, entry.id, (e) => ({ ...e, subtitle: v }))}
                  richText={false}
                  readOnly={readOnly}
                  placeholder={sectionType === 'education' ? 'School' : sectionType === 'experience' ? 'Company' : 'Organization'}
                  className="font-medium"
                />
                {isTimeline && entry.location !== undefined && (!readOnly || entry.location) && (
                  <>
                    <span className={entry.subtitle && entry.location ? '' : 'print:hidden'}>, </span>
                    <EditableField
                      tag="span"
                      value={entry.location || ''}
                      onChange={(v) => updateEntry(sectionType, entry.id, (e) => ({ ...e, location: v }))}
                      richText={false}
                      readOnly={readOnly}
                      placeholder="City, Country"
                    />
                  </>
                )}
                {sectionType === 'education' && (entry.gpa || !readOnly) && (
                  <>
                    <span className={entry.gpa ? '' : 'print:hidden'}> | </span>
                    <EditableField
                      tag="span"
                      value={entry.gpa || ''}
                      onChange={(v) => updateEntry(sectionType, entry.id, (e) => ({ ...e, gpa: v }))}
                      richText={false}
                      readOnly={readOnly}
                      placeholder="GPA (or similar)"
                    />
                  </>
                )}
              </div>
              {!datesRight && dates}

              {entry.description !== undefined && (!isTimeline || entry.description) && (
                <EditableField
                  tag="p"
                  value={entry.description || ''}
                  onChange={(v) => updateEntry(sectionType, entry.id, (e) => ({ ...e, description: v }))}
                  onFocusElement={onFocusRichElement}
                  readOnly={readOnly}
                  placeholder="Add description..."
                  className={stripHtmlClean(entry.description || '') ? 'text-slate-700' : 'print:hidden'}
                />
              )}

              {isTimeline && (
                <div className="mt-0.5">
                  {doc.layout.showListLabels && hasBullets && (
                    <EditableField
                      tag="div"
                      value={
                        entry.listLabel !== undefined
                          ? entry.listLabel
                          : sectionType === 'education'
                          ? 'Courses'
                          : 'Accomplishments / Tasks'
                      }
                      onChange={(v) =>
                        updateEntry(sectionType, entry.id, (e) => ({ ...e, listLabel: v }))
                      }
                      richText={false}
                      readOnly={readOnly}
                      placeholder={
                        sectionType === 'education' ? 'Courses' : 'Accomplishments / Tasks'
                      }
                      className="text-[0.93em] text-slate-600"
                    />
                  )}
                  <ul className="space-y-0.5">
                    {(entry.bullets || []).map((bullet, bIdx) => (
                      <li
                        key={bIdx}
                        className={`group/bullet flex items-start gap-2 text-slate-700 ${
                          stripHtmlClean(bullet) ? '' : readOnly ? 'hidden' : 'print:hidden'
                        }`}
                      >
                        {bulletMarker}
                        <EditableField
                          tag="div"
                          value={bullet}
                          onChange={(v) =>
                            updateEntry(sectionType, entry.id, (e) => {
                              const nextBullets = [...(e.bullets || [])];
                              nextBullets[bIdx] = v;
                              return { ...e, bullets: nextBullets };
                            })
                          }
                          onFocusElement={onFocusRichElement}
                          readOnly={readOnly}
                          placeholder="Describe impact with action verb + metric..."
                          className="flex-1"
                        />
                        {!readOnly && (
                          <button
                            type="button"
                            title="Delete bullet"
                            onClick={() =>
                              updateEntry(sectionType, entry.id, (e) => ({
                                ...e,
                                bullets: (e.bullets || []).filter((_, i) => i !== bIdx),
                              }))
                            }
                            className="no-print hidden shrink-0 px-1 text-slate-300 hover:text-rose-500 group-hover/bullet:inline cursor-pointer"
                          >
                            ×
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() =>
                        updateEntry(sectionType, entry.id, (e) => ({
                          ...e,
                          bullets: [...(e.bullets || []), ''],
                        }))
                      }
                      className="no-print mt-1 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-slate-400 opacity-0 transition-opacity hover:bg-slate-100 hover:text-teal-700 group-hover/entry:opacity-100 cursor-pointer"
                    >
                      <Plus className="h-3 w-3" /> Add bullet
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  const renderSectionBlock = (
    col: ColumnId,
    sectionType: SectionType,
    idx: number,
    total: number
  ) => {
    const isEmpty = (doc.sections[sectionType] || []).every(isBlankEntry);
    if (readOnly && isEmpty) return null;
    const meta = getSectionMeta(sectionType);
    const isActive = !readOnly && activeSection === sectionType;
    const hasStyleSettings =
      meta?.kind === 'skills' || meta?.kind === 'languages' || meta?.kind === 'tags';
    const settings = doc.sectionSettings[sectionType] || {
      ratingStyle: 'pills' as RatingStyle,
      showIcons: false,
    };

    const isDragTarget = !readOnly && dragOverSection === sectionType && draggedSection?.sectionType !== sectionType;

    return (
      <section
        key={sectionType}
        onDragOver={(e) => {
          if (readOnly || !draggedSection) return;
          e.preventDefault();
          if (dragOverSection !== sectionType) setDragOverSection(sectionType);
        }}
        onDragLeave={() => {
          if (dragOverSection === sectionType) setDragOverSection(null);
        }}
        onDrop={(e) => {
          if (readOnly || !draggedSection) return;
          e.preventDefault();
          dropSectionOnto(col, sectionType);
        }}
        onMouseEnter={() => !readOnly && setActiveSection(sectionType)}
        onMouseLeave={() => {
          if (!readOnly && openSettingsSection !== sectionType) setActiveSection(null);
        }}
        className={`fresumey-section-block group/section relative rounded-lg transition-all ${
          isEmpty ? 'print:hidden' : ''
        } ${isDragTarget ? 'ring-2 ring-teal-500 ring-offset-2' : ''}`}
      >
        {!readOnly && (
          <div
            className={`no-print absolute -top-7 right-0 z-30 flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white px-1.5 py-1 text-slate-700 shadow-md transition-opacity ${
              isActive ? 'opacity-100' : 'pointer-events-none opacity-0'
            }`}
          >
            <span
              draggable
              title="Drag section to reorder or move across columns"
              onDragStart={(e) => {
                setDraggedSection({ col, sectionType });
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', sectionType);
              }}
              onDragEnd={() => {
                setDraggedSection(null);
                setDragOverSection(null);
                setDragOverColumn(null);
              }}
              className="flex items-center rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-teal-700 cursor-grab active:cursor-grabbing"
            >
              <GripVertical className="h-3.5 w-3.5" />
            </span>
            <button
              type="button"
              title="Add Entry"
              onClick={() => addEntry(sectionType)}
              className="flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-medium text-teal-700 hover:bg-teal-50 cursor-pointer"
            >
              <Plus className="h-3 w-3" /> Entry
            </button>
            {hasStyleSettings && (
              <button
                type="button"
                title="Section Style Settings"
                onClick={() =>
                  setOpenSettingsSection(openSettingsSection === sectionType ? null : sectionType)
                }
                className="rounded p-1 text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <Settings2 className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              title="Move Up"
              disabled={idx === 0}
              onClick={() => moveSection(col, sectionType, -1)}
              className="rounded p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Move Down"
              disabled={idx === total - 1}
              onClick={() => moveSection(col, sectionType, 1)}
              className="rounded p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
            {!doc.layout.singleColumn && (
              <button
                type="button"
                title={col === 'left' ? 'Move to right column' : 'Move to left column'}
                onClick={() => swapSectionColumn(col, sectionType)}
                className="rounded p-1 text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              title="Hide Section"
              onClick={() => removeSectionFromLayout(col, sectionType)}
              className="rounded p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {!readOnly && openSettingsSection === sectionType && hasStyleSettings && (
          <div className="no-print absolute right-0 top-1 z-40 w-56 rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-800 shadow-xl">
            <div className="mb-2 flex items-center justify-between font-semibold text-slate-800">
              <span>Section Style</span>
              <button
                type="button"
                onClick={() => setOpenSettingsSection(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                ×
              </button>
            </div>
            {(meta.kind === 'skills' || meta.kind === 'languages') && (
              <div>
                <div className="mb-1.5 text-[11px] font-medium text-slate-500">
                  How to show levels
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {(['pills', 'bars', 'dots', 'stars'] as RatingStyle[]).map((rs) => (
                    <button
                      key={rs}
                      type="button"
                      onClick={() => updateSectionSetting(sectionType, { ratingStyle: rs })}
                      className={`rounded-md border px-2 py-1 capitalize cursor-pointer ${
                        (settings.ratingStyle === 'minimal' ? 'pills' : settings.ratingStyle) === rs
                          ? 'border-teal-600 bg-teal-50 font-semibold text-teal-800'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {rs === 'pills' ? 'Text' : rs}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {meta.kind === 'tags' && (
              <label className="flex items-center justify-between text-slate-700 cursor-pointer">
                <span>Show Icons</span>
                <input
                  type="checkbox"
                  checked={settings.showIcons}
                  onChange={(e) =>
                    updateSectionSetting(sectionType, { showIcons: e.target.checked })
                  }
                />
              </label>
            )}
          </div>
        )}

        {renderSectionHeading(sectionType)}
        {renderSectionContent(sectionType)}
      </section>
    );
  };

  // =========================================================================
  // COVER LETTER BODY (matches active template header & theme)
  // =========================================================================
  const renderCoverLetterBody = () => {
    const cl = doc.coverLetter;
    const updateCL = (patch: Partial<ResumeDocument['coverLetter']>) =>
      onChangeDoc((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        coverLetter: { ...prev.coverLetter, ...patch },
      }));

    return (
      <div className="space-y-5" style={{ padding: 'var(--d-page-margin)' }}>
        <div className="flex items-start justify-between gap-6 text-[0.94em] text-slate-700">
          <div className="space-y-0.5">
            <div className="text-[0.8em] font-semibold uppercase tracking-wider text-slate-400">
              Recipient
            </div>
            <EditableField
              value={cl.recipientName}
              onChange={(v) => updateCL({ recipientName: v })}
              richText={false}
              readOnly={readOnly}
              className="font-semibold text-slate-900"
            />
            <EditableField
              value={cl.recipientTitle}
              onChange={(v) => updateCL({ recipientTitle: v })}
              richText={false}
              readOnly={readOnly}
            />
            <EditableField
              value={cl.companyName}
              onChange={(v) => updateCL({ companyName: v })}
              richText={false}
              readOnly={readOnly}
              className="font-medium"
              style={{ color: 'var(--d-color-main)' }}
            />
            <EditableField
              value={cl.companyAddress}
              onChange={(v) => updateCL({ companyAddress: v })}
              richText={false}
              readOnly={readOnly}
              className="text-slate-500"
            />
          </div>
          <div className="text-right">
            <div className="text-[0.8em] font-semibold uppercase tracking-wider text-slate-400">
              Date
            </div>
            <EditableField
              value={cl.date}
              onChange={(v) => updateCL({ date: v })}
              richText={false}
              readOnly={readOnly}
              className="font-medium text-slate-700"
            />
          </div>
        </div>

        <EditableField
          value={cl.salutation}
          onChange={(v) => updateCL({ salutation: v })}
          richText={false}
          readOnly={readOnly}
          className="pt-2 font-semibold text-slate-900"
        />

        <div className="space-y-4">
          {cl.bodyParagraphs.map((para, idx) => (
            <div key={idx} className="group/para relative">
              <EditableField
                tag="p"
                value={para}
                onChange={(v) => {
                  const next = [...cl.bodyParagraphs];
                  next[idx] = v;
                  updateCL({ bodyParagraphs: next });
                }}
                onFocusElement={onFocusRichElement}
                readOnly={readOnly}
                className="leading-relaxed text-slate-700"
              />
              {!readOnly && cl.bodyParagraphs.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    updateCL({
                      bodyParagraphs: cl.bodyParagraphs.filter((_, i) => i !== idx),
                    })
                  }
                  className="no-print absolute -right-6 top-0 hidden text-slate-300 hover:text-rose-500 group-hover/para:inline cursor-pointer"
                >
                  ×
                </button>
              )}
            </div>
          ))}
          {!readOnly && (
            <button
              type="button"
              onClick={() => updateCL({ bodyParagraphs: [...cl.bodyParagraphs, ''] })}
              className="no-print inline-flex items-center gap-1 rounded-md border border-dashed border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-500 hover:border-teal-500 hover:text-teal-700 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Add Paragraph
            </button>
          )}
        </div>

        <div className="pt-4">
          <EditableField
            value={cl.signOff}
            onChange={(v) => updateCL({ signOff: v })}
            richText={false}
            readOnly={readOnly}
            className="text-slate-700"
          />
          {cl.showSignature && (
            <div
              className="mt-3 select-none"
              style={{
                color: 'var(--d-color-main)',
                fontFamily:
                  cl.signatureStyle === 'italic-serif'
                    ? "'Cormorant Garamond', Georgia, serif"
                    : cl.signatureStyle === 'clean'
                    ? 'inherit'
                    : "'Brush Script MT', 'Segoe Script', 'Snell Roundhand', cursive",
                fontStyle: cl.signatureStyle === 'clean' ? 'normal' : 'italic',
                fontSize: cl.signatureStyle === 'clean' ? '1.25em' : '2.1em',
                lineHeight: 1.15,
              }}
            >
              <EditableField
                value={cl.signatureText || doc.header.fullName}
                onChange={(v) => updateCL({ signatureText: v })}
                richText={false}
                readOnly={readOnly}
                placeholder="Your Signature"
              />
            </div>
          )}
          <div className="mt-2 text-[1.1em] font-bold" style={{ color: 'var(--d-color-main)' }}>
            {doc.header.fullName}
          </div>
        </div>
      </div>
    );
  };

  // =========================================================================
  // BODY AND HEADER
  // =========================================================================
  const sectionGap = 'var(--d-content-spacing)';

  const renderBody = () => {
    if (doc.type === 'cover-letter') {
      return <div className="flex-1">{renderCoverLetterBody()}</div>;
    }
    const { leftSections: left, rightSections: right, singleColumn } = doc.layout;
    const block = (col: ColumnId, list: SectionType[], i: number) =>
      i < list.length ? renderSectionBlock(col, list[i], i, list.length) : null;

    if (singleColumn) {
      return (
        <div className="fresumey-body flex flex-1 flex-col" style={{ gap: sectionGap }}>
          {/* Alternates between the two lists; `visibleSections` follows the same order. */}
          {Array.from({ length: Math.max(left.length, right.length) }, (_, i) => [
            block('left', left, i),
            block('right', right, i),
          ])}
        </div>
      );
    }

    return (
      <div
        className="fresumey-body grid flex-1 items-start gap-x-8"
        style={{ gridTemplateColumns: 'minmax(0, var(--d-left-width)) minmax(0, 1fr)' }}
      >
        <div className="flex flex-col" style={{ gap: sectionGap }}>
          {left.map((_, i) => block('left', left, i))}
          {renderColumnDropZone('left')}
        </div>
        <div className="flex flex-col" style={{ gap: sectionGap }}>
          {right.map((_, i) => block('right', right, i))}
          {renderColumnDropZone('right')}
        </div>
      </div>
    );
  };

  const renderHeader = () => {
    const { header, align, nameColor, nameCaps } = template;
    const centered = align === 'center';
    const onDark = header === 'dark';
    const darkInk = contrastRatio('#ffffff', theme.main) >= 4.5 ? '#ffffff' : '#0f172a';
    const ink = onDark ? darkInk : '#334155';
    const name = onDark ? darkInk : { main: mainText, accent: accentText, ink: '#0f172a' }[nameColor];
    const contacts = renderContactList(centered, ink);

    const text = (
      <div className={`min-w-0 flex-1 ${centered ? 'text-center' : ''}`}>
        <EditableField
          tag="h1"
          value={doc.header.fullName}
          onChange={(v) => updateHeader('fullName', v)}
          richText={false}
          readOnly={readOnly}
          placeholder="Your Full Name"
          className={`font-bold leading-tight ${nameCaps ? 'uppercase' : ''}`}
          style={{ fontSize: nameCaps ? '1.9em' : '2.1em', color: name }}
        />
        {doc.layout.showTitle && (
          <EditableField
            tag="div"
            value={doc.header.title}
            onChange={(v) => updateHeader('title', v)}
            richText={false}
            readOnly={readOnly}
            placeholder="Professional Title"
            className="font-medium"
            style={{ fontSize: '1.15em', color: ink }}
          />
        )}
        {header === 'contact-lines' ? (
          <div className="mt-2 border-y border-slate-300 py-1">{contacts}</div>
        ) : (
          <div className="mt-1">{contacts}</div>
        )}
        {doc.layout.showSummary && doc.type === 'resume' && (
          <EditableField
            tag="p"
            value={doc.header.summary}
            onChange={(v) => updateHeader('summary', v)}
            onFocusElement={onFocusRichElement}
            readOnly={readOnly}
            placeholder="Two or three sentences about what you do and what you are good at."
            className={`mt-2.5 ${centered ? 'text-pretty' : ''}`}
            style={{ color: ink }}
          />
        )}
      </div>
    );

    const boxed = header === 'dark' || header === 'tint';
    return (
      <header
        className={onDark ? 'dark-surface' : ''}
        style={{
          padding: `calc(var(--d-page-margin) * ${header === 'top-bar' ? 0.7 : 0.9}) var(--d-page-margin) ${boxed ? 'calc(var(--d-page-margin) * 0.5)' : '0'}`,
          borderTop: header === 'top-bar' ? `8px solid ${theme.main}` : undefined,
          backgroundColor: onDark ? 'var(--d-color-main)' : header === 'tint' ? 'var(--d-color-main-muted)' : undefined,
        }}
      >
        <div
          className={`flex gap-5 ${centered ? 'flex-col-reverse items-stretch' : 'items-start'} ${header === 'rule' ? 'border-b-2 pb-3' : ''}`}
          style={header === 'rule' ? { borderColor: mainText } : undefined}
        >
          {text}
          {/* The placeholder silhouette is only a hint while editing; it never prints. */}
          {doc.layout.showPhoto && (
            <div className={`${centered ? 'flex justify-center' : ''} ${doc.header.photoDataUrl ? '' : 'print:hidden'}`}>
              {renderPhoto(onDark ? darkInk : theme.main)}
            </div>
          )}
        </div>
      </header>
    );
  };

  return (
    <article
      ref={articleRef}
      className={`fresumey-doc paper-${doc.layout.paperSize} ${
        hasPageBackground ? 'has-page-background' : ''
      } ${
        readOnly ? 'is-preview' : 'mx-auto rounded-sm shadow-2xl ring-1 ring-slate-900/5'
      } flex flex-col`}
      style={canvasStyle}
      onClick={readOnly ? noop : undefined}
    >
      {!readOnly && !hasPageBackground && <style>{pageCss}</style>}
      {renderHeader()}
      {renderBody()}

      {/* Multi-Page Visual Break Guides (for unlimited pages; hidden in PDF print) */}
      {!readOnly &&
        pageCount > 1 &&
        Array.from({ length: pageCount - 1 }, (_, i) => (
          <div
            key={i}
            className="no-print pointer-events-none absolute left-0 right-0 z-20 flex items-center"
            style={{ top: `${firstPagePx + i * nextPagePx}px` }}
          >
            <div className="h-px flex-1 border-t-2 border-dashed border-teal-500/55" />
            <span className="rounded-full bg-teal-600 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-xs">
              Page {i + 1} / Page {i + 2}
            </span>
            <div className="h-px flex-1 border-t-2 border-dashed border-teal-500/55" />
          </div>
        ))}

      {doc.layout.showCreationDate && (
        <footer className="text-[0.85em] text-slate-500" style={{ padding: '0 var(--d-page-margin) 14px' }}>
          {new Date(doc.updatedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}
        </footer>
      )}
    </article>
  );
};
