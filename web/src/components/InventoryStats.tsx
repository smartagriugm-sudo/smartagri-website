// Cards and lists of the inventory statistics page; the charts are in
// inventory/StatsCharts.tsx. Each is a
// small, self-contained component with its own loading skeleton and empty
// state. All numbers come in as props (computed by lib/inventory-stats.ts); no
// component fetches or fabricates data.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { motion, useInView } from "framer-motion";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Wrench,
} from "lucide-react";
import { body, display } from "../lib/fonts";
import {
  type ActivityEvent,
  type Delta,
  type OutRow,
  relativeTime,
} from "../lib/inventory-stats";
import { EASE, META } from "./NoteParts";
import { localeOf, useLang, useT } from "../lib/i18n";

/* ---------------- shared primitives ---------------- */

// An instrument name that links to its detail page when a slug is known.
export function InstrumentLink({
  slug,
  className,
  label,
  children,
}: {
  slug?: string;
  className?: string;
  /** Full name, when the link shows it cut short or not at all. */
  label?: string;
  children: ReactNode;
}) {
  if (!slug) return <span className={className} title={label}>{children}</span>;
  return (
    <Link
      to="/inventory/$slug"
      params={{ slug }}
      title={label}
      aria-label={label}
      className={`${className ?? ""} transition-colors hover:text-[#0B6477]`}
    >
      {children}
    </Link>
  );
}

// Counts from 0 to the value once it scrolls into view.
export function CountUp({ value, decimals = 0 }: { value: number; decimals?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const lang = useLang();
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (!inView) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(value);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / 1200);
      setShown(value * (1 - Math.pow(1 - p, 4)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, value]);
  return (
    <span ref={ref}>
      {shown.toLocaleString(localeOf(lang), { minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: false })}
    </span>
  );
}

export function Card({
  title,
  eyebrow,
  action,
  children,
  dark = false,
  className = "",
}: {
  title: string;
  eyebrow?: string;
  action?: ReactNode;
  children: ReactNode;
  dark?: boolean;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.7, ease: EASE }}
      data-header-theme={dark ? "dark" : undefined}
      className={`relative overflow-hidden rounded-[24px] border p-6 md:p-7 ${
        dark
          ? "border-transparent bg-[#08313A] text-white"
          : "border-[#0B6477]/12 bg-white/90 shadow-[0_14px_40px_-30px_rgba(8,49,58,0.35)] backdrop-blur"
      } ${className}`}
    >
      {dark && (
        <div className="pointer-events-none absolute -right-24 -top-24 h-[320px] w-[320px] rounded-full bg-[#14919B]/30 blur-3xl" />
      )}
      <div className="relative mb-6 flex flex-col items-start justify-between gap-4 sm:flex-row">
        <div>
          {eyebrow && (
            <p className={`mb-1.5 ${dark ? "text-[#45DFB1]" : "text-[#14919B]"} ${META}`} style={body}>
              {eyebrow}
            </p>
          )}
          <h2
            className={`text-xl font-medium tracking-[-0.02em] ${dark ? "text-white" : "text-neutral-900"}`}
            style={display}
          >
            {title}
          </h2>
        </div>
        {action}
      </div>
      <div className="relative">{children}</div>
    </motion.div>
  );
}

export function Skeleton({ className = "", dark = false }: { className?: string; dark?: boolean }) {
  return <div className={`animate-pulse rounded-md ${dark ? "bg-white/10" : "bg-[#EDF3F2]"} ${className}`} />;
}

export function Empty({ children, dark = false }: { children: ReactNode; dark?: boolean }) {
  const t = useT();
  if (children == null) children = t({ en: "No data.", id: "Belum ada data." });
  return (
    <p className={`py-6 text-center text-sm ${dark ? "text-white/50" : "text-neutral-400"}`} style={body}>
      {children}
    </p>
  );
}

/* ---------------- headline figures ---------------- */

