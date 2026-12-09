import { useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, LogIn, LogOut, MapPin, RotateCw, WifiOff } from "lucide-react";
import { jakartaToday } from "../../lib/pf/batch";
import { formatLongDate } from "../../lib/pf/dashboard";
import { useLang, useT } from "../../lib/i18n";
import type { Lang } from "../../lib/i18n-core";
import { LEAVE_STATUS, LEAVE_TYPES, acceptConsent, cancelLeave, clockText, compressPhoto, fetchConsent, fetchMyPersonId, fetchPersonRecords, fetchWorkAreas, formatMinutes, optionLabel, requestLeave, timeOfDay, uploadPhoto, withdrawConsent, workedMinutes, type Attendance, type Fix, type LeaveType } from "../../lib/pf/people";
import { PhotoRequiredError, cancelClockoutRequest, clockInOut, dayStatus, fetchClockoutRequests, geoPermission, locate, locateFailText, needsPhoto, parseClockoutRequest, placeOf, submitClockoutRequest, type ClockoutRequest, type GeoPermission, type LocateFail, type Place } from "../../lib/pf/attendance";
import { ActionNote, DataState, ErpPage, Field, PrimaryButton, SecondaryButton, inputClass, useAction, useLoad } from "./page";
import { Card, Disclosure, Note } from "./ui";
import { isErpDemo } from "../../lib/pf/demo-mode";

// Clocking in and out from a phone. Hours are flexible: one tap in, one tap out. The
// location is taken at that moment only and checked against the work areas; a photo is
// asked for only away from them or without a location. Away is recorded and flagged for
// a person to check, never refused. The time is the server's.

const sectionTitle = "text-[16px] font-medium tracking-[-0.02em] text-[#0F2F36]";
const bigButton = "flex min-h-[64px] w-full items-center justify-center gap-2.5 rounded-2xl px-4 text-[18px] font-semibold tracking-[-0.01em] transition-colors disabled:cursor-not-allowed disabled:opacity-60";

/** Whether the browser says it is connected. It can be wrong one way: online with no real route. */
function useOnline() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return online;
}

function useNow(everyMs = 1000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), everyMs);
    return () => window.clearInterval(id);
  }, [everyMs]);
  return now;
}

const clockParts = (d: Date) => new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23", timeZone: "Asia/Jakarta" }).format(d).split(":");

