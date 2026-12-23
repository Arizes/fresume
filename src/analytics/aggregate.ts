import {
  AnalyticsEventRecord,
  AnalyticsSummary,
  DateRangeOption,
  FunnelStep,
  RankedItem,
  TimeSeriesPoint,
} from './types';

export const DATE_RANGES: DateRangeOption[] = [
  { id: '7d', label: 'Last 7 days', days: 7 },
  { id: '30d', label: 'Last 30 days', days: 30 },
  { id: '90d', label: 'Last 90 days', days: 90 },
  { id: 'all', label: 'All time', days: null },
];

function toRanked(counts: Map<string, number>, total: number, limit = 6): RankedItem[] {
  const denom = Math.max(1, total);
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([label, count]) => ({
      label,
      count,
      percent: Math.round((count / denom) * 100),
    }));
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0s';
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const mins = Math.floor(seconds / 60);
  const secs = Math.round(seconds % 60);
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}

export function aggregateAnalytics(
  allEvents: AnalyticsEventRecord[],
  rangeId: DateRangeOption['id']
): AnalyticsSummary {
  const range = DATE_RANGES.find((r) => r.id === rangeId) || DATE_RANGES[1];
  const cutoffMs = range.days ? Date.now() - range.days * 24 * 60 * 60 * 1000 : 0;

  const events = allEvents.filter((e) => new Date(e.ts).getTime() >= cutoffMs);

  const pageViewEvents = events.filter((e) => e.name === 'page_view');
  const exportEvents = events.filter((e) => e.name.startsWith('export_'));
  const aiEvents = events.filter((e) => e.name.startsWith('ai_assistant_'));

  const uniqueVisitors = new Set(events.map((e) => e.visitorHash)).size;
  const sessionIds = new Set(events.map((e) => e.sessionId));
  const totalSessions = sessionIds.size;

  // Session duration: sum durationMs per session, or fallback to span between first & last event
  const sessionDurations = new Map<string, number>();
  const sessionBounds = new Map<string, { min: number; max: number }>();

  for (const e of events) {
    const t = new Date(e.ts).getTime();
    const b = sessionBounds.get(e.sessionId);
    if (!b) sessionBounds.set(e.sessionId, { min: t, max: t });
    else {
      if (t < b.min) b.min = t;
      if (t > b.max) b.max = t;
    }
    if (e.durationMs && e.durationMs > 0) {
      sessionDurations.set(e.sessionId, (sessionDurations.get(e.sessionId) || 0) + e.durationMs);
    }
  }

  let totalDurMs = 0;
  for (const sid of sessionIds) {
    const explicit = sessionDurations.get(sid) || 0;
    if (explicit > 0) {
      totalDurMs += explicit;
    } else {
      const b = sessionBounds.get(sid);
      if (b && b.max > b.min) {
        totalDurMs += Math.min(b.max - b.min, 30 * 60 * 1000);
      }
    }
  }
  const avgSessionDurationSec =
    totalSessions > 0 ? Math.round(totalDurMs / totalSessions / 1000) : 0;

  // Time series buckets by YYYY-MM-DD
  const bucketDays = range.days ?? 14;
  const dayCount = Math.min(bucketDays, 30);
  const seriesMap = new Map<string, { pageViews: number; sessions: Set<string>; events: number }>();
  const now = new Date();
  for (let i = dayCount - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    seriesMap.set(key, { pageViews: 0, sessions: new Set(), events: 0 });
  }

  for (const e of events) {
    const day = e.ts.slice(0, 10);
    let bucket = seriesMap.get(day);
    if (!bucket && range.days === null) {
      bucket = { pageViews: 0, sessions: new Set(), events: 0 };
      seriesMap.set(day, bucket);
    }
    if (bucket) {
      if (e.name === 'page_view') bucket.pageViews += 1;
      bucket.sessions.add(e.sessionId);
      if (e.name !== 'session_heartbeat') bucket.events += 1;
    }
  }

  const timeSeries: TimeSeriesPoint[] = Array.from(seriesMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, data]) => {
      const dt = new Date(`${date}T12:00:00Z`);
      return {
        date,
        label: dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        pageViews: data.pageViews,
        sessions: data.sessions.size,
        events: data.events,
      };
    });

  // Traffic sources (by session)
  const sourceCounts = new Map<string, number>();
  const locationCounts = new Map<string, number>();
  const deviceCounts = new Map<string, number>();
  const seenSessions = new Set<string>();

  for (const e of events) {
    if (seenSessions.has(e.sessionId)) continue;
    seenSessions.add(e.sessionId);
    const src = e.utmSource
      ? `${e.utmSource}${e.utmMedium ? ` / ${e.utmMedium}` : ''}`
      : e.referrer || 'Direct';
    sourceCounts.set(src, (sourceCounts.get(src) || 0) + 1);

    const loc =
      e.country && e.country !== 'Local Browser'
        ? e.country
        : e.regionHint && e.regionHint !== 'Unknown'
          ? `${e.regionHint} (Locale)`
          : 'Unknown';
    locationCounts.set(loc, (locationCounts.get(loc) || 0) + 1);

    const dev = e.device.charAt(0).toUpperCase() + e.device.slice(1);
    deviceCounts.set(dev, (deviceCounts.get(dev) || 0) + 1);
  }

  // Product activity: templates & exports
  const templateCounts = new Map<string, number>();
  for (const e of events) {
    if (e.name === 'template_changed' && e.meta?.templateId) {
      const key = String(e.meta.templateId);
      templateCounts.set(key, (templateCounts.get(key) || 0) + 1);
    }
  }

  const exportCounts = new Map<string, number>();
  const exportLabels: Record<string, string> = {
    export_pdf: 'PDF (Print)',
    export_word: 'Word (.docx)',
    export_text: 'Plain Text (.txt)',
    export_json: 'JSON Backup',
  };
  for (const e of exportEvents) {
    const label = exportLabels[e.name] || e.name;
    exportCounts.set(label, (exportCounts.get(label) || 0) + 1);
  }

  // Conversion funnel by distinct sessions
  const engagedSessions = new Set(
    events
      .filter(
        (e) =>
          e.name === 'template_changed' ||
          e.name === 'resume_created' ||
          e.name === 'resume_imported' ||
          e.name.startsWith('ai_assistant_')
      )
      .map((e) => e.sessionId)
  ).size;

  const exportedSessions = new Set(exportEvents.map((e) => e.sessionId)).size;
  const baseSessions = Math.max(1, totalSessions);

  const funnel: FunnelStep[] = [
    { label: 'Visited Editor', sessions: totalSessions, percent: totalSessions > 0 ? 100 : 0 },
    {
      label: 'Customized / Used AI',
      sessions: engagedSessions,
      percent: Math.round((engagedSessions / baseSessions) * 100),
    },
    {
      label: 'Exported Resume',
      sessions: exportedSessions,
      percent: Math.round((exportedSessions / baseSessions) * 100),
    },
  ];

  const recentEvents = events
    .filter((e) => e.name !== 'session_heartbeat')
    .slice(-25)
    .reverse();

  return {
    totalPageViews: pageViewEvents.length,
    uniqueVisitors,
    totalSessions,
    avgSessionDurationSec,
    totalExports: exportEvents.length,
    exportConversionRate:
      totalSessions > 0 ? Math.round((exportedSessions / totalSessions) * 100) : 0,
    aiInteractions: aiEvents.length,
    timeSeries,
    trafficSources: toRanked(sourceCounts, totalSessions),
    locations: toRanked(locationCounts, totalSessions),
    devices: toRanked(deviceCounts, totalSessions),
    topTemplates: toRanked(
      templateCounts,
      Array.from(templateCounts.values()).reduce((a, b) => a + b, 0)
    ),
    exportFormats: toRanked(exportCounts, exportEvents.length),
    funnel,
    recentEvents,
  };
}
