import { AnalyticsConfig, AnalyticsEventRecord } from './types';

const STORAGE_EVENTS_KEY = 'fresume_analytics_events_v1';
const STORAGE_CONFIG_KEY = 'fresume_analytics_config_v1';
const MAX_LOCAL_EVENTS = 5000;

const ENV_ENDPOINT =
  ((import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env
    ?.VITE_ANALYTICS_ENDPOINT as string | undefined) || '';

export const DEFAULT_ANALYTICS_CONFIG: AnalyticsConfig = {
  mode: ENV_ENDPOINT ? 'remote' : 'local',
  endpoint: ENV_ENDPOINT,
  retentionDays: 30,
};

export function loadAnalyticsConfig(): AnalyticsConfig {
  try {
    const raw = localStorage.getItem(STORAGE_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return { ...DEFAULT_ANALYTICS_CONFIG, ...parsed };
      }
    }
  } catch {
    // ignore
  }
  return DEFAULT_ANALYTICS_CONFIG;
}

export function saveAnalyticsConfig(cfg: AnalyticsConfig): void {
  try {
    localStorage.setItem(STORAGE_CONFIG_KEY, JSON.stringify(cfg));
  } catch {
    // ignore
  }
}

export function loadLocalEvents(): AnalyticsEventRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_EVENTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

export function appendLocalEvent(event: AnalyticsEventRecord): void {
  try {
    const existing = loadLocalEvents();
    const cfg = loadAnalyticsConfig();
    const cutoff = Date.now() - cfg.retentionDays * 24 * 60 * 60 * 1000;
    const pruned = existing
      .filter((e) => new Date(e.ts).getTime() >= cutoff)
      .slice(-(MAX_LOCAL_EVENTS - 1));
    pruned.push(event);
    localStorage.setItem(STORAGE_EVENTS_KEY, JSON.stringify(pruned));
  } catch {
    // ignore storage quota errors so editor is never affected
  }
}

export function clearLocalEvents(): void {
  try {
    localStorage.removeItem(STORAGE_EVENTS_KEY);
  } catch {
    // ignore
  }
}

export function importLocalEvents(records: AnalyticsEventRecord[]): number {
  const existing = loadLocalEvents();
  const seen = new Set(existing.map((e) => e.id));
  const merged = [...existing];
  let added = 0;
  for (const r of records) {
    if (r && r.id && r.ts && r.name && !seen.has(r.id)) {
      seen.add(r.id);
      merged.push(r);
      added++;
    }
  }
  merged.sort((a, b) => a.ts.localeCompare(b.ts));
  try {
    localStorage.setItem(STORAGE_EVENTS_KEY, JSON.stringify(merged.slice(-MAX_LOCAL_EVENTS)));
  } catch {
    // ignore
  }
  return added;
}

export function exportEventsAsCsv(events: AnalyticsEventRecord[]): string {
  const headers = [
    'timestamp',
    'event',
    'session_id',
    'path',
    'referrer',
    'utm_source',
    'country',
    'region_hint',
    'device',
    'duration_ms',
  ];
  const escape = (v: unknown) => {
    const s = String(v ?? '');
    return s.includes(',') || s.includes('"') || s.includes('\n')
      ? `"${s.replace(/"/g, '""')}"`
      : s;
  };
  const rows = events.map((e) =>
    [
      e.ts,
      e.name,
      e.sessionId,
      e.path,
      e.referrer,
      e.utmSource || '',
      e.country,
      e.regionHint,
      e.device,
      e.durationMs ?? '',
    ]
      .map(escape)
      .join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}
