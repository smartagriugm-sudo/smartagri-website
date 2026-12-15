import { useEffect, useState } from 'react'
import { safeRedirect } from '../lib/auth/redirects'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { ArrowLeft, ArrowRight, Ban, Check, Clock, Loader2, LogOut, RefreshCw, Sprout } from 'lucide-react'
import { useAuth } from '../lib/auth/auth'
import {
  LAB_ROLES,
  getAccountProfile,
  isStudentRole,
  labRoleLabel,
  listSupervisors,
  onboardingError,
  saveOnboarding,
} from '../lib/account'
import type { AccountProfile, LabRole, OnboardingFields } from '../lib/account'
import { DEFAULT_SIGNED_IN_PATH } from '../lib/features'
import { AGROSPHERE_SIGNUP, AGROSPHERE_SIGN_IN } from '../lib/agrosphere'
import { isAgrosphereHost, isAgrospherePath } from '../lib/agrosphere-host'
import { accent, body, display } from '../lib/fonts'
import { headLang, useLang, useT } from '../lib/i18n'
import SiteHeader from '../components/SiteHeader'
import AgroHeader from '../components/agrosphere/AgroHeader'
import AuthGate from '../components/AuthGate'

export const Route = createFileRoute('/welcome')({
  validateSearch: (search: Record<string, unknown>) => ({
    redirect: safeRedirect(search.redirect),
  }),
  component: WelcomePage,
  head: ({ matches }) => {
    const l = headLang(matches)
    return {
      meta: [
        { title: l === 'id' ? 'Selamat datang | smartagri' : 'Welcome | smartagri' },
        { name: 'robots', content: 'noindex, nofollow' },
        {
          name: 'description',
          content: l === 'id' ? 'Siapkan akun lab smartagri Anda.' : 'Set up your smartagri lab account.',
        },
      ],
    }
  },
})

// First stop after signing in: a short onboarding (who you are, and for
// students their cohort, NIM, topic and supervisor), then a waiting room until
// a lab admin approves the account (supabase/accounts.sql).
//
// An account that came through agrosphere (signed up there, is on its host, or is
// on its way to one of its dashboards) sees the page as agrosphere's: its header,
// its name in the title, wording for partners rather than students, and signing
// out returns to agrosphere's sign-in instead of the smartagri landing page.

const inputClass =
  'w-full rounded-xl border border-[#0B6477]/20 bg-white px-3 py-2.5 text-[15px] text-neutral-800 outline-none transition-colors placeholder:text-neutral-400 focus:border-[#0B6477]'

const EMPTY: OnboardingFields = {
  full_name: '',
  preferred_name: '',
  lab_role: '' as LabRole,
  cohort: null,
  staff_id: '',
  research_topic: '',
  supervisor_id: null,
}

/** Whether this visit belongs to agrosphere rather than the smartagri lab tools. */
function useAgroWelcome(): boolean {
  const { user } = useAuth()
  const { redirect } = Route.useSearch()
  const onHost = typeof window !== 'undefined' && isAgrosphereHost(window.location.hostname)
  return onHost || user?.user_metadata?.signup_via === AGROSPHERE_SIGNUP || (!!redirect && isAgrospherePath(redirect.split('?')[0]))
}

function WelcomePage() {
  return (
    <AuthGate allowPending>
      <WelcomeFrame />
    </AuthGate>
  )
}

function WelcomeFrame() {
  const agro = useAgroWelcome()
  const lang = useLang()
  useEffect(() => {
    if (agro) document.title = lang === 'id' ? 'Selamat datang | agrosphere' : 'Welcome | agrosphere'
  }, [agro, lang])
  return agro ? (
    <main className="agro-focus flex min-h-[100dvh] flex-col bg-[#EEF3F1]" style={body}>
      <AgroHeader />
      <section className="flex flex-1 items-start justify-center px-4 pb-16 pt-6 sm:items-center sm:px-6 sm:pt-0">
        <WelcomeContent agro />
      </section>
    </main>
  ) : (
    <main>
      <SiteHeader />
      <section className="flex min-h-[calc(100vh-76px)] items-center justify-center bg-[#F3F7F6] px-4 py-12 sm:px-6 sm:py-16">
        <WelcomeContent agro={false} />
      </section>
    </main>
  )
}

