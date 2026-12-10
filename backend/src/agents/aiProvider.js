import { env } from '../config/env.js';

/**
 * Determines which AI provider is active based on configuration and available API keys.
 */
export function getActiveAIProvider() {
  if (env.aiProvider === 'deterministic') return 'deterministic';
  if (env.aiProvider === 'gemini' && env.geminiApiKey) return 'gemini';
  if (env.aiProvider === 'openai' && env.openaiApiKey) return 'openai';
  if (env.aiProvider === 'auto') {
    if (env.geminiApiKey) return 'gemini';
    if (env.openaiApiKey) return 'openai';
  }
  return 'deterministic';
}

/**
 * Calls Gemini or OpenAI with strict JSON output mode, falling back cleanly
 * to the deterministic decision engine when keys are absent or calls fail.
 */
export async function runStructuredAgentLLM({ systemPrompt, userPayload, fallbackFn }) {
  const provider = getActiveAIProvider();
  if (provider === 'deterministic') {
    const data = await fallbackFn();
    return { mode: 'deterministic', data };
  }

  try {
    if (provider === 'gemini') {
      const modelsToTry = Array.from(new Set([env.geminiModel, 'gemini-flash-lite-latest', 'gemini-flash-latest']));
      let lastErr = null;
      for (const modelName of modelsToTry) {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent`;
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': env.geminiApiKey,
          },
          signal: AbortSignal.timeout(10000),
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: `${systemPrompt}\n\nINPUT_JSON:\n${JSON.stringify(userPayload)}\n\nReturn ONLY valid JSON.`,
                  },
                ],
              },
            ],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: 0.2,
            },
          }),
        });

        if (response.ok) {
          const json = await response.json();
          const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (!text) throw new Error('Empty Gemini response');
          return { mode: 'gemini', data: JSON.parse(text) };
        }
        lastErr = new Error(`Gemini HTTP ${response.status} (${modelName})`);
        if (![429, 503, 404].includes(response.status)) break;
      }
      throw lastErr || new Error('Gemini unavailable');
    }

    if (provider === 'openai') {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.openaiApiKey}`,
        },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({
          model: env.openaiModel,
          response_format: { type: 'json_object' },
          temperature: 0.2,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: JSON.stringify(userPayload) },
          ],
        }),
      });

      if (!response.ok) {
        throw new Error(`OpenAI HTTP ${response.status}`);
      }
      const json = await response.json();
      const text = json?.choices?.[0]?.message?.content;
      if (!text) throw new Error('Empty OpenAI response');
      return { mode: 'openai', data: JSON.parse(text) };
    }
  } catch (err) {
    console.warn(`[AI Provider] ${provider} fallback triggered: ${err.message}`);
  }

  const data = await fallbackFn();
  return { mode: 'deterministic', data };
}
