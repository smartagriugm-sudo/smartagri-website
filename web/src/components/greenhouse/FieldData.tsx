import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useAuth } from "../../lib/auth/auth";
import { loadReadings, loadSeries, loadSites, loadSnapshot, type EdgePoint, type EdgeSite, type ReadingRow, type SiteSnapshot } from "../../lib/edge/field";
import { sampleReadings, sampleSeries, sampleSites, sampleSnapshot } from "../../lib/edge/field-sample";

// Shared state for the Greenhouse sections: which sites this account may read
// (Row Level Security decides, supabase/edge-sync.sql), the selected one, and its
// latest snapshot. It lives in the /field layout so switching sections keeps the
// selected site and does not reload it. The selected site lives in the address
// (?site=<code>), so a refresh, a shared link, the back button and signing in again
// all open the same site.

// New averages arrive once per 10 minutes; checking every 2 minutes shows them soon after.
const REFRESH_MS = 120_000;

type SeriesLoader = (deviceId: string, metric: string, hours: number, now?: number) => Promise<{ data: EdgePoint[]; error: string | null }>;
type ReadingsLoader = (
  fromIso: string,
  toIso: string,
  opts: { deviceId?: string; max: number; onProgress?: (rows: number) => void },
) => Promise<{ data: ReadingRow[]; error: string | null }>;

export type FieldData = {
  /** Sign-in is configured, or the development sample stands in for it. */
  available: boolean;
  sample: boolean;
  /** The account is approved (or there is no account model to wait on). */
  active: boolean;
  isAdmin: boolean;
  sites: EdgeSite[] | null;
  site: EdgeSite | null;
  selectSite: (id: string) => void;
  snap: SiteSnapshot | null;
  error: string | null;
  now: number;
  refreshing: boolean;
  refresh: () => void;
  loadSeries: SeriesLoader;
  /** Raw stored readings of the selected site, for downloading. */
  loadReadings: ReadingsLoader;
};

const Ctx = createContext<FieldData | null>(null);

export function useFieldData(): FieldData {
  const v = useContext(Ctx);
  if (!v) throw new Error("useFieldData outside FieldDataProvider");
  return v;
}

/** For sections rendered only once a site and its snapshot are loaded. */
export function useSiteData(): FieldData & { site: EdgeSite; snap: SiteSnapshot } {
  const v = useFieldData();
  if (!v.site || !v.snap) throw new Error("useSiteData before the site loaded");
  return v as FieldData & { site: EdgeSite; snap: SiteSnapshot };
}

/** Put a site in the address: `replace` fills in the site already shown (keeping the
 *  rest of the address); otherwise it is a new choice, a step the back button undoes. */
export type SiteChange = (code: string, replace: boolean) => void;

export function FieldDataProvider({
  wantedSite,
  onSiteChange,
  children,
}: {
  wantedSite?: string;
  onSiteChange: SiteChange;
  children: ReactNode;
}) {
  const { account, isConfigured } = useAuth();
  const sample = !isConfigured && import.meta.env.DEV;
  const active = !account || account.status === "active";
  const [sites, setSites] = useState<EdgeSite[] | null>(null);
  const [snapOf, setSnapOf] = useState<{ siteId: string; data: SiteSnapshot } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [reloadKey, setReloadKey] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  // The site in the address, or the first one this account may read.
  const site = sites ? (sites.find((s) => s.code === wantedSite) ?? sites[0] ?? null) : null;
  const siteId = site?.id ?? null;
  const siteCode = site?.code ?? null;
  useEffect(() => {
    if (siteCode && siteCode !== wantedSite) onSiteChange(siteCode, true);
  }, [siteCode, wantedSite, onSiteChange]);

  useEffect(() => {
    if (sample) {
      setSites(sampleSites(Date.now()));
      return;
    }
    if (!isConfigured || !active) return;
    let stop = false;
    void loadSites().then((r) => {
      if (stop) return;
      setSites(r.data);
      setError(r.error);
    });
    return () => {
      stop = true;
    };
  }, [sample, isConfigured, active, reloadKey]);

  // Latest values every two minutes while the tab is visible.
  useEffect(() => {
    if (!siteId) return;
    let stop = false;
    const tick = async () => {
      if (document.visibilityState !== "visible") return;
      setRefreshing(true);
      if (sample) {
        const at = Date.now();
        setSnapOf({ siteId, data: sampleSnapshot(siteId, at) });
        setNow(at);
        setRefreshing(false);
        return;
      }
      const [r, s] = await Promise.all([loadSnapshot(siteId), loadSites()]);
      if (stop) return;
      // A failed read keeps the last snapshot that loaded instead of an empty one, so a
      // dropped connection never looks like a site without devices.
      if (r.error === null) setSnapOf({ siteId, data: r.data });
      if (s.error === null) setSites(s.data);
      setError(r.error);
      setNow(Date.now());
      setRefreshing(false);
    };
    void tick();
    const id = window.setInterval(tick, REFRESH_MS);
    const onVisible = () => void tick();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stop = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [siteId, sample, reloadKey]);

  const selectSite = useCallback(
    (id: string) => {
      const code = sites?.find((s) => s.id === id)?.code;
      if (code) onSiteChange(code, false);
    },
    [sites, onSiteChange],
  );
  const refresh = useCallback(() => setReloadKey((k) => k + 1), []);
  const series = useCallback<SeriesLoader>(
    async (deviceId, metric, hours, at = Date.now()) =>
      sample ? { data: sampleSeries(metric, hours, at), error: null } : loadSeries(deviceId, metric, hours, at),
    [sample],
  );

  const snap = snapOf && snapOf.siteId === siteId ? snapOf.data : null;
  const readings = useCallback<ReadingsLoader>(
    async (fromIso, toIso, opts) => {
      if (!siteId) return { data: [], error: "No site selected." };
      if (sample) {
        const rows = snap ? sampleReadings(snap, fromIso, toIso, opts.deviceId) : [];
        return rows.length > opts.max ? { data: [], error: "too-many" } : { data: rows, error: null };
      }
      return loadReadings(siteId, fromIso, toIso, opts);
    },
    [siteId, sample, snap],
  );
  const value = useMemo<FieldData>(
    () => ({
      available: isConfigured || sample,
      sample,
      active,
      isAdmin: !!account?.isAdmin,
      sites,
      site,
      selectSite,
      snap,
      error,
      now,
      refreshing,
      refresh,
      loadSeries: series,
      loadReadings: readings,
    }),
    [isConfigured, sample, active, account?.isAdmin, sites, site, selectSite, snap, error, now, refreshing, refresh, series, readings],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
