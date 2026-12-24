import React, { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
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
  MoreHorizontal,
  Pencil,
  Phone,
  Plus,
  Settings2,
  Star,
  Trash2,
  Twitter,
  EyeOff,
  ImagePlus,
  X,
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
  TemplateDefinition,
  TemplateHeaderStyle,
  TemplateHeadingStyle,
} from '../types/resume';
import { isBlankEntry, stripHtmlClean } from '../utils/assistant/protocol';
import { entryLogo, websiteUrl } from '../utils/companyLink';
import { withoutCompany } from '../utils/companySearch';
import { contrastRatio, readableOnWhite } from '../utils/contrast';
import { formatDateRange } from '../utils/dateFormat';
import { CompanyField } from './CompanyField';
import { CompanyLinkPopup } from './CompanyLinkPopup';
import { EditableField } from './EditableField';
import { InterestIcon } from './InterestIcon';

interface ResumeCanvasProps {
  doc: ResumeDocument;
  onChangeDoc: (updater: (prev: ResumeDocument) => ResumeDocument) => void;
  onFocusRichElement?: (el: HTMLElement) => void;
  onSaveSnippet?: (sectionType: SectionType, entry: SectionEntry) => void;
  onOpenContactsModal?: () => void;
  readOnly?: boolean;
  /** With `readOnly`: this is the page that gets printed, so add its print rules and page breaks. */
  paged?: boolean;
  /** Full-width fields and finger-sized buttons, for phones. Edits the same document, never printed. */
  touch?: boolean;
}

/** How the fields look while editing on a phone, whatever template the page uses. */
const TOUCH_TEMPLATE: TemplateDefinition = {
  ...(TEMPLATES.find((t) => t.id === 'simple') || TEMPLATES[0]),
  nameSize: 1.4,
  headingSize: 1.12,
  bullet: 'disc',
};

const touchView = (doc: ResumeDocument): ResumeDocument => ({
  ...doc,
  applyColorToBackground: false,
  backgroundId: 'none',
  fontId: 'inter',
  layout: { ...doc.layout, singleColumn: true, margins: 14, contentSpacing: 12, showCreationDate: false },
  typography: { ...doc.typography, fontSize: 16, lineHeight: 1.5, wordSpacing: 0, letterSpacing: 0 },
});

const ADD_LABELS: Partial<Record<SectionType, string>> = {
  experience: 'Add a job',
  education: 'Add a school',
  skills: 'Add a skill',
  languages: 'Add a language',
  projects: 'Add a project',
};

const touchButton =
  'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-medium text-slate-700 active:bg-slate-100 disabled:opacity-35 cursor-pointer';
const touchIconButton =
  'grid h-11 w-11 shrink-0 place-items-center rounded-lg text-slate-500 active:bg-slate-100 disabled:opacity-35 cursor-pointer';

/** Adds something and puts the cursor in it. Safari only opens the keyboard when both happen in the tap. */
const addAndFocus = (button: HTMLElement, scope: string, item: string, add: () => void) => {
  const root = button.closest(scope);
  flushSync(add);
  const items = root?.querySelectorAll<HTMLElement>(item);
  items?.[items.length - 1]?.querySelector<HTMLElement>('[contenteditable="true"]')?.focus();
};

const LOGO_TILE = 'h-full w-full rounded border border-slate-200 bg-white object-contain p-px';

