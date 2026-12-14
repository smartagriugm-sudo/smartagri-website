// Server-only authorization for the AI routes. When Supabase env is set, a
// valid Bearer access token from an active lab member is required; otherwise
// auth is disabled and requests are allowed (graceful degradation until
// Supabase is configured).
//
// We verify the token with direct calls to Supabase's REST API rather than the
// supabase-js SDK: the SDK constructs a Realtime WebSocket client that throws on
// Node < 22, and we only need token verification here.
const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
const anonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY

export const isAuthEnabled = Boolean(url && anonKey)

export type AiCaller = { ok: true; token: string; userId: string | null } | { ok: false }

/**
 * Authorize a request to the AI routes from its Authorization header. A signed-in
 * account is not enough: sign-up is open, so only an active lab member (the same
 * is_lab_member() the database uses: approved and not a partner) may use the
 * on-prem models and the knowledge base.
 */
export async function authorizeAi(authHeader: string | undefined): Promise<AiCaller> {
  if (!url || !anonKey) return { ok: true, token: '', userId: null } // auth disabled until configured
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : ''
  if (!token) return { ok: false }
  const headers = { apikey: anonKey, Authorization: `Bearer ${token}` }
  try {
    const user = await fetch(`${url}/auth/v1/user`, { headers, signal: AbortSignal.timeout(8000) })
    if (!user.ok) return { ok: false }
    const { id } = (await user.json()) as { id?: string }
    const member = await fetch(`${url}/rest/v1/rpc/is_lab_member`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: '{}',
      signal: AbortSignal.timeout(8000),
    })
    if (!member.ok || (await member.json()) !== true) return { ok: false }
    return { ok: true, token, userId: id ?? null }
  } catch {
    return { ok: false }
  }
}

/** True when allowed (an active lab member, or auth disabled). */
export async function isAuthorized(authHeader: string | undefined): Promise<boolean> {
  return (await authorizeAi(authHeader)).ok
}
