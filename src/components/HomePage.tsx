import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, Github, User } from 'lucide-react';
import { COLOR_THEMES, TEMPLATES } from '../data/presets';
import { ResumeDocument, TemplateDefinition, TemplateId } from '../types/resume';
import { ResumeCanvas } from './ResumeCanvas';
import { TemplatePreviewCard } from './TemplatePreviewCard';
import { LocalUser } from './AuthModal';

interface HomePageProps {
  sampleDoc: ResumeDocument;
  user: LocalUser | null;
  documentCount: number;
  onStartEditor: (template?: TemplateDefinition, themeId?: string) => void;
  onOpenAuth: () => void;
}

const NOOP = () => {};

const HERO_SHOWCASE_IDS: TemplateId[] = ['combined', 'modern', 'skill-based', 'general', 'hybrid'];
const HERO_SWATCH_IDS = ['slate-teal', 'midnight-cyan', 'steel-crimson', 'teal-amber', 'charcoal-gold'];

export const HomePage: React.FC<HomePageProps> = ({
  sampleDoc,
  user,
  documentCount,
  onStartEditor,
  onOpenAuth,
}) => {
  const [heroTemplateId, setHeroTemplateId] = useState<TemplateId>('combined');
  const [heroThemeId, setHeroThemeId] = useState<string>('slate-teal');
  const [galleryCategory, setGalleryCategory] = useState<string>('All');
  const heroFrameRef = useRef<HTMLDivElement | null>(null);
  const [heroFrameWidth, setHeroFrameWidth] = useState(460);

  useEffect(() => {
    const el = heroFrameRef.current;
    if (!el) return;
    const update = () => {
      if (el.clientWidth > 0) setHeroFrameWidth(el.clientWidth);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const heroTemplate =
    TEMPLATES.find((t) => t.id === heroTemplateId) || TEMPLATES[0];

  const heroPreviewDoc = useMemo<ResumeDocument>(() => {
    return {
      ...sampleDoc,
      type: 'resume',
      templateId: heroTemplate.id,
      themeId: heroThemeId,
      fontId: heroTemplate.defaultFontId,
      backgroundId: 'none',
      layout: {
        ...sampleDoc.layout,
        paperSize: 'letter',
        singleColumn: heroTemplate.defaultSingleColumn,
        columnBalance: 0,
        showPhoto: heroTemplate.defaultShowPhoto,
        pictureStyle: heroTemplate.defaultPictureStyle,
        margins: 36,
        contentSpacing: 13,
        leftSections: heroTemplate.defaultLeftSections ?? sampleDoc.layout.leftSections,
        rightSections: heroTemplate.defaultRightSections ?? sampleDoc.layout.rightSections,
      },
    };
  }, [sampleDoc, heroTemplate, heroThemeId]);

  const filteredTemplates = TEMPLATES.filter(
    (t) => galleryCategory === 'All' || t.category === galleryCategory
  );

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-slate-900">
      {/* Clean Editorial Header */}
      <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-[#FAF9F6]/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 sm:px-8">
          <a href="#top" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 font-bold text-white">
              F
            </div>
            <div className="leading-none">
              <div className="text-lg font-bold tracking-tight text-slate-900">Fresumey</div>
              <div className="text-[11px] font-medium text-stone-500">Open-Source Resume Studio</div>
            </div>
          </a>

          <nav className="hidden items-center gap-7 text-sm font-medium text-stone-600 md:flex">
            <a href="#templates" className="hover:text-slate-900 transition-colors">
              Templates (16)
            </a>
            <a href="#comparison" className="hover:text-slate-900 transition-colors">
              Free vs Account
            </a>
            <a
              href="https://github.com/Arizes/fresume"
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 hover:text-slate-900 transition-colors"
            >
              <Github className="h-4 w-4" /> GitHub
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenAuth}
              className="flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-slate-400 hover:text-slate-900 cursor-pointer"
            >
              <User className="h-3.5 w-3.5 text-teal-600" />
              <span>{user ? user.name : 'Sign In'}</span>
            </button>
            <button
              type="button"
              onClick={() => onStartEditor()}
              className="flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-teal-700 transition-colors cursor-pointer"
            >
              <span>{documentCount > 0 ? 'Open Editor' : 'Build Resume'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Split Editorial Hero: Real Resume Output as Primary Material + Live Interactive Switcher */}
      <section id="top" className="border-b border-stone-200/80">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-14 sm:px-8 lg:grid-cols-12 lg:py-20">
          {/* Left Column: Direct Claim & Zero-Friction Entry */}
          <div className="lg:col-span-6">
            <h1
              className="text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl lg:text-[56px] lg:leading-[1.06]"
              style={{ fontFamily: "'Lora', Georgia, serif" }}
            >
              Build a resume without hitting a paywall.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-stone-600 sm:text-lg">
              Every template, font, color palette, layout control, ATS check, and watermark-free PDF export is unlocked from the start.{' '}
              <strong className="font-semibold text-slate-900">
                No sign-up required
              </strong>{' '}
              — only create a free account if you want to save and manage multiple resumes.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => onStartEditor(heroTemplate, heroThemeId)}
                className="flex items-center gap-2 rounded-xl bg-teal-600 px-6 py-3.5 text-sm font-semibold text-white shadow-md shadow-teal-900/10 hover:bg-teal-700 transition-colors cursor-pointer"
              >
                <span>Start Building — No Sign-Up</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <a
                href="#templates"
                className="rounded-xl border border-stone-300 bg-white px-5 py-3.5 text-sm font-semibold text-slate-800 hover:border-slate-400 hover:bg-stone-50 transition-colors"
              >
                Browse All 16 Templates
              </a>
            </div>

            <div className="mt-9 grid max-w-lg grid-cols-2 gap-x-6 gap-y-2.5 border-t border-stone-200 pt-6 text-xs font-medium text-stone-600 sm:grid-cols-4">
              <div>
                <div className="text-lg font-bold text-slate-950">16</div>
                <div>Distinct templates</div>
              </div>
              <div>
                <div className="text-lg font-bold text-slate-950">74</div>
                <div>Color palettes</div>
              </div>
              <div>
                <div className="text-lg font-bold text-slate-950">18</div>
                <div>Typefaces</div>
              </div>
              <div>
                <div className="text-lg font-bold text-teal-700">$0</div>
                <div>Zero watermarks</div>
              </div>
            </div>
          </div>

          {/* Right Column: Live Interactive DOM Resume Showcase (One Live Thing) */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-stone-200/90 bg-[#ECEAE3] p-4 shadow-inner sm:p-6">
              {/* Live Scaled Resume Sheet */}
              <div
                ref={heroFrameRef}
                className="relative mx-auto w-full max-w-[440px] overflow-hidden rounded-md bg-white shadow-xl ring-1 ring-slate-900/10"
                style={{ height: `${Math.round(heroFrameWidth * (1056 / 816))}px` }}
              >
                <div
                  className="origin-top-left"
                  style={{
                    width: '816px',
                    transform: `scale(${heroFrameWidth / 816})`,
                    pointerEvents: 'none',
                  }}
                >
                  <ResumeCanvas doc={heroPreviewDoc} onChangeDoc={NOOP} readOnly />
                </div>
              </div>

              {/* Interactive Live Switcher Bar */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white/95 px-3.5 py-2.5 shadow-xs ring-1 ring-stone-200/80">
                <div className="flex flex-wrap items-center gap-1">
                  {HERO_SHOWCASE_IDS.map((id) => {
                    const tpl = TEMPLATES.find((t) => t.id === id)!;
                    const active = heroTemplateId === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          setHeroTemplateId(id);
                          setHeroThemeId(tpl.defaultThemeId);
                        }}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-slate-900 text-white'
                            : 'text-stone-600 hover:bg-stone-100 hover:text-slate-900'
                        }`}
                      >
                        {tpl.name}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5">
                  {HERO_SWATCH_IDS.map((tid) => {
                    const th = COLOR_THEMES.find((c) => c.id === tid)!;
                    const active = heroThemeId === tid;
                    return (
                      <button
                        key={tid}
                        type="button"
                        title={th.name}
                        onClick={() => setHeroThemeId(tid)}
                        className={`h-5 w-5 rounded-full border-2 transition-transform hover:scale-110 cursor-pointer ${
                          active ? 'border-slate-900 scale-110' : 'border-white shadow-xs'
                        }`}
                        style={{
                          background: `linear-gradient(135deg, ${th.main} 52%, ${th.accent} 52%)`,
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Full Live 16-Template Gallery */}
      <section id="templates" className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:py-20">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2
              className="text-3xl font-bold tracking-tight text-slate-950"
              style={{ fontFamily: "'Lora', Georgia, serif" }}
            >
              Pick any of the 16 templates and start typing.
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-stone-600">
              Every preview below is rendered live from Fresumey’s document engine. Click any template to jump straight into the editor with zero sign-up.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap gap-1.5">
            {['All', 'Modern', 'Classic', 'Technical', 'Executive', 'Creative'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setGalleryCategory(cat)}
                className={`whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  galleryCategory === cat
                    ? 'bg-slate-900 text-white'
                    : 'border border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {filteredTemplates.map((tpl) => (
            <TemplatePreviewCard
              key={tpl.id}
              template={tpl}
              baseDoc={sampleDoc}
              active={false}
              keepCurrentStyle={false}
              onSelect={(selected) => onStartEditor(selected, selected.defaultThemeId)}
            />
          ))}
        </div>
      </section>

      {/* Honest Free vs Optional Account Ledger */}
      <section id="comparison" className="border-t border-stone-200 bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-5xl px-5 sm:px-8">
          <div className="max-w-2xl">
            <h2
              className="text-3xl font-bold tracking-tight text-slate-950"
              style={{ fontFamily: "'Lora', Georgia, serif" }}
            >
              No sign-up by default. Free account only for multi-resume storage.
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              Other builders let you spend an hour writing your resume, then block the PDF download behind a $24/month paywall. Fresumey gives you everything immediately.
            </p>
          </div>

          <div className="mt-8 overflow-x-auto rounded-2xl border border-stone-200">
            <table className="w-full min-w-[560px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200 bg-[#FAF9F6] text-xs font-bold uppercase tracking-wider text-stone-500">
                  <th className="px-5 py-4">Feature</th>
                  <th className="px-5 py-4">Guest (No Sign-Up)</th>
                  <th className="px-5 py-4 text-teal-800">Free Account (Optional)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-xs sm:text-sm">
                {[
                  ['All 16 Resume Templates', 'Included', 'Included'],
                  ['74 Color Themes & 20 Backgrounds', 'Included', 'Included'],
                  ['18 Fonts + Custom Margins & Spacing', 'Included', 'Included'],
                  ['All 21 Sections (Core + Specialized)', 'Included', 'Included'],
                  ['Pages per Document', 'Unlimited', 'Unlimited'],
                  ['Real-Text PDF Export & JSON Backup', 'Included · Zero watermark', 'Included · Zero watermark'],
                  ['ATS Checker, Optimizer & Cover Letter Mode', 'Included', 'Included'],
                  ['Saved Documents in Workspace', '1 active document (auto-saved)', 'Unlimited saved resumes & cover letters'],
                ].map(([feat, guest, acct]) => (
                  <tr key={feat} className="hover:bg-stone-50/60">
                    <td className="px-5 py-3.5 font-medium text-slate-900">{feat}</td>
                    <td className="px-5 py-3.5 text-stone-600">
                      <span className="inline-flex items-center gap-1.5">
                        <Check className="h-4 w-4 text-emerald-600" />
                        {guest}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-medium text-teal-900">
                      <span className="inline-flex items-center gap-1.5">
                        <Check className="h-4 w-4 text-teal-600" />
                        {acct}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-slate-950 px-6 py-6 text-white">
            <div>
              <div className="text-lg font-bold">Ready to write your resume?</div>
              <p className="mt-0.5 text-xs text-slate-300">
                Jump directly into the editor — no credit card, no email gate, no watermark.
              </p>
            </div>
            <div className="flex items-center gap-3">
              {!user && (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="rounded-xl border border-white/20 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/10 cursor-pointer"
                >
                  Create Free Account
                </button>
              )}
              <button
                type="button"
                onClick={() => onStartEditor()}
                className="flex items-center gap-1.5 rounded-xl bg-teal-500 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-teal-400 cursor-pointer"
              >
                <span>Open Editor Free</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Clean Footer */}
      <footer className="border-t border-stone-200 bg-[#FAF9F6] py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-5 text-xs text-stone-500 sm:flex-row sm:px-8">
          <div className="flex items-center gap-2 font-medium text-slate-700">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-slate-900 text-[11px] font-bold text-white">
              F
            </span>
            <span>Fresumey — Open-source under MIT License</span>
          </div>
          <div className="flex items-center gap-5">
            <a
              href="https://github.com/Arizes/fresume"
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 hover:text-slate-900"
            >
              <Github className="h-3.5 w-3.5" /> github.com/Arizes/fresume
            </a>
            <button
              type="button"
              onClick={() => onStartEditor()}
              className="font-semibold text-teal-700 hover:underline cursor-pointer"
            >
              Open Editor →
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
