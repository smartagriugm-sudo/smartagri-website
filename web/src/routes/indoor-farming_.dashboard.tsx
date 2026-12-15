import { useCallback, type ReactNode } from "react";
import { Outlet, createFileRoute, useNavigate, useRouterState } from "@tanstack/react-router";
import { DashboardProvider } from "../lib/dashboard-state";
import { DashboardShell } from "../components/dashboard/AppShell";
import AgroGate from "../components/agrosphere/AgroGate";
import { isGreenhousePath } from "../components/greenhouse/nav";
import { FIELD_APPS } from "../lib/agrosphere";
import { FieldDataProvider, type SiteChange } from "../components/greenhouse/FieldData";

// Layout for the dashboard application. Everything under
// /indoor-farming/dashboard renders inside this shell.
//
// The area is namespaced under its research programme rather than sitting at a
// bare /dashboard, so a second programme can bring its own application later
// (smart-uav/dashboard and so on) without either one having to move.
export const Route = createFileRoute("/indoor-farming_/dashboard")({
  component: DashboardLayout,
  head: () => ({
    meta: [
      { title: "Dashboard | smartagri" },
      // An internal tool, kept out of search results the way /ai is.
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
});

function DashboardLayout() {
  // Read the path here rather than in the sidebar so the nav has a single
  // source of truth for what is active, including on nested screens.
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const activeTo = pathname.replace(/\/$/, "") || "/indoor-farming/dashboard";

  // Part of agrosphere: everything under /field is the field dashboard (measured data,
  // components/greenhouse) that greenhouse and open-field sites share, so either grant
  // opens it; every other screen is Indoor (still simulated, so never shown to
  // partners). Each is checked on its own and has its own menu.
  const app = isGreenhousePath(activeTo) ? "greenhouse" : "indoor";

  const shell = (
    <DashboardShell app={app} activeTo={activeTo}>
      <Outlet />
    </DashboardShell>
  );
  return (
    <AgroGate app={app === "greenhouse" ? FIELD_APPS : app}>
      <DashboardProvider>{app === "greenhouse" ? <FieldSite>{shell}</FieldSite> : shell}</DashboardProvider>
    </AgroGate>
  );
}

// A field site's dashboard: its data wraps the shell, so the sidebar's corner can say
// whether the site is a Greenhouse or an Open Field. The site is the address's ?site=.
function FieldSite({ children }: { children: ReactNode }) {
  const wanted = useRouterState({ select: (s) => (s.location.search as { site?: unknown }).site });
  const navigate = useNavigate();
  // Fills in the code of an account's only site, keeping the rest of the address.
  const onSiteChange = useCallback<SiteChange>(
    (code) =>
      void navigate({ to: ".", search: (prev: Record<string, unknown>) => ({ ...prev, site: code }), replace: true } as never),
    [navigate],
  );
  return (
    <FieldDataProvider wantedSite={typeof wanted === "string" ? wanted : undefined} onSiteChange={onSiteChange}>
      {children}
    </FieldDataProvider>
  );
}
