// The plant factory cameras as the ERP sees them: a ticket from /api/cctv/ticket,
// then live video over a WebSocket from the gateway on the bridge
// (docs/setup/SETUP-CCTV.md). Kept free of React so it can be tested.

import { getAccessToken } from "../auth/supabase";
import { isErpDemo } from "./demo-mode";
import type { Lang } from "../i18n-core";

export type CctvQuality = "sd" | "hd";
export type PtzDir = "left" | "right" | "up" | "down" | "stop";

export const CCTV_QUALITY_LABEL: Record<CctvQuality, string> = { sd: "SD", hd: "HD" };

/**
 * Cameras in the 3D model of PF01, by the model's object id. A camera that streams
 * names its go2rtc stream: `<stream>` is the HD picture and `<stream>_sd` the SD one,
 * as in secret.yaml on the bridge. `view` is the model view that shows where it hangs.
 */
export interface CctvFeed {
  id: string;
  label: string;
  device: string;
  live: boolean;
  stream?: string;
  view?: "grow" | "control";
}

export const CCTV_FEEDS: Record<string, CctvFeed> = {
  "CCTV-GROW": { id: "CCTV-GROW", label: "Grow room camera", device: "Bardi IDR-IPC-PTZ", live: true, stream: "plant_factory", view: "grow" },
  "CCTV-CONTROL": { id: "CCTV-CONTROL", label: "Control room camera", device: "Bardi IDR-IPC-PTZ", live: true, stream: "control_room", view: "control" },
};

/** The cameras that stream, in the order the camera button and panel go through them. */
export const LIVE_FEEDS = Object.values(CCTV_FEEDS).filter((f) => f.live && f.stream);

/** The camera to show first. */
export const LIVE_FEED = LIVE_FEEDS[0];

/** The camera after this one, going round; the first when none is given. */
export function nextLiveFeed(currentId: string | null | undefined): CctvFeed {
  const at = LIVE_FEEDS.findIndex((f) => f.id === currentId);
  return LIVE_FEEDS[(at + 1) % LIVE_FEEDS.length];
}

export function streamName(feed: CctvFeed, quality: CctvQuality): string {
  if (!feed.stream) throw new Error(`${feed.id} has no stream`);
  return quality === "hd" ? feed.stream : `${feed.stream}_sd`;
}

const FEED_TEXT_ID: Record<string, { label: string; device?: string }> = {
  "CCTV-GROW": { label: "Kamera ruang tanam" },
  "CCTV-CONTROL": { label: "Kamera ruang kontrol" },
};

/** A feed's name in the reader's language. */
export const feedLabel = (feed: CctvFeed, lang: Lang = "en") => (lang === "id" ? FEED_TEXT_ID[feed.id]?.label ?? feed.label : feed.label);

/** A feed's room, for a short choice between cameras: "Grow room", "Ruang tanam". */
export function feedRoom(feed: CctvFeed, lang: Lang = "en") {
  const room = feedLabel(feed, lang).replace(/ camera$/i, "").replace(/^kamera /i, "");
  return room.charAt(0).toUpperCase() + room.slice(1);
}

/** A feed's device line in the reader's language (a model name stays as it is). */
export const feedDevice = (feed: CctvFeed, lang: Lang = "en") => (lang === "id" ? FEED_TEXT_ID[feed.id]?.device ?? feed.device : feed.device);

export function cctvFeed(objectId: string | undefined | null): CctvFeed | null {
  return objectId ? CCTV_FEEDS[objectId] ?? null : null;
}

export interface CctvTicket {
  base: string;
  ticket: string;
  expiresAt: number;
  /** Whether this pass may turn the cameras (ERP roles that operate production). */
  ptz: boolean;
}

/** Codecs go2rtc may send over MSE, in its own spelling; the browser keeps the ones it plays. */
const CODEC_CANDIDATES: [string, string][] = [
  ["avc1.640029", 'video/mp4; codecs="avc1.640029"'],
  ["avc1.64002A", 'video/mp4; codecs="avc1.64002A"'],
  ["avc1.640033", 'video/mp4; codecs="avc1.640033"'],
  ["hvc1.1.6.L153.B0", 'video/mp4; codecs="hvc1.1.6.L153.B0"'],
  ["mp4a.40.2", 'video/mp4; codecs="mp4a.40.2"'],
  ["mp4a.40.5", 'video/mp4; codecs="mp4a.40.5"'],
  ["flac", 'video/mp4; codecs="flac"'],
  ["opus", 'video/mp4; codecs="opus"'],
];

