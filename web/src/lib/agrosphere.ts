// agrosphere: the hub for every smartagri dashboard (docs/agrosphere/RENCANA-AGROSPHERE.md).
// Who may open what is decided in the database (supabase/agrosphere.sql); this file only
// asks. The pages use the answer to show the right cards and to turn away early, but the
// data stays protected by Row Level Security either way.
import { useEffect, useState } from 'react'
import { supabase } from './auth/supabase'
import { useAuth } from './auth/auth'
import type { Lang } from './i18n-core'

/** Where an agrosphere sign-in lands: the launcher that lists the dashboards an account may open. */
export const AGROSPHERE_HOME = '/agrosphere'

/** agrosphere's own sign-in page; the dashboards send signed-out visitors here. */
export const AGROSPHERE_SIGN_IN = '/agrosphere/sign-in'

/** Put in a new account's metadata when it signs up on agrosphere, so onboarding suggests the Partner role. */
export const AGROSPHERE_SIGNUP = 'agrosphere'

export type AgroApp = 'plant-factory' | 'greenhouse' | 'open-field' | 'indoor'

/**
 * The dashboards made of edge field sites (edge_site.kind). Both open the same
 * field dashboard; agrosphere names and grants each site under its own kind.
 */
export const FIELD_APPS: readonly AgroApp[] = ['greenhouse', 'open-field']

/** One row of agro_my_apps(): a dashboard, and for the greenhouse and the open field one row per site. */
export type AgroEntry = {
  app: AgroApp
  site_id: string | null
  site_code: string | null
  site_name: string | null
}

export const AGRO_APPS: { app: AgroApp; name: string; to: string; blurb: string }[] = [
  {
    app: 'plant-factory',
    name: 'Plant Factory',
    to: '/erp',
    blurb: 'Batches, trays and harvests, stock, sales and the team that runs the plant factory.',
  },
  {
    app: 'greenhouse',
    name: 'Greenhouse',
    to: '/indoor-farming/dashboard/field',
    blurb: 'Climate, nutrient and weather readings measured on site and pushed by its edge computer.',
  },
  {
    app: 'open-field',
    name: 'Open Field',
    to: '/indoor-farming/dashboard/field',
    blurb: 'Weather, soil and irrigation readings from open-field sites, pushed by their edge computer.',
  },
  {
    app: 'indoor',
    name: 'Indoor Farming',
    to: '/indoor-farming/dashboard',
    blurb: 'Rooms, climate, nutrition and sensors of the indoor facility.',
  },
]

// Indonesian names and blurbs for AGRO_APPS, keyed by app; `app` and `to` never change.
const AGRO_APPS_ID: Record<AgroApp, { name: string; blurb: string }> = {
  'plant-factory': {
    name: 'Plant Factory',
    blurb: 'Batch, tray dan panen, stok, penjualan, serta tim yang menjalankan plant factory.',
  },
  greenhouse: {
    name: 'Greenhouse',
    blurb: 'Data iklim, nutrisi dan cuaca yang diukur di lokasi dan dikirim oleh komputer edge-nya.',
  },
  'open-field': {
    name: 'Open Field',
    blurb: 'Data cuaca, tanah dan irigasi dari lokasi lahan terbuka, dikirim oleh komputer edge-nya.',
  },
  indoor: {
    name: 'Indoor Farming',
    blurb: 'Ruang, iklim, nutrisi dan sensor fasilitas indoor.',
  },
}

/** AGRO_APPS in the given language (English is AGRO_APPS itself). */
export function agroAppsFor(lang: Lang): typeof AGRO_APPS {
  return lang === 'id' ? AGRO_APPS.map((a) => ({ ...a, ...AGRO_APPS_ID[a.app] })) : AGRO_APPS
}

export type AgroAccess =
  /** Still asking. */
  | { state: 'loading' }
  /** No Supabase settings (local development): every dashboard is open, as elsewhere on the site. */
  | { state: 'open' }
  | { state: 'ready'; entries: AgroEntry[] }
  /** `notInstalled`: agro_my_apps() is missing, so the page can say so in its own language. */
  | { state: 'error'; message: string; notInstalled?: boolean }

// One answer per signed-in account, shared by every page until the account changes,
// so moving between dashboards does not ask again.
let cache: { userId: string; promise: Promise<AgroAccess> } | null = null
// Pages showing a failed answer ask again through reloadAgroAccess().
const reloadListeners = new Set<() => void>()

/** Ask the database again (after a failed answer), for every page using useAgroAccess. */
export function reloadAgroAccess() {
  cache = null
  reloadListeners.forEach((fn) => fn())
}

async function fetchAccess(): Promise<AgroAccess> {
  if (!supabase) return { state: 'open' }
  const { data, error } = await supabase.rpc('agro_my_apps')
  if (error) {
    const notInstalled = /agro_my_apps/.test(error.message)
    // The raw message: components/agrosphere/DataError turns it into plain words.
    return { state: 'error', message: error.message, notInstalled }
  }
  return { state: 'ready', entries: (data ?? []) as AgroEntry[] }
}

/** The dashboards the signed-in account may open. */
export function useAgroAccess(): AgroAccess {
  const { user, isConfigured } = useAuth()
  const userId = user?.id ?? null
  const [access, setAccess] = useState<AgroAccess>(() => (isConfigured ? { state: 'loading' } : { state: 'open' }))
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const again = () => setAttempt((n) => n + 1)
    reloadListeners.add(again)
    return () => {
      reloadListeners.delete(again)
    }
  }, [])

  useEffect(() => {
    if (!isConfigured) {
      setAccess({ state: 'open' })
      return
    }
    if (!userId) {
      cache = null
      setAccess({ state: 'loading' })
      return
    }
    if (attempt > 0) setAccess({ state: 'loading' })
    if (!cache || cache.userId !== userId) cache = { userId, promise: fetchAccess() }
    let active = true
    void cache.promise.then((a) => {
      if (!active) return
      if (a.state === 'error') cache = null // ask again next time
      setAccess(a)
    })
    return () => {
      active = false
    }
  }, [isConfigured, userId, attempt])

  return access
}

/** Whether the access answer lets the account open this dashboard, or any of several (open counts as yes). */
export function canOpen(access: AgroAccess, app: AgroApp | readonly AgroApp[]): boolean {
  if (access.state === 'open') return true
  const apps: readonly AgroApp[] = typeof app === 'string' ? [app] : app
  return access.state === 'ready' && access.entries.some((e) => apps.includes(e.app))
}