/** Corner artwork for the `shapes` header: quarter circles, a circle and a square on a 56px grid. */
const headerShapes = (main: string, accent: string) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 168 112"><path d="M0 0h56a56 56 0 0 1-56 56z" fill="${accent}"/><path d="M56 0h56v56H56z" fill="${main}"/><circle cx="84" cy="28" r="16" fill="#fff"/><path d="M112 0h56v56a56 56 0 0 1-56-56z" fill="${accent}" fill-opacity=".35"/><path d="M112 112a56 56 0 0 1 56-56v56z" fill="${main}"/><circle cx="84" cy="84" r="28" fill="${accent}"/></svg>`
  )}`;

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
  doc: sourceDoc,
  onChangeDoc,
  onFocusRichElement,
  onSaveSnippet,
  onOpenContactsModal,
  readOnly = false,
  paged = !readOnly,
  touch = false,
}) => {
  const doc = useMemo(() => (touch ? touchView(sourceDoc) : sourceDoc), [touch, sourceDoc]);
  const twoColumns = !sourceDoc.layout.singleColumn;
  const [activeSection, setActiveSection] = useState<SectionType | null>(null);
  const [openSettingsSection, setOpenSettingsSection] = useState<SectionType | null>(null);
  const [editingDateKey, setEditingDateKey] = useState<string | null>(null);
  const [editingLinkKey, setEditingLinkKey] = useState<string | null>(null);
  const [draggedSection, setDraggedSection] = useState<{ col: ColumnId; sectionType: SectionType } | null>(null);
  const [dragOverSection, setDragOverSection] = useState<SectionType | null>(null);
  const [pageCount, setPageCount] = useState(1);
  const articleRef = useRef<HTMLElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const template = touch ? TOUCH_TEMPLATE : TEMPLATES.find((t) => t.id === doc.templateId) || TEMPLATES[0];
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

  const inkOn = (color: string) => (contrastRatio('#ffffff', color) >= 4.5 ? '#ffffff' : '#0f172a');
  const ownFont = doc.fontId === template.defaultFontId;
  const displayStyle: React.CSSProperties =
    template.display && ownFont
      ? {
          fontFamily: template.display.family,
          fontWeight: template.display.weight,
          fontStyle: template.display.italic ? 'italic' : undefined,
        }
      : { fontWeight: 700 };
  const mainText = readableOnWhite(theme.main);
  const accentText = readableOnWhite(theme.accent);

  // Page decoration has to reach the paper edge, so those pages print without paper margins and the
  // sections keep their own distance instead.
  const hasPageBackground = doc.applyColorToBackground || background.id !== 'none';
  const pageHeightPx = doc.layout.paperSize === 'a4' ? 1123 : 1056;
  const pageEdgePx = Math.round(doc.layout.margins * 0.9);
  const toPaperEdge = hasPageBackground || Boolean(template.page);
  const paperColor = template.page === 'frame' && !hasPageBackground ? '#fdf9f0' : '#ffffff';
  // The first page starts at the paper edge so a coloured header can reach it.
  const firstPagePx = pageHeightPx - pageEdgePx;
  const nextPagePx = pageHeightPx - 2 * pageEdgePx;

  // Track multi-page height so we can render subtle page-break indicators (hidden in print)
  useEffect(() => {
    if (!paged || touch || !articleRef.current) return;
    const el = articleRef.current;
    const measure = () => {
      // The empty space under the last section does not need a page of its own.
      const last = Math.max(...Array.from(el.querySelectorAll('.fresumey-body > *, header'), (n) => {
        const box = n as HTMLElement;
        return box.offsetHeight ? box.offsetTop + box.offsetHeight : 0;
      }));
      // Unfilled fields and sections show in the editor but not on paper.
      const unprinted = Array.from(el.querySelectorAll(':is(header, .fresumey-body) :is(.print\\:hidden, .no-print)'), (n) => {
        const { position, display } = getComputedStyle(n);
        const takesRoom = position !== 'absolute' && (display !== 'inline' && display !== 'none');
        const alreadyCounted = n.parentElement?.closest('.print\\:hidden, .no-print');
        // Small inline controls sit beside text; only ones on their own line add height.
        const besideText = n.tagName === 'SELECT' || n.tagName === 'svg' || n.tagName === 'SPAN';
        return takesRoom && !alreadyCounted && !besideText ? (n as HTMLElement).offsetHeight : 0;
      }).reduce((sum, height) => sum + height, 0);
      const h = doc.type === 'resume' ? last - unprinted : el.scrollHeight - doc.layout.margins;
      setPageCount(Math.max(1, 1 + Math.ceil((h - firstPagePx) / nextPagePx)));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [paged, touch, firstPagePx, nextPagePx, doc]);

  const pageLabel =
    doc.layout.pageNumberFormat === 'slash'
      ? 'counter(page) "/" counter(pages)'
      : '"Page " counter(page) " of " counter(pages)';
  const pageCss = `@media print {
    @page { margin: ${toPaperEdge ? 0 : pageEdgePx}px 0; ${
      doc.layout.showPageNumber && pageCount > 1
        ? `@bottom-right { content: ${pageLabel}; font: 11px sans-serif; color: #64748b; padding-right: ${doc.layout.margins}px; }`
        : ''
    } }
    @page :first { margin-top: 0; }
    html, body, .print-canvas-wrapper, .min-h-screen { background: ${paperColor} !important; }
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
    ['--d-page-edge' as string]: `${pageEdgePx}px`,
    paddingLeft: template.page === 'rail' ? 22 : undefined,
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
    backgroundColor: touch ? 'transparent' : doc.applyColorToBackground ? `${theme.main}08` : paperColor,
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

  /** Contact details as text: "email | phone | city", or as cells with a line on top. */
  const renderContactList = (color: string) => {
    if (touch) {
      const filled = visibleContacts.map((c) => (doc.header[c.key] as string)?.trim()).filter(Boolean);
      return (
        <button
          type="button"
          onClick={onOpenContactsModal}
          className="flex min-h-11 w-full items-center gap-2.5 rounded-[10px] bg-slate-100 px-3 py-2 text-left text-slate-800 active:bg-slate-200 cursor-pointer"
        >
          <span className="min-w-0 flex-1">
            {filled.length ? filled.join(' · ') : <span className="text-slate-500">Email, phone, city and links</span>}
          </span>
          <Pencil className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
          <span className="sr-only">Edit contact details</span>
        </button>
      );
    }
    const cells = template.contacts === 'cells';
    return (
      // Only positioned on hover, and no `opacity`: browsers write such text into the PDF out of order.
      <div
        className={`group/contacts flex flex-wrap gap-y-1 text-[0.93em] hover:relative ${cells ? 'gap-x-3' : 'gap-x-2'} ${
          template.align === 'center' ? 'justify-center' : ''
        }`}
        style={{ color }}
      >
        {visibleContacts.map((item, idx) => {
          const val = (doc.header[item.key] as string) || '';
          if (readOnly && !val) return null;
          const separate = Boolean(val) && visibleContacts.slice(idx + 1).some((c) => doc.header[c.key]);
          return (
            <span
              key={item.key}
              className={cells ? 'flex-auto whitespace-nowrap border-t pt-1' : 'flex gap-x-2'}
              style={cells ? { borderColor: color } : undefined}
            >
              <EditableField
                tag="span"
                value={val}
                onChange={(v) => updateHeader(item.key, v)}
                richText={false}
                readOnly={readOnly}
                placeholder={item.placeholder}
              />
              {!cells && idx < visibleContacts.length - 1 && (separate || !readOnly) && (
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
    const toolBtn = touch
      ? touchButton
      : 'inline-flex items-center gap-1 rounded px-1.5 py-1 text-[10px] font-semibold leading-none text-slate-700 hover:bg-slate-100 cursor-pointer';

    return (
      <div className={touch ? 'flex flex-row-reverse items-center justify-end gap-2' : 'group/photo relative shrink-0'}>
        {!readOnly && (
          <div
            className={
              touch
                ? 'mb-1 flex items-center'
                : 'no-print absolute left-1/2 top-[calc(100%-2px)] z-20 hidden -translate-x-1/2 items-center gap-0.5 whitespace-nowrap rounded-md border border-slate-200 bg-white p-0.5 shadow-md group-hover/photo:flex group-focus-within/photo:flex'
            }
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
            <button type="button" className={toolBtn} onClick={hidePhoto} title={touch ? undefined : 'Hide the photo (turn it back on with the Photo button above the page)'}>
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
  // SECTION HEADINGS
  // =========================================================================
  const renderSectionHeading = (sectionType: SectionType) => {
    const title = doc.sectionTitles[sectionType] || getSectionMeta(sectionType).label;
    const updateTitle = (val: string) =>
      onChangeDoc((prev) => ({
        ...prev,
        sectionTitles: { ...prev.sectionTitles, [sectionType]: val },
      }));

    const bar = (color: string, size: string, at: string) => ({
      backgroundImage: `linear-gradient(${color}, ${color}), linear-gradient(#cbd5e1, #cbd5e1)`,
      backgroundSize: size,
      backgroundPosition: at,
      backgroundRepeat: 'no-repeat',
    });
    const fullWidth = doc.layout.singleColumn;
    const look: Record<TemplateHeadingStyle, { className?: string; style: React.CSSProperties }> = {
      plain: { style: { color: accentText } },
      'accent-rule': { className: 'border-b-[1.5px] pb-0.5', style: { color: accentText, borderColor: accentText } },
      hairline: { className: 'border-b pb-1', style: { color: mainText, borderColor: `${theme.main}55`, fontStyle: 'italic' } },
      'line-above': { className: 'border-t-2 pt-1', style: { color: mainText, borderColor: mainText } },
      flanked: {
        className:
          "flex items-center gap-4 before:h-px before:flex-1 before:bg-current before:content-[''] after:h-px after:flex-1 after:bg-current after:content-['']",
        style: { color: accentText },
      },
      double: { className: 'pb-0.5 text-center', style: { color: mainText, borderBottom: `4px double ${mainText}` } },
      centered: { className: 'text-center', style: { color: accentText, fontStyle: template.page || template.body ? undefined : 'italic' } },
      tag: { className: 'w-fit px-2.5 py-0.5', style: { color: inkOn(theme.main), backgroundColor: theme.main } },
      solid: { className: 'px-2.5 py-0.5', style: { color: inkOn(theme.main), backgroundColor: theme.main } },
      'left-bar': { className: 'border-l-[7px] pl-2.5 leading-tight', style: { color: mainText, borderColor: theme.accent } },
      bleed: {
        className: 'border-l-[14px] py-1',
        style: {
          color: mainText,
          borderColor: theme.accent,
          backgroundColor: 'var(--d-color-main-muted)',
          marginInline: fullWidth ? 'calc(-1 * var(--d-page-margin))' : undefined,
          paddingLeft: fullWidth ? 'calc(var(--d-page-margin) - 14px)' : 8,
        },
      },
      'two-tone': { className: 'pb-1.5', style: { color: mainText, ...bar(theme.accent, '44px 4px, 100% 1px', '0 100%, 0 100%') } },
      'tab-above': { className: 'pt-2', style: { color: mainText, ...bar(theme.accent, '56px 5px, 100% 1px', '0 0, 0 0') } },
      'short-rule': { className: 'pb-1.5', style: { color: mainText, ...bar(theme.accent, '30px 4px, 0 0', '0 100%, 0 0') } },
      capsule: {
        className: 'rounded-full px-4 py-1',
        style: { color: mainText, backgroundImage: `linear-gradient(90deg, ${theme.main}24, ${theme.accent}14)` },
      },
      outline: { className: 'w-fit rounded-md border-2 px-2.5 py-px', style: { color: mainText, borderColor: theme.accent } },
      cursor: {
        className: "flex items-center gap-2 before:h-[1.05em] before:w-[0.55em] before:bg-[var(--d-color-accent)] before:content-['']",
        style: { color: mainText },
      },
    };
    const { className = '', style } = look[template.heading];

    return (
      <div key={template.heading} className={touch ? 'min-w-0 flex-1' : `mb-1.5 ${className}`} style={style}>
        <EditableField
          tag="h2"
          value={title}
          onChange={updateTitle}
          richText={false}
          readOnly={readOnly}
          className={template.headingSize ? 'leading-tight' : 'uppercase'}
          style={{ ...displayStyle, fontSize: `${template.headingSize ?? 1.06}em` }}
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
              className={`${touch ? 'h-6' : 'h-1.5'} flex-1 rounded-full transition-colors ${readOnly ? '' : 'cursor-pointer'}`}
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
              className={`${touch ? 'h-6 w-6' : 'h-2.5 w-2.5'} rounded-full ${readOnly ? '' : 'cursor-pointer hover:scale-125'}`}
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
                className={touch ? 'h-7 w-7' : 'h-3 w-3'}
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
      <div className={touch ? 'flex flex-wrap gap-2 text-slate-800' : 'text-slate-800'}>
        {entries.map((entry, idx) => {
          const blank = !stripHtmlClean(entry.title);
          const last = !entries.slice(idx + 1).some((e) => stripHtmlClean(e.title));
          if (readOnly && blank) return null;
          if (touch) {
            return (
              <span key={entry.id} data-entry className="touch-chip flex max-w-full flex-wrap items-center rounded-[10px] bg-slate-100">
                {renderItem(entry)}
                <button
                  type="button"
                  aria-label={`Delete ${stripHtmlClean(entry.title) || 'entry'}`}
                  onClick={() => deleteEntry(sectionType, entry.id)}
                  className={touchIconButton}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </span>
            );
          }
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
              <div key={entry.id} data-entry className="group/item relative">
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
                        aria-label="Delete skill"
                        className={touch ? touchIconButton : 'no-print hidden text-slate-400 hover:text-rose-500 group-hover/item:inline-flex cursor-pointer'}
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
              className={`no-print ml-1 field-sizing-content bg-transparent text-slate-600 focus:outline-none cursor-pointer ${touch ? 'min-h-11 max-w-[60vw]' : 'appearance-none'}`}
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
            <div key={entry.id} data-entry className={`group/item ${isBlankEntry(entry) ? 'print:hidden' : ''}`}>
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
                      className={touch ? touchIconButton : 'no-print hidden text-slate-400 hover:text-rose-500 group-hover/item:inline-flex cursor-pointer'}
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
            <div key={entry.id} data-entry className="fresumey-entry group/item relative">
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
                    aria-label="Delete reference"
                    className={touch ? touchIconButton : 'no-print hidden text-slate-400 hover:text-rose-600 group-hover/item:inline cursor-pointer'}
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
                {!touch && <span>|</span>}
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
    const datesTop = template.entry === 'dates-top';
    const datesRight = template.entry === 'leader' || template.entry === 'dates-right';
    const ruled = template.body === 'ruled';
    const noun = sectionType === 'education' ? 'school' : sectionType === 'experience' ? 'company' : 'organization';
    // Once one entry has a logo, the others keep the same space so the titles line up.
    const showLogos = doc.layout.showLogos !== false && entries.some((e) => entryLogo(e));

    /**
     * Makes a field a link when `active`: the company name, or the title when there is no company.
     * While editing, the <a> is always there: adding it later would rebuild the field and lose the cursor.
     */
    const withLink = (entry: SectionEntry, active: boolean, field: React.ReactNode) => {
      const href = websiteUrl(entry.url);
      if (!href && readOnly) return field;
      // Sizes for the title row; they do nothing around the company name.
      const size = `min-w-0 ${template.entry === 'leader' ? '' : 'flex-1'}`;
      if (!active || !href) return <a className={size}>{field}</a>;
      return (
        <a
          href={href}
          target="_blank"
          rel="noreferrer"
          draggable={false}
          // While editing, a click places the cursor instead of opening the site.
          onClick={(e) => !readOnly && e.preventDefault()}
          className={`${size} underline decoration-slate-400 decoration-1 underline-offset-2`}
        >
          {field}
        </a>
      );
    };

    /** Adds company suggestions to the name while editing a job or school, unless logos are switched off. */
    const withCompanyField = (entry: SectionEntry, field: React.ReactNode) =>
      readOnly || !isTimeline || doc.layout.showLogos === false ? (
        field
      ) : (
        <CompanyField entry={entry} education={sectionType === 'education'} onChangeEntry={(updater) => updateEntry(sectionType, entry.id, updater)}>
          {field}
        </CompanyField>
      );

    return (
      <div className="flex flex-col" style={{ gap: 'calc(var(--d-content-spacing) * 0.8)' }}>
        {entries.map((entry, entryIdx) => {
          const dateKey = `${sectionType}-${entry.id}`;
          const formattedDates = formatDateRange(entry.startDate, entry.endDate, doc.preferences);
          const hasBullets = (entry.bullets || []).some((x) => stripHtmlClean(x));
          const logo = entryLogo(entry);
          const hasCompany = Boolean((entry.subtitle || '').trim());
          const href = websiteUrl(entry.url);
          const toggleLinkPopup = () => setEditingLinkKey(editingLinkKey === dateKey ? null : dateKey);
          const dates = (formattedDates || (isTimeline && !readOnly)) && (
                  // Only positioned while its popup is open: browsers write positioned elements into the
                  // PDF after the text around them, which separated the dates from the job.
                  <div className={`shrink-0 whitespace-nowrap text-[0.94em] text-slate-600 ${!readOnly && editingDateKey === dateKey ? 'relative' : ''}`}>
                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() =>
                        !readOnly && setEditingDateKey(editingDateKey === dateKey ? null : dateKey)
                      }
                      className={touch ? 'mt-1.5 flex min-h-11 w-full items-center gap-2 rounded-[10px] bg-slate-100 px-3 active:bg-slate-200 cursor-pointer' : `flex items-center gap-1 ${readOnly ? '' : 'cursor-pointer hover:underline'}`}
                    >
                      {!readOnly && <Calendar className={touch ? 'h-4 w-4 text-teal-700' : 'no-print h-3 w-3 opacity-70'} />}
                      {formattedDates ? <span>{formattedDates}</span> : <span className="no-print">Add dates</span>}
                    </button>

                    {!readOnly && editingDateKey === dateKey && (
                      <div className={`no-print ${touch ? 'phone-panel mt-1.5' : `absolute ${datesRight ? 'right-0' : 'left-0'} top-6 z-40 w-60`} rounded-xl border border-slate-200 bg-white p-3 text-left font-normal text-slate-800 shadow-xl`}>
                        <div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-700">
                          <span>Edit Dates</span>
                          <button
                            type="button"
                            onClick={() => setEditingDateKey(null)}
                            className={touch ? '-my-2 -mr-2 px-3 font-semibold text-teal-800 cursor-pointer' : 'text-slate-400 hover:text-slate-600 cursor-pointer'}
                          >
                            Done
                          </button>
                        </div>
                        <div className="space-y-2 text-xs">
                          <label className="block">
                            <span className="block text-slate-500">Start (YYYY-MM)</span>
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
                              <span className="block text-slate-500">End (YYYY-MM)</span>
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
              data-entry
              className={`fresumey-entry group/entry relative ${isBlankEntry(entry) ? 'print:hidden' : ''} ${
                ruled && entryIdx > 0 ? 'border-t border-slate-200 pt-2.5' : ''
              }`}
            >
              {!readOnly && !touch && (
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

              {!readOnly && editingLinkKey === dateKey && (
                <CompanyLinkPopup
                  entry={entry}
                  noun={noun}
                  onChange={(fields) =>
                    updateEntry(sectionType, entry.id, (e) => {
                      const next = { ...e, ...fields, logoFor: undefined, logoAsk: undefined };
                      return next.url || next.logoDataUrl ? next : withoutCompany(next);
                    })
                  }
                  onClose={() => setEditingLinkKey(null)}
                />
              )}

              <div className={showLogos ? 'flex items-center gap-2.5' : undefined}>
                {showLogos && (
                  <div className="h-[2.6em] w-[2.6em] shrink-0">
                    {logo && readOnly && <img src={logo} alt="" className={LOGO_TILE} />}
                    {!readOnly && (
                      <button
                        type="button"
                        data-logo-button
                        onClick={toggleLinkPopup}
                        title={logo ? 'Edit logo and link' : 'Add a logo'}
                        aria-label={logo ? 'Edit logo and link' : 'Add a logo'}
                        className={`h-full w-full cursor-pointer ${
                          logo ? '' : 'no-print grid place-items-center rounded border border-dashed border-slate-300 text-slate-400 hover:border-teal-500 hover:text-teal-700'
                        }`}
                      >
                        {logo ? <img src={logo} alt="" className={LOGO_TILE} /> : <ImagePlus className="h-3.5 w-3.5" />}
                      </button>
                    )}
                  </div>
                )}
                <div className={showLogos ? 'min-w-0 flex-1' : undefined}>
                  {datesTop && dates}
                  <div className={`flex items-baseline justify-between ${template.entry === 'leader' ? 'gap-2' : 'gap-4'}`}>
                    {withLink(
                      entry,
                      !hasCompany,
                      <EditableField
                        tag="h3"
                        value={entry.title}
                        onChange={(v) => updateEntry(sectionType, entry.id, (e) => ({ ...e, title: v }))}
                        richText={false}
                        readOnly={readOnly}
                        placeholder={
                          sectionType === 'education' ? 'Degree or course' : sectionType === 'experience' ? 'Job title' : 'Title'
                        }
                        className={`min-w-0 font-bold leading-snug text-slate-900 ${template.entry === 'leader' ? '' : 'flex-1'}`}
                        style={{ fontSize: '1.04em' }}
                      />
                    )}
                    {template.entry === 'leader' && dates && (
                      <span aria-hidden className="min-w-6 flex-1 border-b-2 border-dotted border-slate-400" />
                    )}
                    {datesRight && dates}
                  </div>

                  <div className="text-slate-700">
                    {withCompanyField(
                      entry,
                      withLink(
                        entry,
                        hasCompany,
                        <EditableField
                          tag="span"
                          value={entry.subtitle || ''}
                          onChange={(v) => updateEntry(sectionType, entry.id, (e) => ({ ...e, subtitle: v }))}
                          richText={false}
                          readOnly={readOnly}
                          placeholder={sectionType === 'education' ? 'School' : sectionType === 'experience' ? 'Company' : 'Organization'}
                          className="font-medium"
                        />
                      )
                    )}
                    {isTimeline && entry.location !== undefined && (!readOnly || entry.location) && (
                      <>
                        {!touch && <span className={entry.subtitle && entry.location ? '' : 'print:hidden'}>, </span>}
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
                        {!touch && <span className={entry.gpa ? '' : 'print:hidden'}> | </span>}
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
                    {!readOnly && entry.logoAsk && href && (
                      <span className={touch ? 'mt-1.5 flex flex-wrap items-center gap-x-4 rounded-[10px] bg-teal-50 px-3 text-sm text-slate-700 [&>button]:min-h-11' : 'no-print ml-2 inline-flex flex-wrap items-center gap-x-1.5 rounded bg-teal-50 px-1.5 text-[11px] text-slate-700'}>
                        {new URL(href).hostname.replace(/^www\./, '')} added. Right {noun}?
                        <button
                          type="button"
                          onClick={() => updateEntry(sectionType, entry.id, (e) => ({ ...e, logoAsk: undefined }))}
                          className="font-semibold text-teal-800 hover:underline cursor-pointer"
                        >
                          Yes
                        </button>
                        <button
                          type="button"
                          onClick={() => updateEntry(sectionType, entry.id, withoutCompany)}
                          className="font-semibold text-rose-700 hover:underline cursor-pointer"
                        >
                          No, remove
                        </button>
                      </span>
                    )}
                    {!readOnly && !showLogos && (
                      <button
                        type="button"
                        data-logo-button
                        onClick={toggleLinkPopup}
                        className={touch ? `${touchButton} -ml-1 mt-1` : `no-print ml-2 inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-teal-700 cursor-pointer ${
                          isTimeline && !entry.url && !logo ? '' : 'invisible group-hover/entry:visible focus-visible:visible'
                        }`}
                      >
                        <ImagePlus className="h-3 w-3" /> {entry.url || logo ? 'Edit logo & link' : 'Add logo & link'}
                      </button>
                    )}
                  </div>
                  {!datesRight && !datesTop && dates}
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
                        data-bullet
                        className={`group/bullet flex items-start text-slate-700 ${touch ? 'gap-1' : 'gap-2'} ${
                          stripHtmlClean(bullet) ? '' : readOnly ? 'hidden' : 'print:hidden'
                        }`}
                      >
                        {!touch && bulletMarker}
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
                            aria-label="Delete bullet"
                            className={touch ? `${touchIconButton} mt-1.5 -mr-2` : 'no-print hidden shrink-0 px-1 text-slate-300 hover:text-rose-500 group-hover/bullet:inline cursor-pointer'}
                          >
                            {touch ? <X className="h-4 w-4" aria-hidden="true" /> : '×'}
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                  {!readOnly && !touch && (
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

              {touch && (
                <div className="mt-1 flex items-center">
                  {isTimeline && (
                    <button
                      type="button"
                      onClick={(e) =>
                        addAndFocus(e.currentTarget, '[data-entry]', '[data-bullet]', () =>
                          updateEntry(sectionType, entry.id, (item) => ({ ...item, bullets: [...(item.bullets || []), ''] }))
                        )
                      }
                      className={`${touchButton} -ml-2 !text-teal-800`}
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" /> Bullet
                    </button>
                  )}
                  <span className="ml-auto -mr-2 flex">
                    {entries.length > 1 && (
                      <>
                        <button type="button" aria-label="Move up" disabled={entryIdx === 0} onClick={() => moveEntry(sectionType, entry.id, -1)} className={touchIconButton}>
                          <ArrowUp className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button type="button" aria-label="Move down" disabled={entryIdx === entries.length - 1} onClick={() => moveEntry(sectionType, entry.id, 1)} className={touchIconButton}>
                          <ArrowDown className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </>
                    )}
                    {onSaveSnippet && (
                      <button type="button" aria-label="Save to reuse" onClick={() => onSaveSnippet(sectionType, entry)} className={touchIconButton}>
                        <BookmarkPlus className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                    <button type="button" aria-label="Delete" onClick={() => deleteEntry(sectionType, entry.id)} className={touchIconButton}>
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </span>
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
    position = -1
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

    // `position` counts only filled sections, in a single column.
    const banded = (template.body === 'zebra' && position % 2 === 0) || (template.body === 'lead' && position === 0);
    const contentIndent = template.body === 'indent' && position >= 0 ? '7.5em' : undefined;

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
        onMouseEnter={() => !readOnly && !touch && setActiveSection(sectionType)}
        onMouseLeave={() => {
          if (!readOnly && !touch && openSettingsSection !== sectionType) setActiveSection(null);
        }}
        style={
          banded
            ? {
                marginInline: 'calc(-1 * var(--d-page-margin))',
                padding: `${template.body === 'lead' ? '0' : '10px'} var(--d-page-margin) 12px`,
                marginTop: template.body === 'lead' ? 'calc(-1 * var(--d-content-spacing))' : undefined,
                backgroundColor: 'var(--d-color-main-muted)',
              }
            : undefined
        }
        className={`fresumey-section-block group/section relative ${banded ? '' : 'rounded-lg'} transition-all ${
          isEmpty ? 'print:hidden' : ''
        } ${isDragTarget ? 'ring-2 ring-teal-500 ring-offset-2' : ''}`}
      >
        {touch && (
          <div className="mb-2 flex items-center gap-1">
            {renderSectionHeading(sectionType)}
            <button
              type="button"
              aria-expanded={isActive}
              aria-label={`Options for ${doc.sectionTitles[sectionType] || meta.label}`}
              onClick={() => {
                setActiveSection(isActive ? null : sectionType);
                setOpenSettingsSection(null);
              }}
              className={`${touchIconButton} -mr-2`}
            >
              <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        )}
        {touch && isActive && (
          <div className="mb-3 grid grid-cols-2 gap-x-1 rounded-xl border border-slate-200 bg-slate-50 p-1 [&>button]:justify-start [&>button]:whitespace-nowrap [&>button]:px-2">
            <button type="button" className={touchButton} disabled={idx === 0} onClick={() => moveSection(col, sectionType, -1)}>
              <ArrowUp className="h-4 w-4" aria-hidden="true" /> Move up
            </button>
            <button type="button" className={touchButton} disabled={idx === total - 1} onClick={() => moveSection(col, sectionType, 1)}>
              <ArrowDown className="h-4 w-4" aria-hidden="true" /> Move down
            </button>
            {twoColumns && (
              <button type="button" className={touchButton} onClick={() => swapSectionColumn(col, sectionType)}>
                <ArrowLeftRight className="h-4 w-4" aria-hidden="true" /> {col === 'left' ? 'To right column' : 'To left column'}
              </button>
            )}
            {hasStyleSettings && (
              <button
                type="button"
                className={touchButton}
                onClick={() => setOpenSettingsSection(openSettingsSection === sectionType ? null : sectionType)}
              >
                <Settings2 className="h-4 w-4" aria-hidden="true" /> Style
              </button>
            )}
            <button type="button" className={`${touchButton} !text-rose-700`} onClick={() => removeSectionFromLayout(col, sectionType)}>
              <EyeOff className="h-4 w-4" aria-hidden="true" /> Hide section
            </button>
          </div>
        )}

        {!readOnly && !touch && (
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
          <div className={`no-print rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-800 ${touch ? 'phone-panel mb-3' : 'absolute right-0 top-1 z-40 w-56 shadow-xl'}`}>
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

        {!touch && renderSectionHeading(sectionType)}
        <div style={{ paddingLeft: contentIndent }}>{renderSectionContent(sectionType)}</div>
        {touch && (
          <button
            type="button"
            onClick={(e) => addAndFocus(e.currentTarget, 'section', '[data-entry]', () => addEntry(sectionType))}
            className="mt-3 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-[10px] border border-teal-200 bg-teal-50 text-sm font-semibold text-teal-800 active:bg-teal-100 cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" /> {ADD_LABELS[sectionType] || 'Add an entry'}
          </button>
        )}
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
      <div className={touch ? 'touch-letter mt-3 space-y-4' : 'space-y-5'} style={{ padding: 'var(--d-page-margin)' }}>
        <div className={touch ? 'space-y-4 text-slate-700' : 'flex items-start justify-between gap-6 text-[0.94em] text-slate-700'}>
          <div className={touch ? 'space-y-1.5' : 'space-y-0.5'}>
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
          <div className={touch ? undefined : 'text-right'}>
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
                  aria-label="Delete paragraph"
                  className={touch ? `${touchButton} -ml-2` : 'no-print absolute -right-6 top-0 hidden text-slate-300 hover:text-rose-500 group-hover/para:inline cursor-pointer'}
                >
                  {touch ? <><Trash2 className="h-4 w-4" aria-hidden="true" /> Delete paragraph</> : '×'}
                </button>
              )}
            </div>
          ))}
          {!readOnly && (
            <button
              type="button"
              onClick={() => updateCL({ bodyParagraphs: [...cl.bodyParagraphs, ''] })}
              className={`no-print inline-flex items-center gap-1 rounded-md border border-dashed border-slate-300 px-2.5 font-medium text-slate-500 hover:border-teal-500 hover:text-teal-700 cursor-pointer ${touch ? 'min-h-11 w-full justify-center text-sm' : 'py-1 text-xs'}`}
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
    let position = -1;
    const block = (col: ColumnId, list: SectionType[], i: number) => {
      if (i >= list.length) return null;
      const filled = singleColumn && !(doc.sections[list[i]] || []).every(isBlankEntry);
      if (filled) position += 1;
      return renderSectionBlock(col, list[i], i, list.length, filled ? position : -1);
    };

    if (singleColumn) {
      return (
        <div className="fresumey-body fresumey-single flex flex-1 flex-col" style={{ gap: sectionGap }}>
          {/* Alternates between the two lists; `visibleSections` follows the same order. A two-column
              page has no such order, so its phone view shows one column after the other. */}
          {touch && twoColumns
            ? [...left.map((_, i) => block('left', left, i)), ...right.map((_, i) => block('right', right, i))]
            : Array.from({ length: Math.max(left.length, right.length) }, (_, i) => [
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
    const { header, nameCaps } = template;
    const centered = template.align === 'center';
    const strip = header === 'strip';
    const solid =
      header === 'accent-block'
        ? accentText
        : header === 'gradient'
          ? mainText
          : header === 'grid' || header === 'window' || strip
            ? theme.main
            : null;
    const solidInk = solid ? inkOn(solid) : '';
    const ink = solid && !strip ? solidInk : '#334155';
    const accentOnSolid = solid && contrastRatio(theme.accent, solid) >= 4.5 ? theme.accent : solidInk;
    const name = solid
      ? template.nameColor === 'accent'
        ? accentOnSolid
        : solidInk
      : { main: mainText, accent: accentText, ink: '#0f172a' }[template.nameColor];
    const nameLength = Math.max(1, doc.header.fullName.length);
    const nameSize = template.nameSize * Math.min(1, Math.max(0.72, 22 / nameLength));

    const hasPhoto = doc.layout.showPhoto && Boolean(doc.header.photoDataUrl);
    const photo = doc.layout.showPhoto && (
      // The placeholder silhouette is only a hint while editing; it never prints.
      <div className={`${centered ? 'flex justify-center' : ''} ${doc.header.photoDataUrl ? '' : 'print:hidden'}`}>
        {renderPhoto(solid ? solidInk : theme.main)}
      </div>
    );
    const row = `flex ${touch ? 'flex-col-reverse gap-1' : `gap-5 ${centered ? 'flex-col-reverse items-stretch' : 'items-start'}`}`;

    const nameAndTitle = (
      <>
        <EditableField
          tag="h1"
          value={doc.header.fullName}
          onChange={(v) => updateHeader('fullName', v)}
          richText={false}
          readOnly={readOnly}
          placeholder="Your Full Name"
          className={nameCaps ? 'uppercase' : ''}
          style={{ ...displayStyle, fontSize: `${nameSize}em`, lineHeight: 1.12, color: name }}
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
            style={{ fontSize: '1.15em', color: strip ? solidInk : solid || template.nameColor === 'accent' ? ink : accentText }}
          />
        )}
        {header === 'underbar' && <div aria-hidden className="mt-2 h-[5px] w-16" style={{ backgroundColor: theme.accent }} />}
      </>
    );
    const contacts = renderContactList(ink);
    const summary = doc.layout.showSummary && doc.type === 'resume' && (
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
    );

    const side = 'var(--d-page-margin)';
    const top = 'calc(var(--d-page-margin) * 0.9)';
    if (strip) {
      return (
        <header>
          <div className={`dark-surface ${row}`} style={{ padding: `${top} ${side} 16px`, backgroundColor: solid ?? undefined }}>
            <div className={`min-w-0 flex-1 ${centered ? 'text-center' : ''}`}>{nameAndTitle}</div>
            {photo}
          </div>
          <div style={{ padding: `7px ${side}`, backgroundColor: 'var(--d-color-main-muted)' }}>{contacts}</div>
          <div style={{ padding: `0 ${side}` }}>{summary}</div>
        </header>
      );
    }

    const boxes: Partial<Record<TemplateHeaderStyle, React.CSSProperties>> = {
      tint: { paddingBottom: template.body === 'lead' ? 14 : 20, backgroundColor: 'var(--d-color-main-muted)' },
      'accent-block': { paddingBottom: 20, backgroundColor: accentText },
      gradient: {
        paddingBottom: 24,
        backgroundImage: `linear-gradient(100deg, ${mainText} 25%, ${accentText})`,
        borderBottomRightRadius: 84,
      },
      grid: {
        paddingBottom: 20,
        backgroundColor: theme.main,
        backgroundImage: `linear-gradient(${solidInk}14 1px, transparent 1px), linear-gradient(90deg, ${solidInk}14 1px, transparent 1px)`,
        backgroundSize: '17px 17px',
      },
      window: {
        margin: '22px 22px 0',
        paddingTop: 20,
        paddingRight: 'calc(var(--d-page-margin) - 22px)',
        paddingBottom: 20,
        paddingLeft: 'calc(var(--d-page-margin) - 22px)',
        borderRadius: 12,
        backgroundColor: theme.main,
      },
      stripes: {
        paddingBottom: 30,
        backgroundImage: `linear-gradient(${theme.main}, ${theme.main}), linear-gradient(${theme.accent}, ${theme.accent})`,
        backgroundSize: '100% 9px, 100% 4px',
        backgroundPosition: '0 calc(100% - 8px), 0 100%',
        backgroundRepeat: 'no-repeat',
      },
      shapes: {
        // A background, so nothing but the text itself ends up in the PDF's text.
        backgroundImage: `url("${headerShapes(theme.main, theme.accent)}")`,
        backgroundPosition: '100% 0',
        backgroundSize: '168px 112px',
        backgroundRepeat: 'no-repeat',
      },
    };
    const inner: Partial<Record<TemplateHeaderStyle, React.CSSProperties>> = {
      'double-rule': { borderBlock: `5px double ${mainText}`, padding: '14px 0' },
      bar: { borderLeft: `10px solid ${theme.main}`, paddingLeft: 18 },
    };

    return (
      <header
        className={solid ? 'dark-surface' : ''}
        style={{
          // Separate paddings only: React drops sides when a template switch removes one of a mixed set.
          paddingTop: top,
          paddingRight: side,
          paddingBottom: 0,
          paddingLeft:
            template.body === 'indent' && doc.layout.singleColumn && doc.type === 'resume' ? `calc(${side} + 7.5em)` : side,
          ...(header === 'shapes' && hasPhoto ? null : boxes[header]),
        }}
      >
        <div key={header} className={row} style={inner[header]}>
          <div className={`min-w-0 flex-1 ${centered ? 'text-center' : ''}`}>
            <div style={header === 'shapes' && !hasPhoto ? { paddingRight: 140, minHeight: 72 } : undefined}>{nameAndTitle}</div>
            {header === 'contact-lines' ? (
              <div className="mt-2 border-y border-slate-300 py-1">{contacts}</div>
            ) : (
              <div className={template.contacts === 'cells' ? 'mt-3' : 'mt-1.5'}>{contacts}</div>
            )}
            {summary}
          </div>
          {photo}
        </div>
      </header>
    );
  };

  return (
    <article
      ref={articleRef}
      className={`fresumey-doc ${touch ? 'touch' : `paper-${doc.layout.paperSize}`} ${
        hasPageBackground ? 'has-page-background' : ''
      } ${
        toPaperEdge ? 'to-paper-edge' : ''
      } ${
        touch ? '' : readOnly ? 'is-preview' : 'mx-auto rounded-sm shadow-2xl ring-1 ring-slate-900/5'
      } flex flex-col`}
      style={canvasStyle}
      onClick={readOnly ? noop : undefined}
    >
      {paged && !touch && <style>{pageCss}</style>}
      {template.page && (
        <div
          aria-hidden
          className={`fresumey-page-decoration ${template.page}`}
          style={{ ['--deco-main' as string]: theme.main, ['--deco-accent' as string]: theme.accent }}
        />
      )}
      {renderHeader()}
      {renderBody()}

      {/* Multi-Page Visual Break Guides (for unlimited pages; hidden in PDF print) */}
      {paged &&
        !touch &&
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
