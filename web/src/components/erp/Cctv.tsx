import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Maximize2, PersonStanding, RefreshCw, Users, Volume2, VolumeX } from "lucide-react";
import { fetchAssets, fetchSeries } from "../../lib/pf/monitoring";
import { CCTV_QUALITY_LABEL, CctvError, PTZ_REFUSED, agoText, cctvErrorText, durationText, feedLabel, fetchBridgeStatus, offlineText, presenceDay, fetchPresence, fetchTicket, movePtz, mseCodecs, peopleText, pictureBox, presenceFor, streamUrl, ticketFresh, type CamPresence, type CctvFeed, type CctvQuality, type CctvTicket, type Presence, type PtzDir } from "../../lib/pf/cctv";
import { useErpAccess } from "./page";
import { useLang, useT, type Bi } from "../../lib/i18n";

// The plant factory cameras (Bardi IDR-IPC-PTZ), shown where each camera sits in the 3D
// model: a small live view on the floating card, and a fuller one with controls in the
// model's camera panel. Video is fMP4 over a WebSocket from go2rtc, through the gateway
// on the bridge, played with Media Source Extensions (ManagedMediaSource on iPhone).
// It stops while the tab is hidden. Setup: docs/setup/SETUP-CCTV.md.
// Person detection runs on the bridge (deteksi.py); the ERP only reads the counts and
// boxes it found, never a picture of its own.

export type CctvPhase = "connecting" | "live" | "paused" | "offline" | "not_set_up" | "not_allowed";

const RETRY_MS = [2000, 5000, 10000, 20000];
const MAX_LAG_S = 1.5;
const FIRST_PICTURE_MS = 12_000;
const STALL_MS = 10_000;

/* ---------------------------------------------------------------- the ticket */

// One ticket serves every view on the page, and only one request is ever in flight.
let shared: CctvTicket | null = null;
let pending: Promise<CctvTicket> | null = null;

function ticket(fresh = false): Promise<CctvTicket> {
  if (fresh) shared = null;
  if (ticketFresh(shared)) return Promise.resolve(shared);
  pending ??= fetchTicket()
    .then((t) => (shared = t))
    .finally(() => (pending = null));
  return pending;
}

/* ------------------------------------------------------------- people seen */

// One poll serves every view on the page: every 3 s, every second while someone shows
// the boxes (they follow people), every 30 s while the bridge cannot be reached, every
// minute when it has no detection, and not at all while the tab is hidden or no view is
// open.
type PresenceState = { status: "idle" | "ok" | "off" | "error"; data: Presence | null };
let presence: PresenceState = { status: "idle", data: null };
const presenceListeners = new Set<() => void>();
let presenceFast = 0;
let presenceTimer: ReturnType<typeof setTimeout> | null = null;
let presenceBusy = false;

function schedulePresence(ms: number) {
  if (presenceTimer) clearTimeout(presenceTimer);
  presenceTimer = setTimeout(() => void pollPresence(), ms);
}

async function pollPresence() {
  presenceTimer = null;
  if (!presenceListeners.size || presenceBusy) return;
  if (document.visibilityState === "visible") {
    presenceBusy = true;
    try {
      const data = await fetchPresence(await ticket());
      presence = data ? { status: "ok", data } : { status: "off", data: null };
    } catch {
      presence = { status: "error", data: null };
    } finally {
      presenceBusy = false;
    }
    presenceListeners.forEach((l) => l());
  }
  if (presenceListeners.size) schedulePresence(presence.status === "off" ? 60_000 : presence.status === "error" ? 30_000 : presenceFast ? 1000 : 3000);
}

function subscribePresence(listener: () => void, fast: boolean) {
  presenceListeners.add(listener);
  if (fast) presenceFast++;
  if (!presenceBusy && (presenceListeners.size === 1 || fast)) schedulePresence(0);
  return () => {
    presenceListeners.delete(listener);
    if (fast) presenceFast--;
    if (!presenceListeners.size && presenceTimer) {
      clearTimeout(presenceTimer);
      presenceTimer = null;
    }
  };
}

