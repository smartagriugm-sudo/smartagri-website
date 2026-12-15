import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Loader2,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Pause,
  Play,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { A, indoorDashboardImage } from "../../lib/assets";
import { body, display } from "../../lib/fonts";
import { clockLabel, dashboardNavFor } from "../../lib/indoor-dashboard";
import { useDashboard } from "../../lib/dashboard-state";
import { useAuth } from "../../lib/auth/auth";
import { AGROSPHERE_SIGN_IN, type AgroApp } from "../../lib/agrosphere";
import { useOptionalFieldData } from "../greenhouse/FieldData";
import { KindIcon } from "../agrosphere/KindIcon";
import { GREENHOUSE_NAV } from "../greenhouse/nav";
import { greenhouseNavCopy } from "../greenhouse/parts";
import { useLang, useT } from "../../lib/i18n";
import LanguageMenu from "../LanguageToggle";

/** Which agrosphere dashboard this shell frames: the Indoor demo or the measured Greenhouse sites. */
export type DashboardApp = "indoor" | "greenhouse";

// The corner's product name, the same in both languages: Indoor Farming, or for a
// field site its kind (Greenhouse or Open Field), so the corner says which dashboard
// this is. Empty while a field site is still loading, rather than a wrong guess.
function useAppLabel(app: DashboardApp): { label: string; kind: AgroApp | null } {
  const field = useOptionalFieldData();
  if (app === "indoor") return { label: "Indoor Farming", kind: "indoor" };
  const kind = field?.site?.kind ?? (field?.site ? "greenhouse" : null);
  return kind === "open-field" ? { label: "Open Field", kind } : kind ? { label: "Greenhouse", kind } : { label: "", kind: null };
}

type NavItem = { label: string; icon: LucideIcon; to: string };

// Section links keep the field dashboard's selected site (?site=), and only that.
const keepSite = (prev: Record<string, unknown>) => (typeof prev.site === "string" ? { site: prev.site } : {});
// Only the screen itself is current: without this the router also marks the
// parent (Overview) as active on every nested screen.
const EXACT = { exact: true, includeSearch: false } as const;

// Each dashboard has its own screens: the Indoor demo's simulated ones, or the
// Greenhouse sections built on measured data (Manage sites for lab admins only).
function useNav(app: DashboardApp): NavItem[] {
  const { account } = useAuth();
  const lang = useLang();
  if (app === "greenhouse") {
    return GREENHOUSE_NAV.filter((n) => !n.adminOnly || account?.isAdmin).map((n) => ({ ...n, ...greenhouseNavCopy(n, lang) }));
  }
  return dashboardNavFor(lang);
}

// Chrome for the dashboard application: the sidebar and top bar that persist
// across every screen, with the active screen rendered between them.
//
// This is deliberately not the marketing site's header and footer. The app is a
// tool, so it fills the viewport and navigates within itself; the only way back
// out to the site is the explicit link at the top of the sidebar.

