import { TEMPLATES } from '../../data/presets';
import { AssistantTurn, ChatMessage, InterviewPhase } from '../../types/assistant';
import { AiProviderConfig, ResumeDocument } from '../../types/resume';
import { callLlmChat, LlmChatMessage } from '../aiEngine';
import { serializeDocForLlm, validateOps } from './protocol';

const VALID_PHASES = new Set<InterviewPhase>([
  'welcome',
  'basics',
  'target',
  'experience',
  'education',
  'skills',
  'projects',
  'summary',
  'template',
  'refine',
]);

function buildSystemPrompt(doc: ResumeDocument): string {
  const templateList = TEMPLATES.map((t) => `${t.id} (${t.name}, ${t.category})`).join(', ');
  return `You are Fresume's embedded AI Resume Assistant. You interview candidates conversationally about their experience, skills, education, and career goals, ask 1-2 crisp follow-up questions, and apply targeted structured updates to their live resume.

CRITICAL RULES:
1. NEVER invent companies, degrees, metrics, or skills the user did not mention.
2. Address existing entries by their "id" when editing them. Never wipe unrelated fields.
3. Return ONLY a valid JSON object matching this exact schema (no markdown fences outside JSON):
{
  "reply": "Friendly, concise conversational response (2-4 sentences max).",
  "ops": [
    // Zero or more operations from:
    // { "op": "setHeader", "fields": { "fullName"?, "title"?, "summary"?, "email"?, "phone"?, "location"?, "linkedin"?, "github"?, "website"? } }
    // { "op": "upsertEntry", "section": "experience"|"education"|"projects"|"achievements"|"certificates"|"volunteer", "id"?: "existing-id", "match"?: { "title"?, "subtitle"? }, "fields": { "title"?, "subtitle"?, "location"?, "startDate"?, "endDate"?, "description"? }, "bullets"?: ["..."] }
    // { "op": "setBullets", "section": "experience", "id": "existing-id", "bullets": ["..."] }
    // { "op": "addBullets", "section": "experience", "id": "existing-id", "bullets": ["..."] }
    // { "op": "editBullet", "section": "experience", "id": "existing-id", "index": 0, "text": "..." }
    // { "op": "removeEntry", "section": "experience", "id": "existing-id" }
    // { "op": "setSkills", "section": "skills", "items": [{ "title": "React", "level": 4 }], "mode": "merge"|"replace" }
    // { "op": "setTarget", "targetJobTitle"?: "...", "targetCompany"?: "..." }
    // { "op": "setTemplate", "templateId": "...", "reason": "..." }
  ],
  "followUps": ["At most 2 concise follow-up questions"],
  "chips": ["At most 4 short quick-reply button labels"],
  "phase": "basics"|"target"|"experience"|"education"|"skills"|"projects"|"summary"|"template"|"refine",
  "confidence": "high"|"low"
}

AVAILABLE TEMPLATES: ${templateList}

CURRENT RESUME SNAPSHOT:
${serializeDocForLlm(doc)}`;
}

function extractJsonObject(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // try substring extraction
  }
  const match = trimmed.match(/\{[\s\S]*\}/);
  if (!match) throw new Error('Model did not return a JSON object');
  const parsed = JSON.parse(match[0]);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Parsed response was not a JSON object');
  }
  return parsed as Record<string, unknown>;
}

function parseAssistantTurn(
  raw: string,
  config: AiProviderConfig
): AssistantTurn {
  const obj = extractJsonObject(raw);
  const reply =
    typeof obj.reply === 'string' && obj.reply.trim()
      ? obj.reply.trim()
      : 'I updated your resume based on what you shared.';
  const ops = validateOps(obj.ops);
  const followUps = Array.isArray(obj.followUps)
    ? obj.followUps.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 2)
    : [];
  const chips = Array.isArray(obj.chips)
    ? obj.chips.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 4)
    : [];
  const phase: InterviewPhase =
    typeof obj.phase === 'string' && VALID_PHASES.has(obj.phase as InterviewPhase)
      ? (obj.phase as InterviewPhase)
      : 'refine';
  const confidence = obj.confidence === 'low' ? 'low' : 'high';

  return {
    reply,
    ops,
    followUps,
    chips,
    phase,
    confidence,
    source: 'ai',
    providerLabel: `${config.provider.toUpperCase()} (${config.model || 'default'})`,
  };
}

export async function runLlmAssistantTurn(
  doc: ResumeDocument,
  history: ChatMessage[],
  userMessage: string,
  config: AiProviderConfig
): Promise<AssistantTurn> {
  const system = buildSystemPrompt(doc);
  const recentMessages: LlmChatMessage[] = history
    .slice(-8)
    .map((m) => ({ role: m.role, content: m.content }));
  recentMessages.push({ role: 'user', content: userMessage });

  const raw = await callLlmChat(config, {
    system,
    messages: recentMessages,
    jsonMode: true,
    maxTokens: 1800,
    temperature: 0.35,
  });

  try {
    return parseAssistantTurn(raw, config);
  } catch {
    // One targeted retry asking the model to repair JSON
    const retryRaw = await callLlmChat(config, {
      system,
      messages: [
        ...recentMessages,
        { role: 'assistant', content: raw.slice(0, 1200) },
        {
          role: 'user',
          content:
            'Your previous response was not valid JSON matching the schema. Return ONLY the valid JSON object now.',
        },
      ],
      jsonMode: true,
      maxTokens: 1800,
      temperature: 0.2,
    });
    return parseAssistantTurn(retryRaw, config);
  }
}
