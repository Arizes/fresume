import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Clock,
  Download,
  Eye,
  Globe,
  Lock,
  MonitorSmartphone,
  RefreshCw,
  Settings,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { aggregateAnalytics, DATE_RANGES, formatDuration } from '../analytics/aggregate';
import {
  clearLocalEvents,
  exportEventsAsCsv,
  importLocalEvents,
  loadAnalyticsConfig,
  loadLocalEvents,
  saveAnalyticsConfig,
} from '../analytics/localStore';
import {
  isGlobalPrivacySignalEnabled,
  isUserOptedOut,
  setUserOptOut,
} from '../analytics/privacy';
import { AnalyticsConfig, AnalyticsEventRecord, DateRangeOption, RankedItem } from '../analytics/types';
import { lockAdminSession } from './AdminGate';
import { AnalyticsChart } from './AnalyticsChart';

interface AdminDashboardProps {
  onBackToEditor: () => void;
}

const EVENT_LABELS: Record<string, string> = {
  page_view: 'Page View',
  resume_created: 'Resume Created',
  resume_imported: 'Resume Imported',
  template_changed: 'Template Switched',
  export_pdf: 'Exported PDF',
  export_word: 'Exported Word',
  export_text: 'Exported Plain Text',
  export_json: 'Exported JSON',
  ai_assistant_message: 'AI Chat Message',
  ai_assistant_applied: 'AI Applied Edits',
  ai_assistant_staged_applied: 'AI Confirmed Change',
};

