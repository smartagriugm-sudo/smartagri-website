import { defineEventHandler, getRequestHeader } from 'h3'
import { jsonResponse } from '../../../src/lib/ai/ollama'
import { accessOf } from '../../../src/lib/pf/access'
import { CCTV_TICKET_SECONDS, signCctvTicket, type CctvScope } from '../../../src/lib/pf/cctv-ticket'

// POST /api/cctv/ticket: a short-lived pass to the plant factory camera.
// The browser sends its Supabase session; when the account has Plant Factory
// access (agro_can), it gets the gateway's
// address and a ticket "<expiry>.<scope>.<HMAC>" signed with CCTV_SECRET, which the
// gateway on the bridge checks (docs/setup/SETUP-CCTV.md). The scope is "ptz" (may
// turn the cameras) for roles that operate production, as useErpAccess says, and
// "view" otherwise; the gateway refuses PTZ from a "view" ticket. The camera
// password never leaves the bridge.

const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
const anonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY

/**
 * The camera looks into the Plant Factory, so the pass follows Plant Factory access
 * (agro_can, supabase/agrosphere.sql), checked with the user's own token: an admin,
 * or a researcher given Plant Factory. Partners never are, and an approved account
 * without that grant is refused too.
 */
async function cameraScope(authHeader: string | undefined): Promise<CctvScope | null> {
  if (!supabaseUrl || !anonKey) return process.env.NODE_ENV !== 'production' ? 'ptz' : null
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : ''
  if (!token) return null
  const headers = { apikey: anonKey, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
  try {
    const res = await fetch(`${supabaseUrl}/rest/v1/rpc/agro_can`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ app: 'plant-factory' }),
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok || (await res.json()) !== true) return null
    return (await mayTurn(headers)) ? 'ptz' : 'view'
  } catch {
    return null
  }
}

/** Whether the account's ERP roles let it operate production, read with its own token. */
async function mayTurn(headers: Record<string, string>): Promise<boolean> {
  const user = await fetch(`${supabaseUrl}/auth/v1/user`, { headers, signal: AbortSignal.timeout(8000) })
  if (!user.ok) return false
  const { id } = (await user.json()) as { id?: string }
  if (!id) return false
  const q = encodeURIComponent(id)
  const [roles, profile] = await Promise.all([
    fetch(`${supabaseUrl}/rest/v1/pf_user_role?profile_id=eq.${q}&select=role`, { headers, signal: AbortSignal.timeout(8000) }),
    fetch(`${supabaseUrl}/rest/v1/profiles?id=eq.${q}&select=is_admin`, { headers, signal: AbortSignal.timeout(8000) }),
  ])
  const roleRows = roles.ok ? ((await roles.json()) as { role: string }[]) : []
  const [me] = profile.ok ? ((await profile.json()) as { is_admin?: boolean }[]) : []
  return accessOf(roleRows.map((r) => r.role), !!me?.is_admin).canOperate
}

export default defineEventHandler(async (event) => {
  const base = process.env.CCTV_BASE_URL?.replace(/\/+$/, '')
  const secret = process.env.CCTV_SECRET
  if (!base || !secret) return jsonResponse({ error: 'The camera is not set up on this deployment.' }, 503)
  const scope = await cameraScope(getRequestHeader(event, 'authorization'))
  if (!scope) return jsonResponse({ error: 'Only accounts with Plant Factory access can watch the camera.' }, 403)
  const expires = Math.floor(Date.now() / 1000) + CCTV_TICKET_SECONDS
  return jsonResponse({ base, ticket: signCctvTicket(secret, scope, expires), expiresAt: expires * 1000, ptz: scope === 'ptz' }, 200)
})
