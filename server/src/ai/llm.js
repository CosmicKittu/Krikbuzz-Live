import { config } from '../config.js';

const MAX_CONCURRENT_REQUESTS = 4;
let inFlight = 0;
const waitQueue = [];

let testClientOverride = null;

/**
 * Inject a fake LLM handler in unit/contract tests so tests never hit the network.
 * Pass `null` to clear the override.
 * @param {((opts: { systemPrompt: string, userPrompt: string, timeoutMs: number, maxTokens: number, temperature: number }) => Promise<string | null>) | null} fn
 */
export function setLlmClientForTest(fn) {
  testClientOverride = fn;
}

export function isLlmConfigured() {
  if (testClientOverride) return true;
  if (config.nodeEnv === 'test') return false;
  return Boolean(config.llmApiKey);
}

async function acquireSlot(deadlineMs) {
  if (inFlight < MAX_CONCURRENT_REQUESTS) {
    inFlight += 1;
    return true;
  }
  const remaining = deadlineMs - Date.now();
  if (remaining <= 0) return false;

  return new Promise((resolve) => {
    const entry = { resolve, timer: null };
    entry.timer = setTimeout(() => {
      const idx = waitQueue.indexOf(entry);
      if (idx !== -1) waitQueue.splice(idx, 1);
      resolve(false);
    }, remaining);
    waitQueue.push(entry);
  });
}

function releaseSlot() {
  const next = waitQueue.shift();
  if (next) {
    clearTimeout(next.timer);
    next.resolve(true);
    return;
  }
  inFlight = Math.max(0, inFlight - 1);
}

async function callProviderOnce({ systemPrompt, userPrompt, timeoutMs, maxTokens, temperature }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const url = `${config.llmBaseUrl}/chat/completions`;
    const res = await fetch(url, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.llmApiKey}`,
      },
      body: JSON.stringify({
        model: config.llmModel,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature,
        top_p: 0.9,
        max_tokens: maxTokens,
        stream: false,
        chat_template_kwargs: { enable_thinking: false },
      }),
    });

    if (!res.ok) {
      const retryable = res.status === 429 || res.status >= 500;
      const err = new Error(`LLM HTTP ${res.status}`);
      err.retryable = retryable;
      throw err;
    }

    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    return typeof content === 'string' && content.trim().length > 0 ? content.trim() : null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Single LLM gateway owning timeouts, retries, concurrency limits, and logging.
 * Always returns null on failure so callers fall back cleanly.
 */
export async function generateText({
  systemPrompt,
  userPrompt,
  timeoutMs = 2500,
  maxTokens = 256,
  temperature = 0.4,
  retries = 1,
}) {
  if (!isLlmConfigured()) {
    return null;
  }

  const deadlineMs = Date.now() + timeoutMs;
  const acquired = await acquireSlot(deadlineMs);
  if (!acquired) {
    return null;
  }

  try {
    if (testClientOverride) {
      const remaining = Math.max(1, deadlineMs - Date.now());
      const timerPromise = new Promise((resolve) => setTimeout(() => resolve(null), remaining));
      const result = await Promise.race([
        Promise.resolve(
          testClientOverride({
            systemPrompt,
            userPrompt,
            timeoutMs: remaining,
            maxTokens,
            temperature,
          })
        ).catch(() => null),
        timerPromise,
      ]);
      return typeof result === 'string' && result.trim().length > 0 ? result.trim() : null;
    }

    let attempt = 0;
    while (attempt <= retries) {
      const remaining = deadlineMs - Date.now();
      if (remaining <= 100) break;

      try {
        return await callProviderOnce({
          systemPrompt,
          userPrompt,
          timeoutMs: remaining,
          maxTokens,
          temperature,
        });
      } catch (err) {
        attempt += 1;
        if (!err?.retryable || attempt > retries || Date.now() >= deadlineMs - 150) {
          if (config.nodeEnv !== 'test') {
            console.warn(`[llm] request failed (${err?.name || 'Error'}: ${err?.message})`);
          }
          return null;
        }
      }
    }
    return null;
  } finally {
    releaseSlot();
  }
}