// One cell of the figure strip; place several inside a gap-px grid. The month
// is still running, so last month is given as its plain number, not as a rise
// or fall in percent.
export function KpiCard({
  label,
  value,
  delta,
  trend,
  note,
  alert = false,
  loading,
  index = 0,
}: {
  label: string;
  value: number;
  delta?: Delta;
  /** Last 12 months, oldest first. */
  trend?: number[];
  note?: string;
  alert?: boolean;
  loading?: boolean;
  index?: number;
}) {
  const t = useT();
  const text = note ?? (delta ? t({ en: `${delta.previous} last month`, id: `${delta.previous} bulan lalu` }) : "");
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.35 + index * 0.08, duration: 0.6, ease: EASE }}
      className="flex flex-col bg-white/95 p-5 md:p-6"
    >
      <span className="min-h-10 text-sm leading-5 text-neutral-600 lg:min-h-0" style={body}>
        {label}
      </span>
      {loading ? (
        <Skeleton className="mt-4 h-16 w-24" />
      ) : (
        <span className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3 pt-3 lg:mt-auto">
          <span>
            <span className="block text-4xl font-semibold leading-none tracking-[-0.035em] text-neutral-900 md:text-5xl" style={display}>
              <CountUp value={value} />
            </span>
            <span className={`mt-2.5 flex items-center gap-1.5 text-[13px] ${alert ? "font-medium text-[#8A5300]" : "text-neutral-500"}`} style={body}>
              {alert && <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />}
              {text}
            </span>
          </span>
          {trend && <Spark values={trend} />}
        </span>
      )}
    </motion.div>
  );
}

// Twelve small columns, this month in teal.
function Spark({ values }: { values: number[] }) {
  const t = useT();
  const max = Math.max(1, ...values);
  return (
    <span
      role="img"
      aria-label={t({ en: `Last 12 months: ${values.join(", ")}`, id: `12 bulan terakhir: ${values.join(", ")}` })}
      className="flex h-11 items-end gap-[2px] border-b border-[#0B6477]/20"
    >
      {values.map((v, i) => (
        <span
          key={i}
          className={`w-1.5 rounded-t-[2px] ${i === values.length - 1 ? "bg-[#14919B]" : "bg-[#B9D3D3]"}`}
          style={{ height: v ? `${Math.max(8, (v / max) * 100)}%` : 0 }}
        />
      ))}
    </span>
  );
}

/* ---------------- C. currently out & overdue ---------------- */

