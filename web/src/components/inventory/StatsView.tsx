// The body of the inventory statistics page: this month's figures, the charts
// for a chosen period, then what is out right now.
import { useMemo, useState } from "react";
import { display } from "../../lib/fonts";
import { useLang, useT } from "../../lib/i18n";
import type { Instrument, UsageLog } from "../../lib/inventory";
import { computeInventoryStats } from "../../lib/inventory-stats";
import { ActivityFeed, Card, CurrentlyOutPanel, KpiCard } from "../InventoryStats";
import {
  ActivityChart,
  DurationCard,
  RankedBars,
  ReturnsCard,
  Segmented,
  UseMatrix,
  UtilisationCard,
} from "./StatsCharts";

type Period = "6" | "12" | "all";

export default function StatsView({
  instruments,
  logs,
  loading,
}: {
  instruments: Instrument[];
  logs: UsageLog[];
  loading: boolean;
}) {
  const t = useT();
  const lang = useLang();
  const [period, setPeriod] = useState<Period>("12");
  // Stable "now" per data load so relative times don't drift each render.
  const now = useMemo(() => new Date(), [logs]);
  const s = useMemo(() => computeInventoryStats(instruments, logs, now, lang), [instruments, logs, now, lang]);
  const p = useMemo(
    () => computeInventoryStats(instruments, logs, now, lang, period === "all" ? null : Number(period)),
    [instruments, logs, now, lang, period],
  );

  return (
    <div className="flex flex-col gap-5 md:gap-6">
      <div className="grid grid-cols-2 gap-px overflow-clip rounded-[24px] border border-[#0B6477]/12 bg-[#0B6477]/12 lg:grid-cols-4">
        <KpiCard index={0} label={t({ en: "Log entries this month", id: "Catatan bulan ini" })} value={s.totalEntries.current} delta={s.totalEntries} trend={s.trend.entries} loading={loading} />
        <KpiCard index={1} label={t({ en: "Instruments used this month", id: "Instrumen dipakai bulan ini" })} value={s.instrumentsUsed.current} delta={s.instrumentsUsed} trend={s.trend.instruments} loading={loading} />
        <KpiCard index={2} label={t({ en: "People involved this month", id: "Orang terlibat bulan ini" })} value={s.peopleInvolved.current} delta={s.peopleInvolved} trend={s.trend.people} loading={loading} />
        <KpiCard
          index={3}
          label={t({ en: "Currently out", id: "Sedang dipinjam" })}
          value={s.currentlyOut}
          alert={s.overdueCount > 0}
          note={
            s.overdueCount > 0
              ? t({ en: `${s.overdueCount} overdue`, id: `${s.overdueCount} terlambat` })
              : t({ en: "none overdue", id: "tidak ada yang terlambat" })
          }
          loading={loading}
        />
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 md:mt-10">
        <h2 className="text-2xl font-semibold tracking-[-0.025em] text-neutral-900 md:text-3xl" style={display}>
          {t({ en: "Use over the period", id: "Pemakaian selama periode" })}
        </h2>
        <Segmented
          label={t({ en: "Period", id: "Periode" })}
          value={period}
          onChange={setPeriod}
          options={[
            { value: "6", label: t({ en: "6 months", id: "6 bulan" }) },
            { value: "12", label: t({ en: "12 months", id: "12 bulan" }) },
            { value: "all", label: t({ en: "All", id: "Semua" }) },
          ]}
        />
      </div>

      <ActivityChart data={p.byMonth} loading={loading} />

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 md:gap-6 lg:grid-cols-3">
        <UtilisationCard rows={p.useByMonth} stat={p.utilization} loading={loading} />
        <DurationCard bins={p.durations} average={p.avgDurationDays} loading={loading} />
        <div className="md:col-span-2 lg:col-span-1">
          <ReturnsCard onTime={p.onTime} status={p.statusBreakdown} loading={loading} />
        </div>
      </div>

      <UseMatrix rows={p.useByMonth} months={p.byMonth} loading={loading} />

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 md:gap-6 lg:grid-cols-3">
        <Card title={t({ en: "Labs and locations", id: "Lab dan lokasi" })} eyebrow={t({ en: "Entries by place", id: "Catatan per tempat" })} className="h-full">
          <RankedBars rows={p.byLab} loading={loading} />
        </Card>
        <Card title={t({ en: "Categories", id: "Kategori" })} eyebrow={t({ en: "Entries by type", id: "Catatan per jenis" })} className="h-full">
          <RankedBars rows={p.byCategory} loading={loading} />
        </Card>
        <div className="md:col-span-2 lg:col-span-1">
          <Card title={t({ en: "Most active people", id: "Orang paling aktif" })} eyebrow={t({ en: "Entries by person", id: "Catatan per orang" })} className="h-full">
            <RankedBars rows={p.topPeople.slice(0, 8)} loading={loading} />
          </Card>
        </div>
      </div>

      <h2 className="mt-8 text-2xl font-semibold tracking-[-0.025em] text-neutral-900 md:mt-10 md:text-3xl" style={display}>
        {t({ en: "Right now", id: "Saat ini" })}
      </h2>
      <div className="grid grid-cols-1 gap-5 md:gap-6 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-7">
          <CurrentlyOutPanel rows={s.currentlyOutRows} overdueCount={s.overdueCount} loading={loading} />
        </div>
        <div className="min-w-0 lg:col-span-5">
          <ActivityFeed events={s.recentActivity.slice(0, 6)} now={now} loading={loading} />
        </div>
      </div>
    </div>
  );
}
