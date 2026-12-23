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
} from '../types/resume';
import { contrastRatio } from '../utils/contrast';
import { formatDateRange } from '../utils/dateFormat';
import { EditableField } from './EditableField';
import { InterestIcon } from './InterestIcon';
import { SectionIcon } from './SectionIcon';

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

  const pageHeightPx = doc.layout.paperSize === 'a4' ? 1123 : 1056;

  // Track multi-page height so we can render subtle page-break indicators (hidden in print)
  useEffect(() => {
    if (readOnly || !articleRef.current) return;
    const el = articleRef.current;
    const measure = () => {
      const h = el.scrollHeight;
      setPageCount(Math.max(1, Math.ceil((h - 4) / pageHeightPx)));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [readOnly, pageHeightPx, doc]);

  const baseRatio = template.defaultSingleColumn ? 55 : template.defaultLeftRatio;
  const computedLeftPct = Math.min(76, Math.max(26, baseRatio + doc.layout.columnBalance * 1.4));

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

  const renderContactList = (opts: {
    layout: 'row' | 'column' | 'grid-2';
    align?: 'left' | 'right' | 'center';
    onDark?: boolean;
    iconBox?: 'none' | 'solid-dark' | 'outline-circle' | 'outline-square';
    className?: string;
  }) => {
    const { layout, align = 'left', onDark = false, iconBox = 'none', className = '' } = opts;
    const containerCls =
      layout === 'grid-2'
        ? 'grid grid-cols-2 gap-x-4 gap-y-1.5'
        : layout === 'column'
        ? `flex flex-col gap-1.5 ${align === 'right' ? 'items-end text-right' : 'items-start'}`
        : `flex flex-wrap gap-x-4 gap-y-1.5 ${align === 'center' ? 'justify-center' : ''}`;

    return (
      <div
        className={`group/contacts relative text-[0.84em] ${containerCls} ${className}`}
        style={{ color: onDark ? 'rgba(255,255,255,0.92)' : '#334155' }}
      >
        {visibleContacts.map((item) => {
          const val = (doc.header[item.key] as string) || '';
          const iconEl =
            iconBox === 'solid-dark' ? (
              <span
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-sm text-white"
                style={{ backgroundColor: 'var(--d-color-main)' }}
              >
                {item.icon}
              </span>
            ) : iconBox === 'outline-circle' ? (
              <span
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border"
                style={{
                  borderColor: onDark ? 'rgba(255,255,255,0.55)' : 'var(--d-color-main)',
                  color: onDark ? '#ffffff' : 'var(--d-color-main)',
                }}
              >
                {item.icon}
              </span>
            ) : iconBox === 'outline-square' ? (
              <span
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded border"
                style={{
                  borderColor: onDark ? 'rgba(255,255,255,0.55)' : 'var(--d-color-accent)',
                  color: onDark ? '#ffffff' : 'var(--d-color-accent)',
                }}
              >
                {item.icon}
              </span>
            ) : (
              <span
                style={{
                  color: onDark ? 'rgba(255,255,255,0.88)' : 'var(--d-color-accent)',
                }}
              >
                {item.icon}
              </span>
            );

          return (
            <div
              key={item.key}
              className={`flex items-center gap-1.5 ${
                align === 'right' && layout === 'column' ? 'flex-row-reverse' : ''
              }`}
            >
              {iconEl}
              <EditableField
                tag="span"
                value={val}
                onChange={(v) => updateHeader(item.key, v)}
                richText={false}
                readOnly={readOnly}
                placeholder={item.placeholder}
              />
            </div>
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

  const renderPhoto = (opts?: {
    sizePx?: number;
    borderColor?: string;
    extraClass?: string;
    forceShow?: boolean;
  }) => {
    if (!doc.layout.showPhoto && !opts?.forceShow) return null;
    const photoClass = `photo-${doc.layout.pictureStyle}`;
    const hasPhoto = Boolean(doc.header.photoDataUrl);
    const src = doc.header.photoDataUrl || DEFAULT_AVATAR_SVG(theme.main, theme.accent);
    const size = opts?.sizePx ? `${opts.sizePx}px` : 'var(--d-photo-size)';
    const removePhoto = () =>
      onChangeDoc((prev) => ({ ...prev, updatedAt: new Date().toISOString(), header: { ...prev.header, photoDataUrl: undefined } }));
    const hidePhoto = () =>
      onChangeDoc((prev) => ({ ...prev, updatedAt: new Date().toISOString(), layout: { ...prev.layout, showPhoto: false } }));
    const toolBtn =
      'inline-flex items-center gap-1 rounded px-1.5 py-1 text-[10px] font-semibold leading-none text-slate-700 hover:bg-slate-100 cursor-pointer';

    return (
      // The placeholder silhouette is only a hint while editing; it never prints.
      <div className={`group/photo relative shrink-0 ${hasPhoto ? '' : 'no-print'} ${opts?.extraClass || ''}`}>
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
            borderColor: opts?.borderColor || 'var(--d-color-accent)',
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
  const renderSectionHeading = (sectionType: SectionType, onDark = false) => {
    const title = doc.sectionTitles[sectionType] || getSectionMeta(sectionType).label;
    const updateTitle = (val: string) =>
      onChangeDoc((prev) => ({
        ...prev,
        sectionTitles: { ...prev.sectionTitles, [sectionType]: val },
      }));

    const textEl = (
      <EditableField
        tag="h2"
        value={title}
        onChange={updateTitle}
        richText={false}
        readOnly={readOnly}
        className="font-bold tracking-wide uppercase"
        style={{ fontSize: '1.03em' }}
      />
    );

    const style = template.headingStyle;

    if (style === 'none-stark') {
      return (
        <div
          className="mb-2.5"
          style={{ color: onDark ? '#ffffff' : '#0f172a' }}
        >
          {textEl}
        </div>
      );
    }

    if (style === 'dark-underline') {
      return (
        <div
          className="mb-2.5 border-b-2 pb-1"
          style={{
            borderColor: onDark ? 'rgba(255,255,255,0.45)' : 'var(--d-color-main)',
            color: onDark ? '#ffffff' : 'var(--d-color-main)',
          }}
        >
          {textEl}
        </div>
      );
    }

    if (style === 'accent-underline') {
      return (
        <div
          className="mb-2.5 border-b-2 pb-1"
          style={{
            borderColor: 'var(--d-color-accent)',
            color: onDark ? '#ffffff' : 'var(--d-color-accent)',
          }}
        >
          {textEl}
        </div>
      );
    }

    if (style === 'circle-icon') {
      return (
        <div className="mb-2.5 flex items-center gap-2.5">
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
            style={
              onDark
                ? { border: '1.5px solid rgba(255,255,255,0.85)', color: '#ffffff' }
                : { backgroundColor: 'var(--d-color-main)', color: '#ffffff' }
            }
          >
            <SectionIcon type={sectionType} className="h-3.5 w-3.5" />
          </span>
          <div style={{ color: onDark ? '#ffffff' : 'var(--d-color-main)' }}>{textEl}</div>
        </div>
      );
    }

    if (style === 'circle-icon-ruled') {
      return (
        <div className="mb-2.5 flex items-center gap-2.5 border-b border-slate-200 pb-1.5">
          <span
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white"
            style={{ backgroundColor: 'var(--d-color-main)' }}
          >
            <SectionIcon type={sectionType} className="h-3 w-3" />
          </span>
          <div style={{ color: onDark ? '#ffffff' : 'var(--d-color-main)' }}>{textEl}</div>
        </div>
      );
    }

    if (style === 'circle-outline-icon') {
      return (
        <div className="mb-2.5 flex items-center gap-2.5">
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2"
            style={{
              borderColor: 'var(--d-color-main)',
              color: 'var(--d-color-main)',
            }}
          >
            <SectionIcon type={sectionType} className="h-3.5 w-3.5" />
          </span>
          <div style={{ color: 'var(--d-color-main)' }}>{textEl}</div>
        </div>
      );
    }

    if (style === 'diamond-ring-arrow') {
      return (
        <div className="mb-3 flex items-center gap-2.5">
          <div className="relative flex h-7 w-7 shrink-0 items-center justify-center">
            <span
              className="absolute inset-0.5 rotate-45 rounded-[3px] border"
              style={{ borderColor: 'var(--d-color-accent)' }}
            />
            <span
              className="absolute inset-1.5 rotate-45 rounded-[2px] border"
              style={{ borderColor: 'var(--d-color-main)', opacity: 0.45 }}
            />
            <span className="relative z-10" style={{ color: 'var(--d-color-accent)' }}>
              <SectionIcon type={sectionType} className="h-3 w-3" />
            </span>
          </div>
          <div className="shrink-0" style={{ color: 'var(--d-color-accent)' }}>
            {textEl}
          </div>
          <div className="flex flex-1 items-center">
            <div className="h-px flex-1 bg-slate-300" />
            <span
              className="h-1.5 w-1.5 rotate-45"
              style={{ backgroundColor: 'var(--d-color-accent)' }}
            />
          </div>
        </div>
      );
    }

    if (style === 'square-outline-triangle') {
      return (
        <div className="mb-2.5 flex items-center gap-2.5">
          <span
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded border-2"
            style={{ borderColor: 'var(--d-color-main)', color: 'var(--d-color-main)' }}
          >
            <SectionIcon type={sectionType} className="h-3 w-3" />
          </span>
          <div className="shrink-0" style={{ color: 'var(--d-color-main)' }}>
            {textEl}
          </div>
          <div className="flex flex-1 items-center">
            <div className="h-px flex-1 bg-slate-400" />
            <span
              className="h-0 w-0 border-y-[4px] border-l-[6px] border-y-transparent"
              style={{ borderLeftColor: 'var(--d-color-main)' }}
            />
          </div>
        </div>
      );
    }

    if (style === 'square-filled-icon') {
      return (
        <div className="mb-2.5 flex items-center gap-2.5">
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-white shadow-xs"
            style={{ backgroundColor: 'var(--d-color-main)' }}
          >
            <SectionIcon type={sectionType} className="h-3.5 w-3.5" />
          </span>
          <div style={{ color: 'var(--d-color-main)' }}>{textEl}</div>
        </div>
      );
    }

    if (style === 'triple-bar-icon') {
      return (
        <div className="mb-2.5 flex items-center gap-2">
          <div className="flex items-center gap-[2px]">
            <span className="h-5 w-[2.5px] rounded-full" style={{ backgroundColor: 'var(--d-color-accent)' }} />
            <span className="h-5 w-[2.5px] rounded-full" style={{ backgroundColor: 'var(--d-color-accent)', opacity: 0.7 }} />
            <span className="h-5 w-[2.5px] rounded-full" style={{ backgroundColor: 'var(--d-color-main)' }} />
          </div>
          <span
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-white"
            style={{ backgroundColor: 'var(--d-color-main)' }}
          >
            <SectionIcon type={sectionType} className="h-3 w-3" />
          </span>
          <div className="shrink-0" style={{ color: 'var(--d-color-main)' }}>
            {textEl}
          </div>
          <div className="ml-1 flex flex-1 items-center gap-1">
            <div className="h-[2px] w-10" style={{ backgroundColor: 'var(--d-color-accent)' }} />
            <div className="h-px flex-1 bg-slate-200" />
          </div>
        </div>
      );
    }

    // double-diamond-icon (Combined)
    return (
      <div className="mb-2.5 flex items-center gap-3">
        <div className="relative flex h-7 w-7 shrink-0 items-center justify-center">
          <span
            className="absolute left-1.5 top-0.5 h-5 w-5 rotate-45 rounded-[2px]"
            style={{ backgroundColor: 'var(--d-color-accent)', opacity: 0.85 }}
          />
          <span
            className="relative z-10 flex h-5 w-5 -translate-x-0.5 rotate-45 items-center justify-center rounded-[2px] text-white"
            style={{ backgroundColor: 'var(--d-color-main)' }}
          >
            <span className="-rotate-45">
              <SectionIcon type={sectionType} className="h-3 w-3" />
            </span>
          </span>
        </div>
        <div style={{ color: 'var(--d-color-main)' }}>{textEl}</div>
      </div>
    );
  };

  // =========================================================================
  // RATING INDICATOR (for Skills / Languages overrides)
  // =========================================================================
  const renderRatingIndicator = (
    level: number,
    style: RatingStyle,
    onSetLevel: (next: number) => void,
    onDark = false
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
                    : onDark
                    ? 'rgba(255,255,255,0.2)'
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
                    : onDark
                    ? 'rgba(255,255,255,0.22)'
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
  // BULLET MARKER RENDERER (authentic per-template bullets)
  // =========================================================================
  const renderBulletMarker = () => {
    switch (template.bulletStyle) {
      case 'hollow-circle':
        return (
          <span
            className="mt-[0.46em] h-[6px] w-[6px] shrink-0 rounded-full border-[1.5px]"
            style={{ borderColor: 'var(--d-color-accent)' }}
          />
        );
      case 'accent-dot':
        return (
          <span
            className="mt-[0.48em] h-[5px] w-[5px] shrink-0 rounded-full"
            style={{ backgroundColor: 'var(--d-color-accent)' }}
          />
        );
      case 'accent-square':
        return (
          <span
            className="mt-[0.48em] h-[5px] w-[5px] shrink-0 rounded-[1px]"
            style={{ backgroundColor: 'var(--d-color-accent)' }}
          />
        );
      case 'accent-triangle':
        return (
          <span
            className="mt-[0.4em] h-0 w-0 shrink-0 border-y-[4px] border-l-[6px] border-y-transparent"
            style={{ borderLeftColor: 'var(--d-color-accent)' }}
          />
        );
      case 'dash':
        return (
          <span
            className="mt-[0.62em] h-[1.5px] w-[6px] shrink-0 rounded-full"
            style={{ backgroundColor: 'currentColor' }}
          />
        );
      case 'dash-bracket':
        return (
          <span
            className="mt-[0.62em] h-[1.5px] w-[7px] shrink-0 rounded-full"
            style={{ backgroundColor: 'var(--d-color-accent)' }}
          />
        );
      default:
        return <span className="mt-[0.48em] h-[4.5px] w-[4.5px] shrink-0 rounded-full bg-slate-500" />;
    }
  };

  // =========================================================================
  // SECTION CONTENT RENDERER (Skills, Languages, Tags, Timeline, Simple)
  // =========================================================================
  const renderSectionContent = (sectionType: SectionType, onDark = false) => {
    const meta = getSectionMeta(sectionType);
    const entries = doc.sections[sectionType] || [];
    const customSettings = doc.sectionSettings[sectionType];
    const ratingStyle: RatingStyle = customSettings?.ratingStyle || 'pills';
    const showIcons = customSettings?.showIcons ?? true;

    // 1. SKILLS (Respects explicit ratingStyle bars/dots/stars/minimal, OR template-native skillDisplay)
    if (meta?.kind === 'skills') {
      if (ratingStyle === 'bars' || ratingStyle === 'dots' || ratingStyle === 'stars') {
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
                    className={`font-medium ${onDark ? 'text-white' : 'text-slate-800'}`}
                    placeholder="Skill"
                  />
                  <div className="flex items-center gap-1.5">
                    {ratingStyle !== 'bars' &&
                      renderRatingIndicator(
                        entry.level || 4,
                        ratingStyle,
                        (lvl) => updateEntry(sectionType, entry.id, (e) => ({ ...e, level: lvl })),
                        onDark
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
                    (lvl) => updateEntry(sectionType, entry.id, (e) => ({ ...e, level: lvl })),
                    onDark
                  )}
              </div>
            ))}
          </div>
        );
      }

      const sd = ratingStyle === 'minimal' ? 'borderless-inline' : template.skillDisplay;

      if (sd === 'plain-grid') {
        return (
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
            {entries.map((entry) => (
              <div key={entry.id} className="group/item flex items-center justify-between gap-1">
                <EditableField
                  tag="span"
                  value={entry.title}
                  onChange={(v) => updateEntry(sectionType, entry.id, (e) => ({ ...e, title: v }))}
                  richText={false}
                  readOnly={readOnly}
                  className={`font-medium ${onDark ? 'text-white/95' : 'text-slate-800'}`}
                />
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => deleteEntry(sectionType, entry.id)}
                    className="no-print hidden text-slate-400 hover:text-rose-500 group-hover/item:inline cursor-pointer"
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>
        );
      }

      if (sd === 'borderless-inline') {
        return (
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {entries.map((entry, idx) => (
              <div key={entry.id} className="group/item flex items-center gap-1.5">
                <EditableField
                  tag="span"
                  value={entry.title}
                  onChange={(v) => updateEntry(sectionType, entry.id, (e) => ({ ...e, title: v }))}
                  richText={false}
                  readOnly={readOnly}
                  className={`font-medium ${onDark ? 'text-white' : 'text-slate-800'}`}
                />
                {idx < entries.length - 1 && <span className="text-slate-300">•</span>}
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => deleteEntry(sectionType, entry.id)}
                    className="no-print hidden text-slate-400 hover:text-rose-500 group-hover/item:inline cursor-pointer"
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>
        );
      }

      if (sd === 'stacked-tinted' || sd === 'stacked-gray') {
        return (
          <div className="flex flex-col gap-1.5">
            {entries.map((entry) => (
              <div
                key={entry.id}
                className="group/item flex items-center justify-between rounded px-2.5 py-1 text-[0.88em] font-medium"
                style={
                  sd === 'stacked-gray'
                    ? { backgroundColor: '#64748b', color: '#ffffff' }
                    : onDark
                    ? { backgroundColor: 'rgba(255,255,255,0.16)', color: '#ffffff' }
                    : { backgroundColor: 'var(--d-color-main-muted)', color: 'var(--d-color-main)' }
                }
              >
                <EditableField
                  tag="span"
                  value={entry.title}
                  onChange={(v) => updateEntry(sectionType, entry.id, (e) => ({ ...e, title: v }))}
                  richText={false}
                  readOnly={readOnly}
                />
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => deleteEntry(sectionType, entry.id)}
                    className="no-print hidden opacity-70 hover:opacity-100 group-hover/item:inline cursor-pointer"
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>
        );
      }

      // filled-pills | outlined-chips | outlined-capsules
      const isFilled = sd === 'filled-pills';
      const isSoft = sd === 'soft-pills';
      const isCapsule = sd === 'outlined-capsules';

      return (
        <div className="flex flex-wrap gap-1.5">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className={`group/item relative flex items-center gap-1 px-2.5 py-1 text-[0.87em] font-medium ${
                isCapsule ? 'rounded-full border' : isFilled || isSoft ? 'rounded' : 'rounded border'
              }`}
              style={
                isSoft
                  ? {
                      backgroundColor: onDark
                        ? 'rgba(255,255,255,0.18)'
                        : 'color-mix(in srgb, var(--d-color-main) 40%, #ffffff)',
                      color: onDark ? '#ffffff' : '#000000',
                    }
                  : isFilled
                  ? {
                      backgroundColor: onDark ? 'rgba(255,255,255,0.18)' : 'var(--d-color-main)',
                      color: '#ffffff',
                    }
                  : {
                      borderColor: onDark ? 'rgba(255,255,255,0.45)' : '#94a3b8',
                      color: onDark ? '#ffffff' : '#1e293b',
                      backgroundColor: onDark ? 'transparent' : '#ffffff',
                    }
              }
            >
              <EditableField
                tag="span"
                value={entry.title}
                onChange={(v) => updateEntry(sectionType, entry.id, (e) => ({ ...e, title: v }))}
                richText={false}
                readOnly={readOnly}
                placeholder="Skill"
              />
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => deleteEntry(sectionType, entry.id)}
                  className="no-print ml-0.5 hidden rounded-full p-0.5 opacity-70 hover:opacity-100 group-hover/item:inline-flex cursor-pointer"
                >
                  ×
                </button>
              )}
            </div>
          ))}
        </div>
      );
    }

    // 2. LANGUAGES
    if (meta?.kind === 'languages') {
      const langMode = template.languageStyle;
      const gridCls =
        langMode === 'grid-3'
          ? doc.layout.singleColumn
            ? 'grid grid-cols-3 gap-3'
            : 'grid grid-cols-1 gap-2.5'
          : langMode === 'grid-2' || langMode === 'bars'
          ? doc.layout.singleColumn
            ? 'grid grid-cols-2 gap-3'
            : 'grid grid-cols-2 gap-2.5'
          : 'space-y-2.5';

      return (
        <div className={gridCls}>
          {entries.map((entry) => (
            <div key={entry.id} className="group/item relative">
              <div className="flex items-center justify-between gap-2">
                <EditableField
                  tag="span"
                  value={entry.title}
                  onChange={(v) => updateEntry(sectionType, entry.id, (e) => ({ ...e, title: v }))}
                  richText={false}
                  readOnly={readOnly}
                  className={`font-semibold ${onDark ? 'text-white' : 'text-slate-800'}`}
                  placeholder="Language"
                />
                <div className="flex items-center gap-1">
                  {customSettings?.ratingStyle &&
                    customSettings.ratingStyle !== 'pills' &&
                    customSettings.ratingStyle !== 'bars' &&
                    renderRatingIndicator(
                      entry.level ?? (entry.proficiency ? 4 : 0),
                      customSettings.ratingStyle,
                      (lvl) => updateEntry(sectionType, entry.id, (e) => ({ ...e, level: lvl })),
                      onDark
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

              {(langMode === 'bars' || customSettings?.ratingStyle === 'bars') &&
                renderRatingIndicator(
                  entry.level ?? (entry.proficiency ? 4 : 0),
                  'bars',
                  (lvl) => updateEntry(sectionType, entry.id, (e) => ({ ...e, level: lvl })),
                  onDark
                )}

              {readOnly ? (
                <div
                  className="mt-0.5 text-[0.82em] italic"
                  style={{ color: onDark ? 'rgba(255,255,255,0.72)' : '#64748b' }}
                >
                  {entry.proficiency}
                </div>
              ) : (
                <select
                  value={entry.proficiency || ''}
                  aria-label="Language level"
                  onChange={(e) =>
                    updateEntry(sectionType, entry.id, (item) => ({
                      ...item,
                      proficiency: e.target.value,
                    }))
                  }
                  className={`mt-0.5 w-full appearance-none bg-transparent text-[0.82em] italic focus:outline-none cursor-pointer ${
                    entry.proficiency ? '' : 'no-print'
                  }`}
                  style={{ color: onDark ? 'rgba(255,255,255,0.75)' : '#64748b' }}
                >
                  {!entry.proficiency && (
                    <option value="" className="text-slate-900">
                      Choose a level
                    </option>
                  )}
                  {LANGUAGE_PROFICIENCIES.map((p) => (
                    <option key={p} value={p} className="text-slate-900">
                      {p}
                    </option>
                  ))}
                </select>
              )}
            </div>
          ))}
        </div>
      );
    }

    // 3. TAGS (Interests & Causes with icons)
    if (meta?.kind === 'tags') {
      return (
        <div className="flex flex-wrap gap-1.5">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="group/item flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[0.87em]"
              style={
                onDark
                  ? {
                      borderColor: 'rgba(255,255,255,0.22)',
                      backgroundColor: 'rgba(255,255,255,0.1)',
                      color: '#ffffff',
                    }
                  : {
                      borderColor: 'var(--d-color-main-muted)',
                      backgroundColor: 'var(--d-color-main-faint)',
                      color: '#334155',
                    }
              }
            >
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
                  className={readOnly ? '' : 'cursor-pointer'}
                  style={{ color: 'var(--d-color-accent)' }}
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
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => deleteEntry(sectionType, entry.id)}
                  className="no-print hidden opacity-70 hover:text-rose-500 group-hover/item:inline cursor-pointer"
                >
                  ×
                </button>
              )}
            </div>
          ))}
        </div>
      );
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
                  className={`font-semibold ${onDark ? 'text-white' : 'text-slate-900'}`}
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
                className={`text-[0.9em] ${onDark ? 'text-white/80' : 'text-slate-600'}`}
              />
              <div
                className={`mt-0.5 flex flex-wrap gap-2 text-[0.84em] ${
                  onDark ? 'text-white/65' : 'text-slate-500'
                }`}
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

    // 5. TIMELINE & SIMPLE ENTRIES (with optional vertical timeline guide rail)
    const isTimeline = meta?.kind === 'timeline';
    const ts = template.timelineStyle;
    const showTimelineMarker = isTimeline && ts !== 'none';
    const showTimelineRail = isTimeline && (ts === 'hollow-circles' || ts === 'solid-dots');

    return (
      <div
        className={showTimelineMarker ? 'relative pl-4' : ''}
        style={{ display: 'flex', flexDirection: 'column', gap: 'var(--d-content-spacing)' }}
      >
        {showTimelineRail && (
          <div
            className="absolute bottom-2 left-[4px] top-1.5 w-[1.5px]"
            style={{ backgroundColor: 'var(--d-color-accent)', opacity: 0.4 }}
          />
        )}

        {entries.map((entry, entryIdx) => {
          const dateKey = `${sectionType}-${entry.id}`;
          const formattedDates = formatDateRange(entry.startDate, entry.endDate, doc.preferences);

          return (
            <div key={entry.id} className="fresumey-entry group/entry relative">
              {showTimelineMarker && ts === 'accent-tab' && (
                <span
                  className="absolute -left-[16px] top-[1px] h-[1.15em] w-[6px] rounded-[1px]"
                  style={{ backgroundColor: 'var(--d-color-accent)' }}
                />
              )}
              {showTimelineMarker && ts === 'dash-marker' && (
                <span
                  className="absolute -left-[16px] top-[0.55em] h-[3px] w-[10px]"
                  style={{ backgroundColor: onDark ? '#ffffff' : 'var(--d-color-main)' }}
                />
              )}
              {showTimelineRail && (
                <span
                  className="absolute -left-[16px] top-[5px] h-[9px] w-[9px] rounded-full"
                  style={
                    template.timelineStyle === 'hollow-circles'
                      ? {
                          border: '2px solid var(--d-color-accent)',
                          backgroundColor: '#ffffff',
                        }
                      : {
                          backgroundColor: 'var(--d-color-accent)',
                        }
                  }
                />
              )}

              {!readOnly && (
                <div className="no-print absolute -right-1 -top-1 hidden items-center gap-0.5 rounded-md border border-slate-200 bg-white/95 p-0.5 shadow-sm group-hover/entry:flex">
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

              <EditableField
                tag="h3"
                value={entry.title}
                onChange={(v) => updateEntry(sectionType, entry.id, (e) => ({ ...e, title: v }))}
                richText={false}
                readOnly={readOnly}
                placeholder={isTimeline ? 'Job Title / Degree' : 'Title'}
                className={`font-bold leading-snug ${onDark ? 'text-white' : 'text-slate-900'}`}
                style={{ fontSize: '1.01em' }}
              />

              <div className="mt-0.5 flex flex-col gap-y-0.5">
                <EditableField
                  tag="div"
                  value={entry.subtitle || ''}
                  onChange={(v) => updateEntry(sectionType, entry.id, (e) => ({ ...e, subtitle: v }))}
                  richText={false}
                  readOnly={readOnly}
                  placeholder="Company / Organization"
                  className="font-medium"
                  style={{
                    color: onDark ? 'rgba(255,255,255,0.85)' : 'var(--d-color-main)',
                    fontSize: '0.94em',
                  }}
                />

                {/* Meta line (Novoresume style): dates | location | GPA */}
                <div
                  className={`flex flex-wrap items-baseline gap-x-1.5 text-[0.83em] ${
                    onDark ? 'text-white/70' : 'text-slate-600'
                  } ${!formattedDates && !entry.location && !entry.gpa ? 'print:hidden' : ''} ${
                    readOnly && !formattedDates && !entry.location && !entry.gpa ? 'hidden' : ''
                  }`}
                >
                {(formattedDates || (isTimeline && !readOnly)) && (
                  // Only positioned while its popup is open: browsers write positioned elements into the
                  // PDF after the text around them, which separated the dates from the job.
                  <div className={!readOnly && editingDateKey === dateKey ? 'relative' : undefined}>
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
                      <div className="no-print absolute left-0 top-6 z-40 w-60 rounded-xl border border-slate-200 bg-white p-3 text-slate-800 shadow-xl">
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
                )}
                {entry.location !== undefined && isTimeline && (
                  <>
                    {formattedDates && entry.location && <span aria-hidden="true">|</span>}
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
                    {(formattedDates || entry.location) && entry.gpa && <span aria-hidden="true">|</span>}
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
              </div>

              {entry.description !== undefined && (!isTimeline || entry.description) && (
                <EditableField
                  tag="p"
                  value={entry.description || ''}
                  onChange={(v) => updateEntry(sectionType, entry.id, (e) => ({ ...e, description: v }))}
                  onFocusElement={onFocusRichElement}
                  readOnly={readOnly}
                  placeholder="Add description..."
                  className={
                    isTimeline
                      ? `text-[0.83em] italic ${onDark ? 'text-white/65' : 'text-slate-500'}`
                      : `mt-1 text-[0.92em] ${onDark ? 'text-white/85' : 'text-slate-700'}`
                  }
                />
              )}

              {isTimeline && (
                <div className="mt-1.5">
                  {doc.layout.showListLabels && (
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
                      className="mb-0.5 text-[0.76em] font-semibold italic tracking-wide"
                      style={{
                        color:
                          template.headerStyle === 'general-chevron'
                            ? 'var(--d-color-accent)'
                            : onDark
                            ? 'rgba(255,255,255,0.55)'
                            : '#94a3b8',
                      }}
                    />
                  )}
                  <ul
                    className="space-y-1"
                    style={
                      template.bulletStyle === 'dash-bracket' && !onDark && (entry.bullets || []).length > 0
                        ? {
                            // light bracket around the bullet list: [ ... ]
                            borderLeft: '1px solid #cbd5e1',
                            borderRight: '1px solid #cbd5e1',
                            backgroundImage:
                              'linear-gradient(#cbd5e1,#cbd5e1),linear-gradient(#cbd5e1,#cbd5e1),linear-gradient(#cbd5e1,#cbd5e1),linear-gradient(#cbd5e1,#cbd5e1)',
                            backgroundSize: '5px 1px',
                            backgroundPosition: 'left top, left bottom, right top, right bottom',
                            backgroundRepeat: 'no-repeat',
                            padding: '3px 8px',
                          }
                        : undefined
                    }
                  >
                    {(entry.bullets || []).map((bullet, bIdx) => (
                      <li
                        key={bIdx}
                        className={`group/bullet relative flex items-start gap-2 text-[0.92em] ${
                          onDark ? 'text-white/90' : 'text-slate-700'
                        }`}
                      >
                        {renderBulletMarker()}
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
    total: number,
    onDark = false
  ) => {
    const meta = getSectionMeta(sectionType);
    const isActive = !readOnly && activeSection === sectionType;
    const hasStyleSettings =
      meta?.kind === 'skills' || meta?.kind === 'languages' || meta?.kind === 'tags';
    const settings = doc.sectionSettings[sectionType] || {
      ratingStyle: 'pills' as RatingStyle,
      showIcons: true,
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
          onDark ? 'dark-surface' : ''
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
                  Creative Rating Style
                </div>
                <div className="grid grid-cols-3 gap-1">
                  {(['pills', 'bars', 'dots', 'stars', 'minimal'] as RatingStyle[]).map((rs) => (
                    <button
                      key={rs}
                      type="button"
                      onClick={() => updateSectionSetting(sectionType, { ratingStyle: rs })}
                      className={`rounded-md border px-2 py-1 capitalize cursor-pointer ${
                        settings.ratingStyle === rs
                          ? 'border-teal-600 bg-teal-50 font-semibold text-teal-800'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {rs}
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

        {renderSectionHeading(sectionType, onDark)}
        {renderSectionContent(sectionType, onDark)}
      </section>
    );
  };

  // Shared Name / Title / Summary fields
  const renderNameTitleSummary = (opts: {
    onDark?: boolean;
    nameColor?: string;
    titleColor?: string;
    centered?: boolean;
    hideSummary?: boolean;
    summaryBoxed?: boolean;
  }) => {
    const {
      onDark = false,
      nameColor,
      titleColor,
      centered = false,
      hideSummary = false,
      summaryBoxed = false,
    } = opts;
    return (
      <div className={centered ? 'text-center' : ''}>
        <EditableField
          tag="h1"
          value={doc.header.fullName}
          onChange={(v) => updateHeader('fullName', v)}
          richText={false}
          readOnly={readOnly}
          placeholder="Your Full Name"
          className="font-bold leading-tight tracking-tight"
          style={{
            fontSize: '2.05em',
            color: nameColor || (onDark ? '#ffffff' : 'var(--d-color-main)'),
          }}
        />
        {doc.layout.showTitle && (
          <EditableField
            tag="div"
            value={doc.header.title}
            onChange={(v) => updateHeader('title', v)}
            richText={false}
            readOnly={readOnly}
            placeholder="Professional Title"
            className="mt-0.5 font-medium"
            style={{
              fontSize: '1.12em',
              // Some themes pair a dark accent with a dark header, which hid the job title.
              color:
                titleColor ||
                (onDark && contrastRatio(theme.accent, theme.main) < 4.5 ? 'rgba(255,255,255,0.88)' : 'var(--d-color-accent)'),
            }}
          />
        )}
        {!hideSummary && doc.layout.showSummary && doc.type === 'resume' && (
          <EditableField
            tag="p"
            value={doc.header.summary}
            onChange={(v) => updateHeader('summary', v)}
            onFocusElement={onFocusRichElement}
            readOnly={readOnly}
            placeholder="Write a crisp 2–3 sentence professional summary highlighting your impact..."
            className={`mt-2 leading-relaxed ${
              summaryBoxed ? 'rounded border-[1.5px] border-slate-800 px-3.5 py-2.5 text-left' : ''
            }`}
            style={{
              fontSize: '0.92em',
              color: onDark ? 'rgba(255,255,255,0.9)' : '#334155',
            }}
          />
        )}
      </div>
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
  // ALL 16 TEMPLATE HEADERS + BODY ARCHITECTURES
  // =========================================================================
  const renderStandardBody = () => {
    if (doc.type === 'cover-letter') {
      return <div className="flex-1">{renderCoverLetterBody()}</div>;
    }

    const isRightTinted = template.columnMode === 'right-sidebar-tinted';
    const isRightShaded =
      template.columnMode === 'right-sidebar-shaded' ||
      template.columnMode === 'two-50-50-right-shaded';

    if (doc.layout.singleColumn) {
      return (
        <div
          className="flex-1"
          style={{
            padding: 'calc(var(--d-page-margin) * 0.65) var(--d-page-margin) var(--d-page-margin)',
          }}
        >
          <div className="flex flex-col" style={{ gap: 'calc(var(--d-content-spacing) * 1.35)' }}>
            {/* Novoresume order: alternate left/right column sections */}
            {Array.from(
              { length: Math.max(doc.layout.leftSections.length, doc.layout.rightSections.length) },
              (_, i) => [
                i < doc.layout.leftSections.length
                  ? renderSectionBlock('left', doc.layout.leftSections[i], i, doc.layout.leftSections.length)
                  : null,
                i < doc.layout.rightSections.length
                  ? renderSectionBlock('right', doc.layout.rightSections[i], i, doc.layout.rightSections.length)
                  : null,
              ]
            )}
          </div>
        </div>
      );
    }

    return (
      <div
        className="grid flex-1 items-stretch"
        style={{
          gridTemplateColumns: `minmax(0, var(--d-left-width)) minmax(0, 1fr)`,
        }}
      >
        <div
          className="flex flex-col"
          style={{
            padding:
              'calc(var(--d-page-margin) * 0.65) calc(var(--d-page-margin) * 0.65) var(--d-page-margin) var(--d-page-margin)',
            gap: 'calc(var(--d-content-spacing) * 1.35)',
          }}
        >
          {doc.layout.leftSections.map((sec, i) =>
            renderSectionBlock('left', sec, i, doc.layout.leftSections.length)
          )}
          {renderColumnDropZone('left')}
        </div>

        <div
          className="flex flex-col"
          style={{
            padding:
              'calc(var(--d-page-margin) * 0.65) var(--d-page-margin) var(--d-page-margin) calc(var(--d-page-margin) * 0.65)',
            gap: 'calc(var(--d-content-spacing) * 1.35)',
            backgroundColor: isRightTinted
              ? 'var(--d-color-main-faint)'
              : isRightShaded
              ? '#f1f5f9'
              : 'transparent',
          }}
        >
          {doc.layout.rightSections.map((sec, i) =>
            renderSectionBlock('right', sec, i, doc.layout.rightSections.length)
          )}
          {renderColumnDropZone('right')}
        </div>
      </div>
    );
  };

  // Special full-page integrated templates: Skill-Based (dark left sidebar) & Functional (asymmetric 33/67)
  const renderIntegratedTemplate = () => {
    if (template.headerStyle === 'skillbased-sidebar' && doc.type === 'resume' && !doc.layout.singleColumn) {
      return (
        <div
          className="grid flex-1 items-stretch"
          style={{ gridTemplateColumns: `minmax(0, var(--d-left-width)) minmax(0, 1fr)` }}
        >
          {/* Full-height Dark Navy Left Sidebar */}
          <aside
            className="dark-surface flex flex-col text-white"
            style={{
              backgroundColor: 'var(--d-color-main)',
              padding: 'calc(var(--d-page-margin) * 0.8) calc(var(--d-page-margin) * 0.65)',
              gap: 'calc(var(--d-content-spacing) * 1.4)',
            }}
          >
            {doc.layout.showPhoto && (
              <div className="flex justify-center">
                {renderPhoto({ borderColor: '#ffffff', sizePx: Math.max(88, doc.layout.photoSize) })}
              </div>
            )}
            {doc.layout.leftSections.map((sec, i) =>
              renderSectionBlock('left', sec, i, doc.layout.leftSections.length, true)
            )}
            {renderColumnDropZone('left', true)}
          </aside>

          {/* White Main Column with Header + 2x2 Contact Grid */}
          <div
            className="flex flex-col"
            style={{
              padding: 'calc(var(--d-page-margin) * 0.8) var(--d-page-margin)',
              gap: 'calc(var(--d-content-spacing) * 1.35)',
            }}
          >
            <div>
              {renderNameTitleSummary({})}
              <div className="mt-3.5 border-y border-slate-200 py-2.5">
                {renderContactList({ layout: 'grid-2', iconBox: 'outline-square' })}
              </div>
            </div>
            {doc.layout.rightSections.map((sec, i) =>
              renderSectionBlock('right', sec, i, doc.layout.rightSections.length, false)
            )}
            {renderColumnDropZone('right')}
          </div>
        </div>
      );
    }

    if (template.headerStyle === 'functional-asymmetric' && doc.type === 'resume' && !doc.layout.singleColumn) {
      return (
        <div
          className="grid flex-1 items-stretch"
          style={{ gridTemplateColumns: `minmax(0, var(--d-left-width)) minmax(0, 1fr)` }}
        >
          {/* Left 33% White Sidebar: Photo -> Vertical Contacts -> Skills/Languages */}
          <aside
            className="flex flex-col border-r border-slate-100"
            style={{
              padding: 'calc(var(--d-page-margin) * 0.75) calc(var(--d-page-margin) * 0.65)',
              gap: 'calc(var(--d-content-spacing) * 1.3)',
            }}
          >
            {doc.layout.showPhoto && (
              <div className="flex justify-center">
                {renderPhoto({ borderColor: 'var(--d-color-main)', sizePx: Math.max(88, doc.layout.photoSize) })}
              </div>
            )}
            {renderContactList({ layout: 'column', iconBox: 'none' })}
            {doc.layout.leftSections.map((sec, i) =>
              renderSectionBlock('left', sec, i, doc.layout.leftSections.length, false)
            )}
            {renderColumnDropZone('left')}
          </aside>

          {/* Right 67% Main Column: Deep-Colored Banner Box at Top -> Sections */}
          <div className="flex flex-col">
            <div
              className="dark-surface"
              style={{
                backgroundColor: 'var(--d-color-main)',
                padding: 'calc(var(--d-page-margin) * 0.75) var(--d-page-margin)',
              }}
            >
              {renderNameTitleSummary({ onDark: true })}
            </div>
            <div
              className="flex flex-1 flex-col"
              style={{
                padding: 'calc(var(--d-page-margin) * 0.65) var(--d-page-margin) var(--d-page-margin)',
                gap: 'calc(var(--d-content-spacing) * 1.35)',
              }}
            >
              {doc.layout.rightSections.map((sec, i) =>
                renderSectionBlock('right', sec, i, doc.layout.rightSections.length, false)
              )}
              {renderColumnDropZone('right')}
            </div>
          </div>
        </div>
      );
    }

    return null;
  };

  // Standard Header Variants for the other 14 templates (and Cover Letter fallback)
  const renderHeader = () => {
    const hs = template.headerStyle;

    // 1. CREATIVE: Full-width dark banner + rounded-square photo left + pale tinted contact strip below
    if (hs === 'creative-banner') {
      return (
        <header>
          <div
            className="dark-surface flex items-center gap-5"
            style={{
              backgroundColor: 'var(--d-color-main)',
              padding: 'calc(var(--d-page-margin) * 0.72) var(--d-page-margin)',
            }}
          >
            {renderPhoto({ borderColor: 'rgba(255,255,255,0.35)' })}
            <div className="min-w-0 flex-1">{renderNameTitleSummary({ onDark: true })}</div>
          </div>
          <div
            style={{
              backgroundColor: 'var(--d-color-main-muted)',
              padding: '10px var(--d-page-margin)',
            }}
          >
            {renderContactList({ layout: 'row', align: 'center' })}
          </div>
        </header>
      );
    }

    // 2. SIMPLE: White top block + solid jet-black full-width contact bar
    if (hs === 'simple-blackbar') {
      return (
        <header>
          <div
            style={{
              padding: 'calc(var(--d-page-margin) * 0.75) var(--d-page-margin) 16px',
            }}
          >
            <div className="flex items-start gap-4">
              {renderPhoto()}
              <div className="min-w-0 flex-1">
                {renderNameTitleSummary({ nameColor: '#0f172a', titleColor: '#475569' })}
              </div>
            </div>
          </div>
          <div
            className="dark-surface"
            style={{
              backgroundColor: '#111827',
              padding: '10px var(--d-page-margin)',
            }}
          >
            {renderContactList({ layout: 'row', onDark: true })}
          </div>
        </header>
      );
    }

    // 3. BASIC & EXECUTIVE: Clean white header + thin top & bottom bordered contact strip
    if (hs === 'basic-clean' || hs === 'executive-classic') {
      const isBasic = hs === 'basic-clean';
      return (
        <header style={{ padding: 'calc(var(--d-page-margin) * 0.72) var(--d-page-margin) 0' }}>
          <div className="flex items-start gap-4 pb-3.5">
            {renderPhoto()}
            <div className="min-w-0 flex-1">
              {renderNameTitleSummary({
                nameColor: isBasic ? 'var(--d-color-accent)' : 'var(--d-color-main)',
                titleColor: isBasic ? '#64748b' : 'var(--d-color-accent)',
              })}
            </div>
          </div>
          <div className="border-y border-slate-300 py-2.5">
            {renderContactList({ layout: 'row', align: 'left' })}
          </div>
        </header>
      );
    }

    // 4. MODERN: Circular photo top-left + Name/Title center + vertical contact stack right + full-width Summary below
    if (hs === 'modern-split') {
      return (
        <header style={{ padding: 'calc(var(--d-page-margin) * 0.72) var(--d-page-margin) 12px' }}>
          <div className="flex items-start justify-between gap-5">
            <div className="flex items-center gap-4">
              {renderPhoto({ borderColor: 'var(--d-color-main)' })}
              {renderNameTitleSummary({
                nameColor: 'var(--d-color-main)',
                titleColor: 'var(--d-color-accent)',
                hideSummary: true,
              })}
            </div>
            <div className="w-[34%] shrink-0 border-l border-slate-300 pl-4">
              {renderContactList({ layout: 'column', align: 'left', iconBox: 'none' })}
            </div>
          </div>
          {doc.layout.showSummary && doc.type === 'resume' && (
            <EditableField
              tag="p"
              value={doc.header.summary}
              onChange={(v) => updateHeader('summary', v)}
              onFocusElement={onFocusRichElement}
              readOnly={readOnly}
              className="mt-3.5 text-[0.92em] leading-relaxed text-slate-700"
            />
          )}
        </header>
      );
    }

    // 5. PROFESSIONAL: 3-zone white header (Left Name/Title/Summary, Center-Right Photo, Far-Right Contact Stack)
    if (hs === 'professional-3zone') {
      return (
        <header
          className="border-b-2"
          style={{
            borderColor: 'var(--d-color-main)',
            padding: 'calc(var(--d-page-margin) * 0.72) var(--d-page-margin) 16px',
          }}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">{renderNameTitleSummary({})}</div>
            <div className="shrink-0 pt-1">{renderPhoto({ borderColor: 'var(--d-color-main)' })}</div>
            <div className="w-[30%] shrink-0">
              {renderContactList({ layout: 'column', align: 'right', iconBox: 'solid-dark' })}
            </div>
          </div>
        </header>
      );
    }

    // 6. COLLEGE: White split header (67% Left Name/Title/Summary, 33% Right Contact Stack) + divider
    if (hs === 'college-split') {
      return (
        <header
          className="border-b border-slate-300"
          style={{ padding: 'calc(var(--d-page-margin) * 0.72) var(--d-page-margin) 16px' }}
        >
          <div className="flex items-start justify-between gap-6">
            <div className="flex min-w-0 flex-1 items-start gap-4">
              {renderPhoto()}
              <div className="min-w-0 flex-1">{renderNameTitleSummary({})}</div>
            </div>
            <div className="w-[33%] shrink-0 border-l border-slate-200 pl-4">
              {renderContactList({ layout: 'column', align: 'left' })}
            </div>
          </div>
        </header>
      );
    }

    // 7. MINIMALIST: White header with accent Name + centered single-line contact strip
    if (hs === 'minimalist-centered') {
      return (
        <header style={{ padding: 'calc(var(--d-page-margin) * 0.72) var(--d-page-margin) 8px' }}>
          <div className="flex items-start gap-4">
            {renderPhoto()}
            <div className="min-w-0 flex-1">
              {renderNameTitleSummary({
                nameColor: 'var(--d-color-accent)',
                titleColor: '#64748b',
              })}
            </div>
          </div>
          <div className="mt-3.5 border-y border-slate-200 py-2">
            {renderContactList({ layout: 'row', align: 'center' })}
          </div>
        </header>
      );
    }

    // 8. HYBRID: Large dark Name + accent Title on white -> Two-tone stacked card (Dark Summary + Accent Contact Bar)
    if (hs === 'hybrid-stacked') {
      return (
        <header style={{ padding: 'calc(var(--d-page-margin) * 0.65) var(--d-page-margin) 8px' }}>
          <div className="mb-3 flex items-center gap-4">
            {renderPhoto()}
            <div className="min-w-0 flex-1">
              {renderNameTitleSummary({
                nameColor: '#0f172a',
                titleColor: 'var(--d-color-accent)',
                hideSummary: true,
              })}
            </div>
          </div>
          <div className="overflow-hidden rounded-lg shadow-xs">
            {doc.layout.showSummary && doc.type === 'resume' && (
              <div
                className="dark-surface px-4 py-3"
                style={{ backgroundColor: 'var(--d-color-main)' }}
              >
                <EditableField
                  tag="p"
                  value={doc.header.summary}
                  onChange={(v) => updateHeader('summary', v)}
                  onFocusElement={onFocusRichElement}
                  readOnly={readOnly}
                  className="text-[0.91em] leading-relaxed text-white/92"
                />
              </div>
            )}
            <div
              className="dark-surface px-4 py-2"
              style={{ backgroundColor: 'var(--d-color-accent)' }}
            >
              {renderContactList({ layout: 'row', align: 'center', onDark: true })}
            </div>
          </div>
        </header>
      );
    }

    // 9. TRADITIONAL: Centered Name flanked by horizontal rules + bordered Summary box + V-notched black contact banner
    if (hs === 'traditional-notched') {
      return (
        <header style={{ padding: 'calc(var(--d-page-margin) * 0.68) var(--d-page-margin) 6px' }}>
          <div className="flex items-center gap-4">
            <div className="h-[1.5px] flex-1 bg-slate-800" />
            <EditableField
              tag="h1"
              value={doc.header.fullName}
              onChange={(v) => updateHeader('fullName', v)}
              richText={false}
              readOnly={readOnly}
              className="shrink-0 text-center font-bold tracking-tight text-slate-900"
              style={{ fontSize: '2.05em' }}
            />
            <div className="h-[1.5px] flex-1 bg-slate-800" />
          </div>
          {doc.layout.showTitle && (
            <EditableField
              tag="div"
              value={doc.header.title}
              onChange={(v) => updateHeader('title', v)}
              richText={false}
              readOnly={readOnly}
              className="mt-0.5 text-center font-medium"
              style={{ fontSize: '1.1em', color: 'var(--d-color-accent)' }}
            />
          )}
          {doc.layout.showSummary && doc.type === 'resume' && (
            <div className="mt-3 rounded border-[1.5px] border-slate-800 px-4 py-2.5">
              <EditableField
                tag="p"
                value={doc.header.summary}
                onChange={(v) => updateHeader('summary', v)}
                onFocusElement={onFocusRichElement}
                readOnly={readOnly}
                className="text-center text-[0.91em] leading-relaxed text-slate-700"
              />
            </div>
          )}
          <div
            className="dark-surface v-notch-banner-clip mt-3 px-4 pb-4 pt-2.5"
            style={{ backgroundColor: 'var(--d-color-main)' }}
          >
            {renderContactList({ layout: 'row', align: 'center', onDark: true })}
          </div>
        </header>
      );
    }

    // 10. GENERAL: Full-width V-chevron colored banner with circular photo overlapping bottom center vertex
    if (hs === 'general-chevron') {
      return (
        <header className="relative mb-6">
          <div
            className="dark-surface chevron-banner-clip"
            style={{
              backgroundColor: 'var(--d-color-main)',
              padding: 'calc(var(--d-page-margin) * 0.72) var(--d-page-margin) 48px',
            }}
          >
            <div className="flex items-start justify-between gap-6">
              <div className="min-w-0 flex-1">{renderNameTitleSummary({ onDark: true })}</div>
              <div className="w-[34%] shrink-0">
                {renderContactList({ layout: 'column', align: 'right', onDark: true })}
              </div>
            </div>
          </div>
          {doc.layout.showPhoto && (
            <div className="absolute -bottom-6 left-1/2 z-10 -translate-x-1/2">
              {renderPhoto({
                borderColor: '#ffffff',
                sizePx: Math.min(92, doc.layout.photoSize),
                extraClass: 'shadow-md',
              })}
            </div>
          )}
        </header>
      );
    }

    // 11. IT: 3-zone header — Accent-framed photo left + Name/Title/Summary center + Dark rounded contact card top-right
    if (hs === 'it-3zone-card') {
      return (
        <header style={{ padding: 'calc(var(--d-page-margin) * 0.7) var(--d-page-margin) 8px' }}>
          <div className="flex items-stretch justify-between gap-4">
            {doc.layout.showPhoto && (
              <div className="flex items-center">
                {renderPhoto({ borderColor: 'var(--d-color-accent)' })}
              </div>
            )}
            <div className="min-w-0 flex-1">{renderNameTitleSummary({})}</div>
            <div
              className="dark-surface w-[33%] shrink-0 rounded-xl p-3.5 shadow-xs"
              style={{ backgroundColor: 'var(--d-color-main)' }}
            >
              {renderContactList({ layout: 'column', align: 'left', onDark: true })}
            </div>
          </div>
        </header>
      );
    }

    // 12. TECH: Split dual-card header — Left light-gray card with thick vertical accent bar; Right dark rounded contact card with corner junction dot
    if (hs === 'tech-dual-card') {
      return (
        <header style={{ padding: 'calc(var(--d-page-margin) * 0.65) var(--d-page-margin) 6px' }}>
          <div className="grid items-stretch gap-3" style={{ gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)' }}>
            <div
              className="flex items-start gap-3.5 rounded-r-xl border-l-[6px] bg-slate-100/90 p-4"
              style={{ borderColor: 'var(--d-color-main)' }}
            >
              {renderPhoto()}
              <div className="min-w-0 flex-1">{renderNameTitleSummary({})}</div>
            </div>

            <div
              className="dark-surface relative rounded-xl p-4"
              style={{ backgroundColor: 'var(--d-color-main)' }}
            >
              {renderContactList({
                layout: 'column',
                align: 'left',
                onDark: true,
                iconBox: 'outline-circle',
              })}
              {/* Signature Tech accent junction dot */}
              <span
                className="absolute -bottom-1.5 -left-1.5 h-3.5 w-3.5 rounded-full border-2 border-white shadow-xs"
                style={{ backgroundColor: 'var(--d-color-accent)' }}
              />
            </div>
          </div>
        </header>
      );
    }

    // 13. COMBINED: Asymmetric dark-left 50% block + photo straddling center seam + white right contact stack + center diamond
    if (hs === 'combined-asymmetric') {
      return (
        <header className="relative border-b border-slate-200">
          <div className="grid grid-cols-2 items-stretch">
            <div
              className="dark-surface combined-left-clip"
              style={{
                backgroundColor: 'var(--d-color-main)',
                padding: 'calc(var(--d-page-margin) * 0.72) 52px 24px var(--d-page-margin)',
              }}
            >
              {renderNameTitleSummary({ onDark: true })}
            </div>
            <div
              className="flex items-center"
              style={{
                padding: 'calc(var(--d-page-margin) * 0.72) var(--d-page-margin) 24px 56px',
                backgroundColor: '#f8fafc',
              }}
            >
              {renderContactList({ layout: 'column', align: 'left', iconBox: 'outline-square' })}
            </div>
          </div>
          {doc.layout.showPhoto && (
            <div className="absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2">
              {renderPhoto({
                borderColor: '#ffffff',
                sizePx: Math.min(86, doc.layout.photoSize),
                extraClass: 'shadow-md',
              })}
            </div>
          )}
          {/* Center seam diamond ornament */}
          <span
            className="absolute -bottom-[6px] left-1/2 z-20 h-3 w-3 -translate-x-1/2 rotate-45"
            style={{ backgroundColor: 'var(--d-color-accent)' }}
          />
        </header>
      );
    }

    // 17. FOUNDATION (2026 Pro): Architectural top accent bar + left editorial title + vertical contact rail
    if (hs === 'foundation-editorial') {
      return (
        <header className="border-b border-slate-200">
          <div className="h-2 w-full" style={{ backgroundColor: 'var(--d-color-main)' }} />
          <div
            className="grid grid-cols-12 items-start gap-5"
            style={{
              padding: 'calc(var(--d-page-margin) * 0.65) var(--d-page-margin) 20px',
            }}
          >
            <div className="col-span-8 flex items-start gap-4">
              {renderPhoto({ borderColor: 'var(--d-color-main)' })}
              <div className="min-w-0 flex-1">{renderNameTitleSummary({})}</div>
            </div>
            <div
              className="col-span-4 border-l-2 pl-4"
              style={{ borderColor: 'var(--d-color-accent)' }}
            >
              {renderContactList({ layout: 'column', align: 'left' })}
            </div>
          </div>
        </header>
      );
    }

    // 18. HERITAGE (2026 Pro): Double-bordered editorial crest frame with centered serif authority
    if (hs === 'heritage-framed') {
      return (
        <header
          style={{
            padding: 'calc(var(--d-page-margin) * 0.7) var(--d-page-margin) 18px',
          }}
        >
          <div
            className="border-y-2 py-4"
            style={{ borderColor: 'var(--d-color-main)' }}
          >
            <div className="border-y border-slate-300/80 py-3.5 text-center">
              {renderNameTitleSummary({ centered: true, hideSummary: true })}
              <div className="mt-3 flex justify-center">
                {renderContactList({ layout: 'row', align: 'center' })}
              </div>
            </div>
          </div>
          {doc.layout.showSummary && doc.type === 'resume' && (
            <div className="mt-3.5 text-center">
              <EditableField
                tag="p"
                value={doc.header.summary}
                onChange={(v) => updateHeader('summary', v)}
                onFocusElement={onFocusRichElement}
                readOnly={readOnly}
                placeholder="Write a crisp professional summary..."
                className="mx-auto max-w-[92%] text-[0.92em] leading-relaxed text-slate-700"
              />
            </div>
          )}
        </header>
      );
    }

    // 19. EXPANSE (2026 Pro): Wide panoramic tinted header canvas with sleek contact ribbon
    if (hs === 'expanse-panoramic') {
      return (
        <header
          className="border-b border-slate-200"
          style={{ backgroundColor: 'var(--d-color-main-faint)' }}
        >
          <div
            className="flex items-center gap-5"
            style={{
              padding: 'calc(var(--d-page-margin) * 0.72) var(--d-page-margin) 16px',
            }}
          >
            <div className="min-w-0 flex-1">{renderNameTitleSummary({})}</div>
            {renderPhoto({ borderColor: 'var(--d-color-accent)' })}
          </div>
          <div
            className="border-t border-slate-200/80 bg-white/75 py-2"
            style={{ paddingLeft: 'var(--d-page-margin)', paddingRight: 'var(--d-page-margin)' }}
          >
            {renderContactList({ layout: 'row', iconBox: 'outline-circle' })}
          </div>
        </header>
      );
    }

    // 20. IMPACT (2026 Pro): High-contrast vertical accent stripe + bold dark contact bar
    if (hs === 'impact-stripe') {
      return (
        <header>
          <div
            className="flex items-center gap-5 border-l-[10px]"
            style={{
              borderColor: 'var(--d-color-accent)',
              padding: 'calc(var(--d-page-margin) * 0.68) var(--d-page-margin) 18px calc(var(--d-page-margin) - 10px)',
            }}
          >
            {renderPhoto({ borderColor: 'var(--d-color-accent)' })}
            <div className="min-w-0 flex-1">{renderNameTitleSummary({})}</div>
          </div>
          <div
            className="dark-surface py-2.5"
            style={{
              backgroundColor: 'var(--d-color-main)',
              paddingLeft: 'var(--d-page-margin)',
              paddingRight: 'var(--d-page-margin)',
            }}
          >
            {renderContactList({ layout: 'row', onDark: true })}
          </div>
        </header>
      );
    }

    // 21. PRECISION (2026 Pro): Swiss technical grid with fine 1px structural dividers
    if (hs === 'precision-swiss') {
      return (
        <header
          style={{
            padding: 'calc(var(--d-page-margin) * 0.65) var(--d-page-margin) 16px',
          }}
        >
          <div className="border border-slate-300">
            <div className="grid grid-cols-12 border-b border-slate-300">
              <div className="col-span-8 border-r border-slate-300 p-4">
                {renderNameTitleSummary({ hideSummary: true })}
              </div>
              <div
                className="col-span-4 flex items-center p-3.5"
                style={{ backgroundColor: 'var(--d-color-main-faint)' }}
              >
                {renderContactList({ layout: 'column', iconBox: 'outline-square' })}
              </div>
            </div>
            {doc.layout.showSummary && doc.type === 'resume' && (
              <div className="px-4 py-2.5">
                <EditableField
                  tag="p"
                  value={doc.header.summary}
                  onChange={(v) => updateHeader('summary', v)}
                  onFocusElement={onFocusRichElement}
                  readOnly={readOnly}
                  placeholder="Write a crisp technical summary..."
                  className="text-[0.91em] leading-relaxed text-slate-700"
                />
              </div>
            )}
          </div>
        </header>
      );
    }

    // 22. ENDURANCE (2026): Sturdy dark top header bar + clean white contact band
    if (hs === 'endurance-topbar') {
      return (
        <header className="border-b-2" style={{ borderColor: 'var(--d-color-main)' }}>
          <div
            className="dark-surface flex items-center gap-5"
            style={{
              backgroundColor: 'var(--d-color-main)',
              padding: 'calc(var(--d-page-margin) * 0.65) var(--d-page-margin) 18px',
            }}
          >
            {renderPhoto({ borderColor: '#ffffff' })}
            <div className="min-w-0 flex-1">{renderNameTitleSummary({ onDark: true })}</div>
          </div>
          <div
            className="bg-slate-50 py-2.5"
            style={{ paddingLeft: 'var(--d-page-margin)', paddingRight: 'var(--d-page-margin)' }}
          >
            {renderContactList({ layout: 'row', iconBox: 'solid-dark' })}
          </div>
        </header>
      );
    }

    // 23. PULSE (2026): Vibrant dual-accent ribbon header with rounded photo badge
    if (hs === 'pulse-ribbon') {
      return (
        <header className="border-b border-slate-200">
          <div
            className="h-2.5 w-full"
            style={{
              background: 'linear-gradient(90deg, var(--d-color-main) 0%, var(--d-color-accent) 100%)',
            }}
          />
          <div
            className="flex items-start gap-5"
            style={{
              padding: 'calc(var(--d-page-margin) * 0.65) var(--d-page-margin) 18px',
            }}
          >
            {renderPhoto({ borderColor: 'var(--d-color-accent)' })}
            <div className="min-w-0 flex-1">
              {renderNameTitleSummary({})}
              <div className="mt-3 pt-2.5 border-t border-slate-200">
                {renderContactList({ layout: 'row', iconBox: 'outline-circle' })}
              </div>
            </div>
          </div>
        </header>
      );
    }

    // Fallback banner for Cover Letter when an integrated template is selected
    return (
      <header
        className="dark-surface flex items-center gap-5"
        style={{
          backgroundColor: 'var(--d-color-main)',
          padding: 'calc(var(--d-page-margin) * 0.72) var(--d-page-margin)',
        }}
      >
        {renderPhoto({ borderColor: 'rgba(255,255,255,0.45)' })}
        <div className="min-w-0 flex-1">
          {renderNameTitleSummary({ onDark: true })}
          <div className="mt-3">{renderContactList({ layout: 'row', onDark: true })}</div>
        </div>
      </header>
    );
  };

  const integratedContent = renderIntegratedTemplate();

  return (
    <article
      ref={articleRef}
      className={`fresumey-doc paper-${doc.layout.paperSize} ${
        readOnly ? 'is-preview' : 'mx-auto rounded-sm shadow-2xl ring-1 ring-slate-900/5'
      } flex flex-col`}
      style={canvasStyle}
      onClick={readOnly ? noop : undefined}
    >
      {integratedContent ? (
        integratedContent
      ) : (
        <>
          {renderHeader()}
          {renderStandardBody()}
        </>
      )}

      {/* Multi-Page Visual Break Guides (for unlimited pages; hidden in PDF print) */}
      {!readOnly &&
        pageCount > 1 &&
        Array.from({ length: pageCount - 1 }, (_, i) => (
          <div
            key={i}
            className="no-print pointer-events-none absolute left-0 right-0 z-20 flex items-center"
            style={{ top: `${(i + 1) * pageHeightPx}px` }}
          >
            <div className="h-px flex-1 border-t-2 border-dashed border-teal-500/55" />
            <span className="rounded-full bg-teal-600 px-2.5 py-0.5 text-[10px] font-bold text-white shadow-xs">
              Page {i + 1} / Page {i + 2}
            </span>
            <div className="h-px flex-1 border-t-2 border-dashed border-teal-500/55" />
          </div>
        ))}

      {/* Optional Footer (Zero Watermark — 100% Free!) */}
      {(doc.layout.showCreationDate || doc.layout.showPageNumber) && (
        <footer
          className="mt-auto flex items-center justify-between border-t border-slate-100 text-[0.76em] text-slate-400"
          style={{ padding: '10px var(--d-page-margin) 14px' }}
        >
          <div>
            {doc.layout.showCreationDate
              ? new Date(doc.updatedAt).toLocaleDateString(undefined, {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                })
              : ''}
          </div>
          <div>
            {doc.layout.showPageNumber
              ? doc.layout.pageNumberFormat === 'slash'
                ? `1/${pageCount}`
                : `Page 1 of ${pageCount}`
              : ''}
          </div>
        </footer>
      )}
    </article>
  );
};
