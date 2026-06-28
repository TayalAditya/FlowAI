/**
 * AI client — Gemini (primary) with an OpenAI-compatible fallback (futureppo.top).
 *
 * Design goals:
 *  - Gemini first: official Google free tier, far more reliable than the
 *    third-party Llama proxy that was getting rate-limit banned.
 *  - Fallback chain: if Gemini fails (quota/network), try the Llama proxy models.
 *  - NEVER throw to the UI as an uncaught rejection. Agents catch
 *    AIUnavailableError and render a friendly fallback.
 *  - Per-request timeout so a hung endpoint can't block forever.
 *
 * Exports getModel() / getModelText() with the interface all agents expect:
 *   const result = await model.generateContent(prompt);
 *   const text = result.response.text();
 */

import OpenAI from 'openai';

// Support multiple Gemini keys for quota rotation (comma-separated in env)
const geminiKeys = (process.env.NEXT_PUBLIC_GEMINI_API_KEY ?? process.env.NEXT_PUBLIC_AI_KEY ?? '')
  .split(',')
  .map((k) => k.trim())
  .filter(Boolean);
let geminiKeyIndex = 0;
const geminiKey = geminiKeys[0] ?? '';

const fallbackKey = process.env.NEXT_PUBLIC_FALLBACK_KEY ?? process.env.NEXT_PUBLIC_AI_KEY ?? '';
const fallbackBase = (process.env.NEXT_PUBLIC_FALLBACK_URL ?? process.env.NEXT_PUBLIC_AI_URL ?? 'https://api.bluesminds.com') + '/v1';

const fallbackClient = new OpenAI({ apiKey: fallbackKey, baseURL: fallbackBase, dangerouslyAllowBrowser: true });

const REQUEST_TIMEOUT_MS = 30_000;

// Gemini models to try in order (free tier).
const GEMINI_MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash'];

// OpenAI-compatible fallback models (Bluesminds — cheapest first).
const FALLBACK_MODELS = [
  'gpt-4o-mini',
  'glm-4.6',
  'gpt-3.5-turbo-0613',
];

// ── Rate limiter (15 RPM = Gemini free tier limit) ──────────────
const RPM_LIMIT = 14; // stay 1 under the actual 15 to be safe
const requestTimestamps: number[] = [];

function waitForRateSlot(): Promise<void> {
  const now = Date.now();
  // purge timestamps older than 60s
  while (requestTimestamps.length && requestTimestamps[0] < now - 60_000) {
    requestTimestamps.shift();
  }
  if (requestTimestamps.length < RPM_LIMIT) {
    requestTimestamps.push(now);
    return Promise.resolve();
  }
  const waitMs = requestTimestamps[0] + 60_000 - now + 100;
  return new Promise((resolve) =>
    setTimeout(() => {
      requestTimestamps.shift();
      requestTimestamps.push(Date.now());
      resolve();
    }, waitMs),
  );
}

// ── Response cache (5 min TTL, keyed on prompt hash) ────────────
const CACHE_TTL_MS = 5 * 60 * 1000;
const responseCache = new Map<string, { text: string; ts: number }>();

function cacheKey(prompt: string, jsonMode: boolean): string {
  let h = jsonMode ? 0x1234 : 0x5678;
  for (let i = 0; i < prompt.length; i++) {
    h = ((h << 5) - h + prompt.charCodeAt(i)) | 0;
  }
  return h.toString(36);
}

function getCached(key: string): string | null {
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > CACHE_TTL_MS) {
    responseCache.delete(key);
    return null;
  }
  return entry.text;
}

function setCache(key: string, text: string) {
  responseCache.set(key, { text, ts: Date.now() });
  // evict oldest if cache gets large
  if (responseCache.size > 100) {
    const first = responseCache.keys().next().value;
    if (first !== undefined) responseCache.delete(first);
  }
}

// ── Fallback rate limiter (strict 4 RPM to avoid bans) ──────────
const FALLBACK_RPM = 4;
const fallbackTimestamps: number[] = [];

function waitForFallbackSlot(): Promise<void> {
  const now = Date.now();
  while (fallbackTimestamps.length && fallbackTimestamps[0] < now - 60_000) {
    fallbackTimestamps.shift();
  }
  if (fallbackTimestamps.length < FALLBACK_RPM) {
    fallbackTimestamps.push(now);
    return Promise.resolve();
  }
  const waitMs = fallbackTimestamps[0] + 60_000 - now + 200;
  return new Promise((resolve) =>
    setTimeout(() => {
      fallbackTimestamps.shift();
      fallbackTimestamps.push(Date.now());
      resolve();
    }, waitMs),
  );
}

// ── In-flight deduplicator ──────────────────────────────────────
const inflight = new Map<string, Promise<string>>();

/** Thrown when the whole chain is unavailable. Agents catch this and render a fallback. */
export class AIUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AIUnavailableError';
  }
}

const RETRYABLE = new Set([401, 403, 429, 500, 502, 503, 504]);