export function mseCodecs(isSupported: (mime: string) => boolean): string {
  return CODEC_CANDIDATES.filter(([, mime]) => isSupported(mime)).map(([name]) => name).join(",");
}

/** A ticket is used until 30 s before it runs out. */
export function ticketFresh(t: CctvTicket | null, now = Date.now()): t is CctvTicket {
  return !!t && t.expiresAt - now > 30_000;
}

export function streamUrl(t: CctvTicket, feed: CctvFeed, quality: CctvQuality): string {
  const ws = t.base.replace(/^http/, "ws");
  return `${ws}/api/ws?src=${streamName(feed, quality)}&t=${encodeURIComponent(t.ticket)}`;
}

export function frameUrl(t: CctvTicket, feed: CctvFeed, quality: CctvQuality): string {
  return `${t.base}/api/frame.jpeg?src=${streamName(feed, quality)}&t=${encodeURIComponent(t.ticket)}`;
}

export class CctvError extends Error {
  constructor(message: string, readonly kind: "not_set_up" | "not_allowed" | "offline") {
    super(message);
  }
}

const CCTV_ERROR_ID: Record<CctvError["kind"], string> = {
  not_set_up: "Kamera belum disiapkan.",
  not_allowed: "Akses kamera ditolak.",
  offline: "Kamera tidak dapat dihubungi.",
};

/** The cameras look into the real facility, so the demo never asks for a pass. */
export const CCTV_DEMO = "The demo shows no cameras: they look into the real facility.";

/** What to tell the reader about a camera error; English keeps the error's own message. */
export function cctvErrorText(e: unknown, lang: Lang = "en"): string {
  if (e instanceof CctvError && e.message === CCTV_DEMO) return lang === "id" ? "Demo tidak menampilkan kamera: kamera menyorot fasilitas yang asli." : CCTV_DEMO;
  if (e instanceof CctvError) return lang === "id" ? CCTV_ERROR_ID[e.kind] : e.message;
  const message = e instanceof Error ? e.message : String(e);
  return lang === "id" ? "Kamera tidak dapat dihubungi." : message;
}

export async function fetchTicket(): Promise<CctvTicket> {
  if (isErpDemo()) throw new CctvError(CCTV_DEMO, "not_allowed");
  const token = await getAccessToken();
  let res: Response;
  try {
    res = await fetch("/api/cctv/ticket", { method: "POST", headers: token ? { Authorization: `Bearer ${token}` } : {} });
  } catch {
    throw new CctvError("The site could not be reached.", "offline");
  }
  const body = (await res.json().catch(() => ({}))) as Partial<CctvTicket> & { error?: string };
  if (res.status === 503) throw new CctvError(body.error ?? "The camera is not set up yet.", "not_set_up");
  if (!res.ok || !body.base || !body.ticket || !body.expiresAt) throw new CctvError(body.error ?? "The camera pass was refused.", "not_allowed");
  return { base: body.base, ticket: body.ticket, expiresAt: body.expiresAt, ptz: body.ptz === true };
}

/** Said when a pass may watch but not turn; the panel puts it in the reader's language. */
export const PTZ_REFUSED = "This account may watch the camera but not turn it.";

