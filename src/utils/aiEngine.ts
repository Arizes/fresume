import { AiProviderConfig, ResumeDocument, SectionType } from '../types/resume';
import { analyzeJobMatch } from './jobMatcher';

export const STORAGE_AI_CONFIG_KEY = 'fresume_ai_provider_v1';

export interface RewriteProposal {
  id: string;
  target: 'summary' | 'bullet';
  sectionType?: SectionType;
  entryId?: string;
  entryTitle: string;
  bulletIndex?: number;
  original: string;
  rewritten: string;
  rationale: string;
  source: 'ai' | 'local';
}

export const DEFAULT_AI_CONFIG: AiProviderConfig = {
  provider: 'local',
  apiKey: '',
  model: 'claude-sonnet-5-5',
  baseUrl: 'http://localhost:11434',
};

export function loadAiConfig(): AiProviderConfig {
  try {
    const raw = localStorage.getItem(STORAGE_AI_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.provider) {
        return { ...DEFAULT_AI_CONFIG, ...parsed };
      }
    }
  } catch {
    // ignore
  }
  return DEFAULT_AI_CONFIG;
}

export function saveAiConfig(cfg: AiProviderConfig) {
  try {
    localStorage.setItem(STORAGE_AI_CONFIG_KEY, JSON.stringify(cfg));
  } catch {
    // ignore
  }
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

const WEAK_REWRITE_RULES: Array<[RegExp, string]> = [
  [/^responsible for\s+/i, 'Spearheaded '],
  [/^helped\s+(?:to\s+)?/i, 'Partnered to deliver '],
  [/^worked on\s+/i, 'Engineered '],
  [/^assisted\s+(?:with|in)\s+/i, 'Delivered '],
  [/^managed\s+/i, 'Directed '],
  [/^handled\s+/i, 'Executed '],
  [/^did\s+/i, 'Executed '],
  [/^made\s+/i, 'Built '],
];

/**
 * Deterministic local resume tailor/rewriter — runs 100% offline with zero API keys,
 * preserving truthful experience while aligning language to the target Job Description.
 */
function buildLocalRewriteProposals(
  doc: ResumeDocument,
  jobDescription: string
): RewriteProposal[] {
  const proposals: RewriteProposal[] = [];
  const match = jobDescription.trim().length >= 25 ? analyzeJobMatch(doc, jobDescription) : null;
  const targetRole = match?.detectedJobTitle || doc.targetJobTitle || doc.header.title;
  const matchedKeywords = match?.matchedSkills.slice(0, 4) || [];
  const partialKeywords = match?.partialSkills.slice(0, 2) || [];

  // 1. Summary tailor proposal
  const currentSummary = stripHtml(doc.header.summary);
  if (currentSummary) {
    const focusSkills = [...matchedKeywords, ...partialKeywords].slice(0, 4);
    const skillClause =
      focusSkills.length > 0
        ? ` Specialized in ${focusSkills.join(', ')} with a focus on measurable business impact.`
        : ' Proven track record of translating complex requirements into measurable outcomes.';
    const rewrittenSummary =
      targetRole && !currentSummary.toLowerCase().includes(targetRole.toLowerCase())
        ? `${targetRole} — ${currentSummary.replace(/\.$/, '')}.${skillClause}`
        : `${currentSummary.replace(/\.$/, '')}.${skillClause}`;

    if (rewrittenSummary !== currentSummary) {
      proposals.push({
        id: 'rewrite-summary',
        target: 'summary',
        entryTitle: 'Professional Summary',
        original: currentSummary,
        rewritten: rewrittenSummary,
        rationale: targetRole
          ? `Aligns your summary positioning with "${targetRole}" and highlights matched JD skills without inventing credentials.`
          : 'Sharpens impact positioning and keyword density for ATS screening.',
        source: 'local',
      });
    }
  }

  // 2. Experience & Project bullet rewrites
  const targetSections: SectionType[] = ['experience', 'projects', 'freelance'];
  let keywordCursor = 0;

  for (const sec of targetSections) {
    for (const entry of doc.sections[sec] || []) {
      (entry.bullets || []).forEach((rawBullet, bIdx) => {
        const plain = stripHtml(rawBullet);
        if (!plain || plain.length < 15) return;

        let improved = plain;
        const reasons: string[] = [];

        for (const [re, replacement] of WEAK_REWRITE_RULES) {
          if (re.test(improved)) {
            improved = improved.replace(re, replacement);
            reasons.push('Upgraded passive starter to active leadership verb');
            break;
          }
        }

        // Capitalize first letter cleanly
        improved = improved.charAt(0).toUpperCase() + improved.slice(1);

        // Weave a genuinely matched JD keyword if relevant and not already present
        if (matchedKeywords.length > 0 && keywordCursor < matchedKeywords.length) {
          const kw = matchedKeywords[keywordCursor];
          if (!improved.toLowerCase().includes(kw.toLowerCase())) {
            improved = `${improved.replace(/\.$/, '')}, leveraging ${kw} best practices.`;
            reasons.push(`Reinforced matched JD keyword "${kw}"`);
            keywordCursor++;
          }
        }

        // Add quantification prompt if no number exists
        const hasMetric = /\d+%|\$\d+|\d+\+|\d+x|\d+\s*(k|m|ms|users|clients|engineers|days|hours)/i.test(
          improved
        );
        if (!hasMetric) {
          improved = `${improved.replace(/\.$/, '')}, driving [X]% measurable improvement.`;
          reasons.push('Added [X]% metric placeholder for recruiter impact');
        }

        if (improved !== plain) {
          proposals.push({
            id: `rewrite-${sec}-${entry.id}-${bIdx}`,
            target: 'bullet',
            sectionType: sec,
            entryId: entry.id,
            entryTitle: entry.title || 'Experience Entry',
            bulletIndex: bIdx,
            original: plain,
            rewritten: improved,
            rationale: reasons.join(' · ') || 'Sharpened phrasing for ATS readability.',
            source: 'local',
          });
        }
      });
    }
  }

  return proposals.slice(0, 10);
}

export interface LlmChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface LlmChatRequest {
  system: string;
  messages: LlmChatMessage[];
  jsonMode?: boolean;
  maxTokens?: number;
  temperature?: number;
  signal?: AbortSignal;
}

export async function callLlmChat(config: AiProviderConfig, req: LlmChatRequest): Promise<string> {
  const maxTokens = req.maxTokens ?? 2000;
  const temperature = req.temperature ?? 0.35;

  if (config.provider === 'anthropic') {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': config.apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: config.model || 'claude-sonnet-5-5',
        max_tokens: maxTokens,
        system: req.system,
        messages: req.messages.map((m) => ({ role: m.role, content: m.content })),
      }),
    });
    if (!res.ok) throw new Error(`Anthropic API error (${res.status})`);
    const data = await res.json();
    // Current Claude models can put a thinking block before the text.
    return (data.content || [])
      .filter((block: { type: string }) => block.type === 'text')
      .map((block: { text: string }) => block.text)
      .join('');
  }

  if (config.provider === 'openai') {
    const body: Record<string, unknown> = {
      model: config.model || 'gpt-4o-mini',
      messages: [
        { role: 'system', content: req.system },
        ...req.messages.map((m) => ({ role: m.role, content: m.content })),
      ],
      temperature,
      max_tokens: maxTokens,
    };
    if (req.jsonMode) {
      body.response_format = { type: 'json_object' };
    }
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`OpenAI API error (${res.status})`);
    const data = await res.json();
    return data.choices?.[0]?.message?.content || '';
  }

  if (config.provider === 'gemini') {
    const model = config.model || 'gemini-2.5-flash';
    const contents = req.messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));
    const generationConfig: Record<string, unknown> = {
      temperature,
      maxOutputTokens: maxTokens,
    };
    if (req.jsonMode) {
      generationConfig.responseMimeType = 'application/json';
    }
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(config.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: req.system }] },
          contents,
          generationConfig,
        }),
      }
    );
    if (!res.ok) throw new Error(`Gemini API error (${res.status})`);
    const data = await res.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
  }

  if (config.provider === 'ollama') {
    const base = (config.baseUrl || 'http://localhost:11434').replace(/\/$/, '');
    const res = await fetch(`${base}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: config.model || 'llama3.2',
        messages: [
          { role: 'system', content: req.system },
          ...req.messages.map((m) => ({ role: m.role, content: m.content })),
        ],
        format: req.jsonMode ? 'json' : undefined,
        stream: false,
      }),
    });
    if (!res.ok) throw new Error(`Ollama API error (${res.status})`);
    const data = await res.json();
    return data.message?.content || data.response || '';
  }

  throw new Error('No external AI provider configured');
}

async function callByokLlm(config: AiProviderConfig, prompt: string): Promise<string> {
  return callLlmChat(config, {
    system: 'You are a certified professional resume writer. Follow instructions precisely.',
    messages: [{ role: 'user', content: prompt }],
    maxTokens: 1800,
    temperature: 0.35,
  });
}

/**
 * Generates tailored full-resume rewrite proposals (Summary + Bullets)
 * using either the user's configured BYOK AI provider (Claude, OpenAI, Gemini, Ollama)
 * or Fresumey's built-in zero-credit local engine.
 */
export async function generateResumeRewrites(
  doc: ResumeDocument,
  jobDescription: string,
  aiConfig: AiProviderConfig
): Promise<{ proposals: RewriteProposal[]; usedProvider: string; fallbackNote?: string }> {
  const canUseRemote =
    aiConfig.provider === 'ollama' ||
    (aiConfig.provider !== 'local' && Boolean(aiConfig.apiKey.trim()));

  if (!canUseRemote) {
    return {
      proposals: buildLocalRewriteProposals(doc, jobDescription),
      usedProvider: 'Local Engine (Offline · Unlimited)',
    };
  }

  // Build compact structured input for the LLM
  const items: Array<{
    id: string;
    target: 'summary' | 'bullet';
    sectionType?: SectionType;
    entryId?: string;
    entryTitle: string;
    bulletIndex?: number;
    original: string;
  }> = [];

  if (doc.header.summary) {
    items.push({
      id: 'summary',
      target: 'summary',
      entryTitle: 'Professional Summary',
      original: stripHtml(doc.header.summary),
    });
  }

  for (const sec of ['experience', 'projects'] as SectionType[]) {
    for (const entry of doc.sections[sec] || []) {
      (entry.bullets || []).forEach((b, idx) => {
        const plain = stripHtml(b);
        if (plain) {
          items.push({
            id: `${sec}:${entry.id}:${idx}`,
            target: 'bullet',
            sectionType: sec,
            entryId: entry.id,
            entryTitle: entry.title || 'Experience',
            bulletIndex: idx,
            original: plain,
          });
        }
      });
    }
  }

  const boundedItems = items.slice(0, 8);
  const prompt = `You are a certified professional resume writer. Rewrite the following resume summary and bullet points to better align with the target job description.
CRITICAL RULES:
- NEVER invent companies, degrees, metrics, or skills not supported by the original text.
- Preserve real numbers; tighten phrasing, use crisp action verbs, and mirror honest ATS keywords from the job description.
- Return ONLY a valid JSON array of objects with keys: "id", "rewritten", "rationale".

TARGET JOB DESCRIPTION:
${jobDescription.slice(0, 2200) || '(General ATS & recruiter clarity polish)'}

ITEMS TO REWRITE:
${JSON.stringify(
  boundedItems.map((i) => ({ id: i.id, title: i.entryTitle, text: i.original })),
  null,
  2
)}`;

  try {
    const raw = await callByokLlm(aiConfig, prompt);
    const jsonMatch = raw.match(/\[[\s\S]*\]/);
    if (!jsonMatch) throw new Error('Model response did not contain a JSON array');
    const parsed = JSON.parse(jsonMatch[0]) as Array<{
      id: string;
      rewritten: string;
      rationale?: string;
    }>;

    const proposals: RewriteProposal[] = [];
    for (const row of parsed) {
      const src = boundedItems.find((i) => i.id === row.id);
      if (src && row.rewritten && row.rewritten.trim() !== src.original.trim()) {
        proposals.push({
          ...src,
          rewritten: row.rewritten.trim(),
          rationale: row.rationale?.trim() || `Tailored via ${aiConfig.provider}`,
          source: 'ai',
        });
      }
    }

    if (proposals.length === 0) {
      return {
        proposals: buildLocalRewriteProposals(doc, jobDescription),
        usedProvider: 'Local Engine (Fallback)',
        fallbackNote: 'Model returned no changes; showing local suggestions instead.',
      };
    }

    return {
      proposals,
      usedProvider: `${aiConfig.provider.toUpperCase()} (${aiConfig.model || 'default'})`,
    };
  } catch (err) {
    return {
      proposals: buildLocalRewriteProposals(doc, jobDescription),
      usedProvider: 'Local Engine (Fallback)',
      fallbackNote: `${err instanceof Error ? err.message : 'API call failed'} — fell back cleanly to local engine.`,
    };
  }
}