/** What person detection sees on this camera; `fast` while boxes are on screen. */
function usePresence(feed: CctvFeed, fast = false): { status: PresenceState["status"]; cam: CamPresence | null } {
  const subscribe = useCallback((l: () => void) => subscribePresence(l, fast), [fast]);
  const state = useSyncExternalStore(subscribe, () => presence, () => presence);
  return { status: state.status, cam: presenceFor(state.data, feed) };
}

/* ---------------------------------------------------------------- the player */

type MediaSourceCtor = typeof MediaSource;

function mediaSourceCtor(): { Ctor: MediaSourceCtor; managed: boolean } | null {
  const w = window as unknown as { ManagedMediaSource?: MediaSourceCtor; MediaSource?: MediaSourceCtor };
  if (w.ManagedMediaSource) return { Ctor: w.ManagedMediaSource, managed: true };
  if (w.MediaSource) return { Ctor: w.MediaSource, managed: false };
  return null;
}

/** Plays one WebSocket stream into the video element; returns a function that stops it. */
function play(video: HTMLVideoElement, url: string, on: { live: () => void; closed: () => void }): () => void {
  const found = mediaSourceCtor();
  if (!found) {
    // Callers expect a stop function back first; report the failure right after.
    queueMicrotask(on.closed);
    return () => {};
  }
  const ms = new found.Ctor();
  let ws: WebSocket | null = null;
  let sb: SourceBuffer | null = null;
  let queue: Uint8Array[] = [];
  let stopped = false;
  let objectUrl: string | null = null;
  // go2rtc answers, and even sends the stream header, when the camera does not. So the
  // picture counts as live only once the video plays on, and a stall means offline.
  let lastFrame = Date.now();
  let live = false;
  const watchdog = setInterval(() => {
    if (Date.now() - lastFrame > (live ? STALL_MS : FIRST_PICTURE_MS)) {
      stop();
      on.closed();
    }
  }, 2000);
  const onTime = () => {
    lastFrame = Date.now();
    if (!live && video.currentTime > 0) {
      live = true;
      on.live();
    }
  };
  video.addEventListener("timeupdate", onTime);

  const append = () => {
    if (!sb || sb.updating || queue.length === 0) return;
    const chunk = new Uint8Array(queue.reduce((n, b) => n + b.byteLength, 0));
    let at = 0;
    for (const b of queue) {
      chunk.set(b, at);
      at += b.byteLength;
    }
    queue = [];
    try {
      sb.appendBuffer(chunk);
    } catch {
      stop();
      on.closed();
    }
  };

  const keepLive = () => {
    if (!sb || sb.updating || sb.buffered.length === 0) return;
    const end = sb.buffered.end(sb.buffered.length - 1);
    const start = sb.buffered.start(0);
    if (end - start > 20) {
      sb.remove(start, end - 10);
      return;
    }
    if (end - video.currentTime > MAX_LAG_S) video.currentTime = Math.max(start, end - 0.3);
  };

  ms.addEventListener(
    "sourceopen",
    () => {
      if (stopped) return;
      ws = new WebSocket(url);
      ws.binaryType = "arraybuffer";
      ws.onopen = () => ws?.send(JSON.stringify({ type: "mse", value: mseCodecs((m) => found.Ctor.isTypeSupported(m)) }));
      ws.onmessage = (ev) => {
        if (typeof ev.data === "string") {
          const msg = JSON.parse(ev.data) as { type: string; value: string };
          if (msg.type === "mse" && !sb) {
            sb = ms.addSourceBuffer(msg.value);
            sb.mode = "segments";
            sb.addEventListener("updateend", () => (queue.length ? append() : keepLive()));
          } else if (msg.type === "error") {
            stop();
            on.closed();
          }
          return;
        }
        queue.push(new Uint8Array(ev.data as ArrayBuffer));
        append();
        if (video.paused) void video.play().catch(() => {});
      };
      ws.onclose = () => {
        if (!stopped) {
          stop();
          on.closed();
        }
      };
    },
    { once: true },
  );

  if (found.managed) {
    video.disableRemotePlayback = true;
    video.srcObject = ms as unknown as MediaProvider;
  } else {
    objectUrl = URL.createObjectURL(ms);
    video.srcObject = null;
    video.src = objectUrl;
  }

  function stop() {
    stopped = true;
    clearInterval(watchdog);
    video.removeEventListener("timeupdate", onTime);
    if (ws) {
      ws.onclose = null;
      ws.close();
    }
    video.removeAttribute("src");
    video.srcObject = null;
    video.load();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
  return stop;
}

function usePageVisible() {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const update = () => setVisible(document.visibilityState === "visible");
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  return visible;
}

/** Keeps a video element playing the camera, reconnecting after a drop. */
function useCctvStream(video: React.RefObject<HTMLVideoElement | null>, feed: CctvFeed, quality: CctvQuality) {
  const [phase, setPhase] = useState<CctvPhase>("connecting");
  // What went wrong, kept raw so the words follow the reader's language.
  // A dropped video also keeps what the bridge said about it, when it could tell.
  const [issue, setIssue] = useState<{ closed: true; why?: Bi | null } | { error: unknown } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const visible = usePageVisible();
  // A retry on its own keeps saying "offline" until a picture comes, rather than
  // flickering back to "connecting" every few seconds.
  const quietRetry = useRef(false);

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    if (!visible) {
      setPhase("paused");
      return;
    }
    let stop: (() => void) | null = null;
    let retry: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;
    const again = () =>
      (retry = setTimeout(() => {
        quietRetry.current = true;
        setAttempt((n) => n + 1);
      }, RETRY_MS[Math.min(attempt, RETRY_MS.length - 1)]));
    if (!quietRetry.current) {
      setPhase("connecting");
      setIssue(null);
    }
    quietRetry.current = false;

    ticket()
      .then((t) => {
        if (cancelled) return;
        stop = play(el, streamUrl(t, feed, quality), {
          live: () => !cancelled && setPhase("live"),
          closed: () => {
            if (cancelled) return;
            setPhase("offline");
            // A quiet retry keeps the bridge's last answer on screen instead of flickering.
            setIssue((prev) => (prev && "closed" in prev ? prev : { closed: true }));
            // Ask the bridge whether it is the bridge or this camera that is down.
            void fetchBridgeStatus(t).then((answer) => !cancelled && setIssue({ closed: true, why: offlineText(answer, feed) }));
            again();
          },
        });
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        const kind = e instanceof CctvError ? e.kind : "offline";
        setPhase(kind);
        setIssue({ error: e });
        if (kind === "offline") again();
      });

    return () => {
      cancelled = true;
      if (retry) clearTimeout(retry);
      stop?.();
    };
  }, [video, feed, quality, visible, attempt]);

  const retry = () => {
    shared = null;
    setAttempt((n) => n + 1);
  };
  return { phase, issue, retry };
}

