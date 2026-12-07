import { createHmac } from 'node:crypto'
import { defineEventHandler, getRequestHeader } from 'h3'
import { jsonResponse } from '../../../src/lib/ai/ollama'

// POST /api/cctv/ticket: a short-lived pass to the plant factory camera.
// The browser sends its Supabase session; when the account has Plant Factory
// access (agro_can), it gets the gateway's
// address and a ticket "<expiry>.<HMAC>" signed with CCTV_SECRET, which the
// gateway on the bridge PC checks (docs/setup/SETUP-CCTV.md). The camera
// password never leaves the bridge PC.

const TICKET_SECONDS = 300

const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
const anonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY

/**
 * The camera looks into the Plant Factory, so the pass follows Plant Factory access
 * (agro_can, supabase/agrosphere.sql), checked with the user's own token: an admin,
 * or a researcher given Plant Factory. Partners never are, and an approved account
 * without that grant is refused too.
 */
async function mayWatch(authHeader: string | undefined): Promise<boolean> {
  if (!supabaseUrl || !anonKey) return process.env.NODE_ENV !== 'production'
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : ''
  if (!token) return false
  const headers = { apikey: anonKey, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
  try {
    const res = await fetch(`${supabaseUrl}/rest/v1/rpc/agro_can`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ app: 'plant-factory' }),
      signal: AbortSignal.timeout(8000),
    })
    return res.ok && (await res.json()) === true
  } catch {
    return false
  }
}

export default defineEventHandler(async (event) => {
  const base = process.env.CCTV_BASE_URL?.replace(/\/+$/, '')
  const secret = process.env.CCTV_SECRET
  if (!base || !secret) return jsonResponse({ error: 'The camera is not set up on this deployment.' }, 503)
  if (!(await mayWatch(getRequestHeader(event, 'authorization')))) {
    return jsonResponse({ error: 'Only accounts with Plant Factory access can watch the camera.' }, 403)
  }
  const expires = String(Math.floor(Date.now() / 1000) + TICKET_SECONDS)
  const ticket = `${expires}.${createHmac('sha256', secret).update(expires).digest('hex')}`
  return jsonResponse({ base, ticket, expiresAt: Number(expires) * 1000 }, 200)
})
