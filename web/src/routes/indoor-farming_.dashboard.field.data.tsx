import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { body } from "../lib/fonts";
import { Panel, Pill } from "../components/dashboard/parts";
import { Field, inputClass } from "../components/erp/page";
import { useSiteData } from "../components/greenhouse/FieldData";
import { ExportPanel } from "../components/greenhouse/ExportPanel";
import { Notice, fmtMetric, metricLabel, rangeLabel } from "../components/greenhouse/parts";
import { useLang, useT } from "../lib/i18n";
import { RANGES, metricMeta, type RangeKey } from "../lib/edge/field";
import { EXPORT_MAX_ROWS, readingsTable, wibStamp, type EdgeReading } from "../lib/edge/export";

// The Data section: the stored readings themselves (10-minute averages) as a table,
// newest first, for checking exact values a chart only suggests. The same readings
// can be downloaded as CSV below the table.
export const Route = createFileRoute("/indoor-farming_/dashboard/field/data")({
  component: FieldDataTable,
  head: () => ({ meta: [{ title: "Data | agrosphere" }] }),
});

const PAGE = 50;

function FieldDataTable() {
  const { snap, site, loadReadings, now } = useSiteData();
  const t = useT();
  const lang = useLang();
  const [range, setRange] = useState<RangeKey>("24h");
  const [deviceId, setDeviceId] = useState("");
  const [page, setPage] = useState(0);
  const [state, setState] = useState<{ key: string; readings: EdgeReading[]; error: string | null } | null>(null);

  const devices = snap.devices.filter((d) => d.metrics.length > 0);
  const byId = useMemo(() => new Map(snap.devices.map((d) => [d.id, d])), [snap.devices]);
  const key = `${site.id}|${range}|${deviceId}`;

  // Read again when the filters change, and with each refresh of the site (every two
  // minutes), so the newest row appears without reloading the page.
  useEffect(() => {
    let stop = false;
    const hours = RANGES.find((r) => r.key === range)?.hours ?? 24;
    const end = Date.now();
    void loadReadings(new Date(end - hours * 3_600_000).toISOString(), new Date(end + 60_000).toISOString(), {
      deviceId: deviceId || undefined,
      max: EXPORT_MAX_ROWS,
    }).then((r) => {
      if (!stop) setState({ key, readings: r.data, error: r.error });
    });
    return () => {
      stop = true;
    };
  }, [key, range, deviceId, loadReadings, now]);

  const loaded = state?.key === key ? state : null;
  const table = useMemo(() => (loaded ? readingsTable(snap.devices, loaded.readings) : null), [loaded, snap.devices]);
  const rows = useMemo(() => (table ? [...table.rows].reverse() : []), [table]);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const at = Math.min(page, pages - 1);
  const shown = rows.slice(at * PAGE, at * PAGE + PAGE);
  const fmt = (n: number) => n.toLocaleString(lang === "id" ? "id-ID" : "en-US");
  const oneDevice = !!deviceId || devices.length <= 1;

  const choose = (next: () => void) => {
    next();
    setPage(0);
  };

  return (
    <>
      <Panel
        title={t({ en: "Readings table", id: "Tabel bacaan" })}
        action={
          <div className="flex flex-wrap gap-1.5">
            {RANGES.map((r) => (
              <Pill key={r.key} active={r.key === range} onClick={() => choose(() => setRange(r.key))}>
                {rangeLabel(r.key, lang)}
              </Pill>
            ))}
          </div>
        }
      >
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b border-[#0B6477]/8 pb-4">
          {devices.length > 1 ? (
            <div className="w-full max-w-[320px]">
              <Field label={t({ en: "Device", id: "Perangkat" })}>
                <select className={`${inputClass} min-h-[44px] lg:min-h-[38px]`} value={deviceId} onChange={(e) => choose(() => setDeviceId(e.target.value))}>
                  <option value="">{t({ en: `All devices (${devices.length})`, id: `Semua perangkat (${devices.length})` })}</option>
                  {devices.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name || d.source_id}
                      {d.zone ? ` · ${d.zone}` : ""}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          ) : (
            <span />
          )}
          <p className="text-[13px] text-[#4F6B73]" style={body} aria-live="polite">
            {!loaded
              ? t({ en: "Reading the stored values…", id: "Membaca nilai tersimpan…" })
              : rows.length
                ? t({
                    en: `Rows ${fmt(at * PAGE + 1)}–${fmt(at * PAGE + shown.length)} of ${fmt(rows.length)}, newest first · times in WIB`,
                    id: `Baris ${fmt(at * PAGE + 1)}–${fmt(at * PAGE + shown.length)} dari ${fmt(rows.length)}, terbaru di atas · waktu WIB`,
                  })
                : ""}
          </p>
        </div>

        {loaded?.error === "too-many" ? (
          <Notice>
            {t({
              en: `More than ${fmt(EXPORT_MAX_ROWS)} readings in this period. Pick a shorter period or one device.`,
              id: `Lebih dari ${fmt(EXPORT_MAX_ROWS)} bacaan di periode ini. Pilih periode yang lebih pendek atau satu perangkat.`,
            })}
          </Notice>
        ) : loaded?.error ? (
          <Notice tone="bad">{t({ en: `Could not read the values: ${loaded.error}`, id: `Nilai tidak bisa dibaca: ${loaded.error}` })}</Notice>
        ) : !loaded || !table ? (
          <div className="h-[420px] rounded-xl bg-[#0B6477]/[0.04]" aria-hidden="true" />
        ) : rows.length === 0 ? (
          <p className="py-10 text-center text-[14px] text-[#4F6B73]" style={body}>
            {t({ en: "No readings were stored in this period.", id: "Tidak ada bacaan yang tersimpan di periode ini." })}
          </p>
        ) : (
          <>
            {/* Scrolls both ways inside its own frame: the header row stays on top and the
                time column stays on the left, so every value keeps its labels. */}
            <div className="-mx-5 max-h-[min(640px,70vh)] overflow-auto overscroll-contain" tabIndex={0} aria-label={t({ en: "Readings table", id: "Tabel bacaan" })}>
              <table className="w-full min-w-max border-separate border-spacing-0 text-left text-[14px] tabular-nums" style={body}>
                <thead className="sticky top-0 z-[2]">
                  <tr className="text-[12px] text-[#4F6B73]">
                    <th scope="col" className="sticky left-0 z-[1] border-b border-[#0B6477]/10 bg-white py-2.5 pl-5 pr-4 font-medium shadow-[1px_0_0_rgba(11,100,119,0.10)]">
                      {t({ en: "Time (WIB)", id: "Waktu (WIB)" })}
                    </th>
                    {!oneDevice && (
                      <th scope="col" className="border-b border-[#0B6477]/10 bg-white py-2.5 pl-4 pr-4 font-medium">
                        {t({ en: "Device", id: "Perangkat" })}
                      </th>
                    )}
                    {table.metrics.map((m) => {
                      const unit = metricMeta(m).unit;
                      return (
                        <th key={m} scope="col" className="whitespace-nowrap border-b border-[#0B6477]/10 bg-white py-2.5 pr-5 text-right font-medium">
                          {metricLabel(m, lang)}
                          {unit && <span className="ml-1 font-normal">({unit})</span>}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r) => {
                    const d = byId.get(r.device);
                    return (
                      <tr key={`${r.device}|${r.ts}`} className="group [&>*]:border-b [&>*]:border-[#0B6477]/[0.06] [&>*]:group-hover:bg-[#FAFCFB] last:[&>*]:border-0">
                        <th scope="row" className="sticky left-0 whitespace-nowrap bg-white py-2 pl-5 pr-4 text-left font-normal shadow-[1px_0_0_rgba(11,100,119,0.10)] text-neutral-800">{wibStamp(r.ts)}</th>
                        {!oneDevice && <td className="whitespace-nowrap bg-white py-2 pl-4 pr-4 text-[#36525A]">{d?.name || d?.source_id || "?"}</td>}
                        {table.metrics.map((m) => (
                          <td key={m} className="whitespace-nowrap bg-white py-2 pr-5 text-right text-neutral-900">
                            {r.values.has(m) ? fmtMetric(m, r.values.get(m), lang, false) : <span className="text-[#4F6B73]/60">–</span>}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {pages > 1 && (
              <div className="mt-4 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPage(at - 1)}
                  disabled={at === 0}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-[#DCE7E8] bg-white px-3 text-[13px] font-medium text-[#0F2F36] transition-colors hover:border-[#14919B] disabled:cursor-not-allowed disabled:opacity-40 lg:min-h-[34px]"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  {t({ en: "Newer", id: "Lebih baru" })}
                </button>
                <span className="px-1 text-[13px] text-[#4F6B73]" style={body}>
                  {fmt(at + 1)} / {fmt(pages)}
                </span>
                <button
                  type="button"
                  onClick={() => setPage(at + 1)}
                  disabled={at >= pages - 1}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-[#DCE7E8] bg-white px-3 text-[13px] font-medium text-[#0F2F36] transition-colors hover:border-[#14919B] disabled:cursor-not-allowed disabled:opacity-40 lg:min-h-[34px]"
                >
                  {t({ en: "Older", id: "Lebih lama" })}
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </>
        )}
      </Panel>
      <div className="mt-4">
        <ExportPanel />
      </div>
    </>
  );
}
