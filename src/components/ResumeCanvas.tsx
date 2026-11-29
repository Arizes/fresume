import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  BookmarkPlus,
  Calendar,
  Camera,
  Github,
  Globe,
  Linkedin,
  Mail,
  MapPin,
  Phone,
  Plus,
  Settings2,
  Star,
  Trash2,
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
  RatingStyle,
  ResumeDocument,
  SectionEntry,
  SectionType,
} from '../types/resume';
import { formatDateRange } from '../utils/dateFormat';
import { EditableField } from './EditableField';
import { InterestIcon } from './InterestIcon';

interface ResumeCanvasProps {
  doc: ResumeDocument;
  onChangeDoc: (updater: (prev: ResumeDocument) => ResumeDocument) => void;
  onFocusRichElement: (el: HTMLElement) => void;
  onSaveSnippet: (sectionType: SectionType, entry: SectionEntry) => void;
}

export const ResumeCanvas: React.FC<ResumeCanvasProps> = ({
  doc,
  onChangeDoc,
  onFocusRichElement,
  onSaveSnippet,
}) => {
  const [activeSection, setActiveSection] = useState<SectionType | null>(null);
  const [openSettingsSection, setOpenSettingsSection] = useState<SectionType | null>(null);
  const [editingDateKey, setEditingDateKey] = useState<string | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const template = TEMPLATES.find((t) => t.id === doc.templateId) || TEMPLATES[0];
  const theme = COLOR_THEMES.find((c) => c.id === doc.themeId) || COLOR_THEMES[0];
  const font = FONTS.find((f) => f.id === doc.fontId) || FONTS[0];
  const background = BACKGROUNDS.find((b) => b.id === doc.backgroundId) || BACKGROUNDS[0];

  const baseRatio = template.defaultSingleColumn ? 55 : template.defaultLeftRatio;
  const computedLeftPct = Math.min(76, Math.max(30, baseRatio + doc.layout.columnBalance));

  const bgImage = background.cssPattern(doc.applyColorToBackground ? theme.accent : theme.main);

  const canvasStyle: React.CSSProperties = {
    ['--d-color-main' as string]: theme.main,
    ['--d-color-accent' as string]: theme.accent,
    ['--d-color-main-muted' as string]: theme.muted,
    ['--d-color-text-on-main' as string]: theme.textOnMain,
    ['--d-page-margin' as string]: `${doc.layout.margins}px`,
    ['--d-content-spacing' as string]: `${doc.layout.contentSpacing}px`,
    ['--d-font-size-base' as string]: `${doc.typography.fontSize}px`,
    ['--d-word-spacing' as string]: `${doc.typography.wordSpacing}px`,
    ['--d-letter-spacing' as string]: `${doc.typography.letterSpacing}px`,
    ['--d-photo-size' as string]: `${doc.layout.photoSize}px`,
    ['--d-font-family' as string]: font.family,
    ['--d-left-width' as string]: `${computedLeftPct}%`,
    backgroundImage: bgImage,
    backgroundSize: background.backgroundSize || 'auto',
    backgroundColor: doc.applyColorToBackground ? `${theme.main}08` : '#ffffff',
  };

  const updateHeader = (field: keyof ResumeDocument['header'], value: string) => {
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
    onChangeDoc((prev) => {
      const list = prev.sections[sectionType] || [];
      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        sections: {
          ...prev.sections,
          [sectionType]: [...list, createEmptyEntry(sectionType)],
        },
      };
    });
  };

  const deleteEntry = (sectionType: SectionType, entryId: string) => {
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

  const moveSection = (col: ColumnId, sectionType: SectionType, dir: -1 | 1) => {
    onChangeDoc((prev) => {
      const key = col === 'left' ? 'leftSections' : 'rightSections';
      const arr = [...prev.layout[key]];
      const idx = arr.indexOf(sectionType);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= arr.length) return prev;
      [arr[idx], arr[target]] = [arr[target], arr[idx]];
      return {
        ...prev,
        layout: { ...prev.layout, [key]: arr },
      };
    });
  };

  const swapSectionColumn = (col: ColumnId, sectionType: SectionType) => {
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
    onChangeDoc((prev) => {
      const key = col === 'left' ? 'leftSections' : 'rightSections';
      return {
        ...prev,
        layout: {
          ...prev.layout,
          [key]: prev.layout[key].filter((s) => s !== sectionType),
        },
      };
    });
  };

  const updateSectionSetting = (
    sectionType: SectionType,
    patch: Partial<{ ratingStyle: RatingStyle; showIcons: boolean }>
  ) => {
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

  const renderSectionHeading = (sectionType: SectionType) => {
    const title = doc.sectionTitles[sectionType] || SECTION_MAP[sectionType]?.label || sectionType;
    const updateTitle = (val: string) =>
      onChangeDoc((prev) => ({
        ...prev,
        sectionTitles: { ...prev.sectionTitles, [sectionType]: val },
      }));

    const baseHeading = (
      <EditableField
        tag="h2"
        value={title}
        onChange={updateTitle}
        richText={false}
        className="font-bold tracking-wide uppercase"
        style={{ fontSize: '1.05em' }}
      />
    );

    switch (template.sectionHeadingVariant) {
      case 'pill':
        return (
          <div className="mb-2.5">
            <span
              className="inline-block rounded-full px-3 py-0.5 text-[0.95em]"
              style={{ backgroundColor: 'var(--d-color-main)', color: 'var(--d-color-text-on-main)' }}
            >
              {baseHeading}
            </span>
          </div>
        );
      case 'left-bar':
        return (
          <div
            className="mb-2.5 border-l-4 pl-2.5"
            style={{ borderColor: 'var(--d-color-accent)', color: 'var(--d-color-main)' }}
          >
            {baseHeading}
          </div>
        );
      case 'filled':
        return (
          <div
            className="mb-2.5 rounded px-2.5 py-1"
            style={{ backgroundColor: 'var(--d-color-main-muted)', color: 'var(--d-color-main)' }}
          >
            {baseHeading}
          </div>
        );
      case 'dotted':
        return (
          <div
            className="mb-2.5 border-b-2 border-dotted pb-1"
            style={{ borderColor: 'var(--d-color-accent)', color: 'var(--d-color-main)' }}
          >
            {baseHeading}
          </div>
        );
      case 'uppercase-clean':
        return (
          <div
            className="mb-2.5 border-b pb-1 tracking-widest"
            style={{ borderColor: '#e2e8f0', color: 'var(--d-color-main)' }}
          >
            {baseHeading}
          </div>
        );
      default:
        return (
          <div
            className="mb-2.5 border-b-2 pb-1"
            style={{ borderColor: 'var(--d-color-main)', color: 'var(--d-color-main)' }}
          >
            {baseHeading}
          </div>
        );
    }
  };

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
              onClick={() => onSetLevel(n)}
              className="h-1.5 flex-1 rounded-full transition-colors cursor-pointer"
              style={{
                backgroundColor: n <= level ? 'var(--d-color-accent)' : '#e2e8f0',
              }}
              title={`Level ${n}/5`}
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
              onClick={() => onSetLevel(n)}
              className="h-2.5 w-2.5 rounded-full transition-transform hover:scale-125 cursor-pointer"
              style={{
                backgroundColor: n <= level ? 'var(--d-color-accent)' : '#e2e8f0',
              }}
              title={`Level ${n}/5`}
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
              onClick={() => onSetLevel(n)}
              className="cursor-pointer transition-transform hover:scale-110"
              title={`Level ${n}/5`}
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

  const renderHeader = () => {
    const isBanner = template.headerVariant === 'banner';
    const isBoxed = template.headerVariant === 'boxed';
    const isCentered = template.headerVariant === 'centered';
    const isSidebarAccent = template.headerVariant === 'sidebar-accent';

    const photoClass = `photo-${doc.layout.pictureStyle}`;

    const photoBlock = doc.layout.showPhoto && (
      <div className="relative shrink-0 group/photo">
        <input
          ref={photoInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handlePhotoUpload}
        />
        <button
          type="button"
          onClick={() => photoInputRef.current?.click()}
          className={`relative overflow-hidden border-2 shadow-sm cursor-pointer block ${photoClass}`}
          style={{
            width: 'var(--d-photo-size)',
            height: 'var(--d-photo-size)',
            borderColor: isBanner ? 'rgba(255,255,255,0.45)' : 'var(--d-color-accent)',
            backgroundColor: isBanner ? 'rgba(255,255,255,0.12)' : 'var(--d-color-main-muted)',
          }}
          title="Click to upload profile photo"
        >
          {doc.header.photoDataUrl ? (
            <img
              src={doc.header.photoDataUrl}
              alt={doc.header.fullName}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center text-[10px] opacity-80">
              <Camera className="mb-0.5 h-5 w-5" />
              <span>Photo</span>
            </div>
          )}
        </button>
      </div>
    );

    const contactItems: Array<{
      key: keyof ResumeDocument['header'];
      icon: React.ReactNode;
      placeholder: string;
    }> = [
      { key: 'email', icon: <Mail className="h-3.5 w-3.5 shrink-0" />, placeholder: 'email@example.com' },
      { key: 'phone', icon: <Phone className="h-3.5 w-3.5 shrink-0" />, placeholder: '+1 (555) 000-0000' },
      { key: 'location', icon: <MapPin className="h-3.5 w-3.5 shrink-0" />, placeholder: 'City, Country' },
      { key: 'website', icon: <Globe className="h-3.5 w-3.5 shrink-0" />, placeholder: 'portfolio.dev' },
      { key: 'linkedin', icon: <Linkedin className="h-3.5 w-3.5 shrink-0" />, placeholder: 'linkedin.com/in/you' },
      { key: 'github', icon: <Github className="h-3.5 w-3.5 shrink-0" />, placeholder: 'github.com/you' },
    ];

    const contactBar = (
      <div
        className={`mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[0.86em] ${
          isCentered ? 'justify-center' : ''
        }`}
        style={{
          color: isBanner ? 'rgba(255,255,255,0.92)' : '#475569',
        }}
      >
        {contactItems.map((item) => {
          const val = (doc.header[item.key] as string) || '';
          if (!val && item.key !== 'email' && item.key !== 'phone' && item.key !== 'location') {
            return null;
          }
          return (
            <div key={item.key} className="flex items-center gap-1.5">
              <span style={{ color: isBanner ? 'var(--d-color-accent)' : 'var(--d-color-accent)' }}>
                {item.icon}
              </span>
              <EditableField
                tag="span"
                value={val}
                onChange={(v) => updateHeader(item.key, v)}
                richText={false}
                placeholder={item.placeholder}
              />
            </div>
          );
        })}
      </div>
    );

    const headerStyle: React.CSSProperties = isBanner
      ? {
          backgroundColor: 'var(--d-color-main)',
          color: 'var(--d-color-text-on-main)',
          padding: 'calc(var(--d-page-margin) * 0.78) var(--d-page-margin)',
        }
      : isBoxed
      ? {
          backgroundColor: 'var(--d-color-main-muted)',
          borderBottom: '3px solid var(--d-color-accent)',
          padding: 'calc(var(--d-page-margin) * 0.72) var(--d-page-margin)',
        }
      : isSidebarAccent
      ? {
          borderLeft: '8px solid var(--d-color-main)',
          borderBottom: '1px solid #e2e8f0',
          padding: 'calc(var(--d-page-margin) * 0.72) var(--d-page-margin)',
        }
      : {
          borderBottom: template.headerVariant === 'minimal' ? '1px solid #e2e8f0' : '2px solid var(--d-color-main)',
          padding: 'calc(var(--d-page-margin) * 0.75) var(--d-page-margin) 18px',
        };

    return (
      <header style={headerStyle}>
        <div
          className={`flex gap-5 ${
            isCentered ? 'flex-col items-center text-center' : 'items-start'
          }`}
        >
          {photoBlock}
          <div className="min-w-0 flex-1">
            <EditableField
              tag="h1"
              value={doc.header.fullName}
              onChange={(v) => updateHeader('fullName', v)}
              richText={false}
              placeholder="Your Full Name"
              className="font-bold leading-tight tracking-tight"
              style={{
                fontSize: '2.05em',
                color: isBanner ? 'var(--d-color-text-on-main)' : 'var(--d-color-main)',
              }}
            />
            {doc.layout.showTitle && (
              <EditableField
                tag="div"
                value={doc.header.title}
                onChange={(v) => updateHeader('title', v)}
                richText={false}
                placeholder="Professional Title"
                className="mt-0.5 font-medium"
                style={{
                  fontSize: '1.12em',
                  color: isBanner ? 'var(--d-color-accent)' : 'var(--d-color-accent)',
                }}
              />
            )}
            {doc.layout.showSummary && doc.type === 'resume' && (
              <EditableField
                tag="p"
                value={doc.header.summary}
                onChange={(v) => updateHeader('summary', v)}
                onFocusElement={onFocusRichElement}
                placeholder="Write a crisp 2–3 sentence professional summary highlighting your impact..."
                className="mt-2 leading-relaxed"
                style={{
                  fontSize: '0.94em',
                  color: isBanner ? 'rgba(255,255,255,0.9)' : '#334155',
                }}
              />
            )}
            {contactBar}
          </div>
        </div>
      </header>
    );
  };

  const renderSectionContent = (sectionType: SectionType) => {
    const meta = SECTION_MAP[sectionType];
    const entries = doc.sections[sectionType] || [];
    const settings = doc.sectionSettings[sectionType] || {
      ratingStyle: meta?.kind === 'languages' ? 'dots' : 'pills',
      showIcons: true,
    };

    if (meta?.kind === 'skills') {
      if (settings.ratingStyle === 'pills') {
        return (
          <div className="flex flex-wrap gap-1.5">
            {entries.map((entry) => (
              <div
                key={entry.id}
                className="group/item relative flex items-center gap-1 rounded-md px-2.5 py-1 text-[0.88em] font-medium"
                style={{
                  backgroundColor: 'var(--d-color-main)',
                  color: 'var(--d-color-text-on-main)',
                }}
              >
                <EditableField
                  tag="span"
                  value={entry.title}
                  onChange={(v) => updateEntry(sectionType, entry.id, (e) => ({ ...e, title: v }))}
                  richText={false}
                  placeholder="Skill"
                />
                <button
                  type="button"
                  onClick={() => deleteEntry(sectionType, entry.id)}
                  className="no-print ml-0.5 hidden rounded-full p-0.5 text-white/75 hover:bg-black/20 hover:text-white group-hover/item:inline-flex cursor-pointer"
                  title="Remove skill"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        );
      }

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
                  className="font-medium text-slate-800"
                  placeholder="Skill"
                />
                <div className="flex items-center gap-1.5">
                  {settings.ratingStyle !== 'bars' &&
                    renderRatingIndicator(entry.level || 4, settings.ratingStyle, (lvl) =>
                      updateEntry(sectionType, entry.id, (e) => ({ ...e, level: lvl }))
                    )}
                  <button
                    type="button"
                    onClick={() => deleteEntry(sectionType, entry.id)}
                    className="no-print hidden text-slate-400 hover:text-rose-600 group-hover/item:inline-flex cursor-pointer"
                    title="Delete"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
              {settings.ratingStyle === 'bars' &&
                renderRatingIndicator(entry.level || 4, 'bars', (lvl) =>
                  updateEntry(sectionType, entry.id, (e) => ({ ...e, level: lvl }))
                )}
            </div>
          ))}
        </div>
      );
    }

    if (meta?.kind === 'languages') {
      return (
        <div className="space-y-2.5">
          {entries.map((entry) => (
            <div key={entry.id} className="group/item relative">
              <div className="flex items-center justify-between gap-2">
                <EditableField
                  tag="span"
                  value={entry.title}
                  onChange={(v) => updateEntry(sectionType, entry.id, (e) => ({ ...e, title: v }))}
                  richText={false}
                  className="font-semibold text-slate-800"
                  placeholder="Language"
                />
                <div className="flex items-center gap-1.5">
                  {renderRatingIndicator(entry.level || 4, settings.ratingStyle, (lvl) =>
                    updateEntry(sectionType, entry.id, (e) => ({ ...e, level: lvl }))
                  )}
                  <button
                    type="button"
                    onClick={() => deleteEntry(sectionType, entry.id)}
                    className="no-print hidden text-slate-400 hover:text-rose-600 group-hover/item:inline-flex cursor-pointer"
                    title="Delete"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
              <select
                value={entry.proficiency || LANGUAGE_PROFICIENCIES[2]}
                onChange={(e) =>
                  updateEntry(sectionType, entry.id, (item) => ({
                    ...item,
                    proficiency: e.target.value,
                  }))
                }
                className="mt-0.5 w-full appearance-none bg-transparent text-[0.84em] italic text-slate-500 focus:outline-none cursor-pointer"
              >
                {LANGUAGE_PROFICIENCIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      );
    }

    if (meta?.kind === 'tags') {
      return (
        <div className="flex flex-wrap gap-2">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="group/item flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[0.88em] text-slate-700"
              style={{ borderColor: 'var(--d-color-main-muted)', backgroundColor: 'var(--d-color-main-muted)' }}
            >
              {settings.showIcons && (
                <button
                  type="button"
                  title="Cycle icon"
                  onClick={() => {
                    const idx = INTEREST_ICONS.indexOf(entry.icon || 'Compass');
                    const nextIcon = INTEREST_ICONS[(idx + 1) % INTEREST_ICONS.length];
                    updateEntry(sectionType, entry.id, (e) => ({ ...e, icon: nextIcon }));
                  }}
                  className="cursor-pointer"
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
                placeholder="Interest"
              />
              <button
                type="button"
                onClick={() => deleteEntry(sectionType, entry.id)}
                className="no-print hidden text-slate-400 hover:text-rose-600 group-hover/item:inline cursor-pointer"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      );
    }

    if (meta?.kind === 'references') {
      return (
        <div className="space-y-3">
          {entries.map((entry) => (
            <div key={entry.id} className="fresume-entry group/item relative">
              <div className="flex items-start justify-between gap-2">
                <EditableField
                  tag="div"
                  value={entry.title}
                  onChange={(v) => updateEntry(sectionType, entry.id, (e) => ({ ...e, title: v }))}
                  richText={false}
                  className="font-semibold text-slate-900"
                  placeholder="Reference Name"
                />
                <button
                  type="button"
                  onClick={() => deleteEntry(sectionType, entry.id)}
                  className="no-print hidden text-slate-400 hover:text-rose-600 group-hover/item:inline cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <EditableField
                tag="div"
                value={entry.subtitle || ''}
                onChange={(v) => updateEntry(sectionType, entry.id, (e) => ({ ...e, subtitle: v }))}
                richText={false}
                className="text-[0.9em] text-slate-600"
                placeholder="Role & Company"
              />
              <div className="mt-0.5 flex flex-wrap gap-2 text-[0.84em] text-slate-500">
                <EditableField
                  tag="span"
                  value={entry.contactName || ''}
                  onChange={(v) => updateEntry(sectionType, entry.id, (e) => ({ ...e, contactName: v }))}
                  richText={false}
                  placeholder="Contact Person"
                />
                <span>|</span>
                <EditableField
                  tag="span"
                  value={entry.contactEmail || ''}
                  onChange={(v) => updateEntry(sectionType, entry.id, (e) => ({ ...e, contactEmail: v }))}
                  richText={false}
                  placeholder="email@company.com"
                />
              </div>
            </div>
          ))}
        </div>
      );
    }

    // Timeline & Simple structured entries
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--d-content-spacing)' }}>
        {entries.map((entry) => {
          const dateKey = `${sectionType}-${entry.id}`;
          const formattedDates = formatDateRange(entry.startDate, entry.endDate, doc.preferences);
          const isTimeline = meta?.kind === 'timeline';

          return (
            <div key={entry.id} className="fresume-entry group/entry relative">
              {/* Entry quick actions */}
              <div className="no-print absolute -right-1 -top-1 hidden items-center gap-0.5 rounded-md border border-slate-200 bg-white/95 p-0.5 shadow-sm group-hover/entry:flex">
                <button
                  type="button"
                  title="Save entry to Saved Content"
                  onClick={() => onSaveSnippet(sectionType, entry)}
                  className="rounded p-1 text-slate-500 hover:bg-teal-50 hover:text-teal-700 cursor-pointer"
                >
                  <BookmarkPlus className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  title="Delete entry"
                  onClick={() => deleteEntry(sectionType, entry.id)}
                  className="rounded p-1 text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>

              <EditableField
                tag="h3"
                value={entry.title}
                onChange={(v) => updateEntry(sectionType, entry.id, (e) => ({ ...e, title: v }))}
                richText={false}
                placeholder={isTimeline ? 'Job Title / Degree' : 'Title'}
                className="font-bold leading-snug text-slate-900"
                style={{ fontSize: '1.02em' }}
              />

              <div className="mt-0.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                <EditableField
                  tag="div"
                  value={entry.subtitle || ''}
                  onChange={(v) => updateEntry(sectionType, entry.id, (e) => ({ ...e, subtitle: v }))}
                  richText={false}
                  placeholder="Company / Organization"
                  className="font-medium"
                  style={{ color: 'var(--d-color-main)', fontSize: '0.94em' }}
                />

                {(formattedDates || isTimeline) && (
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setEditingDateKey(editingDateKey === dateKey ? null : dateKey)}
                      className="flex items-center gap-1 text-[0.83em] italic cursor-pointer hover:underline"
                      style={{ color: 'var(--d-color-accent)' }}
                    >
                      <Calendar className="no-print h-3 w-3 opacity-70" />
                      <span>{formattedDates || 'Add dates'}</span>
                    </button>

                    {editingDateKey === dateKey && (
                      <div className="no-print absolute right-0 top-6 z-40 w-60 rounded-xl border border-slate-200 bg-white p-3 shadow-xl">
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
              </div>

              {entry.location !== undefined && isTimeline && (
                <EditableField
                  tag="div"
                  value={entry.location || ''}
                  onChange={(v) => updateEntry(sectionType, entry.id, (e) => ({ ...e, location: v }))}
                  richText={false}
                  placeholder="Location"
                  className="text-[0.83em] text-slate-500"
                />
              )}

              {entry.description !== undefined && !isTimeline && (
                <EditableField
                  tag="p"
                  value={entry.description || ''}
                  onChange={(v) => updateEntry(sectionType, entry.id, (e) => ({ ...e, description: v }))}
                  onFocusElement={onFocusRichElement}
                  placeholder="Add description..."
                  className="mt-1 text-[0.92em] text-slate-700"
                />
              )}

              {isTimeline && (
                <div className="mt-1.5">
                  {doc.layout.showListLabels && (
                    <div className="mb-0.5 text-[0.78em] font-medium uppercase tracking-wider text-slate-400">
                      Accomplishments / Tasks
                    </div>
                  )}
                  <ul className="space-y-1 pl-4">
                    {(entry.bullets || []).map((bullet, bIdx) => (
                      <li
                        key={bIdx}
                        className="group/bullet relative list-disc text-[0.93em] text-slate-700 marker:text-slate-400"
                      >
                        <div className="flex items-start gap-1">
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
                            placeholder="Describe impact with action verb + metric..."
                            className="flex-1"
                          />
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
                        </div>
                      </li>
                    ))}
                  </ul>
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
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  const renderSectionBlock = (col: ColumnId, sectionType: SectionType, idx: number, total: number) => {
    const meta = SECTION_MAP[sectionType];
    const isActive = activeSection === sectionType;
    const hasStyleSettings =
      meta?.kind === 'skills' || meta?.kind === 'languages' || meta?.kind === 'tags';
    const settings = doc.sectionSettings[sectionType] || {
      ratingStyle: 'pills' as RatingStyle,
      showIcons: true,
    };

    return (
      <section
        key={sectionType}
        onMouseEnter={() => setActiveSection(sectionType)}
        onMouseLeave={() => {
          if (openSettingsSection !== sectionType) setActiveSection(null);
        }}
        className="fresume-section-block group/section relative rounded-lg transition-colors"
      >
        {/* Contextual Section Action Bar */}
        <div
          className={`no-print absolute -top-7 right-0 z-30 flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white px-1.5 py-1 shadow-md transition-opacity ${
            isActive ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
        >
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
            title="Move Section Up"
            disabled={idx === 0}
            onClick={() => moveSection(col, sectionType, -1)}
            className="rounded p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Move Section Down"
            disabled={idx === total - 1}
            onClick={() => moveSection(col, sectionType, 1)}
            className="rounded p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </button>

          {!doc.layout.singleColumn && (
            <button
              type="button"
              title="Move to other column"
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

        {/* Inline Section Style Settings Popover */}
        {openSettingsSection === sectionType && hasStyleSettings && (
          <div className="no-print absolute right-0 top-1 z-40 w-56 rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-xl">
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

        {renderSectionHeading(sectionType)}
        {renderSectionContent(sectionType)}
      </section>
    );
  };

  const renderCoverLetterBody = () => {
    const cl = doc.coverLetter;
    const updateCL = (patch: Partial<ResumeDocument['coverLetter']>) =>
      onChangeDoc((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        coverLetter: { ...prev.coverLetter, ...patch },
      }));

    return (
      <div
        className="space-y-5"
        style={{ padding: 'var(--d-page-margin)' }}
      >
        <div className="flex items-start justify-between gap-6 text-[0.94em] text-slate-700">
          <div className="space-y-0.5">
            <div className="text-[0.8em] font-semibold uppercase tracking-wider text-slate-400">
              Recipient
            </div>
            <EditableField
              value={cl.recipientName}
              onChange={(v) => updateCL({ recipientName: v })}
              richText={false}
              className="font-semibold text-slate-900"
              placeholder="Hiring Manager"
            />
            <EditableField
              value={cl.recipientTitle}
              onChange={(v) => updateCL({ recipientTitle: v })}
              richText={false}
              placeholder="Title"
            />
            <EditableField
              value={cl.companyName}
              onChange={(v) => updateCL({ companyName: v })}
              richText={false}
              className="font-medium"
              style={{ color: 'var(--d-color-main)' }}
              placeholder="Company Name"
            />
            <EditableField
              value={cl.companyAddress}
              onChange={(v) => updateCL({ companyAddress: v })}
              richText={false}
              className="text-slate-500"
              placeholder="Company Address"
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
              className="font-medium text-slate-700"
            />
          </div>
        </div>

        <EditableField
          value={cl.salutation}
          onChange={(v) => updateCL({ salutation: v })}
          richText={false}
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
                className="leading-relaxed text-slate-700"
                placeholder="Write paragraph..."
              />
              {cl.bodyParagraphs.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    updateCL({
                      bodyParagraphs: cl.bodyParagraphs.filter((_, i) => i !== idx),
                    })
                  }
                  className="no-print absolute -right-6 top-0 hidden text-slate-300 hover:text-rose-500 group-hover/para:inline cursor-pointer"
                  title="Remove paragraph"
                >
                  ×
                </button>
              )}
            </div>
          ))}
          <button
            type="button"
            onClick={() => updateCL({ bodyParagraphs: [...cl.bodyParagraphs, ''] })}
            className="no-print inline-flex items-center gap-1 rounded-md border border-dashed border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-500 hover:border-teal-500 hover:text-teal-700 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> Add Paragraph
          </button>
        </div>

        <div className="pt-4">
          <EditableField
            value={cl.signOff}
            onChange={(v) => updateCL({ signOff: v })}
            richText={false}
            className="text-slate-700"
          />
          <div
            className="mt-3 text-[1.15em] font-bold"
            style={{ color: 'var(--d-color-main)' }}
          >
            {doc.header.fullName}
          </div>
        </div>
      </div>
    );
  };

  return (
    <article
      className={`fresume-doc paper-${doc.layout.paperSize} mx-auto flex flex-col rounded-sm shadow-2xl ring-1 ring-slate-900/5`}
      style={canvasStyle}
    >
      {renderHeader()}

      {doc.type === 'cover-letter' ? (
        <div className="flex-1">{renderCoverLetterBody()}</div>
      ) : (
        <div
          className="flex-1"
          style={{ padding: 'calc(var(--d-page-margin) * 0.72) var(--d-page-margin) var(--d-page-margin)' }}
        >
          {doc.layout.singleColumn ? (
            <div className="flex flex-col" style={{ gap: 'calc(var(--d-content-spacing) * 1.4)' }}>
              {doc.layout.leftSections.map((sec, i) =>
                renderSectionBlock('left', sec, i, doc.layout.leftSections.length)
              )}
              {doc.layout.rightSections.map((sec, i) =>
                renderSectionBlock('right', sec, i, doc.layout.rightSections.length)
              )}
            </div>
          ) : (
            <div
              className="grid items-start"
              style={{
                gridTemplateColumns: `minmax(0, var(--d-left-width)) minmax(0, 1fr)`,
                columnGap: 'calc(var(--d-page-margin) * 0.78)',
              }}
            >
              <div className="flex flex-col" style={{ gap: 'calc(var(--d-content-spacing) * 1.4)' }}>
                {doc.layout.leftSections.map((sec, i) =>
                  renderSectionBlock('left', sec, i, doc.layout.leftSections.length)
                )}
              </div>
              <div className="flex flex-col" style={{ gap: 'calc(var(--d-content-spacing) * 1.4)' }}>
                {doc.layout.rightSections.map((sec, i) =>
                  renderSectionBlock('right', sec, i, doc.layout.rightSections.length)
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Optional Footer (Zero Watermark — 100% Free!) */}
      {(doc.layout.showCreationDate || doc.layout.showPageNumber) && (
        <footer
          className="mt-auto flex items-center justify-between border-t border-slate-100 text-[0.76em] text-slate-400"
          style={{
            padding: '10px var(--d-page-margin) 14px',
          }}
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
                ? '1/1'
                : 'Page 1 of 1'
              : ''}
          </div>
        </footer>
      )}
    </article>
  );
};
