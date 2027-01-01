// Charts of the inventory statistics page. Every number comes in as props from
// lib/inventory-stats.ts. Loans are mint and inspections teal on the dark card;
// on white, one teal carries every single-series chart. The two dark-card
// colours were checked for colour-blind separation.
import { useState, type KeyboardEvent } from "react";
import { motion } from "framer-motion";
import { body, display } from "../../lib/fonts";
import type { DurationBin, InventoryStats, MonthPoint, NamedCount, StatusRow, UseRow } from "../../lib/inventory-stats";
import { useT } from "../../lib/i18n";
import { EASE } from "../NoteParts";
import { Card, CountUp, Empty, InstrumentLink, Skeleton } from "../InventoryStats";

const LOAN = "#45DFB1";
const CHECK = "#14919B";
const PLOT = 232; // px, height of the monthly plot

/** A round axis maximum with its step, always whole entries. */
function axis(max: number) {
  const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000].find((s) => max / s <= 4) ?? Math.ceil(max / 4);
  const top = Math.max(step, Math.ceil(max / step) * step);
  return { top, ticks: Array.from({ length: top / step + 1 }, (_, i) => i * step) };
}

/** Two or more options in one pill; used for the period and chart/table. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  dark = false,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  dark?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={`inline-flex shrink-0 rounded-full p-1 ${dark ? "bg-white/10" : "border border-[#0B6477]/12 bg-white"}`}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.value)}
            className={`min-h-9 whitespace-nowrap rounded-full px-3.5 text-[13px] font-medium transition-colors ${
              on
                ? dark
                  ? "bg-white text-[#08313A]"
                  : "bg-[#0B6477] text-white"
                : dark
                  ? "text-white/70 hover:text-white"
                  : "text-neutral-600 hover:text-[#0B6477]"
            }`}
            style={body}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* ---------------- entries per month ---------------- */