const RankedList: React.FC<{
  title: string;
  icon: React.ReactNode;
  items: RankedItem[];
  emptyText: string;
}> = ({ title, icon, items, emptyText }) => (
  <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
    <div className="mb-3 flex items-center gap-2">
      <span className="text-teal-600">{icon}</span>
      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">{title}</h3>
    </div>
    {items.length === 0 ? (
      <p className="py-6 text-center text-xs text-slate-400">{emptyText}</p>
    ) : (
      <div className="space-y-2.5">
        {items.map((item) => (
          <div key={item.label}>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="truncate font-medium text-slate-700">{item.label}</span>
              <span className="ml-2 shrink-0 font-mono text-[11px] font-semibold text-slate-600">
                {item.count} <span className="text-slate-400">({item.percent}%)</span>
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-teal-600 transition-all"
                style={{ width: `${Math.max(4, item.percent)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    )}
  </div>
);

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onBackToEditor }) => {
  const [events, setEvents] = useState<AnalyticsEventRecord[]>(loadLocalEvents);
  const [rangeId, setRangeId] = useState<DateRangeOption['id']>('30d');
  const [config, setConfig] = useState<AnalyticsConfig>(loadAnalyticsConfig);
  const [showSettings, setShowSettings] = useState(false);
  const [optOut, setOptOutState] = useState<boolean>(isUserOptedOut);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const importRef = useRef<HTMLInputElement | null>(null);

  const gpcActive = isGlobalPrivacySignalEnabled();
  const summary = useMemo(() => aggregateAnalytics(events, rangeId), [events, rangeId]);

  const flashStatus = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg((c) => (c === msg ? null : c)), 3000);
  };

  const handleRefresh = () => {
    setEvents(loadLocalEvents());
    flashStatus('Refreshed analytics data');
  };

  const handleExportCsv = () => {
    const csv = exportEventsAsCsv(events);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fresume-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    flashStatus('Exported CSV report');
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(events, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fresume-analytics-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    flashStatus('Exported JSON backup');
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (Array.isArray(parsed)) {
        const added = importLocalEvents(parsed);
        setEvents(loadLocalEvents());
        flashStatus(`Imported ${added} event${added === 1 ? '' : 's'}`);
      }
    } catch {
      flashStatus('Invalid analytics JSON file');
    } finally {
      e.target.value = '';
    }
  };

  const handleClear = () => {
    clearLocalEvents();
    setEvents([]);
    flashStatus('Cleared local analytics events');
  };

  const updateConfig = (patch: Partial<AnalyticsConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      saveAnalyticsConfig(next);
      return next;
    });
  };

  const toggleOptOut = () => {
    const next = !optOut;
    setUserOptOut(next);
    setOptOutState(next);
    flashStatus(next ? 'Analytics tracking paused for this browser' : 'Analytics tracking enabled');
  };

  const handleLock = () => {
    lockAdminSession();
    window.location.reload();
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToEditor}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Editor
            </button>
            <div className="h-5 w-px bg-slate-200" />
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-teal-500 to-slate-800 text-white shadow-xs">
                <BarChart3 className="h-4 w-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-sm font-bold text-slate-900">Fresumey Analytics</h1>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ${
                      config.mode === 'remote' && config.endpoint
                        ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                        : 'bg-sky-50 text-sky-700 ring-sky-200'
                    }`}
                  >
                    {config.mode === 'remote' && config.endpoint
                      ? 'Remote Collector'
                      : 'Local Data · This Browser'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  Cookieless · Zero PII · GPC/DNT Respected
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Date range pills */}
            <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              {DATE_RANGES.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRangeId(r.id)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                    rangeId === r.id
                      ? 'bg-white text-teal-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleRefresh}
              title="Refresh"
              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-teal-600" /> CSV
            </button>
            <button
              type="button"
              onClick={() => setShowSettings((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                showSettings
                  ? 'border-teal-300 bg-teal-50 text-teal-800'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Settings className="h-3.5 w-3.5" /> Settings
            </button>
            <button
              type="button"
              onClick={handleLock}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5" /> Lock
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1360px] space-y-5 px-4 py-6">
        {statusMsg && (
          <div className="rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-800">
            {statusMsg}
          </div>
        )}

        {/* Settings & Collector Panel */}
        {showSettings && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="grid gap-5 md:grid-cols-2">
              <div className="space-y-3">
                <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                  <Globe className="h-4 w-4 text-teal-600" /> Collector Endpoint (Optional Production Backend)
                </h2>
                <p className="text-xs leading-relaxed text-slate-500">
                  In local mode, analytics tracks real sessions in this browser. To collect aggregated traffic across all public visitors (including edge country detection via <code className="rounded bg-slate-100 px-1">CF-IPCountry</code>), deploy the included <code className="rounded bg-slate-100 px-1">worker/</code> Cloudflare Worker + D1 collector (free tier) and paste its URL below.
                </p>
                <div className="flex gap-2">
                  <select
                    value={config.mode}
                    onChange={(e) =>
                      updateConfig({ mode: e.target.value as AnalyticsConfig['mode'] })
                    }
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                  >
                    <option value="local">Local Browser</option>
                    <option value="remote">Remote Beacon + Local</option>
                  </select>
                  <input
                    type="url"
                    value={config.endpoint}
                    onChange={(e) => updateConfig({ endpoint: e.target.value })}
                    placeholder="https://fresume-analytics.your-subdomain.workers.dev"
                    className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs focus:border-teal-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                  <Shield className="h-4 w-4 text-teal-600" /> Privacy &amp; Data Controls
                </h2>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                    GPC / DNT Signal: <strong>{gpcActive ? 'Active (Tracking Off)' : 'Not Set'}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={toggleOptOut}
                    className={`rounded-lg px-2.5 py-1 font-semibold cursor-pointer ${
                      optOut
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                    }`}
                  >
                    {optOut ? 'Opted Out (Click to Enable)' : 'Tracking Active (Click to Opt Out)'}
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" /> Export JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => importRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" /> Import JSON
                  </button>
                  <input
                    ref={importRef}
                    type="file"
                    accept="application/json"
                    onChange={handleImportJson}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={handleClear}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Clear Local Data
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* KPI Cards */}
        <section className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-6">
          {[
            {
              label: 'Page Views',
              value: summary.totalPageViews.toLocaleString(),
              icon: <Eye className="h-4 w-4 text-teal-600" />,
            },
            {
              label: 'Unique Visitors',
              value: summary.uniqueVisitors.toLocaleString(),
              sub: 'Daily anonymous',
              icon: <Users className="h-4 w-4 text-sky-600" />,
            },
            {
              label: 'Sessions',
              value: summary.totalSessions.toLocaleString(),
              icon: <Activity className="h-4 w-4 text-indigo-600" />,
            },
            {
              label: 'Avg Duration',
              value: formatDuration(summary.avgSessionDurationSec),
              sub: 'Active visible time',
              icon: <Clock className="h-4 w-4 text-amber-600" />,
            },
            {
              label: 'Export Rate',
              value: `${summary.exportConversionRate}%`,
              sub: `${summary.totalExports} exports`,
              icon: <Download className="h-4 w-4 text-emerald-600" />,
            },
            {
              label: 'AI Assistant',
              value: summary.aiInteractions.toLocaleString(),
              sub: 'Chat & apply events',
              icon: <Sparkles className="h-4 w-4 text-violet-600" />,
            },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  {kpi.label}
                </span>
                {kpi.icon}
              </div>
              <div className="mt-2 font-mono text-2xl font-bold tracking-tight text-slate-900">
                {kpi.value}
              </div>
              {kpi.sub && <div className="mt-0.5 text-[10.5px] text-slate-400">{kpi.sub}</div>}
            </div>
          ))}
        </section>

        {/* Primary Time Series Chart */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Traffic &amp; Product Activity Over Time
            </h2>
            <span className="text-[11px] text-slate-400">
              Admin views are automatically excluded
            </span>
          </div>
          <AnalyticsChart data={summary.timeSeries} />
        </section>

        {/* Acquisition, Geography, Devices */}
        <section className="grid gap-4 md:grid-cols-3">
          <RankedList
            title="Traffic Sources"
            icon={<Globe className="h-4 w-4" />}
            items={summary.trafficSources}
            emptyText="No traffic sources recorded yet."
          />
          <RankedList
            title="Geographic / Locale Regions"
            icon={<Globe className="h-4 w-4" />}
            items={summary.locations}
            emptyText="No location hints recorded yet."
          />
          <RankedList
            title="Devices"
            icon={<MonitorSmartphone className="h-4 w-4" />}
            items={summary.devices}
            emptyText="No device data recorded yet."
          />
        </section>

        {/* Product Activity & Conversion Funnel */}
        <section className="grid gap-4 md:grid-cols-3">
          <RankedList
            title="Popular Templates"
            icon={<BarChart3 className="h-4 w-4" />}
            items={summary.topTemplates}
            emptyText="Switch templates in the editor to populate."
          />
          <RankedList
            title="Export Formats"
            icon={<Download className="h-4 w-4" />}
            items={summary.exportFormats}
            emptyText="No exports recorded in this period."
          />

          {/* Conversion Funnel */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="mb-3 flex items-center gap-2">
              <Activity className="h-4 w-4 text-teal-600" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Session Conversion Funnel
              </h3>
            </div>
            <div className="space-y-3">
              {summary.funnel.map((step, i) => (
                <div key={step.label}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      {i + 1}. {step.label}
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-slate-600">
                      {step.sessions} ({step.percent}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-teal-500 to-emerald-500"
                      style={{ width: `${Math.max(step.sessions > 0 ? 6 : 0, step.percent)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Recent Visitor Activity Log */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Recent Visitor Activity (Privacy-Safe · Zero PII)
            </h2>
            <span className="text-[11px] text-slate-400">
              Showing latest {summary.recentEvents.length} events
            </span>
          </div>
          {summary.recentEvents.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">
              No visitor events recorded yet. Open the editor, switch a template, chat with the AI assistant, or export a resume to see live activity here.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                    <th className="py-2 pr-3">Time</th>
                    <th className="py-2 pr-3">Event</th>
                    <th className="py-2 pr-3">Details</th>
                    <th className="py-2 pr-3">Source</th>
                    <th className="py-2 pr-3">Region</th>
                    <th className="py-2">Device</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {summary.recentEvents.map((ev) => (
                    <tr key={ev.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap py-2 pr-3 font-mono text-[11px] text-slate-500">
                        {new Date(ev.ts).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="whitespace-nowrap py-2 pr-3 font-semibold text-slate-800">
                        {EVENT_LABELS[ev.name] || ev.name}
                      </td>
                      <td className="py-2 pr-3 font-mono text-[11px] text-slate-500">
                        {ev.meta
                          ? Object.entries(ev.meta)
                              .map(([k, v]) => `${k}=${v}`)
                              .join(', ')
                          : ev.path}
                      </td>
                      <td className="whitespace-nowrap py-2 pr-3 text-slate-600">
                        {ev.utmSource || ev.referrer}
                      </td>
                      <td className="whitespace-nowrap py-2 pr-3 text-slate-600">
                        {ev.country !== 'Local Browser' ? ev.country : ev.regionHint}
                      </td>
                      <td className="whitespace-nowrap py-2 capitalize text-slate-500">
                        {ev.device}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
};