function WelcomeContent({ agro }: { agro: boolean }) {
  const t = useT()
  const { redirect } = Route.useSearch()
  const { user, account, refreshAccount, signOut } = useAuth()
  const target = redirect ?? DEFAULT_SIGNED_IN_PATH
  const [profile, setProfile] = useState<AccountProfile | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    let active = true
    void getAccountProfile().then(({ profile: p }) => {
      if (!active) return
      setProfile(p)
      setLoaded(true)
    })
    return () => {
      active = false
    }
  }, [])

  const ready = account?.onboarded && account.status === 'active'
  useEffect(() => {
    if (ready && !editing) window.location.assign(target)
  }, [ready, editing, target])

  if (!loaded || !account || !user || (ready && !editing)) {
    return <Loader2 className="h-6 w-6 animate-spin text-[#0B6477]" />
  }

  const leave = () => void signOut().then(() => window.location.assign(agro ? AGROSPHERE_SIGN_IN : '/'))

  if (account.status === 'rejected' || account.status === 'suspended') {
    const rejected = account.status === 'rejected'
    return (
      <Panel
        icon={<Ban className="h-6 w-6 text-[#45DFB1]" />}
        title={rejected ? t({ en: 'Registration', id: 'Pendaftaran' }) : t({ en: 'Account', id: 'Akun' })}
        accentWord={rejected ? t({ en: 'not approved', id: 'tidak disetujui' }) : t({ en: 'deactivated', id: 'dinonaktifkan' })}
      >
        <p className="text-center text-[15px] leading-relaxed text-neutral-600" style={body}>
          {rejected
            ? t({
                en: 'A lab admin did not approve this account. If you think this is a mistake, contact the smartagri team.',
                id: 'Admin lab tidak menyetujui akun ini. Jika menurut Anda ini keliru, silakan hubungi tim smartagri.',
              })
            : t({
                en: 'This account is no longer active. Your earlier work stays in place; contact a lab admin to reactivate it.',
                id: 'Akun ini sudah tidak aktif. Pekerjaan Anda sebelumnya tetap tersimpan; hubungi admin lab untuk mengaktifkannya kembali.',
              })}
        </p>
        <div className="mt-6 flex justify-center">
          <SecondaryButton onClick={leave} icon={<LogOut className="h-4 w-4" />}>
            {t({ en: 'Sign out', id: 'Keluar' })}
          </SecondaryButton>
        </div>
      </Panel>
    )
  }

  if (!account.onboarded || editing) {
    return (
      <OnboardingForm
        userId={user.id}
        initial={profile}
        suggestPartner={user.user_metadata?.signup_via === AGROSPHERE_SIGNUP}
        agro={agro}
        canCancel={account.onboarded}
        onCancel={() => setEditing(false)}
        onSaved={async (saved) => {
          setProfile((p) => ({ ...(p as AccountProfile), ...saved }))
          await refreshAccount()
          setEditing(false)
        }}
      />
    )
  }

  return <Waiting agro={agro} profile={profile} onEdit={() => setEditing(true)} onRefresh={refreshAccount} onSignOut={leave} />
}

function Panel({ icon, title, accentWord, subtitle, children }: { icon: ReactNode; title: string; accentWord: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="w-full max-w-[560px] rounded-3xl border border-[#0B6477]/10 bg-white p-6 shadow-sm sm:p-8">
      <div className="mb-6 flex flex-col items-center gap-3 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0B6477]">{icon}</div>
        <h1 className="text-2xl font-semibold tracking-[-0.025em] text-neutral-900" style={display}>
          {title} <span style={accent}>{accentWord}</span>
        </h1>
        {subtitle && (
          <p className="text-sm text-neutral-500" style={body}>
            {subtitle}
          </p>
        )}
      </div>
      {children}
    </div>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-neutral-700" style={body}>
        {label}
      </span>
      {children}
      {hint && (
        <span className="text-xs text-neutral-500" style={body}>
          {hint}
        </span>
      )}
    </label>
  )
}

function PrimaryButton({ children, busy, ...rest }: { children: ReactNode; busy?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...rest}
      disabled={busy || rest.disabled}
      className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#45DFB1] px-5 py-3 text-[15px] font-medium text-[#0B2A22] transition-colors hover:bg-[#80ED99] disabled:cursor-not-allowed disabled:opacity-60"
      style={body}
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
      {children}
    </button>
  )
}

