import { appendLocalEvent, loadAnalyticsConfig } from './localStore';
import {
  getAllowlistedUtm,
  getCoarseRegionHint,
  getDeviceBucket,
  getReferrerHost,
  isTrackingPermitted,
  sanitizeMeta,
} from './privacy';
import { AnalyticsEventName, AnalyticsEventRecord } from './types';

const SESSION_KEY = 'fresume_analytics_sid_v1';
const SESSION_LAST_KEY = 'fresume_analytics_slast_v1';
const DAILY_VISITOR_KEY = 'fresume_analytics_dv_v1';
const SESSION_TIMEOUT_MS = 30 * 60 * 1000;

let initialized = false;
let visibleStartedAt = 0;

function randomId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

function getOrCreateSessionId(): string {
  try {
    const now = Date.now();
    const existing = sessionStorage.getItem(SESSION_KEY);
    const last = Number(sessionStorage.getItem(SESSION_LAST_KEY) || '0');
    if (existing && now - last < SESSION_TIMEOUT_MS) {
      sessionStorage.setItem(SESSION_LAST_KEY, String(now));
      return existing;
    }
    const fresh = randomId();
    sessionStorage.setItem(SESSION_KEY, fresh);
    sessionStorage.setItem(SESSION_LAST_KEY, String(now));
    return fresh;
  } catch {
    return randomId();
  }
}

/**
 * Anonymous daily-rotating visitor token (resets every UTC day, never cross-site, never PII).
 */
function getDailyVisitorHash(): string {
  const today = new Date().toISOString().slice(0, 10);
  try {
    const raw = localStorage.getItem(DAILY_VISITOR_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { day: string; token: string };
      if (parsed.day === today && parsed.token) {
        return parsed.token;
      }
    }
    const token = `v_${today}_${randomId().slice(0, 8)}`;
    localStorage.setItem(DAILY_VISITOR_KEY, JSON.stringify({ day: today, token }));
    return token;
  } catch {
    return `v_${today}_ephemeral`;
  }
}

function sendRemoteBeacon(record: AnalyticsEventRecord): void {
  const cfg = loadAnalyticsConfig();
  if (cfg.mode !== 'remote' || !cfg.endpoint.trim()) return;
  const url = `${cfg.endpoint.replace(/\/$/, '')}/api/collect`;
  const payload = JSON.stringify(record);
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([payload], { type: 'application/json' });
      navigator.sendBeacon(url, blob);
    } else {
      void fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true,
      });
    }
  } catch {
    // isolate analytics transport errors from the app
  }
}

export function trackAnalyticsEvent(
  name: AnalyticsEventName,
  meta?: Record<string, string | number>,
  durationMs?: number
): void {
  if (!isTrackingPermitted()) return;

  const utm = getAllowlistedUtm();
  const record: AnalyticsEventRecord = {
    id: randomId(),
    ts: new Date().toISOString(),
    name,
    sessionId: getOrCreateSessionId(),
    visitorHash: getDailyVisitorHash(),
    path: typeof window !== 'undefined' ? window.location.pathname || '/' : '/',
    referrer: getReferrerHost(),
    utmSource: utm.utmSource,
    utmMedium: utm.utmMedium,
    utmCampaign: utm.utmCampaign,
    country: 'Local Browser',
    regionHint: getCoarseRegionHint(),
    device: getDeviceBucket(),
    durationMs: durationMs && durationMs > 0 ? Math.round(durationMs) : undefined,
    meta: sanitizeMeta(meta),
  };

  appendLocalEvent(record);
  sendRemoteBeacon(record);
}

function flushActiveDuration(): void {
  if (visibleStartedAt <= 0) return;
  const elapsed = Math.round(performance.now() - visibleStartedAt);
  visibleStartedAt = 0;
  if (elapsed >= 1000) {
    trackAnalyticsEvent('session_heartbeat', undefined, Math.min(elapsed, 30 * 60 * 1000));
  }
}

/**
 * Idempotent analytics initializer — safe under React StrictMode double-mounts.
 */
export function initAnalytics(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  if (!isTrackingPermitted()) return;

  visibleStartedAt = document.visibilityState === 'visible' ? performance.now() : 0;
  trackAnalyticsEvent('page_view');

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flushActiveDuration();
    } else if (document.visibilityState === 'visible') {
      visibleStartedAt = performance.now();
    }
  });

  window.addEventListener('pagehide', () => {
    flushActiveDuration();
  });
}
