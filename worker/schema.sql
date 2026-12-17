-- Privacy-respecting Fresume Analytics D1 schema (zero raw IPs, zero PII)
CREATE TABLE IF NOT EXISTS analytics_events (
  id TEXT PRIMARY KEY,
  ts TEXT NOT NULL,
  name TEXT NOT NULL,
  session_id TEXT NOT NULL,
  visitor_hash TEXT NOT NULL,
  path TEXT NOT NULL,
  referrer TEXT NOT NULL,
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  country TEXT NOT NULL,
  device TEXT NOT NULL,
  duration_ms INTEGER,
  meta_json TEXT
);

CREATE INDEX IF NOT EXISTS idx_events_ts ON analytics_events(ts);
CREATE INDEX IF NOT EXISTS idx_events_name ON analytics_events(name);
CREATE INDEX IF NOT EXISTS idx_events_session ON analytics_events(session_id);