export function ActivityChart({ data, loading }: { data: MonthPoint[]; loading?: boolean }) {
  const t = useT();
  const [view, setView] = useState<"chart" | "table">("chart");
  const [hover, setHover] = useState<number | null>(null);
  const total = data.reduce((a, d) => a + d.value, 0);
  const names = { borrow: t({ en: "Loans", id: "Peminjaman" }), check: t({ en: "Inspections", id: "Pemeriksaan" }) };
  const loans = data.reduce((a, d) => a + d.borrow, 0);
  const busiest = data.reduce<MonthPoint | null>((a, d) => (d.value > (a?.value ?? 0) ? d : a), null);

  const onKey = (e: KeyboardEvent) => {
    const move = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (e.key === "Escape") setHover(null);
    if (!move) return;
    e.preventDefault();
    setHover((h) => Math.min(data.length - 1, Math.max(0, h == null ? data.length - 1 : h + move)));
  };

  return (
    <Card
      dark
      title={t({ en: "Activity over time", id: "Aktivitas dari waktu ke waktu" })}
      eyebrow={t({ en: "Log entries per month", id: "Catatan per bulan" })}
      action={
        total > 0 && (
          <Segmented
            dark
            label={t({ en: "Show as", id: "Tampilkan sebagai" })}
            value={view}
            onChange={setView}
            options={[
              { value: "chart", label: t({ en: "Chart", id: "Grafik" }) },
              { value: "table", label: t({ en: "Table", id: "Tabel" }) },
            ]}
          />
        )
      }
    >
      {loading ? (
        <Skeleton dark className="h-[340px] w-full" />
      ) : total === 0 ? (
        <Empty dark>{t({ en: "No activity in this period.", id: "Tidak ada aktivitas pada periode ini." })}</Empty>
      ) : (
        <>
          <div className="mb-7 flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
            <div>
              <p className="text-5xl font-semibold leading-none tracking-[-0.035em] text-white md:text-6xl" style={display}>
                <CountUp value={total} />
              </p>
              <p className="mt-2.5 text-[15px] text-white/65" style={body}>
                {t({ en: "entries", id: "catatan" })}
                {busiest &&
                  t({
                    en: `, busiest in ${busiest.label} ${busiest.year} with ${busiest.value}`,
                    id: `, paling ramai ${busiest.label} ${busiest.year} dengan ${busiest.value}`,
                  })}
              </p>
            </div>
            <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/75" style={body}>
              {(
                [
                  [names.borrow, LOAN, loans],
                  [names.check, CHECK, total - loans],
                ] as const
              ).map(([name, color, n]) => (
                <li key={name} className="flex items-center gap-2">
                  <span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px]" style={{ background: color }} />
                  {name}
                  <span className="font-medium tabular-nums text-white">{n}</span>
                </li>
              ))}
            </ul>
          </div>

          {view === "table" ? (
            <div className="max-h-[300px] overflow-auto pr-3 [color-scheme:dark]">
              <table className="w-full text-left text-sm tabular-nums text-white/80" style={body}>
                <thead className="sticky top-0 bg-[#08313A] text-white/55">
                  <tr>
                    {[t({ en: "Month", id: "Bulan" }), names.borrow, names.check, "Total"].map((h, i) => (
                      <th key={h} scope="col" className={`py-2 font-medium ${i ? "text-right" : ""}`}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...data].reverse().map((d) => (
                    <tr key={d.key} className="border-t border-white/10">
                      <th scope="row" className="py-2 font-normal">
                        {d.label} {d.year}
                      </th>
                      <td className="py-2 text-right">{d.borrow}</td>
                      <td className="py-2 text-right">{d.check}</td>
                      <td className="py-2 text-right font-medium text-white">{d.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Columns data={data} names={names} hover={hover} setHover={setHover} onKey={onKey} />
          )}
        </>
      )}
    </Card>
  );
}

function Columns({
  data,
  names,
  hover,
  setHover,
  onKey,
}: {
  data: MonthPoint[];
  names: { borrow: string; check: string };
  hover: number | null;
  setHover: (i: number | null) => void;
  onKey: (e: KeyboardEvent) => void;
}) {
  const t = useT();
  const { top, ticks } = axis(Math.max(...data.map((d) => d.value)));
  const d = hover == null ? null : data[hover];
  const at = hover == null ? 0 : ((hover + 0.5) / data.length) * 100;
  return (
    <div className="flex">
      <div aria-hidden="true" className="relative mr-3 w-6 shrink-0 text-right text-[11px] tabular-nums text-white/50" style={{ ...body, height: PLOT }}>
        {ticks.map((v) => (
          <span key={v} className="absolute right-0 translate-y-1/2" style={{ bottom: `${(v / top) * 100}%` }}>
            {v}
          </span>
        ))}
      </div>
      {/* Newest month first in view when the plot is wider than the screen. */}
      <div className="-mt-2 flex min-w-0 flex-1 flex-row-reverse overflow-x-auto pt-2">
        <div
          role="group"
          tabIndex={0}
          aria-label={t({
            en: "Entries per month. Use the left and right arrow keys to read each month.",
            id: "Catatan per bulan. Gunakan panah kiri dan kanan untuk membaca tiap bulan.",
          })}
          onKeyDown={onKey}
          onBlur={() => setHover(null)}
          onMouseLeave={() => setHover(null)}
          className="relative w-full shrink-0 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[#45DFB1]/70"
          style={{ minWidth: data.length * 30 }}
        >
          <div aria-hidden="true" className="absolute inset-x-0 top-0" style={{ height: PLOT }}>
            {ticks.map((v) => (
              <span
                key={v}
                className={`absolute inset-x-0 h-px ${v ? "bg-white/10" : "bg-white/25"}`}
                style={{ bottom: `${(v / top) * 100}%` }}
              />
            ))}
          </div>
          <motion.div
            className="relative flex"
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, amount: 0.3 }}
          >
            {data.map((m, i) => (
              <div
                key={m.key}
                className={`flex flex-1 flex-col items-center rounded-md transition-colors ${hover === i ? "bg-white/[0.07]" : ""}`}
                onMouseEnter={() => setHover(i)}
                onClick={() => setHover(i)}
              >
                <div className="flex w-full items-end justify-center" style={{ height: PLOT }}>
                  <motion.div
                    className={`flex h-full w-[62%] max-w-[24px] origin-bottom flex-col justify-end gap-[2px] transition-opacity ${
                      hover != null && hover !== i ? "opacity-55" : ""
                    }`}
                    variants={{
                      hidden: { scaleY: 0 },
                      show: { scaleY: 1, transition: { delay: Math.min(i, 24) * 0.025, duration: 0.8, ease: EASE } },
                    }}
                  >
                    {m.check > 0 && (
                      <span className="w-full rounded-t-[4px]" style={{ background: CHECK, height: `${(m.check / top) * 100}%` }} />
                    )}
                    {m.borrow > 0 && (
                      <span
                        className={`w-full ${m.check ? "" : "rounded-t-[4px]"}`}
                        style={{ background: LOAN, height: `${(m.borrow / top) * 100}%` }}
                      />
                    )}
                  </motion.div>
                </div>
                <span
                  className={`mt-2 h-8 text-center text-[11px] leading-4 ${hover === i ? "text-white" : "text-white/60"}`}
                  style={body}
                >
                  {m.label}
                  {(i === 0 || m.key.endsWith("-01")) && <span className="block text-white/45">{m.year}</span>}
                </span>
              </div>
            ))}
          </motion.div>
          <div aria-live="polite">
            {d && (
              <div
                className="pointer-events-none absolute top-1 z-10 w-[168px] rounded-xl bg-white p-3 text-[13px] text-neutral-600 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.6)]"
                style={{
                  ...body,
                  ...(at > 50 ? { right: `calc(${100 - at}% + 18px)` } : { left: `calc(${at}% + 18px)` }),
                }}
              >
                <p className="mb-1.5 font-medium text-neutral-900">
                  {d.label} {d.year}
                </p>
                {(
                  [
                    [names.borrow, LOAN, d.borrow],
                    [names.check, CHECK, d.check],
                  ] as const
                ).map(([name, color, n]) => (
                  <p key={name} className="flex items-center gap-2 leading-6">
                    <span aria-hidden="true" className="h-2 w-2 rounded-[2px]" style={{ background: color }} />
                    {name}
                    <span className="ml-auto font-medium tabular-nums text-neutral-900">{n}</span>
                  </p>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- share of instruments in use ---------------- */

// One square per borrowable instrument, filled when it went out in the period.
export function UtilisationCard({ rows, stat, loading }: { rows: UseRow[]; stat: InventoryStats["utilization"]; loading?: boolean }) {
  const t = useT();
  const [on, setOn] = useState<UseRow | null>(null);
  return (
    <Card title={t({ en: "Instruments in use", id: "Instrumen yang dipakai" })} eyebrow={t({ en: "Portable catalog", id: "Katalog portabel" })} className="h-full">
      {loading ? (
        <Skeleton className="h-44 w-full" />
      ) : stat.total === 0 ? (
        <Empty>{t({ en: "No borrowable instruments.", id: "Tidak ada instrumen yang bisa dipinjam." })}</Empty>
      ) : (
        <>
          <Figure value={stat.used} unit={t({ en: `of ${stat.total}`, id: `dari ${stat.total}` })} />
          <ul className="mt-5 grid grid-cols-8 gap-1.5" onMouseLeave={() => setOn(null)}>
            {rows.map((r) => (
              <li key={r.slug} onMouseEnter={() => setOn(r)} onFocus={() => setOn(r)} onBlur={() => setOn(null)}>
                <InstrumentLink
                  slug={r.slug}
                  label={`${r.label}: ${r.total}`}
                  className={`block aspect-square rounded-[6px] outline-offset-2 transition-transform hover:scale-110 ${
                    r.total ? "bg-[#14919B]" : "border border-[#0B6477]/20 bg-[#F3F7F6]"
                  }`}
                >
                  {null}
                </InstrumentLink>
              </li>
            ))}
          </ul>
          <p className="mt-4 min-h-10 text-sm leading-5 text-neutral-500" style={body}>
            {on ? (
              <>
                <span className="font-medium text-neutral-900">{on.label}</span>, {loansText(on.total, t)}
              </>
            ) : (
              t({
                en: "Each square is one instrument; filled ones were borrowed in this period.",
                id: "Satu kotak adalah satu instrumen; yang terisi pernah dipinjam pada periode ini.",
              })
            )}
          </p>
        </>
      )}
    </Card>
  );
}

const loansText = (n: number, t: ReturnType<typeof useT>) =>
  t({ en: n === 1 ? "1 loan" : `${n} loans`, id: `${n} peminjaman` });

function Figure({ value, unit, decimals = 0 }: { value: number; unit: string; decimals?: number }) {
  return (
    <p className="text-5xl font-semibold leading-none tracking-[-0.035em] text-neutral-900" style={display}>
      <CountUp value={value} decimals={decimals} />
      <span className="text-xl font-normal tracking-normal text-neutral-500"> {unit}</span>
    </p>
  );
}

/* ---------------- how long loans last ---------------- */

export function DurationCard({ bins, average, loading }: { bins: DurationBin[]; average: number | null; loading?: boolean }) {
  const t = useT();
  const max = Math.max(1, ...bins.map((b) => b.value));
  return (
    <Card title={t({ en: "Loan length", id: "Lama pinjam" })} eyebrow={t({ en: "Returned loans", id: "Pinjaman yang sudah kembali" })} className="h-full">
      {loading ? (
        <Skeleton className="h-44 w-full" />
      ) : average == null ? (
        <Empty>{t({ en: "No returned loans in this period.", id: "Belum ada pinjaman yang kembali pada periode ini." })}</Empty>
      ) : (
        <>
          <Figure value={average} decimals={1} unit={t({ en: "days on average", id: "hari rata-rata" })} />
          <motion.ul className="mt-6 flex flex-col gap-2.5" initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.3 }}>
            {bins.map((b, i) => (
              <li key={b.label} className="grid grid-cols-[104px_1fr] items-center gap-3 text-sm" style={body}>
                <span className="text-neutral-600">{b.label}</span>
                <Bar share={b.value / max} value={b.value} delay={i * 0.05} />
              </li>
            ))}
          </motion.ul>
        </>
      )}
    </Card>
  );
}

// A bar that ends in its value. Square at the baseline, rounded at the data end.
function Bar({ share, value, delay = 0 }: { share: number; value: number; delay?: number }) {
  return (
    <span className="flex items-center gap-2 border-l border-[#0B6477]/25">
      <motion.span
        aria-hidden="true"
        className="h-3 origin-left rounded-r-[4px] bg-[#14919B] transition-colors group-hover:bg-[#0B6477]"
        style={{ width: `calc((100% - 40px) * ${share})` }}
        variants={{ hidden: { scaleX: 0 }, show: { scaleX: 1, transition: { delay, duration: 0.8, ease: EASE } } }}
      />
      <span className="text-sm font-medium tabular-nums text-neutral-900" style={body}>
        {value}
      </span>
    </span>
  );
}

/* ---------------- returns: on time, and where loans stand ---------------- */

export function ReturnsCard({ onTime, status, loading }: { onTime: InventoryStats["onTime"]; status: StatusRow[]; loading?: boolean }) {
  const t = useT();
  const rows = status.filter((r) => r.available);
  const shown = rows.filter((r) => r.value > 0);
  return (
    <Card title={t({ en: "Returns", id: "Pengembalian" })} eyebrow={t({ en: "Loans in this period", id: "Pinjaman pada periode ini" })} className="h-full">
      {loading ? (
        <Skeleton className="h-44 w-full" />
      ) : shown.length === 0 ? (
        <Empty>{t({ en: "No loans in this period.", id: "Tidak ada pinjaman pada periode ini." })}</Empty>
      ) : (
        <>
          {onTime.pct == null ? (
            <p className="text-sm leading-relaxed text-neutral-500" style={body}>
              {t({
                en: "The on-time rate appears once a loan with a due date is returned.",
                id: "Tingkat tepat waktu muncul setelah ada pinjaman dengan batas kembali yang dikembalikan.",
              })}
            </p>
          ) : (
            <>
              <p className="text-5xl font-semibold leading-none tracking-[-0.035em] text-neutral-900" style={display}>
                <CountUp value={onTime.pct} />%
                <span className="text-xl font-normal tracking-normal text-neutral-500"> {t({ en: "on time", id: "tepat waktu" })}</span>
              </p>
              <p className="mt-2.5 text-sm text-neutral-500" style={body}>
                {t({
                  en: `${onTime.onTime} of ${onTime.total} returned loans that had a due date`,
                  id: `${onTime.onTime} dari ${onTime.total} pinjaman kembali yang punya batas waktu`,
                })}
              </p>
            </>
          )}
          <div aria-hidden="true" className="mt-6 flex h-3 gap-[2px]">
            {shown.map((r) => (
              <span key={r.label} className="min-w-1.5 rounded-[4px]" style={{ background: r.tone, flexGrow: r.value, flexBasis: 0 }} />
            ))}
          </div>
          <ul className="mt-3">
            {rows.map((r) => (
              <li key={r.label} className="flex items-center gap-2.5 border-t border-[#0B6477]/10 py-2.5 text-sm first:border-t-0" style={body}>
                <span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px]" style={{ background: r.tone }} />
                <span className="text-neutral-600">{r.label}</span>
                <span className="ml-auto font-medium tabular-nums text-neutral-900">{r.value}</span>
                <span className="w-10 text-right tabular-nums text-neutral-500">{r.pct}%</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}

/* ---------------- instrument by month ---------------- */

const HEAT = ["#DDF3EE", "#9ADFD0", "#0F7C87", "#08505F"];
const PREVIEW = 10;

// Answers both "what is used most" and "what is left on the shelf", and when.
// It is a real table: every cell carries its number, the shade only helps the eye.
export function UseMatrix({ rows, months, loading }: { rows: UseRow[]; months: MonthPoint[]; loading?: boolean }) {
  const t = useT();
  const [order, setOrder] = useState<"most" | "least">("most");
  const [all, setAll] = useState(false);
  // At least four steps, so a second loan in a month is not the darkest shade.
  const max = Math.max(HEAT.length, ...rows.flatMap((r) => r.cells));
  const sorted = order === "most" ? rows : [...rows].reverse();
  const shown = all ? sorted : sorted.slice(0, PREVIEW);
  const shade = (v: number) => HEAT[Math.min(HEAT.length - 1, Math.ceil((v / max) * HEAT.length) - 1)]!;
  return (
    <Card
      title={t({ en: "Loans of each instrument", id: "Peminjaman tiap instrumen" })}
      eyebrow={t({ en: "By month", id: "Per bulan" })}
      action={
        <Segmented
          label={t({ en: "Order", id: "Urutan" })}
          value={order}
          onChange={setOrder}
          options={[
            { value: "most", label: t({ en: "Most used", id: "Tersering" }) },
            { value: "least", label: t({ en: "Least used", id: "Terjarang" }) },
          ]}
        />
      }
    >
      {loading ? (
        <Skeleton className="h-80 w-full" />
      ) : rows.length === 0 || months.length === 0 ? (
        <Empty>{t({ en: "No activity in this period.", id: "Tidak ada aktivitas pada periode ini." })}</Empty>
      ) : (
        <>
          {/* Newest months in view first when the table is wider than the screen. */}
          <div className="flex flex-row-reverse overflow-x-auto">
            <table className="w-full shrink-0 border-separate border-spacing-[3px] text-[13px]" style={body}>
              <thead>
                <tr className="text-neutral-500">
                  <th scope="col" className="sticky left-0 z-10 min-w-[150px] bg-white pb-1 text-left font-medium md:min-w-[260px]">
                    {t({ en: "Instrument", id: "Instrumen" })}
                  </th>
                  {months.map((m, i) => (
                    <th key={m.key} scope="col" className="min-w-8 pb-1 align-top text-[11px] font-normal leading-4">
                      {m.label}
                      <span className="block text-neutral-400">{i === 0 || m.key.endsWith("-01") ? m.year : "\u00a0"}</span>
                    </th>
                  ))}
                  <th scope="col" className="min-w-12 pb-1 text-right font-medium">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.slug} className="group">
                    <th scope="row" className="sticky left-0 z-10 max-w-[150px] bg-white pr-3 text-left font-normal md:max-w-[260px]">
                      <InstrumentLink slug={r.slug} className="block truncate text-neutral-700" label={r.label}>
                        {r.label}
                      </InstrumentLink>
                    </th>
                    {r.cells.map((v, i) => (
                      <td
                        key={months[i]!.key}
                        title={`${months[i]!.label} ${months[i]!.year}: ${loansText(v, t)}`}
                        className={`h-8 rounded-[5px] text-center tabular-nums ${
                          v === 0 ? "bg-[#F3F7F6] text-transparent" : HEAT.indexOf(shade(v)) > 1 ? "text-white" : "text-[#08313A]"
                        }`}
                        style={v ? { background: shade(v) } : undefined}
                      >
                        {v}
                      </td>
                    ))}
                    <td className="text-right font-medium tabular-nums text-neutral-900">{r.total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > PREVIEW && (
            <button
              type="button"
              onClick={() => setAll((v) => !v)}
              aria-expanded={all}
              className="mt-4 min-h-10 rounded-lg border border-[#0B6477]/20 px-4 text-sm font-medium text-[#0B6477] transition-colors hover:border-[#0B6477]/45 hover:bg-[#F3F7F6]"
              style={body}
            >
              {all
                ? t({ en: "Show fewer", id: "Tampilkan lebih sedikit" })
                : t({ en: `Show all ${rows.length}`, id: `Tampilkan semua (${rows.length})` })}
            </button>
          )}
        </>
      )}
    </Card>
  );
}

/* ---------------- ranked bars ---------------- */

export function RankedBars({ rows, loading }: { rows: NamedCount[]; loading?: boolean }) {
  const t = useT();
  if (loading) return <Skeleton className="h-64 w-full" />;
  if (rows.length === 0)
    return <Empty>{t({ en: "No activity in this period.", id: "Tidak ada aktivitas pada periode ini." })}</Empty>;
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    // The list triggers the reveal: a bar at scale 0 has no area, so it could
    // never report itself in view.
    <motion.ol className="flex flex-col gap-3.5" initial="hidden" whileInView="show" viewport={{ once: true, amount: 0.2 }}>
      {rows.map((r, i) => (
        <li key={r.label} className="group">
          <p className="mb-1 text-sm leading-5 text-neutral-700" style={body}>
            {r.label}
          </p>
          <Bar share={r.value / max} value={r.value} delay={Math.min(i, 8) * 0.05} />
        </li>
      ))}
    </motion.ol>
  );
}
