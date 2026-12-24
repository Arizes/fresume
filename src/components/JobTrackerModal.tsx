import React, { useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  CopyPlus,
  ExternalLink,
  FileText,
  Mail,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { JobApplication, JobApplicationStatus, ResumeDocument } from '../types/resume';
import { createId } from '../data/defaultDocument';
import { analyzeJobMatch } from '../utils/jobMatcher';

interface JobTrackerModalProps {
  open: boolean;
  onClose: () => void;
  jobs: JobApplication[];
  documents: ResumeDocument[];
  activeDocId: string;
  onSaveJobs: (next: JobApplication[]) => void;
  onSelectDoc: (docId: string) => void;
  onTailorResumeForJob: (job: JobApplication) => void;
  onGenerateCoverLetterForJob: (job: JobApplication) => void;
}

const COLUMNS: Array<{ id: JobApplicationStatus; label: string; pill: string }> = [
  { id: 'saved', label: 'Saved', pill: 'bg-slate-100 text-slate-700' },
  { id: 'applied', label: 'Applied', pill: 'bg-sky-100 text-sky-800' },
  { id: 'interviewing', label: 'Interviewing', pill: 'bg-amber-100 text-amber-800' },
  { id: 'offer', label: 'Offer', pill: 'bg-emerald-100 text-emerald-800' },
  { id: 'rejected', label: 'Closed / Rejected', pill: 'bg-rose-100 text-rose-700' },
];

export const JobTrackerModal: React.FC<JobTrackerModalProps> = ({
  open,
  onClose,
  jobs,
  documents,
  activeDocId,
  onSaveJobs,
  onSelectDoc,
  onTailorResumeForJob,
  onGenerateCoverLetterForJob,
}) => {
  const [adding, setAdding] = useState(false);
  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [location, setLocation] = useState('Remote');
  const [salary, setSalary] = useState('');
  const [url, setUrl] = useState('');
  const [jobDescription, setJobDescription] = useState('');

  if (!open) return null;

  const handleAddJob = (e: React.FormEvent) => {
    e.preventDefault();
    if (!company.trim() || !role.trim()) return;
    const now = new Date().toISOString();
    const nextJob: JobApplication = {
      id: createId(),
      company: company.trim(),
      role: role.trim(),
      location: location.trim() || 'Remote',
      salary: salary.trim() || undefined,
      url: url.trim() || undefined,
      status: 'saved',
      jobDescription: jobDescription.trim(),
      documentId: activeDocId,
      createdAt: now,
      updatedAt: now,
    };
    onSaveJobs([nextJob, ...jobs]);
    setCompany('');
    setRole('');
    setSalary('');
    setUrl('');
    setJobDescription('');
    setAdding(false);
  };

  const updateJobStatus = (jobId: string, status: JobApplicationStatus) => {
    onSaveJobs(
      jobs.map((j) =>
        j.id === jobId ? { ...j, status, updatedAt: new Date().toISOString() } : j
      )
    );
  };

  const deleteJob = (jobId: string) => {
    onSaveJobs(jobs.filter((j) => j.id !== jobId));
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 phone:p-0 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Job Application Tracker"
        className="phone-panel flex h-[min(88vh,760px)] w-[min(96vw,1160px)] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl phone:h-dvh phone:w-full phone:overflow-y-auto phone:rounded-none phone:border-0"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5 phone:sticky phone:top-0 phone:z-10 phone:flex-nowrap phone:bg-white phone:py-2 phone:pl-4 phone:pr-1">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 phone:hidden items-center justify-center rounded-lg bg-teal-600 text-white">
              <Briefcase className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 phone:text-base">Job tracker</h2>
              <p className="phone:hidden text-[11px] text-slate-500">
                Track applications, score resume match against each JD, and clone tailored versions in 1 click.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAdding((v) => !v)}
              className="flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 cursor-pointer"
            >
              {!adding && <Plus className="h-3.5 w-3.5" />}
              {adding ? 'Cancel' : 'Add a job'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Add Job Form */}
        {adding && (
          <form
            onSubmit={handleAddJob}
            className="border-b border-slate-200 bg-slate-50 px-5 py-4 text-xs"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <label className="block">
                <span className="font-semibold text-slate-700">Company *</span>
                <input
                  required
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Stripe, Anthropic, Acme..."
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 focus:border-teal-500 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="font-semibold text-slate-700">Role / Title *</span>
                <input
                  required
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="Senior Frontend Engineer"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 focus:border-teal-500 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="font-semibold text-slate-700">Location</span>
                <input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Remote / Austin, TX"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 focus:border-teal-500 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="font-semibold text-slate-700">Salary Range</span>
                <input
                  value={salary}
                  onChange={(e) => setSalary(e.target.value)}
                  placeholder="$150k - $185k"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 focus:border-teal-500 focus:outline-none"
                />
              </label>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block sm:col-span-2">
                <span className="font-semibold text-slate-700">
                  Job Description (used for instant ATS Match Score &amp; Tailoring)
                </span>
                <textarea
                  rows={3}
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder="Paste the job posting requirements here..."
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-2 focus:border-teal-500 focus:outline-none"
                />
              </label>
              <div className="flex flex-col justify-between gap-2">
                <label className="block">
                  <span className="font-semibold text-slate-700">Job Posting URL</span>
                  <input
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="https://..."
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 focus:border-teal-500 focus:outline-none"
                  />
                </label>
                <button
                  type="submit"
                  className="w-full rounded-lg bg-slate-900 py-2 font-semibold text-white hover:bg-slate-800 cursor-pointer"
                >
                  Save to Pipeline
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Kanban Board */}
        <div className="panel-scroll flex-1 overflow-x-auto overflow-y-auto p-4">
          {jobs.length === 0 && adding ? null : jobs.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 p-8 text-center">
              <Briefcase className="mb-3 h-10 w-10 text-teal-600/70" />
              <h3 className="text-sm font-bold text-slate-900">Your Job Pipeline is Empty</h3>
              <p className="mt-1 max-w-md text-xs text-slate-500">
                Keep a separate resume for each role. Add a job posting to track status, compute live ATS match scores, and spin up matched resumes &amp; cover letters.
              </p>
              <button
                type="button"
                onClick={() => setAdding(true)}
                className="mt-4 flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add Your First Job
              </button>
            </div>
          ) : (
            <div className="grid min-w-[900px] grid-cols-5 gap-3 phone:min-w-0 phone:grid-cols-1">
              {COLUMNS.map((col) => {
                const colJobs = jobs.filter((j) => j.status === col.id);
                return (
                  <div
                    key={col.id}
                    className={`flex flex-col rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 ${colJobs.length ? '' : 'phone:hidden'}`}
                  >
                    <div className="mb-2.5 flex items-center justify-between px-1">
                      <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${col.pill}`}>
                        {col.label}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-400">
                        {colJobs.length}
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {colJobs.map((job) => {
                        const linkedDoc =
                          documents.find((d) => d.id === job.documentId) ||
                          documents.find((d) => d.id === activeDocId);
                        const matchScore =
                          linkedDoc && job.jobDescription.trim().length > 20
                            ? analyzeJobMatch(linkedDoc, job.jobDescription).overallScore
                            : null;

                        return (
                          <div
                            key={job.id}
                            className="rounded-xl border border-slate-200 bg-white p-3 text-xs shadow-2xs"
                          >
                            <div className="flex items-start justify-between gap-1">
                              <div className="min-w-0">
                                <div className="truncate font-bold text-slate-900">{job.role}</div>
                                <div className="truncate text-[11px] font-medium text-teal-700">
                                  {job.company}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => deleteJob(job.id)}
                                title="Delete application"
                                className="rounded p-1 text-slate-300 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>

                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500">
                              <span>{job.location}</span>
                              {job.salary && (
                                <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-semibold text-emerald-700">
                                  {job.salary}
                                </span>
                              )}
                              {matchScore !== null && (
                                <span
                                  className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-bold ${
                                    matchScore >= 80
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : matchScore >= 55
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-rose-100 text-rose-800'
                                  }`}
                                >
                                  <CheckCircle2 className="h-2.5 w-2.5" />
                                  {matchScore}% Match
                                </span>
                              )}
                            </div>

                            {linkedDoc && (
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectDoc(linkedDoc.id);
                                  onClose();
                                }}
                                className="mt-2 flex w-full items-center gap-1 truncate rounded-md bg-slate-50 px-2 py-1 text-[10px] font-medium text-slate-600 hover:bg-teal-50 hover:text-teal-800 cursor-pointer"
                              >
                                <FileText className="h-3 w-3 shrink-0 text-teal-600" />
                                <span className="truncate">{linkedDoc.title}</span>
                              </button>
                            )}

                            {/* Status Move Selector */}
                            <select
                              value={job.status}
                              onChange={(e) =>
                                updateJobStatus(job.id, e.target.value as JobApplicationStatus)
                              }
                              aria-label="Application status"
                              className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 focus:border-teal-500 focus:outline-none"
                            >
                              {COLUMNS.map((c) => (
                                <option key={c.id} value={c.id}>
                                  Stage: {c.label}
                                </option>
                              ))}
                            </select>

                            {/* Quick Tailor & Cover Letter Actions */}
                            <div className="mt-2 grid grid-cols-2 gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  onTailorResumeForJob(job);
                                  onClose();
                                }}
                                title="Clone & tailor a dedicated resume for this job"
                                className="flex items-center justify-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-1.5 py-1 text-[10px] font-semibold text-teal-800 hover:bg-teal-100 cursor-pointer"
                              >
                                <CopyPlus className="h-3 w-3" /> Tailor CV
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onGenerateCoverLetterForJob(job);
                                  onClose();
                                }}
                                title="Generate a matched cover letter for this role"
                                className="flex items-center justify-center gap-1 rounded-md border border-slate-200 bg-white px-1.5 py-1 text-[10px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                              >
                                <Mail className="h-3 w-3" /> Letter
                              </button>
                            </div>

                            {job.url && (
                              <a
                                href={job.url}
                                target="_blank"
                                rel="noreferrer"
                                className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-medium text-slate-400 hover:text-teal-700"
                              >
                                <ExternalLink className="h-2.5 w-2.5" /> View Job Posting
                              </a>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer tip */}
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-5 py-2.5 text-[11px] text-slate-500">
          <span className="flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-teal-600" />
            All job applications and match scores are stored privately in your browser.
          </span>
          <span className="font-semibold text-slate-600">{jobs.length} tracked applications</span>
        </div>
      </div>
    </div>
  );
};
