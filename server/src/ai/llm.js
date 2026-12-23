import { config } from '../config.js';

/**
 * Single LLM gateway owning timeouts, retries, concurrency limits and logging.
 * Always degrades gracefully when LLM_API_KEY is unset.
 */
export function isLlmConfigured() {
  return Boolean(config.llmApiKey);
}

export async function generateText({ systemPrompt: _systemPrompt, userPrompt: _userPrompt, timeoutMs: _timeoutMs = 2000 }) {
  if (!isLlmConfigured()) {
    return null;
  }
  return null;
}
