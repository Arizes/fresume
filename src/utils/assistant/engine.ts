import { AssistantTurn, ChatMessage, InterviewPhase } from '../../types/assistant';
import { AiProviderConfig, ResumeDocument } from '../../types/resume';
import { runLlmAssistantTurn } from './llmBrain';
import { runLocalAssistantTurn } from './localBrain';

export async function runAssistantTurn(
  doc: ResumeDocument,
  history: ChatMessage[],
  userMessage: string,
  currentPhase: InterviewPhase,
  aiConfig: AiProviderConfig
): Promise<AssistantTurn> {
  const canUseRemote =
    aiConfig.provider === 'ollama' ||
    (aiConfig.provider !== 'local' && Boolean(aiConfig.apiKey.trim()));

  if (!canUseRemote) {
    return runLocalAssistantTurn(doc, userMessage, currentPhase);
  }

  try {
    return await runLlmAssistantTurn(doc, history, userMessage, aiConfig);
  } catch (err) {
    const localResult = runLocalAssistantTurn(doc, userMessage, currentPhase);
    return {
      ...localResult,
      providerLabel: 'Local Assistant (Fallback)',
      fallbackNote: `${err instanceof Error ? err.message : 'Remote AI call failed'} — switched cleanly to local assistant.`,
    };
  }
}