function ConsentCard({ onAccepted }: { onAccepted: () => Promise<void> }) {
  const action = useAction();
  const t = useT();
  const strong = "font-medium text-[#0F2F36]";
  return (
    <Card className="space-y-3 p-4">
      <h2 className={sectionTitle}>{t({ en: "Before your first clock-in", id: "Sebelum absen pertama" })}</h2>
      <p className="text-[15px] leading-[1.5] text-[#36525A]">{t({ en: "Clocking in uses your phone's location and a selfie. Here is what that means:", id: "Absen memakai lokasi ponsel dan selfie Anda. Artinya:" })}</p>
      <ul className="list-disc space-y-1.5 pl-5 text-[15px] leading-[1.5] text-[#36525A]">
        <li>{t({ en: <><b className={strong}>Only when you press the button.</b> Your location is not tracked at any other time.</>, id: <><b className={strong}>Hanya saat Anda menekan tombol.</b> Lokasi Anda tidak dilacak di waktu lain.</> })}</li>
        <li>{t({ en: <><b className={strong}>A selfie every time:</b> each clock-in and clock-out takes one, because a phone's location alone can be faked.</>, id: <><b className={strong}>Selfie setiap absen:</b> setiap absen masuk dan pulang disertai foto, karena lokasi ponsel saja bisa dipalsukan.</> })}</li>
        <li>{t({ en: <><b className={strong}>Who sees it:</b> you, HR staff and Leadership see photos. Production managers see the times and location flags only.</>, id: <><b className={strong}>Yang melihat:</b> Anda, Staf SDM, dan Pimpinan melihat foto. Manajer produksi hanya melihat jam dan tanda lokasi.</> })}</li>
        <li>{t({ en: <><b className={strong}>Retention:</b> photos are removed after 90 days; your times stay.</>, id: <><b className={strong}>Masa simpan:</b> foto dihapus setelah 90 hari; jam absen tetap tersimpan.</> })}</li>
        <li>{t({ en: <><b className={strong}>You can withdraw</b> at any time; HR staff then record your attendance by hand.</>, id: <><b className={strong}>Anda bisa menarik persetujuan</b> kapan saja; setelah itu Staf SDM mencatat presensi Anda secara manual.</> })}</li>
      </ul>
      <ActionNote action={{ error: action.error, saved: false }} />
      <PrimaryButton className="w-full py-3 text-[16px]" disabled={action.busy} onClick={() => void action.run(async () => { await acceptConsent(); await onAccepted(); })}>{action.busy ? t({ en: "Saving…", id: "Menyimpan…" }) : t({ en: "I agree", id: "Saya setuju" })}</PrimaryButton>
    </Card>
  );
}

const distanceText = (m: number, lang: Lang) => (m < 1000 ? `${m} m` : `${(m / 1000).toFixed(1).replace(".", lang === "id" ? "," : ".")} km`);

function placeText(place: Place, lang: Lang) {
  const id = lang === "id";
  if (place.kind === "inside") return id ? `Di area ${place.area.name}` : `At ${place.area.name}`;
  if (place.kind === "outside") return id ? `${distanceText(place.distance, lang)} dari ${place.area.name}, di luar radius ${place.area.radius_m} m` : `${distanceText(place.distance, lang)} from ${place.area.name}, outside its ${place.area.radius_m} m radius`;
  if (place.kind === "no_area") return id ? "Lokasi kerja belum diatur admin, jadi lokasi tidak bisa dicocokkan." : "No work site is set up yet, so the location cannot be matched.";
  return id ? "Lokasi tidak didapat." : "No location.";
}

type Pending = { direction: "in" | "out"; fix: Fix; place: Place; fail: LocateFail | null };

function ClockPanel({ person, areas, records, today, onDone }: { person: string; areas: Parameters<typeof placeOf>[1]; records: Attendance[]; today: string; onDone: () => Promise<void> }) {
  const t = useT();
  const lang = useLang();
  const now = useNow();
  const online = useOnline();
  const photoInput = useRef<HTMLInputElement>(null);
  const [permission, setPermission] = useState<GeoPermission>("unknown");
  const [step, setStep] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [lastPlace, setLastPlace] = useState<Place | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const action = useAction();
  const status = dayStatus(records, today, now);
  const direction: "in" | "out" = status.open ? "out" : "in";
  const [hh, mm, ss] = clockParts(now);

  useEffect(() => {
    void geoPermission().then(setPermission);
  }, []);

  const finish = async (dir: "in" | "out", place: Place) => {
    await onDone();
    setPending(null);
    setLastPlace(place);
    const at = timeOfDay(new Date().toISOString());
    const what = dir === "in" ? t({ en: "Clock-in", id: "Absen masuk" }) : t({ en: "Clock-out", id: "Absen pulang" });
    setDone(place.kind === "inside" ? t({ en: `${what} recorded at ${at}, with a photo.`, id: `${what} tercatat pukul ${at}, dengan foto.` }) : t({ en: `${what} recorded at ${at}, with a photo. It is flagged for a coordinator to check.`, id: `${what} tercatat pukul ${at}, dengan foto. Absen ini ditandai untuk dicek koordinator.` }));
    if ("vibrate" in navigator) navigator.vibrate?.(40);
    void geoPermission().then(setPermission);
  };

  const press = async () => {
    setDone(null);
    // The demo keeps nothing, so it does not ask the phone for its location either.
    if (isErpDemo()) {
      setDone(t({ en: "Nothing is recorded in this view, and your location is not read.", id: "Tidak ada yang dicatat di tampilan ini, dan lokasi Anda tidak dibaca." }));
      return;
    }
    await action.run(async () => {
      setStep(t({ en: "Getting your location…", id: "Mengambil lokasi…" }));
      const located = await locate();
      void geoPermission().then(setPermission);
      const place = placeOf(located.fix, areas);
      setLastPlace(place);
      if (needsPhoto(place)) {
        setPending({ direction, fix: located.fix, place, fail: located.fail });
        return;
      }
      setStep(t({ en: "Saving…", id: "Menyimpan…" }));
      try {
        await clockInOut(direction, located.fix, null);
      } catch (e) {
        // The server judged the location differently, or this database still asks for a photo every time.
        if (e instanceof PhotoRequiredError || (e instanceof Error && /photo is required/i.test(e.message))) {
          setPending({ direction, fix: located.fix, place: { kind: "no_fix" }, fail: null });
          return;
        }
        throw e;
      }
      await finish(direction, place);
    });
    setStep(null);
  };

  const withPhoto = async (file: File) => {
    if (!pending) return;
    const { direction: dir, fix, place } = pending;
    await action.run(async () => {
      setStep(t({ en: "Processing photo…", id: "Memproses foto…" }));
      const photo = await compressPhoto(file);
      setStep(t({ en: "Uploading photo…", id: "Mengunggah foto…" }));
      const path = await uploadPhoto(person, photo, lang);
      setStep(t({ en: "Saving…", id: "Menyimpan…" }));
      await clockInOut(dir, fix, path);
      await finish(dir, place);
    });
    setStep(null);
    if (photoInput.current) photoInput.current.value = "";
  };

  const busy = action.busy;
  const label = direction === "in" ? t({ en: "Clock in", id: "Absen masuk" }) : t({ en: "Clock out", id: "Absen pulang" });

  return (
    <section aria-label={t({ en: "Clock in and out", id: "Absen masuk dan pulang" })} className="overflow-hidden rounded-3xl bg-[#08313A] text-white shadow-[0_10px_30px_-12px_rgba(8,49,58,0.5)]">
      <div className="px-5 pb-4 pt-5">
        <p className="text-[13px] font-medium tracking-[0.03em] text-[#80ED99]">{formatLongDate(today, lang)}</p>
        <p className="mt-1 font-semibold tabular-nums tracking-[-0.03em]">
          <span className="sr-only">{t({ en: `Time now ${hh}.${mm}`, id: `Jam sekarang ${hh}.${mm}` })}</span>
          <span aria-hidden="true" className="text-[52px] leading-none">{hh}.{mm}</span>
          <span aria-hidden="true" className="ml-1 text-[20px] text-white/50">{ss}</span>
          <span aria-hidden="true" className="ml-2 text-[14px] font-medium tracking-normal text-white/60">WIB</span>
        </p>
        <p className="mt-3 text-[15px] leading-[1.45] text-white/85">
          {status.state === "working" && status.open ? (
            <>{t({ en: "Working since", id: "Bekerja sejak" })} <b className="font-semibold text-white">{timeOfDay(status.open.clock_in)}</b> · {formatMinutes(status.minutes, lang)}</>
          ) : status.state === "done" ? (
            <>{t({ en: "Done for today", id: "Selesai hari ini" })} · {formatMinutes(status.minutes, lang)}. {t({ en: "Clock in again only if you come back to work.", id: "Absen masuk lagi hanya jika Anda kembali bekerja." })}</>
          ) : (
            t({ en: "Not clocked in yet today.", id: "Belum absen masuk hari ini." })
          )}
        </p>
      </div>

      <div className="space-y-3 bg-white/[0.04] px-5 pb-5 pt-4">
        {!online && (
          <p className="flex items-start gap-2 rounded-xl bg-[#FFF6E5] px-3 py-2.5 text-[14px] leading-[1.45] text-[#6B4505]">
            <WifiOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            {t({ en: "You are offline. Clocking in needs the internet, because the time is taken by the server when it arrives. The button works again once you are connected.", id: "Anda sedang offline. Absen butuh internet, karena jam dicatat oleh server saat absen diterima. Tombol aktif lagi setelah tersambung." })}
          </p>
        )}

        {pending ? (
          <div className="space-y-3 rounded-2xl bg-white p-4 text-[#0F2F36]">
            <p className="flex items-start gap-2 text-[15px] font-medium leading-[1.45]"><Camera className="mt-0.5 h-5 w-5 shrink-0 text-[#0B6477]" aria-hidden />{t({ en: "Take a selfie to finish", id: "Ambil selfie untuk menyelesaikan" })}</p>
            <p className="text-[14px] leading-[1.5] text-[#36525A]">{pending.fail ? locateFailText(pending.fail, lang) : placeText(pending.place, lang)}</p>
            <p className="text-[14px] leading-[1.5] text-[#36525A]">{pending.place.kind === "inside" ? t({ en: "Every clock-in comes with a selfie. It is kept for 90 days.", id: "Setiap absen disertai selfie. Foto disimpan 90 hari." }) : t({ en: "Take a selfie to complete it. It is still recorded, and marked for a coordinator to check.", id: "Ambil foto selfie untuk melengkapinya. Absen tetap tercatat, dan ditandai untuk dicek koordinator." })}</p>
            <input ref={photoInput} type="file" accept="image/*" capture="user" className="sr-only" aria-label={t({ en: "Photo", id: "Foto" })} onChange={(e) => { const f = e.target.files?.[0]; if (f) void withPhoto(f); }} />
            <button type="button" disabled={busy || !online} onClick={() => photoInput.current?.click()} className={`${bigButton} bg-[#45DFB1] text-[#0B2A22] hover:bg-[#80ED99]`}>
              <Camera className="h-6 w-6" aria-hidden /> {step ?? t({ en: `Take photo and ${direction === "in" ? "clock in" : "clock out"}`, id: `Ambil foto dan ${direction === "in" ? "absen masuk" : "absen pulang"}` })}
            </button>
            <div className="grid grid-cols-2 gap-2">
              <SecondaryButton disabled={busy} onClick={() => { setPending(null); void press(); }}><RotateCw className="h-4 w-4" aria-hidden /> {t({ en: "Try location again", id: "Coba lokasi lagi" })}</SecondaryButton>
              <SecondaryButton disabled={busy} onClick={() => setPending(null)}>{t({ en: "Cancel", id: "Batal" })}</SecondaryButton>
            </div>
          </div>
        ) : (
          <button type="button" disabled={busy || !online} onClick={() => void press()} className={`${bigButton} ${direction === "in" ? "bg-[#45DFB1] text-[#0B2A22] hover:bg-[#80ED99]" : "bg-white text-[#08313A] hover:bg-[#E3F7F0]"}`}>
            {direction === "in" ? <LogIn className="h-6 w-6" aria-hidden /> : <LogOut className="h-6 w-6" aria-hidden />}
            {step ?? label}
          </button>
        )}

        {done && <p role="status" className="flex items-start gap-2 text-[15px] font-medium leading-[1.45] text-[#80ED99]"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />{done}</p>}
        {action.error && <div className="rounded-xl bg-white p-3"><ActionNote action={{ error: action.error, saved: false }} /></div>}

        {!pending && <p className="flex items-start gap-2 text-[13.5px] leading-[1.45] text-white/70">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>
            {lastPlace && lastPlace.kind !== "no_fix" ? placeText(lastPlace, lang) : permission === "denied" ? locateFailText("denied", lang) : permission === "granted" ? t({ en: "Location is allowed. It is taken once when you press the button.", id: "Lokasi diizinkan. Diambil sekali saat Anda menekan tombol." }) : t({ en: "Your browser asks to use your location the first time. Allow it, then take a selfie to clock in.", id: "Browser akan meminta izin lokasi saat pertama kali. Izinkan, lalu ambil selfie untuk absen." })}
          </span>
        </p>}
      </div>
    </section>
  );
}

function MissedCard({ record, request, onDone }: { record: Attendance; request: ClockoutRequest | null; onDone: () => Promise<void> }) {
  const t = useT();
  const lang = useLang();
  const [date, setDate] = useState(record.work_date);
  const [time, setTime] = useState("");
  const [why, setWhy] = useState("");
  const action = useAction();
  const cancel = useAction();
  const waiting = request?.status === "diajukan";
  const submit = async () => {
    const parsed = parseClockoutRequest(date, time, record.clock_in, new Date(), lang);
    if (parsed.error !== null) return action.setError(parsed.error);
    await action.run(async () => {
      await submitClockoutRequest(record.id, parsed.iso, why);
      await onDone();
    });
  };
  return (
    <Card className="space-y-3 border-[#F0D9A8] p-4">
      <div>
        <h2 className={sectionTitle}>{t({ en: "Missed clock-out", id: "Lupa absen pulang" })} · {formatLongDate(record.work_date, lang)}</h2>
        <p className="mt-0.5 text-[14px] text-[#4F6B73]">{t({ en: "Clocked in at", id: "Masuk pukul" })} <span className="tabular-nums">{timeOfDay(record.clock_in)}</span>{t({ en: ", with no clock-out.", id: ", tanpa absen pulang." })}</p>
      </div>
      {waiting ? (
        <>
          <p className="rounded-xl bg-[#FFF6E5] px-3 py-2.5 text-[14px] leading-[1.45] text-[#6B4505]">{t({ en: `You asked for ${timeOfDay(request!.requested_out)}. Waiting for HR staff to approve.`, id: `Anda mengajukan pukul ${timeOfDay(request!.requested_out)}. Menunggu persetujuan Staf SDM.` })}</p>
          <ActionNote action={{ error: cancel.error, saved: false }} />
          <SecondaryButton disabled={cancel.busy} onClick={() => void cancel.run(async () => { await cancelClockoutRequest(request!.id); await onDone(); })}>{t({ en: "Withdraw request", id: "Batalkan pengajuan" })}</SecondaryButton>
        </>
      ) : (
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
          {request?.status === "ditolak" && <Note tone="warn">{t({ en: "Your last request was rejected", id: "Pengajuan sebelumnya ditolak" })}{request.decide_note ? `: ${request.decide_note}` : "."}</Note>}
          <p className="text-[14px] leading-[1.5] text-[#36525A]">{t({ en: "Fill in when you left. HR staff check it before it counts.", id: "Isi jam Anda pulang. Staf SDM memeriksanya sebelum dihitung." })}</p>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t({ en: "Date", id: "Tanggal" })}><input type="date" className={`${inputClass} min-h-[44px]`} value={date} min={record.work_date} onChange={(e) => setDate(e.target.value)} /></Field>
            <Field label={t({ en: "Time left", id: "Jam pulang" })}><input type="time" required className={`${inputClass} min-h-[44px]`} value={time} onChange={(e) => setTime(e.target.value)} /></Field>
          </div>
          <Field label={t({ en: "Note (optional)", id: "Catatan (opsional)" })}><input className={`${inputClass} min-h-[44px]`} value={why} onChange={(e) => setWhy(e.target.value)} placeholder={t({ en: "e.g. phone battery ran out", id: "mis. baterai ponsel habis" })} /></Field>
          <ActionNote action={{ error: action.error, saved: false }} />
          <PrimaryButton type="submit" className="w-full py-3 text-[16px]" disabled={action.busy}>{action.busy ? t({ en: "Sending…", id: "Mengirim…" }) : t({ en: "Send to HR staff", id: "Kirim ke Staf SDM" })}</PrimaryButton>
        </form>
      )}
    </Card>
  );
}

function History({ records, requests, today }: { records: Attendance[]; requests: ClockoutRequest[]; today: string }) {
  const t = useT();
  const lang = useLang();
  const waiting = new Set(requests.filter((r) => r.status === "diajukan").map((r) => r.attendance_id));
  return (
    <Card>
      <h2 className={`${sectionTitle} px-4 py-3`}>{t({ en: "Recent days", id: "Riwayat terakhir" })}</h2>
      {records.length === 0 ? <p className="border-t border-[#EDF2F2] px-4 py-3 text-[14px] text-[#4F6B73]">{t({ en: "Nothing yet. Your clock-ins appear here.", id: "Belum ada. Absen Anda akan muncul di sini." })}</p> : (
        <ul>
          {records.slice(0, 10).map((r) => {
            const worked = workedMinutes(r);
            const missed = !r.clock_out && (r.missed_out || r.work_date < today);
            return (
              <li key={r.id} className="flex min-h-[56px] items-center justify-between gap-3 border-t border-[#EDF2F2] px-4 py-2.5">
                <span className="min-w-0">
                  <span className="block text-[15px] font-medium text-[#0F2F36]">{formatLongDate(r.work_date, lang)}</span>
                  <span className="block text-[14px] tabular-nums text-[#4F6B73]">{timeOfDay(r.clock_in)} {t({ en: "to", id: "s.d." })} {r.clock_out ? timeOfDay(r.clock_out) : missed ? "-" : t({ en: "now", id: "sekarang" })}</span>
                </span>
                <span className="shrink-0 text-right text-[13.5px]">
                  {worked !== null ? <span className="tabular-nums text-[#0F2F36]">{formatMinutes(worked, lang)}</span> : waiting.has(r.id) ? <span className="rounded-md bg-[#FFF6E5] px-2 py-0.5 font-medium text-[#8A5A07]">{t({ en: "Waiting", id: "Menunggu" })}</span> : missed ? <span className="rounded-md bg-[#FFF6E5] px-2 py-0.5 font-medium text-[#8A5A07]">{t({ en: "No clock-out", id: "Belum pulang" })}</span> : <span className="rounded-md bg-[#E3F4F4] px-2 py-0.5 font-medium text-[#0B6477]">{t({ en: "Working", id: "Bekerja" })}</span>}
                  {r.source === "manual" && <span className="mt-0.5 block text-[12.5px] text-[#4F6B73]">{t({ en: "by hand", id: "manual" })}</span>}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function LeaveForm({ onSaved }: { onSaved: () => Promise<void> }) {
  const today = jakartaToday();
  const [type, setType] = useState<LeaveType>("izin");
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState(today);
  const [why, setWhy] = useState("");
  const action = useAction();
  const t = useT();
  const lang = useLang();
  const submit = async () => {
    if (end < start) return action.setError(t({ en: "The end date is before the start date.", id: "Tanggal selesai sebelum tanggal mulai." }));
    const saved = await action.run(async () => {
      await requestLeave(null, type, start, end, why);
      await onSaved();
    });
    if (saved) setWhy("");
  };
  return (
    <Card className="p-4">
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <Field label={t({ en: "Type", id: "Jenis" })}>
          <select className={`${inputClass} min-h-[44px]`} value={type} onChange={(e) => setType(e.target.value as LeaveType)}>
            {LEAVE_TYPES.map((o) => <option key={o.key} value={o.key}>{optionLabel(o, lang)}</option>)}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t({ en: "Starts", id: "Mulai" })}><input type="date" className={`${inputClass} min-h-[44px]`} value={start} onChange={(e) => { setStart(e.target.value); if (end < e.target.value) setEnd(e.target.value); }} /></Field>
          <Field label={t({ en: "To", id: "Sampai" })}><input type="date" className={`${inputClass} min-h-[44px]`} min={start} value={end} onChange={(e) => setEnd(e.target.value)} /></Field>
        </div>
        <Field label={t({ en: "Reason", id: "Alasan" })}><input className={`${inputClass} min-h-[44px]`} value={why} onChange={(e) => setWhy(e.target.value)} /></Field>
        <ActionNote action={action} />
        <PrimaryButton type="submit" className="w-full py-3 text-[16px]" disabled={action.busy}>{action.busy ? t({ en: "Sending…", id: "Mengirim…" }) : t({ en: "Submit", id: "Ajukan" })}</PrimaryButton>
      </form>
    </Card>
  );
}

/** Requests need pf-attendance-flex.sql. Before it runs, the page still clocks in, without them. */
async function requestsOrNone(person: string): Promise<{ requests: ClockoutRequest[]; requestsReady: boolean }> {
  try {
    return { requests: await fetchClockoutRequests(person), requestsReady: true };
  } catch {
    return { requests: [], requestsReady: false };
  }
}

export default function AttendancePage() {
  const today = jakartaToday();
  const t = useT();
  const lang = useLang();
  const state = useLoad(async () => {
    const person = await fetchMyPersonId();
    // DataState treats null as still loading, so a missing person is an object of its own.
    if (!person) return { linked: false as const };
    const [consent, records, areas, requests] = await Promise.all([fetchConsent(person), fetchPersonRecords(person), fetchWorkAreas(), requestsOrNone(person)]);
    return { linked: true as const, person, consent, ...records, areas, ...requests };
  });
  const withdraw = useAction();
  const cancel = useAction();
  const [cancelling, setCancelling] = useState<string | null>(null);

  return (
    <ErpPage eyebrow={t({ en: "Team", id: "Tim" })} title={t({ en: "Clock in", id: "Absen" })} sub={t({ en: "Flexible hours: clock in when you start, clock out when you leave.", id: "Jam kerja fleksibel: absen masuk saat mulai, absen pulang saat selesai." })}>
      <DataState state={state}>
        {(data) => {
          if (!data.linked) return <Card className="p-4 text-[15px] leading-[1.5] text-[#4F6B73]">{t({ en: "Your account is not in the people records yet. Ask HR staff to connect it, then reload this page.", id: "Akun Anda belum ada di data personel. Minta Staf SDM menghubungkannya, lalu muat ulang halaman ini." })}</Card>;
          const { person, consent, attendance, shifts, leaves, areas, requests, requestsReady } = data;
          const agreed = !!consent && !consent.withdrawn_at;
          const status = dayStatus(attendance, today);
          const todayShifts = shifts.filter((s) => s.work_date === today);
          const latestRequest = (attendanceId: string) => requests.find((r) => r.attendance_id === attendanceId) ?? null;
          return (
            <div className="mx-auto grid max-w-[480px] grid-cols-1 items-start gap-4 lg:max-w-none lg:grid-cols-[minmax(0,460px)_minmax(0,1fr)]">
              <div className="min-w-0 space-y-4">
                {agreed ? (
                  <ClockPanel person={person} areas={areas} records={attendance} today={today} onDone={state.reload} />
                ) : (
                  <>
                    {consent?.withdrawn_at && <Note>{t({ en: "You have withdrawn consent, so HR staff record your attendance by hand. You can agree again below.", id: "Anda sudah menarik persetujuan, jadi Staf SDM mencatat presensi Anda secara manual. Anda bisa menyetujui lagi di bawah." })}</Note>}
                    <ConsentCard onAccepted={state.reload} />
                  </>
                )}
                {todayShifts.length > 0 && (
                  <p className="px-1 text-[14px] text-[#4F6B73]">{t({ en: "Planned today:", id: "Rencana hari ini:" })} {todayShifts.map((s) => `${clockText(s.start_at)}–${clockText(s.end_at)}${s.area_name ? ` · ${s.area_name}` : ""}`).join(", ")}</p>
                )}
                {requestsReady
                  ? status.missed.slice(0, 3).map((r) => <MissedCard key={r.id} record={r} request={latestRequest(r.id)} onDone={state.reload} />)
                  : status.missed.length > 0 && <Note tone="warn">{t({ en: "A clock-out is missing on an earlier day. Ask HR staff to fill it in.", id: "Ada absen pulang yang terlewat di hari sebelumnya. Minta Staf SDM mengisinya." })}</Note>}
              </div>
              <div className="min-w-0 space-y-4">
                <History records={attendance} requests={requests} today={today} />
                {leaves.length > 0 && (
                  <Card>
                    <h2 className={`${sectionTitle} px-4 py-3`}>{t({ en: "My leave requests", id: "Pengajuan izin saya" })}</h2>
                    <ul>
                      {leaves.slice(0, 6).map((l) => (
                        <li key={l.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-[#EDF2F2] px-4 py-2.5 text-[14px]">
                          <span className="min-w-0">
                            <span className="font-medium text-[#0F2F36]">{optionLabel(LEAVE_TYPES.find((o) => o.key === l.type), lang)}</span>
                            <span className="block text-[13.5px] text-[#4F6B73]">{formatLongDate(l.start_date, lang)}{l.end_date !== l.start_date ? ` ${t({ en: "to", id: "s.d." })} ${formatLongDate(l.end_date, lang)}` : ""}{l.decide_note ? ` · ${l.decide_note}` : ""}</span>
                          </span>
                          <span className="flex items-center gap-2">
                            <span className={`rounded-md px-2 py-0.5 text-[12.5px] font-medium ${LEAVE_STATUS[l.status].className}`}>{optionLabel(LEAVE_STATUS[l.status], lang)}</span>
                            {l.status === "diajukan" && (cancelling === l.id ? (
                              <>
                                <button type="button" disabled={cancel.busy} onClick={() => void cancel.run(async () => { await cancelLeave(l.id); setCancelling(null); await state.reload(); })} className="min-h-[44px] px-1 text-[14px] font-medium text-[#B3362C] hover:underline disabled:opacity-50">{t({ en: "Yes, cancel it", id: "Ya, batalkan" })}</button>
                                <button type="button" disabled={cancel.busy} onClick={() => setCancelling(null)} className="min-h-[44px] px-1 text-[14px] font-medium text-[#4F6B73] hover:text-[#0F2F36]">{t({ en: "Keep", id: "Tidak" })}</button>
                              </>
                            ) : (
                              <button type="button" disabled={cancel.busy} onClick={() => setCancelling(l.id)} className="min-h-[44px] px-1 text-[14px] font-medium text-[#4F6B73] hover:text-[#B3362C]">{t({ en: "Cancel", id: "Batalkan" })}</button>
                            ))}
                          </span>
                        </li>
                      ))}
                    </ul>
                    {cancel.error && <div className="border-t border-[#EDF2F2] px-4 py-2.5"><ActionNote action={{ error: cancel.error, saved: false }} /></div>}
                  </Card>
                )}
                <Disclosure title={t({ en: "Request leave, sick leave or time off", id: "Ajukan izin, sakit, atau cuti" })}><LeaveForm onSaved={state.reload} /></Disclosure>
                {agreed && (
                  <Disclosure title={t({ en: "Withdraw consent for location and photo", id: "Tarik persetujuan lokasi dan foto" })}>
                    <Card className="space-y-2 p-4">
                      <p className="text-[14px] leading-[1.5] text-[#4F6B73]">{t({ en: "You will no longer clock in from your phone; HR staff record your attendance by hand. Existing photos still follow the 90-day retention.", id: "Anda tidak lagi absen dari ponsel; Staf SDM mencatat presensi Anda secara manual. Foto yang sudah ada tetap mengikuti masa simpan 90 hari." })}</p>
                      <ActionNote action={{ error: withdraw.error, saved: false }} />
                      <SecondaryButton disabled={withdraw.busy} onClick={() => void withdraw.run(async () => { await withdrawConsent(); await state.reload(); })}>{t({ en: "Yes, withdraw consent", id: "Ya, tarik persetujuan" })}</SecondaryButton>
                    </Card>
                  </Disclosure>
                )}
              </div>
            </div>
          );
        }}
      </DataState>
    </ErpPage>
  );
}
