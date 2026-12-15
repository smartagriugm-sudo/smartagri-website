import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { body } from "../lib/fonts";
import { Panel, Pill } from "../components/dashboard/parts";
import { useSiteData } from "../components/greenhouse/FieldData";
import { Notice, SeriesChart, metricLabel, rangeLabel } from "../components/greenhouse/parts";
import { ExportPanel } from "../components/greenhouse/ExportPanel";
import { headLang, useLang, useT } from "../lib/i18n";
import { RANGES, metricMeta, type RangeKey } from "../lib/edge/field";

const ID = /^[A-Za-z0-9_:.-]{1,80}$/;

export const Route = createFileRoute("/indoor-farming_/dashboard/field/trends")({
  // ?device=<id>&metric=<key>: a reading picked on Overview or Sensors; ?range=: the
  // period shown. All in the address, so a shared link shows the same chart.
  validateSearch: (search: Record<string, unknown>) => ({
    device: typeof search.device === "string" && ID.test(search.device) ? search.device : undefined,
    metric: typeof search.metric === "string" && ID.test(search.metric) ? search.metric : undefined,
    range: RANGES.some((r) => r.key === search.range) ? (search.range as RangeKey) : undefined,
  }),
  component: GreenhouseTrends,
  head: ({ matches }) => ({ meta: [{ title: headLang(matches) === "id" ? "Tren · Greenhouse | agrosphere" : "Trends · Greenhouse | agrosphere" }] }),
});

function GreenhouseTrends() {
  const { snap, site } = useSiteData();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const range: RangeKey = search.range ?? "24h";
  const setRange = (r: RangeKey) => void navigate({ search: (prev) => ({ ...prev, range: r === "24h" ? undefined : r }), replace: true });
  const t = useT();
  const lang = useLang();

  const withMetrics = snap.devices.filter((d) => d.metrics.length > 0);
  const asked = search.device ? withMetrics.find((d) => d.id === search.device) : undefined;
  // A link to a device this site does not have (another site's, or one removed).
  const missing = !!search.device && !asked;
  const device = asked ?? withMetrics[0] ?? null;
  const metric = device ? (device.metrics.includes(search.metric ?? "") ? search.metric! : device.metrics[0]) : null;

  const choose = (deviceId: string, m: string) =>
    void navigate({ search: (prev) => ({ ...prev, device: deviceId, metric: m }), replace: true });

  if (!device || !metric) {
    return (
      <Panel>
        <p className="text-[13px] text-neutral-500" style={body}>
          {t({ en: "This site reports no measured values yet.", id: "Lokasi ini belum melaporkan nilai terukur." })}
        </p>
      </Panel>
    );
  }

  return (
    <>
    {missing && (
      <div className="mb-4">
        <Notice>
          {t({
            en: `The device in this link is not at ${site.name}, so the first device of this site is shown.`,
            id: `Perangkat dalam tautan ini tidak ada di ${site.name}, jadi yang tampil perangkat pertama lokasi ini.`,
          })}
        </Notice>
      </div>
    )}
    <Panel
      title={`${metricLabel(metric, lang)} · ${device.name || device.source_id}`}
      action={
        <div className="flex gap-1.5">
          {RANGES.map((r) => (
            <Pill key={r.key} active={r.key === range} onClick={() => setRange(r.key)}>
              {rangeLabel(r.key, lang)}
            </Pill>
          ))}
        </div>
      }
    >
      <div className="mb-4 flex flex-col gap-2.5 border-b border-[#0B6477]/8 pb-4">
        {withMetrics.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="w-14 shrink-0 text-[11px] text-[#4F6B73]" style={body}>
              {t({ en: "Device", id: "Perangkat" })}
            </span>
            {withMetrics.map((d) => (
              <Pill key={d.id} active={d.id === device.id} onClick={() => choose(d.id, d.metrics.includes(metric) ? metric : d.metrics[0])}>
                {d.name || d.source_id}
              </Pill>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="w-14 shrink-0 text-[11px] text-[#4F6B73]" style={body}>
            {t({ en: "Reading", id: "Bacaan" })}
          </span>
          {device.metrics.map((m) => (
            <Pill key={m} tone={metricMeta(m).color} active={m === metric} onClick={() => choose(device.id, m)}>
              {metricLabel(m, lang)}
            </Pill>
          ))}
        </div>
      </div>
      <SeriesChart deviceId={device.id} deviceName={device.name || device.source_id} metric={metric} range={range} height={300} withStats />
    </Panel>
    <div className="mt-4">
      <ExportPanel />
    </div>
    </>
  );
}
