import { defineEventHandler, getRequestHeader, readBody } from 'h3'
import { authorizeAi } from '../../../src/lib/ai/auth-guard'
import { getAIConfig, jsonResponse } from '../../../src/lib/ai/ollama'
import { LIMITS, parseTranslation, translationPrompt, type NewsText } from '../../../src/lib/news'

// POST /api/news/translate { from, title, excerpt, body }: a first translation of a
// news draft by the on-prem model, for the author to check. Lab members only.
export default defineEventHandler(async (event) => {
  if (!(await authorizeAi(getRequestHeader(event, 'authorization'))).ok) return jsonResponse({ error: 'not_member' }, 401)
  const input = (await readBody(event).catch(() => null)) as (Partial<NewsText> & { from?: unknown }) | null
  const from = input?.from === 'id' || input?.from === 'en' ? input.from : null
  const { title, excerpt, body } = input ?? {}
  if (
    !from || typeof title !== 'string' || typeof excerpt !== 'string' || typeof body !== 'string' ||
    !title.trim() || !body.trim() ||
    title.length > LIMITS.title || excerpt.length > LIMITS.excerpt || body.length > LIMITS.body
  ) {
    return jsonResponse({ error: 'bad_request' }, 400)
  }

  const cfg = getAIConfig()
  const { prompt, images } = translationPrompt({ title, excerpt, body }, from)
  try {
    const res = await fetch(`${cfg.baseURL}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.apiKey}` },
      body: JSON.stringify({ model: cfg.model, messages: [{ role: 'user', content: prompt }], stream: false, max_tokens: 8000 }),
      signal: AbortSignal.timeout(cfg.timeoutMs),
    })
    if (!res.ok) return jsonResponse({ error: 'ai_offline' }, 503)
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] }
    const text = parseTranslation(data.choices?.[0]?.message?.content ?? '', images)
    return text ? jsonResponse(text, 200) : jsonResponse({ error: 'ai_unclear' }, 502)
  } catch {
    return jsonResponse({ error: 'ai_offline' }, 503)
  }
})