/* ------------------------------------------------------------------- the view */

const STATUS: Record<CctvPhase, { label: Bi; color: string }> = {
  connecting: { label: { en: "Connecting", id: "Menghubungkan" }, color: "#E0A526" },
  live: { label: { en: "Live", id: "Live" }, color: "#E5484D" },
  paused: { label: { en: "Paused", id: "Dijeda" }, color: "#8AA3A9" },
  offline: { label: { en: "Offline", id: "Offline" }, color: "#8AA3A9" },
  not_set_up: { label: { en: "Not set up", id: "Belum disiapkan" }, color: "#8AA3A9" },
  not_allowed: { label: { en: "No access", id: "Tanpa akses" }, color: "#8AA3A9" },
};

const CLOSED: Bi = {
  en: "The camera is not answering. It may be off, or the bridge is off or on another network. Trying again…",
  id: "Kamera tidak merespons. Mungkin kamera mati, atau bridge mati atau ada di jaringan lain. Mencoba lagi…",
};
const NOT_OPENED: Bi = { en: "The camera could not be opened.", id: "Kamera tidak dapat dibuka." };

const iconButton = "inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#DCE7E8] bg-white text-[#0B6477] hover:bg-[#EEF3F4] lg:h-8 lg:w-8";

/**
 * The live picture of one camera. `compact` is the small view on the floating card:
 * no controls, no retry button, a smaller status chip.
 */