export function CurrentlyOutPanel({
  rows,
  overdueCount,
  loading,
}: {
  rows: OutRow[];
  overdueCount: number;
  loading?: boolean;
}) {
  const t = useT();
  const lang = useLang();
  return (
    <Card
      title={t({ en: "Currently out and overdue", id: "Sedang dipinjam dan terlambat" })}
      eyebrow={t({ en: "Open loans", id: "Pinjaman berjalan" })}
      action={
        overdueCount > 0 ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F59E0B]/15 px-3 py-1.5 text-xs font-medium text-[#8A5300]" style={body}>
            <AlertTriangle className="h-3.5 w-3.5" />
            {t({ en: `${overdueCount} overdue`, id: `${overdueCount} terlambat` })}
          </span>
        ) : (
          <span className={`rounded-full bg-[#F3F7F6] px-3 py-1.5 text-neutral-500 ${META}`} style={body}>
            {t({ en: `${rows.length} out`, id: `${rows.length} dipinjam` })}
          </span>
        )
      }
    >
      {loading ? (
        <div className="space-y-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : rows.length === 0 ? (
        <Empty>{t({ en: "Nothing is checked out right now.", id: "Tidak ada yang sedang dipinjam." })}</Empty>
      ) : (
        <div className="-mx-6 overflow-x-auto md:-mx-7">
          <table className="w-full min-w-[620px] border-collapse text-left">
            <thead>
              <tr className="border-y border-[#0B6477]/10 bg-[#F3F7F6]/70 text-neutral-400">
                {[
                  t({ en: "Instrument", id: "Instrumen" }),
                  t({ en: "Borrower", id: "Peminjam" }),
                  t({ en: "Out", id: "Keluar" }),
                  t({ en: "Due", id: "Batas" }),
                  t({ en: "Status", id: "Status" }),
                ].map((h) => (
                  <th key={h} className="px-6 py-3 text-[13px] font-medium text-neutral-500 first:pl-6 md:first:pl-7" style={body}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <motion.tr
                  key={i}
                  initial={{ opacity: 0, x: -8 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: Math.min(i, 8) * 0.04, duration: 0.4, ease: EASE }}
                  className={`border-b border-[#0B6477]/8 text-sm transition-colors last:border-b-0 hover:bg-[#F3F7F6]/70 ${
                    r.overdueDays ? "bg-[#F59E0B]/[0.06]" : ""
                  }`}
                >
                  <td className="px-6 py-3 font-medium text-neutral-900 md:pl-7" style={body}>
                    <InstrumentLink slug={r.slug} className="text-neutral-900">
                      {r.instrument}
                    </InstrumentLink>
                  </td>
                  <td className="px-6 py-3 text-neutral-600" style={body}>
                    {r.borrower}
                  </td>
                  <td className="whitespace-nowrap px-6 py-3 text-neutral-600" style={body}>
                    {fmt(r.checkoutAt, lang)}
                  </td>
                  <td className="whitespace-nowrap px-6 py-3 text-neutral-600" style={body}>
                    {r.due ? fmt(r.due, lang) : "-"}
                  </td>
                  <td className="px-6 py-3" style={body}>
                    {r.overdueDays ? (
                      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[#E5484D]/12 px-2.5 py-1 text-xs font-medium text-[#B42318]">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#E5484D]" />
                        {t({ en: `${r.overdueDays}d overdue`, id: `terlambat ${r.overdueDays} hr` })}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#14919B]/15 px-2.5 py-1 text-xs font-medium text-[#0B6477]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#14919B]" />
                        {t({ en: "Out", id: "Dipinjam" })}
                      </span>
                    )}
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

/* ---------------- D. recent activity feed ---------------- */

export function ActivityFeed({
  events,
  now,
  loading,
}: {
  events: ActivityEvent[];
  now: Date;
  loading?: boolean;
}) {
  const t = useT();
  const lang = useLang();
  const meta = {
    borrow: { Icon: ArrowUpRight, tone: "#14919B", bg: "bg-[#14919B]/12", verb: t({ en: "took out", id: "meminjam" }) },
    return: { Icon: ArrowDownLeft, tone: "#12B886", bg: "bg-[#12B886]/12", verb: t({ en: "returned", id: "mengembalikan" }) },
    check: { Icon: Wrench, tone: "#8A5300", bg: "bg-[#F59E0B]/15", verb: t({ en: "inspected", id: "memeriksa" }) },
  } as const;
  return (
    <Card title={t({ en: "Recent activity", id: "Aktivitas terbaru" })} eyebrow="Logbook" className="h-full">
      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="h-9 w-9 rounded-full" />
              <Skeleton className="h-4 flex-1" />
            </div>
          ))}
        </div>
      ) : events.length === 0 ? (
        <Empty>{t({ en: "No activity yet.", id: "Belum ada aktivitas." })}</Empty>
      ) : (
        <ul className="relative flex flex-col gap-4">
          {/* Timeline spine behind the icons */}
          <span aria-hidden="true" className="absolute bottom-3 left-[17px] top-3 w-px bg-[#0B6477]/12" />
          {events.map((e, i) => {
            const m = meta[e.type];
            return (
              <motion.li
                key={i}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: Math.min(i, 8) * 0.05, duration: 0.45, ease: EASE }}
                className="relative flex items-start gap-3.5"
              >
                <span className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white ring-4 ring-white`}>
                  <span className={`absolute inset-0 rounded-full ${m.bg}`} />
                  <m.Icon className="relative h-4 w-4" style={{ color: m.tone }} />
                </span>
                <div className="min-w-0 flex-1 pt-0.5">
                  <p className="text-[15px] leading-snug text-neutral-600" style={body}>
                    <span className="font-medium text-neutral-900">{e.person}</span> {m.verb}{" "}
                    <InstrumentLink slug={e.slug} className="font-medium text-neutral-900">
                      {e.instrument}
                    </InstrumentLink>
                  </p>
                  <p className={`mt-1 text-neutral-400 ${META}`} style={body}>
                    {relativeTime(e.at, now, lang)}
                  </p>
                </div>
              </motion.li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function fmt(iso: string, lang: "en" | "id"): string {
  return new Date(iso).toLocaleDateString(localeOf(lang), {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}
