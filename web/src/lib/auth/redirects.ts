// Where Supabase sends people back after they click the link in an auth email.
// Always the site the person is using (production, a preview or localhost), so
// a confirmation never lands on a dead localhost address. Each origin must be
// in Supabase's Redirect URLs list (docs/setup/SETUP-AUTH.md).
export function confirmRedirectUrl(redirect?: string): string {
  const base = `${window.location.origin}/auth/confirm`
  return redirect ? `${base}?redirect=${encodeURIComponent(redirect)}` : base
}

// Where the password reset email leads: the page that sets the new password.
export function resetRedirectUrl(redirect?: string): string {
  const base = `${window.location.origin}/reset-password`
  return redirect ? `${base}?redirect=${encodeURIComponent(redirect)}` : base
}

// A `redirect` search param is only kept when it is a path on this site, so a
// crafted link cannot send someone elsewhere after they sign in. Browsers read a
// backslash as a slash and drop tabs and newlines, so "/\evil.example" and
// "/<tab>/evil.example" would become "//evil.example": both are refused.
export function safeRedirect(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//')) return undefined
  // A backslash (92), a control character or DEL (127) is never part of a path here.
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i)
    if (code < 32 || code === 92 || code === 127) return undefined
  }
  return value
}
