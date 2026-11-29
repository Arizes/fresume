import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  DollarSign,
  Loader2,
  Plus,
  RefreshCw,
  Settings,
  Sparkles,
  UserSquare2,
  Wand2,
} from 'lucide-react';
import { AiProviderConfig, AiProviderKind, ResumeDocument, SectionType } from '../types/resume';
import {
  generateResumeRewrites,
  loadAiConfig,
  RewriteProposal,
  saveAiConfig,
} from '../utils/aiEngine';
import { BulletSuggestion } from '../utils/atsAnalyzer';
import {
  BioPlatform,
  BioTone,
  BulletTag,
  generateCategorizedBullets,
  generateProfessionalBio,
  generateSummaryVariants,
} from '../utils/careerToolkit';
import { estimateResumeExperienceYears } from '../utils/jobMatcher';
import {
  estimateMarketSalary,
  formatSalary,
  SALARY_MARKETS,
  SalaryMarketId,
} from '../utils/salaryEstimator';

interface CareerToolkitPanelProps {
  doc: ResumeDocument;
  bulletSuggestions: BulletSuggestion[];
  onApplyBulletSuggestion: (
    sectionType: SectionType,
    entryId: string,
    bulletIndex: number,
    suggested: string
  ) => void;
  onChangeDoc: (updater: (prev: ResumeDocument) => ResumeDocument) => void;
  onNotify: (msg: string) => void;
}

const TAG_BADGE_STYLE: Record<BulletTag, string> = {
  'High Impact': 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  'ATS-Friendly': 'bg-sky-50 text-sky-700 ring-sky-200',
  'Leadership Signal': 'bg-violet-50 text-violet-700 ring-violet-200',
  'Technical Depth': 'bg-amber-50 text-amber-800 ring-amber-200',
};

const MODEL_DEFAULTS: Record<AiProviderKind, string> = {
  local: 'offline-smart',
  anthropic: 'claude-sonnet-4-5-20250929',
  openai: 'gpt-4o-mini',
  gemini: 'gemini-2.5-flash',
  ollama: 'llama3.2',
};