function SecondaryButton({ children, onClick, icon }: { children: ReactNode; onClick: () => void; icon?: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#0B6477]/15 bg-white px-4 py-2.5 text-sm font-medium text-[#0B6477] transition-colors hover:bg-[#F3F7F6]"
      style={body}
    >
      {icon}
      {children}
    </button>
  )
}

function OnboardingForm({
  userId,
  initial,
  suggestPartner = false,
  agro = false,
  canCancel,
  onCancel,
  onSaved,
}: {
  userId: string
  initial: AccountProfile | null
  /** Signed up on agrosphere: start with the Partner role picked. */
  suggestPartner?: boolean
  agro?: boolean
  canCancel: boolean
  onCancel: () => void
  onSaved: (saved: OnboardingFields) => Promise<void>
}) {
  const lang = useLang()
  const t = useT()
  const [f, setF] = useState<OnboardingFields>(() => ({
    ...EMPTY,
    full_name: initial?.full_name ?? '',
    preferred_name: initial?.preferred_name ?? '',
    lab_role: (initial?.lab_role || (suggestPartner ? 'mitra' : '')) as LabRole,
    cohort: initial?.cohort ?? null,
    staff_id: initial?.staff_id ?? '',
    research_topic: initial?.research_topic ?? '',
    supervisor_id: initial?.supervisor_id ?? null,
  }))
  const [step, setStep] = useState(1)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [supervisors, setSupervisors] = useState<{ id: string; full_name: string; lab_role: string }[]>([])
  const student = isStudentRole(f.lab_role)
  const steps = student ? 2 : 1
  const year = new Date().getFullYear()

  useEffect(() => {
    void listSupervisors().then(setSupervisors)
  }, [])

  const set = <K extends keyof OnboardingFields>(k: K, v: OnboardingFields[K]) => setF((x) => ({ ...x, [k]: v }))

  const submit = async () => {
    // Step 1 checks only the identity part; the full check runs on the last step.
    const problem = onboardingError(step === 1 && student ? { ...f, cohort: year, staff_id: '-', research_topic: '-' } : f, year, lang)
    if (problem) {
      setError(problem)
      return
    }
    setError(null)
    if (step < steps) {
      setStep(step + 1)
      return
    }
    const fields: OnboardingFields = student
      ? { ...f, full_name: f.full_name.trim(), preferred_name: f.preferred_name.trim(), staff_id: f.staff_id.trim(), research_topic: f.research_topic.trim() }
      : { ...f, full_name: f.full_name.trim(), preferred_name: f.preferred_name.trim(), cohort: null, supervisor_id: null }
    setSaving(true)
    const { error: saveError } = await saveOnboarding(userId, fields)
    if (saveError) {
      setSaving(false)
      setError(saveError)
      return
    }
    await onSaved(fields)
  }

  return (
    <Panel
      icon={<Sprout className="h-6 w-6 text-[#45DFB1]" />}
      title={t({ en: 'Welcome to', id: 'Selamat datang di' })}
      accentWord={agro ? 'agrosphere' : 'smartagri'}
      subtitle={
        steps > 1
          ? t({
              en: `Step ${step} of ${steps} · tell the lab who you are`,
              id: `Langkah ${step} dari ${steps} · perkenalkan diri Anda kepada lab`,
            })
          : agro
            ? t({ en: 'Tell the smartagri team who you are', id: 'Perkenalkan diri Anda kepada tim smartagri' })
            : t({ en: 'Tell the lab who you are', id: 'Perkenalkan diri Anda kepada lab' })
      }
    >
      {steps > 1 && (
        <div className="mb-6 grid grid-cols-2 gap-2" aria-hidden="true">
          {[1, 2].map((n) => (
            <span key={n} className={`h-1.5 rounded-full ${n <= step ? 'bg-[#14919B]' : 'bg-[#0B6477]/10'}`} />
          ))}
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
        className="flex flex-col gap-4"
      >
        {step === 1 ? (
          <>
            <Field label={t({ en: 'Full name', id: 'Nama lengkap' })}>
              <input
                value={f.full_name}
                onChange={(e) => set('full_name', e.target.value)}
                autoComplete="name"
                placeholder={
                  f.lab_role === 'mitra' || (agro && !f.lab_role)
                    ? t({ en: 'Your full name', id: 'Nama lengkap Anda' })
                    : t({ en: 'As on your student or staff card', id: 'Sesuai kartu mahasiswa atau kartu pegawai' })
                }
                className={inputClass}
                style={body}
              />
            </Field>
            <Field
              label={t({ en: 'Preferred name', id: 'Nama panggilan' })}
              hint={
                agro
                  ? t({
                      en: 'How we greet you on your dashboards. Leave empty to use your full name.',
                      id: 'Sapaan untuk Anda di dashboard. Kosongkan untuk memakai nama lengkap.',
                    })
                  : t({
                      en: 'Shown on Kanban cards and comments. Leave empty to use your full name.',
                      id: 'Ditampilkan di kartu Kanban dan komentar. Kosongkan untuk memakai nama lengkap.',
                    })
              }
            >
              <input
                value={f.preferred_name}
                onChange={(e) => set('preferred_name', e.target.value)}
                placeholder={t({ en: 'e.g. Athala', id: 'mis. Athala' })}
                className={inputClass}
                style={body}
              />
            </Field>
            <fieldset className="flex flex-col gap-1.5">
              <legend className="mb-1.5 text-sm font-medium text-neutral-700" style={body}>
                {t({ en: 'Role in the lab', id: 'Peran di lab' })}
              </legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {LAB_ROLES.map((r) => {
                  const on = f.lab_role === r.value
                  return (
                    <button
                      key={r.value}
                      type="button"
                      onClick={() => set('lab_role', r.value)}
                      aria-pressed={on}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-sm transition-colors ${
                        on ? 'border-[#14919B] bg-[#14919B]/8 text-[#0B6477]' : 'border-[#0B6477]/15 text-neutral-700 hover:bg-[#F3F7F6]'
                      }`}
                      style={body}
                    >
                      {lang === 'id' ? r.labelId : r.label}
                      {on && <Check className="h-4 w-4 shrink-0" />}
                    </button>
                  )
                })}
              </div>
            </fieldset>
          </>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label={t({ en: 'Cohort', id: 'Angkatan' })} hint={t({ en: 'Year you started', id: 'Tahun masuk' })}>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1990}
                  max={year}
                  value={f.cohort ?? ''}
                  onChange={(e) => set('cohort', e.target.value ? Number(e.target.value) : null)}
                  placeholder={String(year)}
                  className={inputClass}
                  style={body}
                />
              </Field>
              <Field
                label={t({ en: 'Student ID (NIM)', id: 'NIM' })}
                hint={t({ en: 'Visible only to you and lab admins', id: 'Hanya terlihat oleh Anda dan admin lab' })}
              >
                <input
                  value={f.staff_id}
                  onChange={(e) => set('staff_id', e.target.value)}
                  placeholder={t({ en: 'e.g. 23/123456/TP/12345', id: 'mis. 23/123456/TP/12345' })}
                  className={inputClass}
                  style={body}
                />
              </Field>
            </div>
            <Field
              label={t({ en: 'Research topic', id: 'Topik riset' })}
              hint={t({
                en: 'A working title is fine; you can change it later',
                id: 'Judul sementara pun tidak apa-apa; Anda dapat mengubahnya nanti',
              })}
            >
              <input
                value={f.research_topic}
                onChange={(e) => set('research_topic', e.target.value)}
                placeholder={t({ en: 'e.g. PPFD monitoring in a plant factory', id: 'mis. Pemantauan PPFD di plant factory' })}
                className={inputClass}
                style={body}
              />
            </Field>
            <Field label={t({ en: 'Supervisor', id: 'Dosen pembimbing' })}>
              <select
                value={f.supervisor_id ?? ''}
                onChange={(e) => set('supervisor_id', e.target.value || null)}
                className={inputClass}
                style={body}
              >
                <option value="">{t({ en: 'Not listed yet', id: 'Belum ada di daftar' })}</option>
                {supervisors.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.full_name} ({labRoleLabel(s.lab_role, lang)})
                  </option>
                ))}
              </select>
            </Field>
          </>
        )}

        {error && (
          <p className="text-sm text-[#B91C1C]" style={body} role="alert">
            {error}
          </p>
        )}

        <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
          {step > 1 ? (
            <SecondaryButton onClick={() => setStep(step - 1)} icon={<ArrowLeft className="h-4 w-4" />}>
              {t({ en: 'Back', id: 'Kembali' })}
            </SecondaryButton>
          ) : canCancel ? (
            <SecondaryButton onClick={onCancel}>{t({ en: 'Cancel', id: 'Batal' })}</SecondaryButton>
          ) : (
            <span />
          )}
          <PrimaryButton type="submit" busy={saving}>
            {step < steps ? (
              <>
                {t({ en: 'Next', id: 'Lanjut' })} <ArrowRight className="h-4 w-4" />
              </>
            ) : (
              t({ en: 'Save and continue', id: 'Simpan dan lanjutkan' })
            )}
          </PrimaryButton>
        </div>
      </form>
    </Panel>
  )
}

function Waiting({
  agro,
  profile,
  onEdit,
  onRefresh,
  onSignOut,
}: {
  agro: boolean
  profile: AccountProfile | null
  onEdit: () => void
  onRefresh: () => Promise<void>
  onSignOut: () => void
}) {
  const lang = useLang()
  const t = useT()
  const [checking, setChecking] = useState(false)
  const [stillPending, setStillPending] = useState(false)
  const rows: [string, string][] = [
    [t({ en: 'Name', id: 'Nama' }), profile?.full_name ?? ''],
    [t({ en: 'Role', id: 'Peran' }), labRoleLabel(profile?.lab_role, lang)],
  ]
  if (isStudentRole(profile?.lab_role)) {
    rows.push(
      [t({ en: 'Cohort', id: 'Angkatan' }), profile?.cohort ? String(profile.cohort) : ''],
      [t({ en: 'Research topic', id: 'Topik riset' }), profile?.research_topic ?? ''],
    )
  }

  return (
    <Panel
      icon={<Clock className="h-6 w-6 text-[#45DFB1]" />}
      title={t({ en: 'Waiting for', id: 'Menunggu' })}
      accentWord={t({ en: 'approval', id: 'persetujuan' })}
      subtitle={
        agro
          ? t({
              en: 'A smartagri lab admin reviews your account and chooses which dashboards and sites to share with you. Once that is done, they appear on your agrosphere page; use Check again to look.',
              id: 'Admin lab smartagri meninjau akun Anda dan memilih dashboard serta lokasi yang dibagikan kepada Anda. Setelah itu, semuanya tampil di halaman agrosphere Anda; tekan Periksa lagi untuk melihat.',
            })
          : t({
              en: 'A lab admin reviews new accounts. You can use Kanban, Inventory and the other tools once it is approved.',
              id: 'Admin lab meninjau setiap akun baru. Anda dapat memakai Kanban, Inventaris, dan fitur lainnya setelah akun disetujui.',
            })
      }
    >
      <dl className="divide-y divide-[#0B6477]/8 rounded-2xl border border-[#0B6477]/10 bg-[#F7FAF9] px-4">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-baseline justify-between gap-4 py-2.5 text-sm" style={body}>
            <dt className="shrink-0 text-neutral-500">{k}</dt>
            <dd className="min-w-0 text-right text-neutral-900 [overflow-wrap:anywhere]">{v || '-'}</dd>
          </div>
        ))}
      </dl>
      {stillPending && (
        <p className="mt-4 text-center text-sm text-neutral-500" style={body} role="status">
          {t({ en: 'Not approved yet. Check again later.', id: 'Belum disetujui. Silakan periksa lagi nanti.' })}
        </p>
      )}
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <PrimaryButton
          type="button"
          busy={checking}
          onClick={() => {
            setChecking(true)
            void onRefresh().then(() => {
              setChecking(false)
              setStillPending(true)
            })
          }}
        >
          {!checking && <RefreshCw className="h-4 w-4" />}
          {t({ en: 'Check again', id: 'Periksa lagi' })}
        </PrimaryButton>
        <SecondaryButton onClick={onEdit}>{t({ en: 'Edit details', id: 'Ubah data' })}</SecondaryButton>
        <SecondaryButton onClick={onSignOut} icon={<LogOut className="h-4 w-4" />}>
          {t({ en: 'Sign out', id: 'Keluar' })}
        </SecondaryButton>
      </div>
      <p className="mt-6 text-center text-sm text-neutral-500" style={body}>
        {t({ en: 'You can also add a photo in', id: 'Anda juga dapat menambahkan foto di' })}{' '}
        <Link to="/account" className="font-medium text-[#0B6477] hover:underline">
          {t({ en: 'Profile & settings', id: 'Profil & pengaturan' })}
        </Link>
        .
      </p>
    </Panel>
  )
}
