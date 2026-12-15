import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { body } from "../../lib/fonts";
import { Panel, Pill } from "../dashboard/parts";
import { Field, PrimaryButton, inputClass } from "../erp/page";
import { useSiteData } from "./FieldData";
import { metricLabel, rangeLabel } from "./parts";
import { RANGES, type RangeKey } from "../../lib/edge/field";
import { EXPORT_MAX_DAYS, EXPORT_MAX_ROWS, downloadCsv, exportFileName, readingsCsv, wibDayRange, wibToday } from "../../lib/edge/export";
import { useLang, useT } from "../../lib/i18n";

// Download the selected site's stored readings (10-minute averages) as a CSV file,
// for Excel, Google Sheets, Python or R. Anyone who may read the site may download it.

type Period = RangeKey | "custom";

const DAY = 86_400_000;
// Readings older than this are pruned (edge_prune keeps 400 days).
const KEPT_DAYS = 400;

export function ExportPanel() {
  const { site, snap, loadReadings, sample } = useSiteData();
  const t = useT();
  const lang = useLang();
  const today = wibToday();
  const weekAgo = wibToday(Date.now() - 6 * DAY);

  const [period, setPeriod] = useState<Period>("7d");
  const [from, setFrom] = useState(weekAgo);
  const [to, setTo] = useState(today);
  const [deviceId, setDeviceId] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [note, setNote] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);

  const devices = snap.devices.filter((d) => d.metrics.length > 0);
  const fmt = (n: number) => n.toLocaleString(lang === "id" ? "id-ID" : "en-US");

  const span = (): { from: string; to: string } | null => {
    if (period === "custom") return wibDayRange(from, to);
    const hours = RANGES.find((r) => r.key === period)?.hours ?? 24;
    const end = Date.now();
    return { from: new Date(end - hours * 3_600_000).toISOString(), to: new Date(end).toISOString() };
  };

  const run = async () => {
    const range = span();
    if (!range) {
      setNote({
        tone: "bad",
        text: t({
          en: `Pick a start date on or before the end date, at most ${EXPORT_MAX_DAYS} days apart.`,
          id: `Pilih tanggal mulai yang sama atau sebelum tanggal akhir, paling jauh ${EXPORT_MAX_DAYS} hari.`,
        }),
      });
      return;
    }
    setBusy(true);
    setProgress(0);
    setNote(null);
    const res = await loadReadings(range.from, range.to, { deviceId: deviceId || undefined, max: EXPORT_MAX_ROWS, onProgress: setProgress });
    setBusy(false);
    if (res.error === "too-many") {
      setNote({
        tone: "bad",
        text: t({
          en: `More than ${fmt(EXPORT_MAX_ROWS)} readings in this period. Pick a shorter period or one device.`,
          id: `Lebih dari ${fmt(EXPORT_MAX_ROWS)} bacaan di periode ini. Pilih periode yang lebih pendek atau satu perangkat.`,
        }),
      });
      return;
    }
    if (res.error) {
      setNote({ tone: "bad", text: t({ en: `Could not fetch the readings: ${res.error}`, id: `Bacaan tidak bisa diambil: ${res.error}` }) });
      return;
    }
    if (res.data.length === 0) {
      setNote({ tone: "bad", text: t({ en: "No readings were stored in this period.", id: "Tidak ada bacaan yang tersimpan di periode ini." }) });
      return;
    }
    const csv = readingsCsv(snap.devices, res.data, { lang, label: (m) => metricLabel(m, lang) });
    const lines = csv.split("\r\n").length - 1;
    downloadCsv(exportFileName(site.code, range.from, range.to), csv);
    setNote({
      tone: "ok",
      text: t({
        en: `Saved ${fmt(lines)} rows (${fmt(res.data.length)} readings).`,
        id: `Tersimpan ${fmt(lines)} baris (${fmt(res.data.length)} bacaan).`,
      }),
    });
  };

  const minDate = wibToday(Date.now() - KEPT_DAYS * DAY);

  return (
    <Panel title={t({ en: "Download data", id: "Unduh data" })}>
      <p className="mb-4 max-w-[640px] text-[13px] leading-relaxed text-neutral-600" style={body}>
        {t({
          en: "Every stored reading (10-minute averages) as a CSV file for Excel, Google Sheets, Python or R. One row per device and time, one column per value, times in WIB.",
          id: "Semua bacaan tersimpan (rata-rata 10 menit) sebagai file CSV untuk Excel, Google Sheets, Python, atau R. Satu baris per perangkat dan waktu, satu kolom per nilai, waktu dalam WIB.",
        })}
        {sample && t({ en: " This is sample data.", id: " Ini data contoh." })}
      </p>

      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="w-14 shrink-0 text-[11px] text-[#4F6B73]" style={body}>
            {t({ en: "Period", id: "Periode" })}
          </span>
          {RANGES.map((r) => (
            <Pill key={r.key} active={period === r.key} onClick={() => setPeriod(r.key)}>
              {rangeLabel(r.key, lang)}
            </Pill>
          ))}
          <Pill active={period === "custom"} onClick={() => setPeriod("custom")}>
            {t({ en: "Pick dates", id: "Pilih tanggal" })}
          </Pill>
        </div>

        {period === "custom" && (
          <div className="grid max-w-[420px] grid-cols-2 gap-3">
            <Field label={t({ en: "From", id: "Dari" })}>
              <input type="date" className={`${inputClass} min-h-[44px]`} value={from} min={minDate} max={today} onChange={(e) => setFrom(e.target.value)} />
            </Field>
            <Field label={t({ en: "To", id: "Sampai" })}>
              <input type="date" className={`${inputClass} min-h-[44px]`} value={to} min={minDate} max={today} onChange={(e) => setTo(e.target.value)} />
            </Field>
          </div>
        )}

        {devices.length > 1 && (
          <div className="max-w-[420px]">
            <Field label={t({ en: "Device", id: "Perangkat" })}>
              <select className={`${inputClass} min-h-[44px]`} value={deviceId} onChange={(e) => setDeviceId(e.target.value)}>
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
        )}

        <div className="flex flex-wrap items-center gap-3">
          <PrimaryButton onClick={run} disabled={busy} className="min-h-[44px]">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Download className="h-4 w-4" aria-hidden />}
            {t({ en: "Download CSV", id: "Unduh CSV" })}
          </PrimaryButton>
          <p className="text-[13px]" style={{ ...body, color: note?.tone === "bad" ? "#B42318" : "#0B6477" }} role="status" aria-live="polite">
            {busy
              ? t({ en: `Fetching readings… ${fmt(progress)}`, id: `Mengambil bacaan… ${fmt(progress)}` })
              : note?.text}
          </p>
        </div>
      </div>
    </Panel>
  );
}