export const CareerToolkitPanel: React.FC<CareerToolkitPanelProps> = ({
  doc,
  bulletSuggestions,
  onApplyBulletSuggestion,
  onChangeDoc,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<'rewrite' | 'linter' | 'bullets' | 'summary' | 'bio' | 'salary'>('rewrite');

  // BYOK AI Provider config
  const [aiConfig, setAiConfig] = useState<AiProviderConfig>(loadAiConfig);
  const [showAiSettings, setShowAiSettings] = useState(false);

  // Full AI Resume Rewriter state
  const [rewriteLoading, setRewriteLoading] = useState(false);
  const [rewriteProposals, setRewriteProposals] = useState<RewriteProposal[]>([]);
  const [rewriteProviderUsed, setRewriteProviderUsed] = useState<string | null>(null);
  const [rewriteNote, setRewriteNote] = useState<string | null>(null);

  // Bullet Writer state
  const defaultSkillsText = useMemo(
    () =>
      (doc.sections.skills || [])
        .slice(0, 4)
        .map((s) => s.title)
        .join(', '),
    [doc.sections.skills]
  );
  const [bulletRole, setBulletRole] = useState(doc.header.title || 'Software Engineer');
  const [bulletSkills, setBulletSkills] = useState(defaultSkillsText || 'TypeScript, React, SQL');
  const [targetEntryKey, setTargetEntryKey] = useState<string>('');

  // Summary / Objective state
  const [summaryTargetRole, setSummaryTargetRole] = useState(
    doc.targetJobTitle || doc.header.title || ''
  );

  // Bio Generator state
  const [bioPlatform, setBioPlatform] = useState<BioPlatform>('linkedin');
  const [bioTone, setBioTone] = useState<BioTone>('professional');
  const [copiedBio, setCopiedBio] = useState(false);

  // Salary Calculator state
  const [salaryRole, setSalaryRole] = useState(doc.targetJobTitle || doc.header.title || 'Software Engineer');
  const [salaryYears, setSalaryYears] = useState<number>(() => Math.max(1, estimateResumeExperienceYears(doc)));
  const [salaryMarket, setSalaryMarket] = useState<SalaryMarketId>('us-national');

  const updateAiConfig = (patch: Partial<AiProviderConfig>) => {
    setAiConfig((prev) => {
      const next = { ...prev, ...patch };
      saveAiConfig(next);
      return next;
    });
  };

  const handleRunRewriter = async () => {
    setRewriteLoading(true);
    setRewriteNote(null);
    try {
      const res = await generateResumeRewrites(
        doc,
        doc.targetJobDescription || '',
        aiConfig
      );
      setRewriteProposals(res.proposals);
      setRewriteProviderUsed(res.usedProvider);
      if (res.fallbackNote) setRewriteNote(res.fallbackNote);
      onNotify(`Generated ${res.proposals.length} rewrite proposals`);
    } finally {
      setRewriteLoading(false);
    }
  };

  const applyRewriteProposal = (prop: RewriteProposal) => {
    if (prop.target === 'summary') {
      onChangeDoc((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        layout: { ...prev.layout, showSummary: true },
        header: { ...prev.header, summary: prop.rewritten },
      }));
    } else if (prop.sectionType && prop.entryId && prop.bulletIndex !== undefined) {
      onApplyBulletSuggestion(
        prop.sectionType,
        prop.entryId,
        prop.bulletIndex,
        prop.rewritten
      );
    }
    setRewriteProposals((prev) => prev.filter((p) => p.id !== prop.id));
    onNotify(`Applied rewrite to ${prop.entryTitle}`);
  };

  const applyAllRewrites = () => {
    if (rewriteProposals.length === 0) return;
    onChangeDoc((prev) => {
      const next = structuredClone(prev);
      next.updatedAt = new Date().toISOString();
      for (const prop of rewriteProposals) {
        if (prop.target === 'summary') {
          next.layout.showSummary = true;
          next.header.summary = prop.rewritten;
        } else if (prop.sectionType && prop.entryId && prop.bulletIndex !== undefined) {
          const list = next.sections[prop.sectionType] || [];
          next.sections[prop.sectionType] = list.map((e) => {
            if (e.id !== prop.entryId) return e;
            const bullets = [...(e.bullets || [])];
            bullets[prop.bulletIndex!] = prop.rewritten;
            return { ...e, bullets };
          });
        }
      }
      return next;
    });
    const count = rewriteProposals.length;
    setRewriteProposals([]);
    onNotify(`Applied all ${count} tailored rewrites`);
  };

  const insertableEntries = useMemo(() => {
    const items: Array<{ key: string; sectionType: SectionType; entryId: string; label: string }> = [];
    for (const sec of ['experience', 'projects', 'freelance', 'volunteer', 'teaching'] as SectionType[]) {
      for (const e of doc.sections[sec] || []) {
        items.push({
          key: `${sec}:${e.id}`,
          sectionType: sec,
          entryId: e.id,
          label: `${e.title || 'Untitled'}${e.subtitle ? ` — ${e.subtitle}` : ''}`,
        });
      }
    }
    return items;
  }, [doc.sections]);

  const effectiveTargetKey = targetEntryKey || insertableEntries[0]?.key || '';

  const generatedBullets = useMemo(() => {
    const skillList = bulletSkills
      .split(/[,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    return generateCategorizedBullets({
      role: bulletRole,
      skills: skillList,
      experienceLevel: doc.preferences.experienceLevel,
    });
  }, [bulletRole, bulletSkills, doc.preferences.experienceLevel]);

  const groupedBullets = useMemo(() => {
    const map = new Map<string, typeof generatedBullets>();
    for (const b of generatedBullets) {
      const list = map.get(b.category) || [];
      list.push(b);
      map.set(b.category, list);
    }
    return [...map.entries()];
  }, [generatedBullets]);

  const summaryVariants = useMemo(
    () => generateSummaryVariants(doc, summaryTargetRole),
    [doc, summaryTargetRole]
  );

  const bioText = useMemo(
    () => generateProfessionalBio({ doc, platform: bioPlatform, tone: bioTone }),
    [doc, bioPlatform, bioTone]
  );

  const salaryEstimate = useMemo(
    () =>
      estimateMarketSalary({
        doc,
        roleTitle: salaryRole,
        yearsExperience: salaryYears,
        marketId: salaryMarket,
      }),
    [doc, salaryRole, salaryYears, salaryMarket]
  );

  const handleInsertBullet = (text: string) => {
    const target = insertableEntries.find((item) => item.key === effectiveTargetKey);
    if (!target) {
      navigator.clipboard?.writeText(text);
      onNotify('Copied bullet to clipboard');
      return;
    }
    onChangeDoc((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      sections: {
        ...prev.sections,
        [target.sectionType]: (prev.sections[target.sectionType] || []).map((e) =>
          e.id === target.entryId ? { ...e, bullets: [...(e.bullets || []), text] } : e
        ),
      },
    }));
    onNotify(`Inserted bullet into "${target.label}"`);
  };

  const handleApplySummary = (text: string) => {
    onChangeDoc((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      layout: { ...prev.layout, showSummary: true },
      header: { ...prev.header, summary: text },
    }));
    onNotify('Updated Professional Summary');
  };

  const handleCopyBio = async () => {
    try {
      await navigator.clipboard.writeText(bioText);
      setCopiedBio(true);
      onNotify('Copied bio to clipboard');
      window.setTimeout(() => setCopiedBio(false), 1800);
    } catch {
      onNotify('Could not copy automatically — select text to copy');
    }
  };

  return (
    <div className="space-y-3.5">
      {/* Toolkit Mode Switcher (6 tools — 100% unlimited) */}
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 text-[11px] font-semibold">
        {[
          { id: 'rewrite' as const, label: 'AI Rewriter' },
          { id: 'linter' as const, label: `Fix (${bulletSuggestions.length})` },
          { id: 'bullets' as const, label: 'Bullets' },
          { id: 'summary' as const, label: 'Summary' },
          { id: 'bio' as const, label: 'Bio' },
          { id: 'salary' as const, label: 'Salary' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`rounded-lg py-1.5 transition-colors cursor-pointer ${
              subTab === tab.id
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 0. FULL AI RESUME REWRITER + BYOK CLAUDE / OPENAI / GEMINI / OLLAMA */}
      {subTab === 'rewrite' && (
        <div className="space-y-3">
          <div className="rounded-xl bg-slate-900 p-3.5 text-white">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold">
                <Cpu className="h-4 w-4 text-teal-400" />
                AI Resume Rewriter
                <span className="rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold text-emerald-300">
                  UNLIMITED
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowAiSettings((v) => !v)}
                className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-teal-200 hover:bg-white/20 cursor-pointer"
              >
                <Settings className="h-3 w-3" />
                {aiConfig.provider === 'local' ? 'BYOK AI' : aiConfig.provider.toUpperCase()}
              </button>
            </div>
            <p className="mt-1 text-[11px] text-slate-300">
              Tailors your summary and bullets to your Job Description without inventing qualifications. Runs offline by default or via your own Claude / OpenAI / Gemini / Ollama key.
            </p>
          </div>

          {showAiSettings && (
            <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="font-bold text-slate-800">AI Engine Settings (Stored Locally)</div>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    ['local', 'Local Free'],
                    ['anthropic', 'Claude'],
                    ['openai', 'OpenAI'],
                    ['gemini', 'Gemini'],
                    ['ollama', 'Ollama'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() =>
                      updateAiConfig({ provider: id, model: MODEL_DEFAULTS[id] })
                    }
                    className={`rounded-lg border px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                      aiConfig.provider === id
                        ? 'border-teal-600 bg-teal-50 text-teal-800'
                        : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {aiConfig.provider !== 'local' && (
                <div className="space-y-2 pt-1">
                  {aiConfig.provider !== 'ollama' ? (
                    <label className="block">
                      <span className="text-[11px] font-semibold text-slate-700">
                        API Key (never leaves your browser except to the chosen API)
                      </span>
                      <input
                        type="password"
                        value={aiConfig.apiKey}
                        onChange={(e) => updateAiConfig({ apiKey: e.target.value })}
                        placeholder={
                          aiConfig.provider === 'anthropic'
                            ? 'sk-ant-...'
                            : aiConfig.provider === 'openai'
                            ? 'sk-...'
                            : 'AIza...'
                        }
                        className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-teal-500 focus:outline-none"
                      />
                    </label>
                  ) : (
                    <label className="block">
                      <span className="text-[11px] font-semibold text-slate-700">Ollama URL</span>
                      <input
                        type="text"
                        value={aiConfig.baseUrl || 'http://localhost:11434'}
                        onChange={(e) => updateAiConfig({ baseUrl: e.target.value })}
                        className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                      />
                    </label>
                  )}

                  <label className="block">
                    <span className="text-[11px] font-semibold text-slate-700">Model ID</span>
                    <input
                      type="text"
                      value={aiConfig.model}
                      onChange={(e) => updateAiConfig({ model: e.target.value })}
                      className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </label>
                </div>
              )}
            </div>
          )}

          <div>
            <label className="mb-1 block font-semibold text-slate-700">
              Target Job Description (optional — syncs with Job Matcher)
            </label>
            <textarea
              rows={3}
              value={doc.targetJobDescription || ''}
              onChange={(e) =>
                onChangeDoc((prev) => ({
                  ...prev,
                  targetJobDescription: e.target.value,
                }))
              }
              placeholder="Paste a target role description to tailor phrasing & keywords, or leave blank for general ATS polish..."
              className="w-full rounded-xl border border-slate-200 p-2 text-xs focus:border-teal-500 focus:outline-none"
            />
            <button
              type="button"
              disabled={rewriteLoading}
              onClick={() => void handleRunRewriter()}
              className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg bg-teal-600 py-2 font-semibold text-white hover:bg-teal-700 disabled:opacity-50 cursor-pointer"
            >
              {rewriteLoading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Rewriting Resume...
                </>
              ) : (
                <>
                  <RefreshCw className="h-3.5 w-3.5" /> Generate Tailored Rewrites
                </>
              )}
            </button>
          </div>

          {rewriteProviderUsed && (
            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 text-[10px] text-slate-600">
              <span>Engine: <strong>{rewriteProviderUsed}</strong></span>
              {rewriteProposals.length > 1 && (
                <button
                  type="button"
                  onClick={applyAllRewrites}
                  className="font-bold text-teal-700 hover:underline cursor-pointer"
                >
                  Accept All ({rewriteProposals.length})
                </button>
              )}
            </div>
          )}

          {rewriteNote && (
            <div className="rounded-lg bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
              {rewriteNote}
            </div>
          )}

          {rewriteProposals.map((prop) => (
            <div key={prop.id} className="space-y-2 rounded-xl border border-slate-200 bg-white p-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">{prop.entryTitle}</span>
                <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[9px] font-bold uppercase text-teal-700">
                  {prop.target}
                </span>
              </div>
              <p className="text-[10.5px] text-slate-500">{prop.rationale}</p>
              <div className="rounded-lg bg-slate-50 p-2 text-[11px] text-slate-500 line-through">
                {prop.original}
              </div>
              <div className="rounded-lg bg-emerald-50 p-2 text-[11px] text-emerald-950">
                {prop.rewritten}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => applyRewriteProposal(prop)}
                  className="flex items-center justify-center gap-1 rounded-lg bg-teal-600 py-1.5 text-[11px] font-semibold text-white hover:bg-teal-700 cursor-pointer"
                >
                  <Check className="h-3 w-3" /> Accept
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setRewriteProposals((prev) => prev.filter((p) => p.id !== prop.id))
                  }
                  className="rounded-lg border border-slate-200 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 1. BULLET LINTER */}
      {subTab === 'linter' && (
        <div className="space-y-3">
          <div className="rounded-xl bg-teal-50 p-3 text-[11px] text-teal-900">
            <strong>Content Optimizer:</strong> Flags passive voice, weak verbs, and unquantified accomplishments — 100% local, zero credit limits.
          </div>

          {bulletSuggestions.length === 0 ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-center text-emerald-800">
              <CheckCircle2 className="mx-auto mb-1.5 h-6 w-6 text-emerald-600" />
              <div className="font-semibold">All bullets look sharp!</div>
              <p className="mt-0.5 text-[11px]">
                Strong action verbs and measurable impact detected across your entries.
              </p>
            </div>
          ) : (
            bulletSuggestions.map((sug, idx) => (
              <div
                key={`${sug.entryId}-${sug.bulletIndex}-${idx}`}
                className="space-y-2 rounded-xl border border-slate-200 p-3"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-800">{sug.entryTitle}</span>
                  <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">
                    Suggestion
                  </span>
                </div>
                <p className="text-[11px] text-amber-700">{sug.issue}</p>
                <div className="rounded-lg bg-slate-50 p-2 text-[11px] text-slate-500 line-through">
                  {sug.original}
                </div>
                <div className="rounded-lg bg-emerald-50 p-2 text-[11px] text-emerald-900">
                  {sug.suggested}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onApplyBulletSuggestion(
                      sug.sectionType,
                      sug.entryId,
                      sug.bulletIndex,
                      sug.suggested
                    )
                  }
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-teal-600 py-1.5 font-semibold text-white hover:bg-teal-700 cursor-pointer"
                >
                  <Wand2 className="h-3.5 w-3.5" /> Apply Improvement
                </button>
              </div>
            ))
          )}
        </div>
      )}

      {/* 2. CATEGORIZED BULLET WRITER */}
      {subTab === 'bullets' && (
        <div className="space-y-3">
          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="grid grid-cols-1 gap-2">
              <label className="block">
                <span className="text-[11px] font-semibold text-slate-700">Role / Job Title</span>
                <input
                  value={bulletRole}
                  onChange={(e) => setBulletRole(e.target.value)}
                  className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-teal-500 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-semibold text-slate-700">
                  Focus Skills (comma-separated)
                </span>
                <input
                  value={bulletSkills}
                  onChange={(e) => setBulletSkills(e.target.value)}
                  className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-teal-500 focus:outline-none"
                />
              </label>
              {insertableEntries.length > 0 && (
                <label className="block">
                  <span className="text-[11px] font-semibold text-slate-700">
                    Insert Into Entry
                  </span>
                  <select
                    value={effectiveTargetKey}
                    onChange={(e) => setTargetEntryKey(e.target.value)}
                    className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                  >
                    {insertableEntries.map((item) => (
                      <option key={item.key} value={item.key}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            <p className="text-[10px] text-slate-500">
              Tuned for <strong className="capitalize">{doc.preferences.experienceLevel}</strong> level. Replace <code className="rounded bg-slate-200 px-1">[X]</code> placeholders with your real metrics.
            </p>
          </div>

          {groupedBullets.map(([category, items]) => (
            <div key={category} className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {category}
              </div>
              {items.map((b) => (
                <div
                  key={b.id}
                  className="space-y-2 rounded-xl border border-slate-200 bg-white p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                      {b.kind === 'achievement' ? 'Achievement Bullet' : 'Responsibility Bullet'}
                    </span>
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ring-1 ${TAG_BADGE_STYLE[b.tag]}`}
                    >
                      {b.tag}
                    </span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-700">{b.text}</p>
                  <button
                    type="button"
                    onClick={() => handleInsertBullet(b.text)}
                    className="flex w-full items-center justify-center gap-1 rounded-lg border border-teal-200 bg-teal-50 py-1.5 text-[11px] font-semibold text-teal-800 hover:bg-teal-100 cursor-pointer"
                  >
                    <Plus className="h-3 w-3" /> Insert Bullet
                  </button>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}

      {/* 3. SUMMARY & CAREER-CHANGE OBJECTIVE GENERATOR */}
      {subTab === 'summary' && (
        <div className="space-y-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <label className="block">
              <span className="text-[11px] font-semibold text-slate-700">
                Target Role (for Summary or Career-Pivot Objective)
              </span>
              <input
                value={summaryTargetRole}
                onChange={(e) => setSummaryTargetRole(e.target.value)}
                placeholder="e.g. Staff Product Manager"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-teal-500 focus:outline-none"
              />
            </label>
          </div>

          {summaryVariants.map((variant) => (
            <div
              key={variant.id}
              className="space-y-2 rounded-xl border border-slate-200 bg-white p-3"
            >
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-bold text-slate-900">
                  <Sparkles className="h-3.5 w-3.5 text-teal-600" />
                  {variant.label}
                </span>
                <span className="text-[10px] text-slate-400">
                  {variant.text.split(/\s+/).length} words
                </span>
              </div>
              <p className="text-[11px] leading-relaxed text-slate-600">{variant.text}</p>
              <button
                type="button"
                onClick={() => handleApplySummary(variant.text)}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-teal-600 py-1.5 text-[11px] font-semibold text-white hover:bg-teal-700 cursor-pointer"
              >
                <Wand2 className="h-3 w-3" /> Apply to Resume Summary
              </button>
            </div>
          ))}
        </div>
      )}

      {/* 4. PROFESSIONAL BIO GENERATOR */}
      {subTab === 'bio' && (
        <div className="space-y-3">
          <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center gap-1.5 font-bold text-slate-800">
              <UserSquare2 className="h-4 w-4 text-teal-600" />
              Professional Bio Generator
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  ['linkedin', 'LinkedIn About'],
                  ['speaker', 'Speaker Bio'],
                  ['portfolio', 'Portfolio Intro'],
                  ['short-social', 'Short Social Bio'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setBioPlatform(id)}
                  className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold cursor-pointer ${
                    bioPlatform === id
                      ? 'border-teal-600 bg-teal-50 text-teal-800'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-medium text-slate-500">Tone:</span>
              {(['professional', 'approachable', 'executive'] as BioTone[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setBioTone(t)}
                  className={`rounded-md px-2 py-0.5 text-[10px] font-semibold capitalize cursor-pointer ${
                    bioTone === t
                      ? 'bg-slate-900 text-white'
                      : 'bg-white text-slate-600 ring-1 ring-slate-200'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <pre className="whitespace-pre-wrap font-sans text-[11px] leading-relaxed text-slate-700">
              {bioText}
            </pre>
            <button
              type="button"
              onClick={handleCopyBio}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 py-2 text-[11px] font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              {copiedBio ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedBio ? 'Copied!' : 'Copy Bio'}
            </button>
          </div>
        </div>
      )}

      {/* 5. MARKET SALARY ESTIMATOR & NEGOTIATION BRIEF */}
      {subTab === 'salary' && (
        <div className="space-y-3">
          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center gap-1.5 font-bold text-slate-900">
              <DollarSign className="h-4 w-4 text-teal-600" />
              Market Salary Estimator
            </div>
            <label className="block">
              <span className="text-[11px] font-semibold text-slate-700">Target Role</span>
              <input
                value={salaryRole}
                onChange={(e) => setSalaryRole(e.target.value)}
                className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-teal-500 focus:outline-none"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-[11px] font-semibold text-slate-700">Years Experience</span>
                <input
                  type="number"
                  min={0}
                  max={25}
                  value={salaryYears}
                  onChange={(e) => setSalaryYears(Number(e.target.value))}
                  className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                />
              </label>
              <label className="block">
                <span className="text-[11px] font-semibold text-slate-700">Market / Region</span>
                <select
                  value={salaryMarket}
                  onChange={(e) => setSalaryMarket(e.target.value as SalaryMarketId)}
                  className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                >
                  {SALARY_MARKETS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <div className="rounded-xl bg-slate-900 p-4 text-white">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-teal-300">
              Estimated Base Range · {salaryEstimate.roleBand}
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-white">
                {formatSalary(salaryEstimate.median, salaryEstimate.currency)}
              </span>
              <span className="text-[11px] text-slate-300">
                median ({formatSalary(salaryEstimate.p25, salaryEstimate.currency)} –{' '}
                {formatSalary(salaryEstimate.p75, salaryEstimate.currency)})
              </span>
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center text-[10px]">
              <div className="rounded-lg bg-white/10 p-1.5">
                <div className="text-slate-300">P25</div>
                <div className="font-bold">{formatSalary(salaryEstimate.p25, salaryEstimate.currency)}</div>
              </div>
              <div className="rounded-lg bg-teal-500/25 p-1.5 ring-1 ring-teal-400/50">
                <div className="text-teal-200">Total Comp Est.</div>
                <div className="font-bold">
                  {formatSalary(salaryEstimate.estimatedTotalCompMedian, salaryEstimate.currency)}
                </div>
              </div>
              <div className="rounded-lg bg-white/10 p-1.5">
                <div className="text-slate-300">P90 Top</div>
                <div className="font-bold">{formatSalary(salaryEstimate.p90, salaryEstimate.currency)}</div>
              </div>
            </div>
          </div>

          {salaryEstimate.matchedPremiumSkills.length > 0 && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                Detected Skill Premium (+{salaryEstimate.skillPremiumPct}%)
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {salaryEstimate.matchedPremiumSkills.map((s) => (
                  <span
                    key={s}
                    className="rounded-md bg-white px-2 py-0.5 text-[10.5px] font-semibold text-emerald-800 ring-1 ring-emerald-200"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-1.5 rounded-xl border border-slate-200 bg-white p-3">
            <div className="text-[11px] font-bold text-slate-800">Negotiation Talking Points</div>
            <ul className="space-y-1.5 text-[11px] leading-relaxed text-slate-600">
              {salaryEstimate.negotiationPoints.map((pt, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-600" />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};
