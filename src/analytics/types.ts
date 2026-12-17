export type AnalyticsEventName =
  | 'page_view'
  | 'resume_created'
  | 'resume_imported'
  | 'template_changed'
  | 'export_pdf'
  | 'export_word'
  | 'export_text'
  | 'export_json'
  | 'ai_assistant_message'
  | 'ai_assistant_applied'
  | 'ai_assistant_staged_applied'
  | 'session_heartbeat';

export type DeviceBucket = 'mobile' | 'tablet' | 'desktop';

export interface AnalyticsEventRecord {
  id: string;
  ts: string; // ISO timestamp
  name: AnalyticsEventName;
  sessionId: string;
  visitorHash: string; // Anonymous daily-scoped hash (never PII)
  path: string;
  referrer: string; // Hostname only or 'Direct'
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  country: string; // Country from edge collector or 'Unknown (Local)'
  regionHint: string; // Privacy-safe timezone/locale region hint (e.g. 'America / Chicago')
  device: DeviceBucket;
  durationMs?: number; // Active visible time increment on heartbeat/flush
  meta?: Record<string, string | number>;
}

export interface AnalyticsConfig {
  mode: 'local' | 'remote';
  endpoint: string; // Optional Cloudflare Worker / Edge collector URL
  retentionDays: number;
}

export interface DateRangeOption {
  id: '7d' | '30d' | '90d' | 'all';
  label: string;
  days: number | null;
}

export interface RankedItem {
  label: string;
  count: number;
  percent: number;
}

export interface TimeSeriesPoint {
  date: string; // YYYY-MM-DD
  label: string;
  pageViews: number;
  sessions: number;
  events: number;
}

export interface FunnelStep {
  label: string;
  sessions: number;
  percent: number;
}

export interface AnalyticsSummary {
  totalPageViews: number;
  uniqueVisitors: number;
  totalSessions: number;
  avgSessionDurationSec: number;
  totalExports: number;
  exportConversionRate: number;
  aiInteractions: number;
  timeSeries: TimeSeriesPoint[];
  trafficSources: RankedItem[];
  locations: RankedItem[];
  devices: RankedItem[];
  topTemplates: RankedItem[];
  exportFormats: RankedItem[];
  funnel: FunnelStep[];
  recentEvents: AnalyticsEventRecord[];
}
