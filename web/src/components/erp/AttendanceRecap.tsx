import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { jakartaToday } from "../../lib/pf/batch";
import { useLang, useT } from "../../lib/i18n";
import { buildRecap, detailCsv, downloadText, fetchAttendanceRange, fetchLeavesRange, leaveSummary, monthBounds, recapCsv, shiftMonth } from "../../lib/pf/attendance";
import { formatMinutes, type Person } from "../../lib/pf/people";
import { DataState, SecondaryButton, inputClass, useLoad } from "./page";
import { Card } from "./ui";

// The month at a glance for HR staff: days present and hours worked per person, leave,
// and what is left to check. Hours are flexible, so there is no late or absent count.
// Both CSV files open in Excel as they are.

const monthName = (month: string, lang: string) => new Intl.DateTimeFormat(lang === "id" ? "id-ID" : "en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));

export default function AttendanceRecap({ people }: { people: Person[] }) {
  const t = useT();
  const lang = useLang();
  const thisMonth = jakartaToday().slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  const { from, to } = monthBounds(month);
  const state = useLoad(async () => {
    const [records, leaves] = await Promise.all([fetchAttendanceRange(from, to), fetchLeavesRange(from, to)]);
    return { records, leaves };
  }, [from, to]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <SecondaryButton aria-label={t({ en: "Previous month", id: "Bulan sebelumnya" })} onClick={() => setMonth(shiftMonth(month, -1))}><ChevronLeft className="h-4 w-4" aria-hidden /></SecondaryButton>
        <input type="month" aria-label={t({ en: "Month", id: "Bulan" })} className={`${inputClass} min-h-[44px] max-w-[180px]`} value={month} max={thisMonth} onChange={(e) => e.target.value && setMonth(e.target.value)} />
        <SecondaryButton aria-label={t({ en: "Next month", id: "Bulan berikutnya" })} disabled={month >= thisMonth} onClick={() => setMonth(shiftMonth(month, 1))}><ChevronRight className="h-4 w-4" aria-hidden /></SecondaryButton>
      </div>
      <DataState state={state}>
        {({ records, leaves }) => {
          const rows = buildRecap(people, records, leaves, from, to);
          const totalMinutes = rows.reduce((n, r) => n + r.minutes, 0);
          const open = rows.reduce((n, r) => n + r.open, 0);
          const flagged = rows.reduce((n, r) => n + r.flagged, 0);
          return (
            <Card>
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <h2 className="text-[16px] font-medium tracking-[-0.02em] text-[#0F2F36]">{monthName(month, lang)}</h2>
                  <p className="text-[13px] tabular-nums text-[#4F6B73]">
                    {records.length} {t({ en: "records", id: "catatan" })} · {formatMinutes(totalMinutes, lang)}
                    {open ? ` · ${open} ${t({ en: "without clock-out", id: "belum absen pulang" })}` : ""}
                    {flagged ? ` · ${flagged} ${t({ en: "to check", id: "perlu dicek" })}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <SecondaryButton disabled={rows.length === 0} onClick={() => downloadText(`rekap-absensi-${month}.csv`, recapCsv(rows, lang))}><Download className="h-4 w-4" aria-hidden /> {t({ en: "Summary CSV", id: "CSV ringkasan" })}</SecondaryButton>
                  <SecondaryButton disabled={records.length === 0} onClick={() => downloadText(`rincian-absensi-${month}.csv`, detailCsv(records, lang))}><Download className="h-4 w-4" aria-hidden /> {t({ en: "Detail CSV", id: "CSV rincian" })}</SecondaryButton>
                </div>
              </div>
              {rows.length === 0 ? (
                <p className="border-t border-[#EDF2F2] px-4 py-6 text-center text-[14px] text-[#4F6B73]">{t({ en: "No people or attendance in this month.", id: "Tidak ada personel atau presensi di bulan ini." })}</p>
              ) : (
                <>
                  {/* Phones: one card per person. */}
                  <ul className="border-t border-[#EDF2F2] md:hidden">
                    {rows.map((r) => (
                      <li key={r.personId} className="border-t border-[#EDF2F2] px-4 py-3 first:border-0">
                        <Link to="/erp/people/$id" params={{ id: r.personId }} className="inline-flex min-h-[44px] items-center text-[15px] font-medium text-[#0F2F36] hover:text-[#0B6477]">{r.name}</Link>
                        <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-[14px]">
                          <dt className="text-[#4F6B73]">{t({ en: "Days present", id: "Hari hadir" })}</dt><dd className="text-right tabular-nums text-[#0F2F36]">{r.days}</dd>
                          <dt className="text-[#4F6B73]">{t({ en: "Hours", id: "Jam kerja" })}</dt><dd className="text-right tabular-nums text-[#0F2F36]">{formatMinutes(r.minutes, lang)}</dd>
                          {leaveSummary(r, lang) && <><dt className="text-[#4F6B73]">{t({ en: "Leave", id: "Izin" })}</dt><dd className="text-right text-[#0F2F36]">{leaveSummary(r, lang)}</dd></>}
                          {r.open > 0 && <><dt className="text-[#8A5A07]">{t({ en: "Without clock-out", id: "Belum absen pulang" })}</dt><dd className="text-right tabular-nums font-medium text-[#8A5A07]">{r.open}</dd></>}
                          {r.flagged > 0 && <><dt className="text-[#8A5A07]">{t({ en: "To check", id: "Perlu dicek" })}</dt><dd className="text-right tabular-nums font-medium text-[#8A5A07]">{r.flagged}</dd></>}
                        </dl>
                      </li>
                    ))}
                  </ul>
                  {/* Wider screens: a table. */}
                  <div className="hidden overflow-x-auto border-t border-[#EDF2F2] md:block">
                    <table className="w-full text-left text-[14px]">
                      <thead>
                        <tr className="text-[13px] text-[#4F6B73]">
                          <th className="px-4 py-2 font-medium">{t({ en: "Name", id: "Nama" })}</th>
                          <th className="px-3 py-2 text-right font-medium">{t({ en: "Days present", id: "Hari hadir" })}</th>
                          <th className="px-3 py-2 text-right font-medium">{t({ en: "Hours", id: "Jam kerja" })}</th>
                          <th className="px-3 py-2 font-medium">{t({ en: "Leave", id: "Izin, sakit, cuti" })}</th>
                          <th className="px-3 py-2 text-right font-medium">{t({ en: "Without clock-out", id: "Belum absen pulang" })}</th>
                          <th className="px-3 py-2 text-right font-medium">{t({ en: "By hand", id: "Manual" })}</th>
                          <th className="px-4 py-2 text-right font-medium">{t({ en: "To check", id: "Perlu dicek" })}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((r) => (
                          <tr key={r.personId} className="border-t border-[#EDF2F2]">
                            <td className="px-4 py-2"><Link to="/erp/people/$id" params={{ id: r.personId }} className="font-medium text-[#0F2F36] hover:text-[#0B6477] hover:underline">{r.name}</Link></td>
                            <td className="px-3 py-2 text-right tabular-nums">{r.days}</td>
                            <td className="px-3 py-2 text-right tabular-nums">{formatMinutes(r.minutes, lang)}</td>
                            <td className="px-3 py-2 text-[#36525A]">{leaveSummary(r, lang) || "-"}</td>
                            <td className={`px-3 py-2 text-right tabular-nums ${r.open ? "font-medium text-[#8A5A07]" : "text-[#4F6B73]"}`}>{r.open}</td>
                            <td className="px-3 py-2 text-right tabular-nums text-[#4F6B73]">{r.manual}</td>
                            <td className={`px-4 py-2 text-right tabular-nums ${r.flagged ? "font-medium text-[#8A5A07]" : "text-[#4F6B73]"}`}>{r.flagged}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </Card>
          );
        }}
      </DataState>
    </div>
  );
}