export function CctvLive({ feed, quality = "sd", muted = true, compact = false, showBoxes = false, frame }: { feed: CctvFeed; quality?: CctvQuality; muted?: boolean; compact?: boolean; showBoxes?: boolean; frame?: React.RefObject<HTMLDivElement | null> }) {
  const video = useRef<HTMLVideoElement>(null);
  const t = useT();
  const lang = useLang();
  const { phase, issue, retry } = useCctvStream(video, feed, quality);
  const { cam } = usePresence(feed, showBoxes);
  const people = phase === "live" && cam?.online && cam.people !== null ? cam.people : null;
  const picture = pictureBox(cam?.size ?? null);
  const status = { label: t(STATUS[phase].label), color: STATUS[phase].color };
  const name = feedLabel(feed, lang);
  const message = !issue ? null : "closed" in issue ? t(issue.why ?? CLOSED) : issue.error instanceof Error ? cctvErrorText(issue.error, lang) : t(NOT_OPENED);
  const showVideo = phase === "live" || phase === "connecting";

  useEffect(() => {
    if (video.current) video.current.muted = muted;
  }, [muted]);

  return (
    <div ref={frame} className="relative aspect-video overflow-hidden rounded-lg bg-[#08313A]">
      <video ref={video} className={`h-full w-full object-contain ${showVideo ? "" : "invisible"}`} muted autoPlay playsInline aria-label={t({ en: `Live video, ${name}`, id: `Video langsung, ${name}` })} />
      <span className={`absolute left-2 top-2 inline-flex items-center gap-1.5 rounded-full bg-[#08313A]/80 font-medium text-white ${compact ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-[12px]"}`}>
        <span className={`h-2 w-2 rounded-full ${phase === "live" ? "motion-safe:animate-pulse" : ""}`} style={{ background: status.color }} aria-hidden="true" />
        {status.label}
      </span>
      {people !== null && (
        <span className={`absolute right-2 top-2 inline-flex items-center gap-1.5 rounded-full font-medium ${people > 0 ? "bg-[#45DFB1] text-[#0B2A22]" : "bg-[#08313A]/80 text-white"} ${compact ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-[12px]"}`}>
          <Users className={compact ? "h-3 w-3" : "h-3.5 w-3.5"} aria-hidden="true" />
          {peopleText(people, lang)}
        </span>
      )}
      {showBoxes && people !== null && cam && (
        <div className="pointer-events-none absolute" style={{ left: `${picture.left}%`, top: `${picture.top}%`, width: `${picture.width}%`, height: `${picture.height}%` }} aria-hidden="true">
          {cam.boxes.map(([x, y, w, h], i) => (
            <span key={i} className="absolute rounded-sm border-2 border-[#45DFB1] transition-all duration-300 ease-out motion-reduce:transition-none" style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` }} />
          ))}
        </div>
      )}
      {phase === "connecting" && <p className="absolute inset-0 flex items-center justify-center text-[13px] text-[#CFE3E6]">{t({ en: "Opening the camera…", id: "Membuka kamera…" })}</p>}
      {!showVideo && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 px-4 text-center">
          <p className={`max-w-[360px] leading-[1.45] text-[#CFE3E6] ${compact ? "text-[12px]" : "text-[13px]"}`}>
            {phase === "paused" ? t({ en: "The video resumes when you come back to this tab.", id: "Video berlanjut saat Anda kembali ke tab ini." }) : message ?? t(NOT_OPENED)}
          </p>
          {!compact && (phase === "offline" || phase === "not_allowed") && (
            <button type="button" onClick={retry} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#45DFB1] px-3.5 text-[14px] font-medium text-[#0B2A22] hover:bg-[#80ED99] lg:min-h-[36px]">
              <RefreshCw className="h-4 w-4" aria-hidden="true" /> {t({ en: "Try again", id: "Coba lagi" })}
            </button>
          )}
        </div>
      )}
      {/* Only the connection is announced; the count changes too often to read out and stays in the badge. */}
      <span className="sr-only" role="status">{`${name}: ${status.label}`}</span>
    </div>
  );
}

/** A camera with no stream: same frame, saying so. */
export function CctvNotLive({ feed }: { feed: CctvFeed }) {
  const t = useT();
  const name = feedLabel(feed, useLang());
  return (
    <div className="flex aspect-video items-center justify-center rounded-lg bg-[#EEF3F4] px-4 text-center text-[13px] leading-[1.45] text-[#4F6B73]">
      {t({ en: `${name}: no camera installed here yet.`, id: `${name}: belum ada kamera terpasang di sini.` })}
    </div>
  );
}

/** The full camera view: picture, quality, sound, full screen and, for operators, the arrows. */
export function CctvViewer({ feed, footer }: { feed: CctvFeed; footer?: ReactNode }) {
  const { canOperate } = useErpAccess();
  const t = useT();
  const [quality, setQuality] = useState<CctvQuality>("sd");
  const [muted, setMuted] = useState(true);
  const [ptzError, setPtzError] = useState<"" | "offline" | "not_allowed">("");
  const [showBoxes, setShowBoxes] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const lang = useLang();
  const seen = usePresence(feed);

  if (!feed.live) return <CctvNotLive feed={feed} />;

  const move = (dir: PtzDir) => {
    void ticket()
      .then((t) => movePtz(t, feed, dir))
      .then(
        () => setPtzError(""),
        (e: unknown) => setPtzError(e instanceof CctvError && e.message === PTZ_REFUSED ? "not_allowed" : "offline"),
      );
  };

  const fullscreen = () => {
    const el = frame.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else if (el.requestFullscreen) void el.requestFullscreen();
    else (el.querySelector("video") as unknown as { webkitEnterFullscreen?: () => void } | null)?.webkitEnterFullscreen?.();
  };

  return (
    <div className="space-y-2.5">
      <CctvLive feed={feed} quality={quality} muted={muted} showBoxes={showBoxes && seen.status === "ok"} frame={frame} />
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="flex rounded-lg bg-[#EEF3F4] p-0.5 text-[13px] font-medium" role="group" aria-label={t({ en: "Picture quality", id: "Kualitas gambar" })}>
          {(["sd", "hd"] as const).map((q) => (
            <button key={q} type="button" aria-pressed={quality === q} onClick={() => setQuality(q)} className={`min-h-[40px] rounded-md px-2.5 lg:min-h-[28px] ${quality === q ? "bg-white text-[#0F2F36] shadow-sm" : "text-[#4F6B73] hover:text-[#0F2F36]"}`}>
              {CCTV_QUALITY_LABEL[q]}
            </button>
          ))}
        </div>
        <button type="button" onClick={() => setMuted((m) => !m)} aria-pressed={!muted} aria-label={t({ en: "Sound", id: "Suara" })} title={t({ en: "Sound", id: "Suara" })} className={iconButton}>
          {muted ? <VolumeX className="h-4 w-4" aria-hidden="true" /> : <Volume2 className="h-4 w-4" aria-hidden="true" />}
        </button>
        <button type="button" onClick={fullscreen} aria-label={t({ en: "Show the video full screen", id: "Tampilkan video layar penuh" })} title={t({ en: "Full screen", id: "Layar penuh" })} className={iconButton}>
          <Maximize2 className="h-4 w-4" aria-hidden="true" />
        </button>
        {seen.status === "ok" && (
          <button type="button" onClick={() => setShowBoxes((b) => !b)} aria-pressed={showBoxes} aria-label={t({ en: "Mark the people found", id: "Tandai orang yang terdeteksi" })} title={t({ en: "Mark the people found", id: "Tandai orang yang terdeteksi" })} className={`${iconButton} ${showBoxes ? "!border-[#45DFB1] !bg-[#E6FAF3]" : ""}`}>
            <PersonStanding className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
        {canOperate && <PtzPad onMove={move} />}
      </div>
      {seen.status === "ok" && seen.cam && <p className="text-[12px] leading-[1.45] text-[#4F6B73]">{presenceLine(seen.cam, lang)}</p>}
      <PresenceDay feed={feed} />
      {canOperate && <p className="text-[12px] leading-[1.45] text-[#4F6B73]">{ptzError === "not_allowed" ? t({ en: "Your account may watch this camera but not turn it.", id: "Akun Anda boleh menonton kamera ini, tetapi tidak memutarnya." }) : ptzError ? t({ en: "The camera did not take the command. Try again in a moment.", id: "Kamera tidak menerima perintah. Coba lagi sebentar lagi." }) : t({ en: "Hold an arrow to turn the camera, let go to stop.", id: "Tahan tombol panah untuk memutar kamera, lepas untuk berhenti." })}</p>}
      {footer}
    </div>
  );
}

/* ------------------------------------------------------------ last 24 hours */

const HISTORY_REFRESH_MS = 5 * 60_000;

// none: the camera keeps no history (no device in the ERP); empty: it does, but no count
// came in over the last 24 hours, which means the camera or the bridge was off.
type DayState = { status: "loading" | "none" | "empty" | "ok"; day: ReturnType<typeof presenceDay> | null };

/**
 * The camera's people count over the last 24 hours, from the readings the bridge
 * sends to the ERP (the camera is a device with the same code, pf-presence.sql).
 * Shows nothing for a camera that keeps no history.
 */
function PresenceDay({ feed }: { feed: CctvFeed }) {
  const t = useT();
  const lang = useLang();
  const [state, setState] = useState<DayState>({ status: "loading", day: null });

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const asset = (await fetchAssets()).find((a) => a.code === feed.id && a.metrics.includes("orang"));
        if (!asset) return !cancelled && setState({ status: "none", day: null });
        const series = await fetchSeries(asset.location_id, "orang", 24);
        const day = presenceDay(series.points, Date.now(), series.stepMinutes);
        if (!cancelled) setState({ status: day.hasData ? "ok" : "empty", day });
      } catch {
        if (!cancelled) setState({ status: "none", day: null });
      }
    };
    void load();
    const timer = window.setInterval(() => document.visibilityState === "visible" && void load(), HISTORY_REFRESH_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [feed.id]);

  if (state.status === "empty") {
    return (
      <p className="border-t border-[#E6EEEF] pt-2.5 text-[12px] leading-[1.45] text-[#4F6B73]">
        {t({ en: "Last 24 hours: no counts came in. The camera or the bridge was off.", id: "24 jam terakhir: tidak ada hitungan masuk. Kamera atau bridge sedang mati." })}
      </p>
    );
  }
  if (state.status !== "ok" || !state.day) return null;
  const { hours, busyMinutes, busiest } = state.day;
  const top = Math.max(1, ...hours.map((h) => h.peak ?? 0));
  const clock = (ms: number) => new Date(ms).toLocaleTimeString(lang === "id" ? "id-ID" : "en-GB", { hour: "2-digit", minute: "2-digit" });
  const summary = busiest
    ? t({
        en: `Last 24 hours: someone in view for about ${durationText(busyMinutes, "en")}, busiest at ${clock(busiest.start)} (${peopleText(busiest.peak ?? 0, "en").toLowerCase()}).`,
        id: `24 jam terakhir: ada orang sekitar ${durationText(busyMinutes, "id")}, paling ramai pukul ${clock(busiest.start)} (${busiest.peak} orang).`,
      })
    : t({ en: "Last 24 hours: no one in view.", id: "24 jam terakhir: tidak ada orang terlihat." });
  const barLabel = (h: (typeof hours)[number]) =>
    `${clock(h.start)}: ${h.peak === null ? t({ en: "no data", id: "tidak ada data" }) : peopleText(h.peak, lang)}`;

  return (
    <div className="border-t border-[#E6EEEF] pt-2.5">
      <p className="text-[12px] leading-[1.45] text-[#4F6B73]">{summary}</p>
      <div className="mt-2 flex h-9 items-end gap-[2px]" role="img" aria-label={summary}>
        {hours.map((h) => (
          <span
            key={h.start}
            title={barLabel(h)}
            className={`flex-1 rounded-t-[2px] ${h.peak === null ? "bg-[#F3F6F7]" : h.peak > 0 ? "bg-[#14919B]" : "bg-[#DCE7E8]"}`}
            style={{ height: h.peak ? `${Math.max(12, (h.peak / top) * 100)}%` : "2px" }}
          />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[11px] tabular-nums text-[#8AA3A9]" aria-hidden="true">
        {[0, 6, 12, 18, 23].map((i) => <span key={i}>{clock(hours[i].start)}</span>)}
      </div>
    </div>
  );
}

/** The line under the full view: who is in view, or when someone last was. */
function presenceLine(cam: CamPresence, lang: "en" | "id"): string {
  const kept = lang === "id" ? "Dihitung di bridge, tanpa menyimpan gambar." : "Counted on the bridge, no pictures kept.";
  if (!cam.online || cam.people === null) return lang === "id" ? "Deteksi orang menunggu gambar dari kamera." : "Person detection is waiting for the camera.";
  if (cam.people > 0) return lang === "id" ? `${cam.people} orang terlihat sekarang. ${kept}` : `${peopleText(cam.people, lang)} in view now. ${kept}`;
  const last = cam.lastSeen ? (lang === "id" ? ` Terakhir terlihat ${agoText(cam.lastSeen, lang)}.` : ` Last seen ${agoText(cam.lastSeen, lang)}.`) : "";
  return lang === "id" ? `Tidak ada orang terlihat.${last} ${kept}` : `No one in view.${last} ${kept}`;
}

/* ---------------------------------------------------------------------- PTZ */

function PtzPad({ onMove }: { onMove: (d: PtzDir) => void }) {
  const t = useT();
  return (
    <div className="ml-auto flex items-center gap-1" role="group" aria-label={t({ en: "Turn the camera", id: "Putar kamera" })}>
      <PtzButton dir="left" label={t({ en: "Turn left", id: "Putar ke kiri" })} onMove={onMove}><ChevronLeft className="h-4 w-4" aria-hidden="true" /></PtzButton>
      <PtzButton dir="up" label={t({ en: "Turn up", id: "Putar ke atas" })} onMove={onMove}><ChevronUp className="h-4 w-4" aria-hidden="true" /></PtzButton>
      <PtzButton dir="down" label={t({ en: "Turn down", id: "Putar ke bawah" })} onMove={onMove}><ChevronDown className="h-4 w-4" aria-hidden="true" /></PtzButton>
      <PtzButton dir="right" label={t({ en: "Turn right", id: "Putar ke kanan" })} onMove={onMove}><ChevronRight className="h-4 w-4" aria-hidden="true" /></PtzButton>
    </div>
  );
}

function PtzButton({ dir, label, onMove, children }: { dir: Exclude<PtzDir, "stop">; label: string; onMove: (d: PtzDir) => void; children: ReactNode }) {
  const held = useRef(false);
  const start = () => {
    if (held.current) return;
    held.current = true;
    onMove(dir);
  };
  const end = () => {
    if (!held.current) return;
    held.current = false;
    onMove("stop");
  };
  return (
    <button
      type="button"
      aria-label={label}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        start();
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      onKeyDown={(e) => {
        if ((e.key === " " || e.key === "Enter") && !e.repeat) {
          e.preventDefault();
          start();
        }
      }}
      onKeyUp={end}
      onBlur={end}
      onContextMenu={(e) => e.preventDefault()}
      className={`flex w-11 touch-none select-none items-center justify-center rounded-lg border border-[#DCE7E8] bg-white text-[#0B6477] hover:bg-[#EEF3F4] active:bg-[#DDF7EC] h-11 lg:h-8 lg:w-8`}
    >
      {children}
    </button>
  );
}
