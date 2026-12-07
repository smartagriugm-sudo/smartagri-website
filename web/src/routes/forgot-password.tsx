import { useState } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { AtSign, Check, Loader2 } from 'lucide-react'
import { isAuthConfigured, supabase } from '../lib/auth/supabase'
import { resetRedirectUrl, safeRedirect } from '../lib/auth/redirects'
import { AGROSPHERE_HOME } from '../lib/agrosphere'
import AuthShell, { AUTH_BUTTON, AuthInput } from '../components/AuthShell'
import { headLang, useLang, useT } from '../lib/i18n'
import { authErrorText } from '../components/auth/authErrors'

export const Route = createFileRoute('/forgot-password')({
  validateSearch: (search: Record<string, unknown>) => ({ redirect: safeRedirect(search.redirect) }),
  component: ForgotPasswordPage,
  head: ({ matches }) => ({
    meta: [
      { title: headLang(matches) === 'id' ? 'Lupa kata sandi | smartagri' : 'Forgot password | smartagri' },
      { name: 'robots', content: 'noindex, nofollow' },
    ],
  }),
})

// Asks Supabase to email a reset link. The link opens /reset-password, where the
// person picks a new password. The page says the same thing whether or not the
// address has an account, so it cannot be used to find out who is registered.
function ForgotPasswordPage() {
  const { redirect } = Route.useSearch()
  const brand = redirect?.startsWith(AGROSPHERE_HOME) ? 'agrosphere' : 'smartagri'
  const signIn = brand === 'agrosphere' ? '/agrosphere/sign-in' : '/sign-in'
  const t = useT()
  const lang = useLang()
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const submit = async () => {
    if (!supabase) return
    setSubmitting(true)
    setError(null)
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: resetRedirectUrl(redirect),
    })
    setSubmitting(false)
    // Rate limits and bad addresses are worth showing; "no such user" is never returned.
    if (resetError) {
      setError(authErrorText(resetError.message, lang))
      return
    }
    setSent(true)
  }

  return (
    <AuthShell
      brand={brand}
      title={t({ en: 'Forgot your', id: 'Lupa kata' })}
      accentWord={t({ en: 'password?', id: 'sandi?' })}
      subtitle={t({
        en: 'Enter the email you signed up with and we will send a link to set a new password.',
        id: 'Masukkan email yang Anda pakai saat mendaftar, kami kirimkan tautan untuk membuat kata sandi baru.',
      })}
      footer={
        <p>
          {t({ en: 'Remembered it?', id: 'Sudah ingat?' })}{' '}
          <Link to={signIn} search={{ redirect }} className="font-medium text-[#0B6477] hover:underline">
            {t({ en: 'Sign in', id: 'Masuk' })}
          </Link>
        </p>
      }
    >
      {!isAuthConfigured ? (
        <p className="rounded-xl bg-[#F3F7F6] px-4 py-3 text-sm text-neutral-500">
          {t({
            en: 'Sign-in is not configured yet. Please contact the smartagri team.',
            id: 'Fitur masuk belum dikonfigurasi. Silakan hubungi tim smartagri.',
          })}
        </p>
      ) : sent ? (
        <div className="flex items-start gap-4 rounded-2xl border border-[#14919B]/20 bg-[#45DFB1]/10 p-4" role="status">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#45DFB1] text-[#0B2A22]">
            <Check className="h-5 w-5" strokeWidth={3} />
          </span>
          <div className="min-w-0 text-sm leading-relaxed text-neutral-700">
            <p className="font-medium text-neutral-900">{t({ en: 'Check your inbox', id: 'Periksa kotak masuk Anda' })}</p>
            <p className="mt-1">
              {t({
                en: `If ${email.trim()} has an account, a reset link is on its way. It works once and expires after an hour. Look in spam if it does not arrive in a few minutes.`,
                id: `Jika ${email.trim()} punya akun, tautan reset sedang dikirim. Tautan hanya berlaku sekali dan kedaluwarsa dalam satu jam. Periksa folder spam jika belum masuk dalam beberapa menit.`,
              })}
            </p>
          </div>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void submit()
          }}
          className="flex flex-col gap-4"
        >
          <AuthInput
            icon={AtSign}
            label="Email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={
              brand === 'agrosphere'
                ? t({ en: 'you@company.com', id: 'anda@perusahaan.com' })
                : t({ en: 'you@ugm.ac.id', id: 'anda@ugm.ac.id' })
            }
          />
          {error && (
            <p className="text-sm text-[#B91C1C]" role="alert">
              {error}
            </p>
          )}
          <button type="submit" disabled={submitting} className={`mt-1 ${AUTH_BUTTON}`}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {t({ en: 'Sending...', id: 'Mengirim...' })}
              </>
            ) : (
              t({ en: 'Send reset link', id: 'Kirim tautan reset' })
            )}
          </button>
        </form>
      )}
    </AuthShell>
  )
}
