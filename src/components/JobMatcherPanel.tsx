import React, { useMemo } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Plus,
  Sparkles,
  Target,
  Wand2,
} from 'lucide-react';
import { createId } from '../data/defaultDocument';
import { ResumeDocument } from '../types/resume';
import { analyzeJobMatch, JobMatchFix } from '../utils/jobMatcher';

interface JobMatcherPanelProps {
  doc: ResumeDocument;
  onChangeDoc: (updater: (prev: ResumeDocument) => ResumeDocument) => void;
  onOpenCoverLetterGenerator: () => void;
  onNotify: (msg: string) => void;
}

const SAMPLE_JD = `Senior Full-Stack Engineer — Platform
We are seeking a Senior Full-Stack Engineer with 5+ years of experience building scalable web applications and developer tools.
Requirements:
- Strong proficiency in TypeScript, React, Next.js, and Node.js
- Production experience with PostgreSQL, REST APIs, GraphQL, and AWS or Docker
- Passion for web performance, WCAG accessibility, CI/CD, and automated testing (Playwright / Jest)
- Bachelor's degree in Computer Science or equivalent experience
- Experience mentoring engineers and partnering with Product and Design stakeholders`;

export const JobMatcherPanel: React.FC<JobMatcherPanelProps> = ({
  doc,
  onChangeDoc,
  onOpenCoverLetterGenerator,
  onNotify,
}) => {
  const jd = doc.targetJobDescription || '';

  const report = useMemo(() => {
    if (jd.trim().length < 25) return null;
    return analyzeJobMatch(doc, jd);
  }, [doc, jd]);

  const setJd = (value: string) => {
    onChangeDoc((prev) => ({
      ...prev,
      updatedAt: new Date().toISOString(),
      targetJobDescription: value,
    }));
  };

  const handleAddSkill = (skillName: string) => {
    onChangeDoc((prev) => {
      const existing = prev.sections.skills || [];
      if (existing.some((s) => s.title.toLowerCase() === skillName.toLowerCase())) {
        return prev;
      }
      const inLayout =
        prev.layout.leftSections.includes('skills') ||
        prev.layout.rightSections.includes('skills');
      const colKey = prev.layout.singleColumn ? 'leftSections' : 'rightSections';
      return {
        ...prev,
        updatedAt: new Date().toISOString(),
        layout: inLayout
          ? prev.layout
          : { ...prev.layout, [colKey]: [...prev.layout[colKey], 'skills'] },
        sections: {
          ...prev.sections,
          skills: [...existing, { id: createId(), title: skillName, level: 4 }],
        },
      };
    });
    onNotify(`Added "${skillName}" to Skills`);
  };

  const handleApplyFix = (fix: JobMatchFix) => {
    if (fix.actionType === 'add-skill' && fix.actionPayload) {
      handleAddSkill(fix.actionPayload);
    } else if (fix.actionType === 'update-title' && fix.actionPayload) {
      onChangeDoc((prev) => ({
        ...prev,
        updatedAt: new Date().toISOString(),
        targetJobTitle: fix.actionPayload,
        header: { ...prev.header, title: fix.actionPayload! },
        layout: { ...prev.layout, showTitle: true },
      }));
      onNotify(`Updated headline to "${fix.actionPayload}"`);
    } else if (fix.actionType === 'open-cover-letter') {
      onOpenCoverLetterGenerator();
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-slate-900 p-3.5 text-white">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-bold">
            <Target className="h-4 w-4 text-teal-400" />
            Resume Job Matcher
          </div>
          <button
            type="button"
            onClick={() => setJd(SAMPLE_JD)}
            className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-teal-200 hover:bg-white/20 cursor-pointer"
          >
            Load Sample JD
          </button>
        </div>
        <p className="mt-1 text-[11px] text-slate-300">
          Paste any job description to map exact matches, partial matches, requirement gaps, and 1-click fixes.
        </p>
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between">
          <label htmlFor="jd-matcher-input" className="font-semibold text-slate-800">
            Target Job Description
          </label>
          {jd && (
            <button
              type="button"
              onClick={() => setJd('')}
              className="text-[11px] text-slate-400 hover:text-rose-600 cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
        <textarea
          id="jd-matcher-input"
          rows={5}
          value={jd}
          onChange={(e) => setJd(e.target.value)}
          placeholder="Paste the job posting (title, responsibilities, required skills, years of experience)..."
          className="w-full rounded-xl border border-slate-200 p-2.5 text-xs text-slate-800 focus:border-teal-500 focus:outline-none"
        />
      </div>

      {report ? (
        <div className="space-y-3.5">
          {/* Overall Score Card */}
          <div className="flex items-center gap-3.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div
              className={`flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-full border-4 bg-white ${
                report.overallScore >= 80
                  ? 'border-emerald-500 text-emerald-700'
                  : report.overallScore >= 50
                  ? 'border-amber-500 text-amber-700'
                  : 'border-rose-500 text-rose-700'
              }`}
            >
              <span className="text-lg font-extrabold leading-none">{report.overallScore}</span>
              <span className="text-[9px] font-semibold uppercase text-slate-400">/ 100</span>
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-sm font-bold text-slate-900">{report.tier}</span>
              </div>
              <p className="mt-0.5 text-[11px] text-slate-600">
                {report.matchedSkills.length} exact · {report.partialSkills.length} adjacent ·{' '}
                {report.missingSkills.length} missing skills
              </p>
              {report.detectedJobTitle && (
                <p className="mt-0.5 truncate text-[10px] font-medium text-teal-700">
                  Target: {report.detectedJobTitle}
                </p>
              )}
            </div>
          </div>

          {/* Sub-score bars */}
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: 'Skills Alignment', val: report.skillsScore },
              { label: 'Hard Requirements', val: report.hardRequirementsScore },
              { label: 'Seniority Fit', val: report.seniorityScore },
              { label: 'Keyword Coverage', val: report.keywordCoverageScore },
            ].map((m) => (
              <div key={m.label} className="rounded-lg border border-slate-200 bg-white p-2.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
                  <span>{m.label}</span>
                  <span className="text-teal-700">{m.val}%</span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${
                      m.val >= 80
                        ? 'bg-emerald-500'
                        : m.val >= 55
                        ? 'bg-amber-500'
                        : 'bg-rose-500'
                    }`}
                    style={{ width: `${m.val}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Skills Mapping */}
          {(report.matchedSkills.length > 0 ||
            report.partialSkills.length > 0 ||
            report.missingSkills.length > 0) && (
            <div className="space-y-2.5 rounded-xl border border-slate-200 p-3">
              {report.matchedSkills.length > 0 && (
                <div>
                  <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                    Exact Matches ({report.matchedSkills.length})
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {report.matchedSkills.map((s) => (
                      <span
                        key={s}
                        className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800 ring-1 ring-emerald-200"
                      >
                        <CheckCircle2 className="h-3 w-3" /> {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {report.partialSkills.length > 0 && (
                <div>
                  <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-amber-700">
                    Adjacent / Transferable ({report.partialSkills.length})
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {report.partialSkills.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => handleAddSkill(s)}
                        title={`Click to add "${s}" to Skills`}
                        className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100 cursor-pointer"
                      >
                        <Plus className="h-2.5 w-2.5" /> {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {report.missingSkills.length > 0 && (
                <div>
                  <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-rose-700">
                    Missing Keywords ({report.missingSkills.length} — Click to Add)
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {report.missingSkills.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => handleAddSkill(s)}
                        title={`Add "${s}" to your Skills section`}
                        className="inline-flex items-center gap-1 rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-800 ring-1 ring-rose-200 hover:bg-rose-100 cursor-pointer"
                      >
                        <Plus className="h-2.5 w-2.5" /> {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Hard Requirements & Seniority */}
          <div className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-[11px]">
            <div className="font-bold text-slate-800">Seniority &amp; Hard Requirements</div>
            <p className="text-slate-600">{report.seniorityDetail}</p>
            {report.matchedRequirements.map((r, i) => (
              <div key={`mr-${i}`} className="flex items-start gap-1.5 text-emerald-700">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{r}</span>
              </div>
            ))}
            {report.missingRequirements.map((r, i) => (
              <div key={`xr-${i}`} className="flex items-start gap-1.5 text-amber-700">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{r}</span>
              </div>
            ))}
          </div>

          {/* Prioritized Actionable Fix List */}
          {report.fixes.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <Sparkles className="h-3.5 w-3.5 text-teal-600" />
                Prioritized Fix List ({report.fixes.length})
              </div>
              {report.fixes.map((fix) => (
                <div
                  key={fix.id}
                  className="space-y-1.5 rounded-xl border border-slate-200 bg-white p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{fix.title}</span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                        fix.priority === 'high'
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {fix.priority}
                    </span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-500">{fix.detail}</p>
                  {fix.actionLabel && (
                    <button
                      type="button"
                      onClick={() => handleApplyFix(fix)}
                      className="flex items-center gap-1 rounded-lg bg-teal-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-teal-700 cursor-pointer"
                    >
                      <Wand2 className="h-3 w-3" /> {fix.actionLabel}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-[11px] text-slate-500">
          Paste at least 25 characters of a job posting above to see your instant 4-dimension match score and missing keywords.
        </div>
      )}
    </div>
  );
};
