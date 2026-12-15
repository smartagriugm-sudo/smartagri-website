import { useEffect } from "react";
import { Link, Outlet, createFileRoute, useRouterState } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { ScreenHeading } from "../components/dashboard/AppShell";
import { useFieldData } from "../components/greenhouse/FieldData";
import { Notice, SectionSkeleton, SiteBar, SiteBarSkeleton } from "../components/greenhouse/parts";
import { DataError } from "../components/agrosphere/DataError";
import { greenhouseSection } from "../components/greenhouse/nav";
import { greenhouseNavCopy } from "../components/greenhouse/parts";
import { useLang, useT } from "../lib/i18n";

// A field site's dashboard (agrosphere /greenhouse, for Greenhouse and Open Field
// sites): measured data pushed by the site's edge PC or ESP (supabase/edge-sync.sql).
// The site's data is loaded once by FieldDataProvider in the dashboard layout; the
// sections below (Overview, Sensors, Trends, Data, Actuators, Manage sites) each show
// one part of it. The site is picked on the agrosphere launcher, not here.
export const Route = createFileRoute("/indoor-farming_/dashboard/field")({
  // ?site=<code>: the site this dashboard is for. The launcher links each site this way.
  validateSearch: (search: Record<string, unknown>) => ({
    site: typeof search.site === "string" && /^[a-z0-9-]{2,40}$/.test(search.site) ? search.site : undefined,
  }),
  component: FieldFrame,
});

function FieldFrame() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const section = greenhouseSection(pathname);
  const { available, active, isAdmin, sites, site, siteProblem, snap, error, refresh } = useFieldData();
  const t = useT();
  const copy = greenhouseNavCopy(section, useLang());

  // The tab names the site once it is known ("Trends · AWLR Sewon | agrosphere").
  useEffect(() => {
    if (site) document.title = `${copy.label} · ${site.name} | agrosphere`;
  }, [copy.label, site, pathname]);

  const heading = <ScreenHeading title={copy.label} blurb={copy.blurb} />;

  if (!available) {
    return (
      <>
        {heading}
        <Notice>{t({ en: "Sign-in is not configured on this deployment, so field data cannot be read.", id: "Login belum dikonfigurasi di deployment ini, jadi data lapangan tidak dapat dibaca." })}</Notice>
      </>
    );
  }
  if (!active) {
    return (
      <>
        {heading}
        <Notice>
          {t({
            en: "Your account is waiting for approval by the smartagri team. Once it is approved and a site is shared with you, its live data appears here.",
            id: "Akun Anda sedang menunggu persetujuan tim smartagri. Setelah disetujui dan sebuah lokasi dibagikan kepada Anda, data langsungnya tampil di sini.",
          })}{" "}
          <Link to="/welcome" search={{ redirect: "/indoor-farming/dashboard/field" }} className="font-medium text-[#0B6477] underline underline-offset-2">
            {t({ en: "Check your account", id: "Cek akun Anda" })}
          </Link>
        </Notice>
      </>
    );
  }

  // Managing sites works with no site yet (that is where the first one is made).
  if (section.adminOnly) {
    return (
      <>
        {heading}
        {isAdmin ? <Outlet /> : <Notice>{t({ en: "Only smartagri lab admins can manage field sites.", id: "Hanya admin lab smartagri yang dapat mengelola lokasi lapangan." })}</Notice>}
      </>
    );
  }

  return (
    <>
      {heading}
      {error && (
        <div className="mb-4">
          <DataError
            raw={error}
            onRetry={refresh}
            showDetail={isAdmin}
            note={
              snap
                ? t({ en: "The readings below are the last ones that loaded.", id: "Bacaan di bawah adalah yang terakhir berhasil dimuat." })
                : undefined
            }
          />
        </div>
      )}
      {sites === null ? (
        error ? null : (
          <>
            <SiteBarSkeleton />
            <SectionSkeleton />
          </>
        )
      ) : sites.length === 0 ? (
        error ? null : (
        <Notice>{t({ en: "No field site is shared with this account yet. Ask a smartagri lab admin to give your account access to your site.", id: "Belum ada lokasi lapangan yang dibagikan ke akun ini. Minta admin lab smartagri memberi akun Anda akses ke lokasi Anda." })}</Notice>
        )
      ) : siteProblem ? (
        <SiteProblem problem={siteProblem} />
      ) : (
        <>
          <SiteBar />
          {site && snap ? (
            snap.devices.length === 0 && snap.actuators.length === 0 ? (
              <Notice>{t({ en: "This site has not sent its device list yet. It appears after the edge PC's first push.", id: "Lokasi ini belum mengirim daftar perangkatnya. Daftar tampil setelah kiriman pertama edge PC." })}</Notice>
            ) : (
              <Outlet />
            )
          ) : error ? null : (
            <SectionSkeleton />
          )}
        </>
      )}
    </>
  );
}

// No site to show: the address names a site this account may not read (or one that
// does not exist), or names none while the account has several. Either way the
// launcher is where a site is chosen.
function SiteProblem({ problem }: { problem: "not-found" | "choose" }) {
  const t = useT();
  return (
    <div className="rounded-2xl border border-[#0B6477]/10 bg-white p-6 sm:p-8">
      <h2 className="text-[17px] font-semibold tracking-[-0.025em] text-neutral-900">
        {problem === "not-found"
          ? t({ en: "This site is not open to your account", id: "Lokasi ini tidak terbuka untuk akun Anda" })
          : t({ en: "Choose a site first", id: "Pilih lokasi dulu" })}
      </h2>
      <p className="mt-2 max-w-[60ch] text-[14px] leading-[1.5] text-neutral-600">
        {problem === "not-found"
          ? t({
              en: "The link names a site that does not exist or was not shared with this account. Your dashboards list every site you may open; ask a smartagri lab admin if one is missing.",
              id: "Tautan ini menunjuk lokasi yang tidak ada atau tidak dibagikan ke akun ini. Daftar dashboard Anda memuat semua lokasi yang boleh Anda buka; hubungi admin lab smartagri bila ada yang belum muncul.",
            })
          : t({
              en: "Each site has its own dashboard. Pick the one to open from your dashboards.",
              id: "Setiap lokasi punya dashboard sendiri. Pilih lokasi yang ingin dibuka dari daftar dashboard Anda.",
            })}
      </p>
      <Link
        to="/agrosphere"
        className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#45DFB1] px-4 text-[14px] font-medium text-[#0B2A22] transition-colors hover:bg-[#80ED99] lg:min-h-[40px]"
      >
        {t({ en: "Your dashboards", id: "Dashboard Anda" })}
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </div>
  );
}