/** Calls the Gemini REST API directly. Returns text, or throws with a .status. */
async function callGemini(model: string, prompt: string, temperature: number, jsonMode: boolean, apiKey?: string): Promise<string> {
  const key = apiKey ?? geminiKey;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature,
            ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
          },
        }),
      },
    );
    if (!res.ok) {
      const err = new Error(`Gemini ${model} HTTP ${res.status}`) as Error & { status: number };
      err.status = res.status;
      throw err;
    }
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? '';
    return text;
  } finally {
    clearTimeout(timer);
  }
}

function wrapModel(temperature: number, maxTokens: number, jsonMode: boolean) {
  return {
    async generateContent(prompt: string) {
      const ck = cacheKey(prompt, jsonMode);

      // 0) Return cached response if available
      const cached = getCached(ck);
      if (cached) {
        console.log('[AI] cache hit — saved an API call');
        return { response: { text: () => cached } };
      }

      // 0b) Deduplicate — if the exact same prompt is already in-flight, reuse it
      const pending = inflight.get(ck);
      if (pending) {
        console.log('[AI] dedup — reusing in-flight request');
        const text = await pending;
        return { response: { text: () => text } };
      }

      const doRequest = async (): Promise<string> => {
        let lastErr: unknown;

        // 1) Gemini first — rotate keys, rate-limit before each call
        if (geminiKeys.length) {
          for (const model of GEMINI_MODELS) {
            for (let ki = 0; ki < geminiKeys.length; ki++) {
              const keyIdx = (geminiKeyIndex + ki) % geminiKeys.length;
              try {
                await waitForRateSlot();
                const content = await callGemini(model, prompt, temperature, jsonMode, geminiKeys[keyIdx]);
                if (content.trim()) {
                  geminiKeyIndex = keyIdx; // stick with the working key
                  setCache(ck, content);
                  return content;
                }
                lastErr = new Error(`Gemini ${model} returned empty content`);
              } catch (err: unknown) {
                const status = (err as { status?: number })?.status;
                lastErr = err;
                console.warn(`[AI] Gemini ${model} key#${keyIdx} failed (${status ?? 'network/timeout'}), trying next...`);
                if (status === 429) {
                  // rotate to next key on rate limit
                  geminiKeyIndex = (keyIdx + 1) % geminiKeys.length;
                  continue;
                }
              }
            }
          }
        }

        // 2) OpenAI-compatible fallback (Bluesminds — strict 4 RPM)
        if (fallbackKey) {
          for (const model of FALLBACK_MODELS) {
            try {
              await waitForFallbackSlot();
              const completion = await fallbackClient.chat.completions.create(
                {
                  model,
                  temperature,
                  max_tokens: maxTokens,
                  messages: [{ role: 'user', content: prompt }],
                  ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
                },
                { timeout: REQUEST_TIMEOUT_MS },
              );
              const content = completion.choices[0]?.message?.content ?? '';
              if (content.trim()) {
                setCache(ck, content);
                return content;
              }
              lastErr = new Error(`${model} returned empty content`);
            } catch (err: unknown) {
              const status = (err as { status?: number })?.status;
              lastErr = err;
              if (status === undefined || RETRYABLE.has(status)) {
                console.warn(`[AI] fallback ${model} failed (${status ?? 'network/timeout'}), trying next...`);
                continue;
              }
              break;
            }
          }
        }

        const status = (lastErr as { status?: number } | undefined)?.status;
        const msg =
          status === 403 || status === 401 || status === 429
            ? 'AI is rate-limited or unauthorized right now. Please try again shortly.'
            : 'All AI models are currently unavailable. Please try again in a moment.';
        throw new AIUnavailableError(msg);
      };

      const promise = doRequest().finally(() => inflight.delete(ck));
      inflight.set(ck, promise);
      const text = await promise;
      return { response: { text: () => text } };
    },
  };
}

/**
 * Parse a model's text response as JSON, tolerating the common ways LLMs
 * wrap JSON: ```json fences, leading prose, trailing commentary. Throws a
 * clear AIUnavailableError (caught by the UI) only if nothing parseable exists.
 */
export function parseModelJSON<T>(raw: string): T {
  if (!raw || !raw.trim()) {
    throw new AIUnavailableError('AI returned an empty response. Please try again.');
  }
  // 1) Strip markdown code fences (```json ... ``` or ``` ... ```)
  let s = raw.trim();
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) s = fence[1].trim();

  // 2) Direct parse
  try {
    return JSON.parse(s) as T;
  } catch {
    // 3) Last resort: grab the outermost {...} or [...] block
    const start = s.search(/[{[]/);
    const end = Math.max(s.lastIndexOf('}'), s.lastIndexOf(']'));
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(s.slice(start, end + 1)) as T;
      } catch {
        /* fall through */
      }
    }
    throw new AIUnavailableError('AI returned an unexpected format. Please try again.');
  }
}

/** JSON-mode — decomposer, scheduler, monitor, brain dump */
export function getModel() {
  return wrapModel(0.7, 2048, true);
}

/** Plain-text — morning-planner, reminder */
export function getModelText() {
  return wrapModel(0.8, 1024, false);
}

export default fallbackClient;
