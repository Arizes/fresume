import { DeviceBucket } from './types';

const STORAGE_OPTOUT_KEY = 'fresume_analytics_optout_v1';

export function isGlobalPrivacySignalEnabled(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (nav.globalPrivacyControl === true) return true;
  if (nav.doNotTrack === '1' || (window as Window & { doNotTrack?: string }).doNotTrack === '1') {
    return true;
  }
  return false;
}

export function isUserOptedOut(): boolean {
  try {
    return localStorage.getItem(STORAGE_OPTOUT_KEY) === '1';
  } catch {
    return false;
  }
}

export function setUserOptOut(optOut: boolean): void {
  try {
    if (optOut) localStorage.setItem(STORAGE_OPTOUT_KEY, '1');
    else localStorage.removeItem(STORAGE_OPTOUT_KEY);
  } catch {
    // ignore
  }
}

export function isTrackingPermitted(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.location.hash.startsWith('#/admin') || window.location.pathname.startsWith('/admin')) {
    return false;
  }
  if (isGlobalPrivacySignalEnabled()) return false;
  if (isUserOptedOut()) return false;
  return true;
}

export function getDeviceBucket(): DeviceBucket {
  if (typeof window === 'undefined') return 'desktop';
  const w = window.innerWidth;
  if (w < 768) return 'mobile';
  if (w < 1024) return 'tablet';
  return 'desktop';
}

export function getReferrerHost(): string {
  if (typeof document === 'undefined' || !document.referrer) return 'Direct';
  try {
    const url = new URL(document.referrer);
    if (url.hostname === window.location.hostname) return 'Internal';
    return url.hostname.replace(/^www\./i, '') || 'Direct';
  } catch {
    return 'Direct';
  }
}

export function getAllowlistedUtm(): {
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
} {
  if (typeof window === 'undefined') return {};
  try {
    const params = new URLSearchParams(window.location.search);
    const clean = (v: string | null) =>
      v ? v.replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 48) || undefined : undefined;
    return {
      utmSource: clean(params.get('utm_source')),
      utmMedium: clean(params.get('utm_medium')),
      utmCampaign: clean(params.get('utm_campaign')),
    };
  } catch {
    return {};
  }
}

/**
 * Coarse locale/timezone region hint for local-only mode.
 * Clearly labeled as approximate locale hint, never exact geolocation.
 */
export function getCoarseRegionHint(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && tz.includes('/')) {
      return tz.replace(/_/g, ' ');
    }
    if (typeof navigator !== 'undefined' && navigator.language) {
      return `Locale: ${navigator.language}`;
    }
  } catch {
    // ignore
  }
  return 'Unknown';
}

const ALLOWED_META_KEYS = new Set([
  'templateId',
  'source',
  'provider',
  'changes',
  'format',
  'docType',
  'tool',
]);

export function sanitizeMeta(
  raw?: Record<string, string | number>
): Record<string, string | number> | undefined {
  if (!raw) return undefined;
  const clean: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (!ALLOWED_META_KEYS.has(k)) continue;
    if (typeof v === 'number' && Number.isFinite(v)) {
      clean[k] = v;
    } else if (typeof v === 'string') {
      clean[k] = v.slice(0, 64);
    }
  }
  return Object.keys(clean).length > 0 ? clean : undefined;
}
