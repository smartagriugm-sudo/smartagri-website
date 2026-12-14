import type { Lang } from './i18n'

// Data errors in agrosphere, said in words a partner in the field can act on. The
// raw database or network message stays available as detail for lab admins.

export type DataErrorKind = 'network' | 'session' | 'setup' | 'other'

const NETWORK = /failed to fetch|networkerror|network request failed|load failed|fetch failed|timeout|timed out|aborted|ERR_|503|502|504/i
const SESSION = /jwt|expired|not authenticated|permission denied|42501|401|403/i
const SETUP = /agro_my_apps|edge_|does not exist|could not find the function|schema cache|not installed|not configured/i

export function dataErrorKind(raw: string): DataErrorKind {
  if (NETWORK.test(raw)) return 'network'
  if (SETUP.test(raw)) return 'setup'
  if (SESSION.test(raw)) return 'session'
  return 'other'
}

const TEXT: Record<DataErrorKind, Record<Lang, string>> = {
  network: {
    en: 'The connection to the server dropped. Check your internet, then try again.',
    id: 'Koneksi ke server terputus. Periksa internet Anda, lalu coba lagi.',
  },
  session: {
    en: 'Your sign-in may have expired. Try again; if it keeps failing, sign out and sign in again.',
    id: 'Sesi login Anda mungkin sudah habis. Coba lagi; kalau tetap gagal, keluar lalu masuk kembali.',
  },
  setup: {
    en: 'This part of agrosphere is not set up on the server yet. Let a smartagri lab admin know.',
    id: 'Bagian agrosphere ini belum disiapkan di server. Beri tahu admin lab smartagri.',
  },
  other: {
    en: 'The data could not be loaded right now. Try again in a moment.',
    id: 'Data tidak dapat dimuat saat ini. Coba lagi sebentar lagi.',
  },
}

/** What to tell the person about a failed read. */
export function dataErrorText(raw: string, lang: Lang): string {
  return TEXT[dataErrorKind(raw)][lang]
}
