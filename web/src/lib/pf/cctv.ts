// The plant factory cameras as the ERP sees them: a ticket from /api/cctv/ticket,
// then live video over a WebSocket from the gateway on the bridge
// (docs/setup/SETUP-CCTV.md). Kept free of React so it can be tested.

import { getAccessToken } from "../auth/supabase";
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

/** What to tell the reader about a camera error; English keeps the error's own message. */
export function cctvErrorText(e: unknown, lang: Lang = "en"): string {
  if (e instanceof CctvError) return lang === "id" ? CCTV_ERROR_ID[e.kind] : e.message;
  const message = e instanceof Error ? e.message : String(e);
  return lang === "id" ? "Kamera tidak dapat dihubungi." : message;
}

export async function fetchTicket(): Promise<CctvTicket> {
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
  return { base: body.base, ticket: body.ticket, expiresAt: body.expiresAt };
}

export async function movePtz(t: CctvTicket, feed: CctvFeed, dir: PtzDir): Promise<void> {
  const res = await fetch(`${t.base}/api/ptz?cam=${encodeURIComponent(feed.stream ?? "")}&t=${encodeURIComponent(t.ticket)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ dir }),
  });
  if (!res.ok) throw new CctvError("The camera did not answer.", "offline");
}