export function DashboardSidebar({
  app,
  activeTo,
  collapsed = false,
  onToggle,
}: {
  app: DashboardApp;
  activeTo: string;
  collapsed?: boolean;
  onToggle?: () => void;
}) {
  const nav = useNav(app);
  const brand = useAppLabel(app);
  const t = useT();
  return (
    <aside
      className={`sticky top-0 hidden h-screen lg:flex shrink-0 flex-col gap-1 overflow-y-auto border-r border-[#0B6477]/10 bg-[#F3F7F6] p-4 transition-[width] duration-200 motion-reduce:transition-none ${
        collapsed ? "w-[68px] items-center" : "w-[232px]"
      }`}
    >
      <div className={`flex items-center mb-1 ${collapsed ? "flex-col gap-2" : "gap-2 px-2 py-2"}`}>
        <Link to="/agrosphere" className="flex min-w-0 items-center gap-2" title={t({ en: "agrosphere dashboards", id: "Dashboard agrosphere" })}>
          <img src={A.agrosphereIcon} alt="" className="h-7 w-7 shrink-0" />
          {!collapsed && (
            <span className="min-w-0 leading-tight">
              <span
                className="block truncate text-[15px] font-semibold tracking-[-0.02em] text-neutral-900"
                style={display}
              >
                agrosphere
              </span>
              <span className="flex min-h-[16px] items-center gap-1 truncate text-[12px] font-medium text-[#0B6477]" style={body}>
                {brand.kind && <KindIcon kind={brand.kind} className="h-3.5 w-3.5 shrink-0" />}
                {brand.label}
              </span>
            </span>
          )}
        </Link>
        {onToggle && (
          <button
            type="button"
            onClick={onToggle}
            aria-label={collapsed ? t({ en: "Expand sidebar", id: "Buka sidebar" }) : t({ en: "Collapse sidebar", id: "Ciutkan sidebar" })}
            title={collapsed ? t({ en: "Expand sidebar", id: "Buka sidebar" }) : t({ en: "Collapse sidebar", id: "Ciutkan sidebar" })}
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#4F6B73] hover:bg-[#0B6477]/8 hover:text-[#0B6477] transition-colors ${
              collapsed ? "" : "ml-auto"
            }`}
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        )}
      </div>
      {!collapsed && (
        <Link
          to="/agrosphere"
          className="flex items-center gap-1.5 px-2 pb-3 text-[12px] font-medium text-[#4F6B73] hover:text-[#0B6477] transition-colors"
          style={body}
        >
          <ArrowLeft className="w-3 h-3" />
          {t({ en: "All dashboards", id: "Semua dashboard" })}
        </Link>
      )}

      <nav aria-label={t({ en: "Dashboard sections", id: "Bagian dashboard" })} className="flex w-full flex-col gap-1">
        {nav.map((item) => {
          const active = item.to === activeTo;
          return (
            <Link
              key={item.to}
              to={item.to}
              search={keepSite as never}
              activeOptions={EXACT}
              aria-current={active ? "page" : undefined}
              title={collapsed ? item.label : undefined}
              className={`flex min-h-[40px] items-center rounded-xl py-2 text-[14px] font-medium transition-colors ${
                collapsed ? "justify-center px-2" : "gap-2.5 px-3"
              } ${
                active
                  ? "bg-white text-[#0B6477] shadow-[0_0_0_1px_rgba(11,100,119,0.12)]"
                  : "text-[#36525A] hover:bg-[#0B6477]/[0.06] hover:text-[#0B6477]"
              }`}
              style={body}
            >
              <item.icon className="w-4 h-4 shrink-0" />
              {!collapsed && item.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto w-full pt-4">
        {app === "greenhouse" ? (
          <AccountRow collapsed={collapsed}>
            <SidebarAccount collapsed={collapsed} />
          </AccountRow>
        ) : (
        <>
        {!collapsed && (
        <div className="overflow-hidden rounded-2xl bg-[#08313A]">
          <img
            src={indoorDashboardImage("promo-card.webp")}
            alt=""
            loading="lazy"
            decoding="async"
            className="h-24 w-full object-cover"
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
          />
          <div className="p-3.5">
            <div className="text-[13px] font-medium text-white leading-snug" style={display}>
              {t({ en: "Built and tested at UGM", id: "Dibangun dan diuji di UGM" })}
            </div>
            <p className="mt-1 text-[11px] text-white/60 leading-relaxed" style={body}>
              {t({
                en: "Every sensor on this screen runs in our own greenhouses first.",
                id: "Setiap sensor di layar ini lebih dulu berjalan di greenhouse kami sendiri.",
              })}
            </p>
          </div>
        </div>
        )}

        <AccountRow collapsed={collapsed} className="mt-3">
        <div className={`flex items-center rounded-xl py-2 ${collapsed ? "justify-center" : "gap-2.5 px-2"}`}>
          <span
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#45DFB1] text-[12px] font-semibold text-[#0B2A22]"
            style={display}
          >
            SA
          </span>
          {!collapsed && (
            <>
              <div className="min-w-0 flex-1">
                <div className="text-[12px] font-medium text-neutral-800 truncate" style={body}>
                  {t({ en: "Facility operator", id: "Operator fasilitas" })}
                </div>
                <div className="text-[11px] text-[#4F6B73]" style={body}>
                  {t({ en: "Demo account", id: "Akun demo" })}
                </div>
              </div>
            </>
          )}
        </div>
        </AccountRow>
        </>
        )}
      </div>
    </aside>
  );
}

// The account control with the language picker beside it (stacked when the
// sidebar is collapsed to its icon rail).
function AccountRow({ collapsed, className = "", children }: { collapsed: boolean; className?: string; children: ReactNode }) {
  return (
    <div className={`flex ${collapsed ? "flex-col items-center gap-1" : "items-center gap-1"} ${className}`}>
      <div className={collapsed ? "" : "min-w-0 flex-1"}>{children}</div>
      <LanguageMenu tone="light" align={collapsed ? "left" : "right"} />
    </div>
  );
}

// The signed-in account at the foot of the Greenhouse sidebar (the Indoor demo
// keeps its demo operator). Opens the account page.
function SidebarAccount({ collapsed }: { collapsed: boolean }) {
  const { user, account } = useAuth();
  const t = useT();
  const name = account?.name || user?.email?.split("@")[0] || t({ en: "Signed in", id: "Sudah masuk" });
  const role = account?.isAdmin ? t({ en: "Lab admin", id: "Admin lab" }) : t({ en: "Shared sites", id: "Lokasi dibagikan" });
  const initials = name
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return (
    <Link
      to="/account"
      className={`flex items-center rounded-xl py-2 hover:bg-[#0B6477]/5 transition-colors ${collapsed ? "justify-center" : "gap-2.5 px-2"}`}
      title={collapsed ? name : t({ en: "Your account", id: "Akun Anda" })}
    >
      {account?.avatarUrl ? (
        <img src={account.avatarUrl} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" />
      ) : (
        <span
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#45DFB1] text-[12px] font-semibold text-[#0B2A22]"
          style={display}
        >
          {initials || "A"}
        </span>
      )}
      {!collapsed && (
        <div className="min-w-0 flex-1">
          <div className="truncate text-[12px] font-medium text-neutral-800" style={body}>
            {name}
          </div>
          <div className="truncate text-[11px] text-[#4F6B73]" style={body}>
            {role}
          </div>
        </div>
      )}
    </Link>
  );
}

export function DashboardTopBar() {
  const { playing, setPlaying, tick } = useDashboard();
  const t = useT();
  return (
    // Only controls that work: the simulation's clock and its play/pause. (The search
    // box, bell and settings that stood here did nothing.)
    <div className="flex items-center gap-3">
      <div className="flex flex-1 items-center justify-end gap-2">
        <span className="hidden sm:inline text-[12px] text-[#4F6B73]" style={body}>
          {t({ en: "Simulated time", id: "Waktu simulasi" })}
        </span>
        <span
          className="hidden sm:flex items-center h-9 rounded-xl border border-[#0B6477]/10 bg-white px-3 text-[13px] font-medium text-[#36525A] tabular-nums"
          style={body}
        >
          {clockLabel(tick)}
        </span>
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          aria-pressed={playing}
          className="flex items-center gap-1.5 h-9 rounded-xl border border-[#0B6477]/10 bg-white px-3 text-[13px] font-medium text-[#0B6477] hover:bg-[#F3F7F6] transition-colors"
          style={body}
        >
          {playing ? <Pause className="w-3.5 h-3.5" aria-hidden="true" /> : <Play className="w-3.5 h-3.5" aria-hidden="true" />}
          {playing ? t({ en: "Pause", id: "Jeda" }) : t({ en: "Play", id: "Putar" })}
        </button>
      </div>
    </div>
  );
}

// Mobile navigation. The sidebar is hidden below lg, so on a phone the header
// carries a Menu button (44px, like the ERP) that opens a full sheet with every
// section, the way back to all dashboards, the account and sign out. A sheet
// instead of a scrolling row of pills, so no section hides past the edge.
export function DashboardMobileNav({ app, activeTo }: { app: DashboardApp; activeTo: string }) {
  const nav = useNav(app);
  const brand = useAppLabel(app);
  const t = useT();
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const current = nav.find((n) => n.to === activeTo);
  // Focus goes back to the Menu button once the dialog has left the page.
  const close = () => {
    setOpen(false);
    requestAnimationFrame(() => menuButton.current?.focus());
  };
  return (
    <>
      <div className="lg:hidden flex items-center justify-between gap-2">
        <Link
          to="/agrosphere"
          aria-label={t({ en: "agrosphere, all dashboards", id: "agrosphere, semua dashboard" })}
          className="flex min-h-[44px] min-w-0 items-center gap-2"
        >
          <img src={A.agrosphereIcon} alt="" className="h-7 w-7 shrink-0" />
          {/* Two lines, as in the sidebar, so the kind is never cut off beside the Menu button. */}
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-[14px] font-semibold tracking-[-0.02em] text-neutral-900" style={display}>
              agrosphere
            </span>
            <span className="flex min-h-[15px] items-center gap-1 truncate text-[12px] font-medium text-[#0B6477]" style={body}>
              {brand.kind && <KindIcon kind={brand.kind} className="h-3.5 w-3.5 shrink-0" />}
              {brand.label}
            </span>
          </span>
        </Link>
        <div className="flex shrink-0 items-center gap-1">
          <LanguageMenu tone="light" align="right" />
          <button
            ref={menuButton}
            type="button"
            onClick={() => setOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={open}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#0B6477]/15 bg-white px-3.5 text-[14px] font-medium text-[#0B6477]"
            style={body}
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
            {current?.label ?? t({ en: "Menu", id: "Menu" })}
          </button>
        </div>
      </div>
      {open && <MobileMenuSheet app={app} nav={nav} activeTo={activeTo} onClose={close} />}
    </>
  );
}

/** The phone's menu sheet: closed by its button, Escape, or picking a section. */
function MobileMenuSheet({
  app,
  nav,
  activeTo,
  onClose,
}: {
  app: DashboardApp;
  nav: NavItem[];
  activeTo: string;
  onClose: () => void;
}) {
  const t = useT();
  const brand = useAppLabel(app);
  const { user, account, signOut } = useAuth();
  const [leaving, setLeaving] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const name = account?.name || user?.email?.split("@")[0] || "";

  // A native modal dialog: the browser keeps focus inside it, makes the page behind
  // inert, and turns Escape into a cancel event.
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (!d.open) d.showModal();
    closeButton.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      if (d.open) d.close();
      document.body.style.overflow = overflow;
    };
  }, []);

  const leave = async () => {
    setLeaving(true);
    await signOut();
    window.location.assign(AGROSPHERE_SIGN_IN);
  };

  const row =
    "flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3 text-[15px] font-medium transition-colors";
  return (
    <dialog
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      aria-label={t({ en: `${brand.label || "agrosphere"} menu`, id: `Menu ${brand.label || "agrosphere"}` })}
      className="agro-focus m-0 h-dvh max-h-none w-full max-w-none flex-col overflow-y-auto bg-[#F3F7F6] p-0 open:flex backdrop:bg-transparent lg:hidden"
      style={body}
    >
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#0B6477]/10 pl-4 pr-2">
        <span className="flex min-w-0 items-center gap-2">
          <img src={A.agrosphereIcon} alt="" className="h-7 w-7 shrink-0" />
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-[15px] font-semibold tracking-[-0.02em] text-neutral-900" style={display}>
              agrosphere
            </span>
            <span className="flex items-center gap-1 truncate text-[12px] font-medium text-[#0B6477]" style={body}>
              {brand.kind && <KindIcon kind={brand.kind} className="h-3.5 w-3.5 shrink-0" />}
              {brand.label}
            </span>
          </span>
        </span>
        <button
          ref={closeButton}
          type="button"
          onClick={onClose}
          aria-label={t({ en: "Close menu", id: "Tutup menu" })}
          className="grid h-11 w-11 place-items-center rounded-lg text-[#36525A] hover:bg-[#0B6477]/8"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav aria-label={t({ en: "Dashboard sections", id: "Bagian dashboard" })} className="flex flex-col gap-1 p-3">
        {nav.map((item) => {
          const active = item.to === activeTo;
          return (
            <Link
              key={item.to}
              to={item.to}
              search={keepSite as never}
              activeOptions={EXACT}
              onClick={onClose}
              aria-current={active ? "page" : undefined}
              className={`${row} ${active ? "bg-[#0B6477] text-white" : "text-neutral-700 hover:bg-[#0B6477]/8"}`}
            >
              <item.icon className="h-5 w-5 shrink-0" aria-hidden="true" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto flex flex-col gap-1 border-t border-[#0B6477]/10 p-3">
        <Link to="/agrosphere" onClick={onClose} className={`${row} text-neutral-700 hover:bg-[#0B6477]/8`}>
          <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
          {t({ en: "All dashboards", id: "Semua dashboard" })}
        </Link>
        {user && (
          <>
            <Link to="/account" onClick={onClose} className={`${row} text-neutral-700 hover:bg-[#0B6477]/8`}>
              <span
                className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#45DFB1] text-[12px] font-semibold text-[#0B2A22]"
                aria-hidden="true"
              >
                {(name[0] ?? "A").toUpperCase()}
              </span>
              <span className="min-w-0">
                <span className="block">{t({ en: "Your account", id: "Akun Anda" })}</span>
                {name && <span className="block truncate text-[13px] font-normal text-[#4F6B73]">{name}</span>}
              </span>
            </Link>
            <button
              type="button"
              onClick={() => void leave()}
              disabled={leaving}
              className={`${row} text-[#B42318] hover:bg-[#B42318]/8 disabled:opacity-60`}
            >
              {leaving ? (
                <Loader2 className="h-5 w-5 shrink-0 motion-safe:animate-spin" aria-hidden="true" />
              ) : (
                <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
              )}
              {t({ en: "Sign out", id: "Keluar" })}
            </button>
          </>
        )}
      </div>
    </dialog>
  );
}

// The page heading used by every screen except Overview, which carries its own
// photographic hero instead.
export function ScreenHeading({ title, blurb }: { title: string; blurb: string }) {
  return (
    <div className="max-w-[720px]">
      <h1
        className="text-[22px] sm:text-[26px] font-semibold tracking-[-0.03em] text-neutral-900"
        style={display}
      >
        {title}
      </h1>
      <p className="mt-1.5 text-[14px] text-[#4F6B73] leading-relaxed" style={body}>
        {blurb}
      </p>
    </div>
  );
}

export function DashboardShell({
  app,
  activeTo,
  children,
}: {
  app: DashboardApp;
  activeTo: string;
  children: ReactNode;
}) {
  // Collapsed state lives here rather than in the sidebar so the whole shell can
  // react to it later (a wider content area, a different chart density) without
  // the sidebar having to publish it.
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="agro-focus flex min-h-screen bg-[#F3F7F6]">
      <DashboardSidebar
        app={app}
        activeTo={activeTo}
        collapsed={collapsed}
        onToggle={() => setCollapsed((c) => !c)}
      />
      <main className="min-w-0 flex-1 p-3 sm:p-5 flex flex-col gap-3">
        {/* The clock and play control drive the Indoor simulation; measured data has neither. */}
        {app === "indoor" && <DashboardTopBar />}
        <DashboardMobileNav app={app} activeTo={activeTo} />
        {children}
      </main>
    </div>
  );
}
