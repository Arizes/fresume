/**
 * Optional Cloudflare Worker + D1 collector for Fresume Analytics (free tier).
 * - Honors Sec-GPC: 1 and DNT: 1 headers server-side.
 * - Uses request.cf.country for coarse country detection without storing raw IPs.
 * - Protects /api/admin/* via Cloudflare Access or Bearer token.
 */

interface Env {
  DB: D1Database;
  ALLOWED_ORIGIN?: string;
  ADMIN_TOKEN?: string;
}

const ALLOWED_EVENTS = new Set([
  'page_view',
  'resume_created',
  'resume_imported',
  'template_changed',
  'export_pdf',
  'export_word',
  'export_text',
  'export_json',
  'ai_assistant_message',
  'ai_assistant_applied',
  'ai_assistant_staged_applied',
  'session_heartbeat',
]);

function corsHeaders(origin: string) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const origin = env.ALLOWED_ORIGIN || '*';
    const headers = corsHeaders(origin);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers });
    }

    if (url.pathname === '/api/collect' && request.method === 'POST') {
      // Honor GPC & DNT server-side
      if (request.headers.get('Sec-GPC') === '1' || request.headers.get('DNT') === '1') {
        return new Response(null, { status: 204, headers });
      }

      const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
      if (!body || typeof body.name !== 'string' || !ALLOWED_EVENTS.has(body.name)) {
        return new Response('Invalid event', { status: 400, headers });
      }

      const cf = (request as Request & { cf?: { country?: string } }).cf;
      const country = cf?.country || 'Unknown';

      await env.DB.prepare(
        `INSERT OR IGNORE INTO analytics_events
         (id, ts, name, session_id, visitor_hash, path, referrer, utm_source, utm_medium, utm_campaign, country, device, duration_ms, meta_json)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)`
      )
        .bind(
          String(body.id || crypto.randomUUID()).slice(0, 64),
          String(body.ts || new Date().toISOString()).slice(0, 40),
          body.name,
          String(body.sessionId || '').slice(0, 64),
          String(body.visitorHash || '').slice(0, 64),
          String(body.path || '/').slice(0, 120),
          String(body.referrer || 'Direct').slice(0, 120),
          body.utmSource ? String(body.utmSource).slice(0, 48) : null,
          body.utmMedium ? String(body.utmMedium).slice(0, 48) : null,
          body.utmCampaign ? String(body.utmCampaign).slice(0, 48) : null,
          country,
          String(body.device || 'desktop').slice(0, 16),
          typeof body.durationMs === 'number' ? Math.min(body.durationMs, 1800000) : null,
          body.meta ? JSON.stringify(body.meta).slice(0, 500) : null
        )
        .run();

      return new Response(null, { status: 204, headers });
    }

    if (url.pathname === '/api/admin/events' && request.method === 'GET') {
      const auth = request.headers.get('Authorization') || '';
      if (!env.ADMIN_TOKEN || auth !== `Bearer ${env.ADMIN_TOKEN}`) {
        return new Response('Unauthorized', { status: 401, headers });
      }
      const { results } = await env.DB.prepare(
        `SELECT * FROM analytics_events ORDER BY ts DESC LIMIT 5000`
      ).all();
      return Response.json(results, { headers });
    }

    return new Response('Not found', { status: 404, headers });
  },
};
