import { useEffect, useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { AlertCircle, Check, KeyRound, Loader2 } from 'lucide-react'
import { supabase } from '../lib/auth/supabase'
import { safeRedirect } from '../lib/auth/redirects'
import { AGROSPHERE_HOME } from '../lib/agrosphere'
import { DEFAULT_SIGNED_IN_PATH } from '../lib/features'
import AuthShell, { AUTH_BUTTON, AuthInput } from '../components/AuthShell'
import { headLang, readLang, useLang, useT } from '../lib/i18n'
import { authErrorText } from '../components/auth/authErrors'

export const Route = createFileRoute('/reset-password')({
  validateSearch: (search: Record<string, unknown>) => ({ redirect: safeRedirect(search.redirect) }),
  component: ResetPasswordPage,
  head: ({ matches }) => ({
    meta: [
      { title: headLang(matches) === 'id' ? 'Kata sandi baru | smartagri' : 'New password | smartagri' },
      { name: 'robots', content: 'noindex, nofollow' },
    ],
  }),
})

// Where the reset email leads. Supabase puts a one-time recovery session in the
// link; this page waits for it, clears it from the address bar, and lets the
// person set a new password. Without a recovery link the form is not offered,
// so an open session on a shared computer cannot be used to change a password.

type State = { kind: 'checking' } | { kind: 'ready' } | { kind: 'failed'; reason: string } | { kind: 'done' }

const MIN_LENGTH = 8

function cameFromRecoveryLink(): boolean {
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  const query = new URLSearchParams(window.location.search)
  return hash.get('type') === 'recovery' || query.has('code')
}

function ResetPasswordPage() {
  const { redirect } = Route.useSearch()
  const brand = redirect?.startsWith(AGROSPHERE_HOME) ? 'agrosphere' : 'smartagri'
  const target = redirect ?? (brand === 'agrosphere' ? AGROSPHERE_HOME : DEFAULT_SIGNED_IN_PATH)
  const t = useT()
  const lang = useLang()
  const [state, setState] = useState<State>({ kind: 'checking' })
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const lang = readLang()
    const fail = (en: string, id: string) => setState({ kind: 'failed', reason: lang === 'id' ? id : en })
    if (!supabase) {
      fail('Sign-in is not configured on this environment.', 'Fitur masuk belum dikonfigurasi di lingkungan ini.')
      return
    }
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''))
    const query = new URLSearchParams(window.location.search)
    const urlError = hash.get('error_code') ?? query.get('error_code')
    const fromLink = cameFromRecoveryLink()
    // Tokens must not stay in the address bar, history or a shared screenshot.
    const clean = () =>
      window.history.replaceState(null, '', `/reset-password${redirect ? `?redirect=${encodeURIComponent(redirect)}` : ''}`)

    if (urlError || !fromLink) {
      clean()
      fail(
        'This reset link has expired, has already been used, or is incomplete. Request a new one.',
        'Tautan reset ini sudah kedaluwarsa, sudah pernah dipakai, atau tidak lengkap. Minta tautan baru.',
      )
      return
    }

    let active = true
    const ready = () => {
      if (!active) return
      clean()
      setState({ kind: 'ready' })
    }
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' || (session && event === 'SIGNED_IN')) ready()
    })
    void (async () => {
      const code = query.get('code')
      if (code) {
        const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code)
        if (exchangeError && active) {
          clean()
          setState({ kind: 'failed', reason: authErrorText(exchangeError.message, lang) })
          return
        }
      }
      const { data } = await supabase.auth.getSession()
      if (data.session) ready()
    })()
    const timer = window.setTimeout(() => {
      if (!active) return
      setState((s) =>
        s.kind === 'checking'
          ? {
              kind: 'failed',
              reason:
                lang === 'id'
                  ? 'Kami tidak dapat membaca tautan reset ini. Minta tautan baru.'
                  : 'We could not read this reset link. Request a new one.',
            }
          : s,
      )
    }, 6000)
    return () => {
      active = false
      window.clearTimeout(timer)
      sub.subscription.unsubscribe()
    }
  }, [redirect])

  useEffect(() => {
    if (state.kind !== 'done') return
    const timer = window.setTimeout(() => window.location.assign(target), 2500)
    return () => window.clearTimeout(timer)
  }, [state.kind, target])

  const save = async () => {
    if (!supabase) return
    if (password.length < MIN_LENGTH) {
      setError(t({ en: `Use at least ${MIN_LENGTH} characters.`, id: `Gunakan minimal ${MIN_LENGTH} karakter.` }))
      return
    }
    if (password !== confirm) {
      setError(t({ en: 'The two passwords do not match.', id: 'Kedua kata sandi tidak sama.' }))
      return
    }
    setSaving(true)
    setError(null)
    const { error: updateError } = await supabase.auth.updateUser({ password })
    setSaving(false)
    if (updateError) {
      setError(authErrorText(updateError.message, lang))
      return
    }
    setState({ kind: 'done' })
  }

  const forgot = (
    <Link to="/forgot-password" search={{ redirect }} className={`mt-1 ${AUTH_BUTTON}`}>
      {t({ en: 'Request a new link', id: 'Minta tautan baru' })}
    </Link>
  )

  return (
    <AuthShell
      brand={brand}
      title={t({ en: 'Set a new', id: 'Buat kata sandi' })}
      accentWord={t({ en: 'password', id: 'baru' })}
      subtitle={t({
        en: 'Choose a password you have not used here before.',
        id: 'Pilih kata sandi yang belum pernah Anda pakai di sini.',
      })}
    >
      {state.kind === 'checking' && (
        <p className="flex items-center gap-3 text-sm text-neutral-500" role="status">
          <Loader2 className="h-5 w-5 animate-spin text-[#0B6477]" />
          {t({ en: 'Checking your reset link...', id: 'Memeriksa tautan reset Anda...' })}
        </p>
      )}

      {state.kind === 'failed' && (
        <div className="flex flex-col gap-5">
          <p
            className="flex items-start gap-3 rounded-2xl border border-[#F59E0B]/25 bg-[#F59E0B]/[0.07] p-4 text-sm leading-relaxed text-[#8A5300]"
            role="alert"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {state.reason}
          </p>
          {forgot}
        </div>
      )}

      {state.kind === 'done' && (
        <div className="flex items-center gap-4 rounded-2xl border border-[#14919B]/20 bg-[#45DFB1]/10 p-4" role="status">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#45DFB1] text-[#0B2A22]">
            <Check className="h-5 w-5" strokeWidth={3} />
          </span>
          <p className="text-sm text-neutral-700">
            <span className="font-medium text-neutral-900">{t({ en: 'Password changed.', id: 'Kata sandi diganti.' })}</span>{' '}
            {t({ en: 'Taking you back in.', id: 'Anda akan dialihkan.' })}
          </p>
        </div>
      )}

      {state.kind === 'ready' && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void save()
          }}
          className="flex flex-col gap-4"
        >
          <AuthInput
            icon={KeyRound}
            label={t({ en: 'New password', id: 'Kata sandi baru' })}
            type="password"
            required
            minLength={MIN_LENGTH}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={t({ en: `At least ${MIN_LENGTH} characters`, id: `Minimal ${MIN_LENGTH} karakter` })}
          />
          <AuthInput
            icon={KeyRound}
            label={t({ en: 'Type it again', id: 'Ketik ulang' })}
            type="password"
            required
            minLength={MIN_LENGTH}
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
          {error && (
            <p className="text-sm text-[#B91C1C]" role="alert">
              {error}
            </p>
          )}
          <button type="submit" disabled={saving} className={`mt-1 ${AUTH_BUTTON}`}>
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t({ en: 'Saving...', id: 'Menyimpan...' })}
              </>
            ) : (
              t({ en: 'Save new password', id: 'Simpan kata sandi baru' })
            )}
          </button>
        </form>
      )}
    </AuthShell>
  )
}