export async function movePtz(t: CctvTicket, feed: CctvFeed, dir: PtzDir): Promise<void> {
  if (!t.ptz) throw new CctvError(PTZ_REFUSED, "not_allowed");
  const res = await fetch(`${t.base}/api/ptz?cam=${encodeURIComponent(feed.stream ?? "")}&t=${encodeURIComponent(t.ticket)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ dir }),
  });
  if (res.status === 403) throw new CctvError(PTZ_REFUSED, "not_allowed");
  if (!res.ok) throw new CctvError("The camera did not answer.", "offline");
}

/* ---------------------------------------------------------------- bridge status */

/** One camera as the gateway's own check last saw it (GET /api/status on the gateway). */
export interface CameraCheck {
  name: string;
  online: boolean | null;
  since: string | null;
  checkedAt: string | null;
  reason: string;
}

export interface BridgeStatus {
  cameras: CameraCheck[];
  bridge: { uptimeS: number; cpuTempC: number | null; load1: number; checkEveryS: number; reporting: string[] };
}

/** "down": the bridge did not answer; "unknown": it answered but is too old to have /api/status. */
export type BridgeAnswer = { kind: "down" } | { kind: "unknown" } | { kind: "ok"; status: BridgeStatus };

export async function fetchBridgeStatus(t: CctvTicket): Promise<BridgeAnswer> {
  try {
    const res = await fetch(`${t.base}/api/status?t=${encodeURIComponent(t.ticket)}`, { signal: AbortSignal.timeout(8000) });
    if (res.status === 404) return { kind: "unknown" };
    if (!res.ok) return { kind: "down" };
    return { kind: "ok", status: (await res.json()) as BridgeStatus };
  } catch {
    return { kind: "down" };
  }
}

const sinceText = (iso: string, lang: Lang) =>
  new Date(iso).toLocaleString(lang === "id" ? "id-ID" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

const REASON_ID: Record<string, string> = {
  "the camera does not answer on its video port (off, or its IP changed)": "kamera tidak menjawab di port video (mati, atau IP-nya berubah)",
  "the camera answers but gives no picture (password, or go2rtc)": "kamera menjawab tetapi tidak memberi gambar (password, atau go2rtc)",
};

/**
 * Why a camera's video stopped, from what the bridge says, in both languages;
 * null when the bridge cannot tell, and the panel keeps its general words.
 */
export function offlineText(answer: BridgeAnswer, feed: CctvFeed): { en: string; id: string } | null {
  if (answer.kind === "down") {
    return {
      en: "The bridge in the plant factory is not answering: it may be off or without internet. Trying again…",
      id: "Bridge di plant factory tidak merespons: mungkin mati atau tanpa internet. Mencoba lagi…",
    };
  }
  if (answer.kind === "unknown") return null;
  const cam = answer.status.cameras.find((c) => c.name === feed.stream);
  if (!cam) {
    return {
      en: "The bridge is on, but this camera is not registered on it (sudo cctv-kamera daftar). Trying again…",
      id: "Bridge menyala, tetapi kamera ini tidak terdaftar di sana (sudo cctv-kamera daftar). Mencoba lagi…",
    };
  }
  if (cam.online !== false) return null;
  const reason = cam.reason || "no answer";
  return {
    en: `The bridge is on, but this camera has given no picture${cam.since ? ` since ${sinceText(cam.since, "en")}` : ""}: ${reason}. Trying again…`,
    id: `Bridge menyala, tetapi kamera ini tidak memberi gambar${cam.since ? ` sejak ${sinceText(cam.since, "id")}` : ""}: ${REASON_ID[reason] ?? reason}. Mencoba lagi…`,
  };
}

/* ------------------------------------------------------------- people seen */

/** One person: x, y, width, height as parts of the picture (0..1), and the model's score. */
export type PresenceBox = [number, number, number, number, number];

/** What person detection on the bridge (deteksi.py) last saw on one camera. */
export interface CamPresence {
  online: boolean;
  /** People in view now, steadied over the last few looks; null while the camera is off. */
  people: number | null;
  boxes: PresenceBox[];
  /** Size of the picture the boxes were found in, [width, height]. */
  size: [number, number] | null;
  updated: number | null;
  /** When someone was last in view (epoch ms), since the bridge started. */
  lastSeen: number | null;
}

export interface Presence {
  at: number;
  cameras: Record<string, CamPresence>;
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

function camPresence(v: unknown): CamPresence | null {
  if (!v || typeof v !== "object") return null;
  const c = v as Record<string, unknown>;
  const boxes = Array.isArray(c.boxes)
    ? c.boxes.filter((b): b is PresenceBox => Array.isArray(b) && b.length === 5 && b.every((n) => num(n) !== null))
    : [];
  const size = Array.isArray(c.size) && c.size.length === 2 && c.size.every((n) => (num(n) ?? 0) > 0) ? (c.size as [number, number]) : null;
  const people = num(c.people);
  return {
    online: c.online === true,
    people: people === null ? null : Math.max(0, Math.round(people)),
    boxes,
    size,
    updated: num(c.updated),
    lastSeen: num(c.lastSeen),
  };
}

/** Reads the gateway's /api/presence answer, keeping only what is well formed. */
export function parsePresence(body: unknown): Presence | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  if (!b.cameras || typeof b.cameras !== "object") return null;
  const cameras: Record<string, CamPresence> = {};
  for (const [name, v] of Object.entries(b.cameras as Record<string, unknown>)) {
    const cam = camPresence(v);
    if (cam) cameras[name] = cam;
  }
  return { at: num(b.at) ?? Date.now(), cameras };
}

export function presenceFor(p: Presence | null, feed: CctvFeed): CamPresence | null {
  return p && feed.stream ? p.cameras[feed.stream] ?? null : null;
}

/**
 * People seen on every camera. Null when the bridge has no person detection
 * (not installed yet, or an older gateway): the ERP then just shows no count.
 */
export async function fetchPresence(t: CctvTicket): Promise<Presence | null> {
  let res: Response;
  try {
    res = await fetch(`${t.base}/api/presence?t=${encodeURIComponent(t.ticket)}`, { cache: "no-store" });
  } catch {
    throw new CctvError("The camera bridge could not be reached.", "offline");
  }
  if (res.status === 404 || res.status === 503) return null;
  if (!res.ok) throw new CctvError("Person detection did not answer.", "offline");
  return parsePresence(await res.json().catch(() => null));
}

/**
 * Where the picture sits inside a frame of `frameAspect` (width / height) when shown
 * with object-contain, as percentages of the frame, so boxes can be laid over it.
 */
export function pictureBox(size: [number, number] | null, frameAspect = 16 / 9) {
  const aspect = size ? size[0] / size[1] : frameAspect;
  if (aspect >= frameAspect) {
    const height = (frameAspect / aspect) * 100;
    return { left: 0, top: (100 - height) / 2, width: 100, height };
  }
  const width = (aspect / frameAspect) * 100;
  return { left: (100 - width) / 2, top: 0, width, height: 100 };
}

/** "2 people", "1 orang", "No one". */
export function peopleText(n: number, lang: Lang = "en"): string {
  if (lang === "id") return n === 0 ? "Tidak ada orang" : `${n} orang`;
  return n === 0 ? "No one" : n === 1 ? "1 person" : `${n} people`;
}

/** "just now", "5 min ago", "2 h ago", "3 days ago", in the reader's language. */
export function agoText(at: number, lang: Lang = "en", now = Date.now()): string {
  const min = Math.floor(Math.max(0, now - at) / 60_000);
  if (min < 1) return lang === "id" ? "baru saja" : "just now";
  if (min < 60) return lang === "id" ? `${min} menit lalu` : `${min} min ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return lang === "id" ? `${h} jam lalu` : `${h} h ago`;
  const d = Math.floor(h / 24);
  return lang === "id" ? `${d} hari lalu` : d === 1 ? "1 day ago" : `${d} days ago`;
}

/* ----------------------------------------------------------- presence history */

/** One hour of the last 24: the most people seen in it, or null when no count came in. */
export interface PresenceHour {
  start: number;
  peak: number | null;
}

/**
 * The last 24 hours of a camera's people count, from pf_reading_series (five-minute
 * steps, `hi` being the most seen in each step), as 24 hourly bars ending with the
 * current hour, plus how long anyone was in view and the busiest hour.
 */
export function presenceDay(points: readonly { t: string; hi: number }[], now = Date.now(), stepMinutes = 5) {
  const HOUR = 3_600_000;
  const end = Math.floor(now / HOUR) * HOUR + HOUR;
  const first = end - 24 * HOUR;
  const hours: PresenceHour[] = Array.from({ length: 24 }, (_, i) => ({ start: first + i * HOUR, peak: null }));
  let busyMinutes = 0;
  for (const p of points) {
    const at = Date.parse(p.t);
    const i = Math.floor((at - first) / HOUR);
    if (!Number.isFinite(at) || i < 0 || i > 23) continue;
    const peak = Math.max(0, Math.round(p.hi));
    hours[i].peak = Math.max(hours[i].peak ?? 0, peak);
    if (peak >= 1) busyMinutes += stepMinutes;
  }
  let busiest: PresenceHour | null = null;
  for (const h of hours) if (h.peak && (!busiest || h.peak > (busiest.peak ?? 0))) busiest = h;
  return { hours, busyMinutes, busiest, hasData: hours.some((h) => h.peak !== null) };
}

/** "2 h 15 min", "2 jam 15 menit", "45 min", "0 min". */
export function durationText(minutes: number, lang: Lang = "en"): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  const hp = lang === "id" ? `${h} jam` : `${h} h`;
  const mp = lang === "id" ? `${m} menit` : `${m} min`;
  if (h === 0) return mp;
  return m === 0 ? hp : `${hp} ${mp}`;
}
