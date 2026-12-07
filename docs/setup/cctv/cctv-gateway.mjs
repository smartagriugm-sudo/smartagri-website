// smartagri CCTV gateway: the only door from the internet to the cameras.
//
// It runs on the bridge (Raspberry Pi or PC) next to go2rtc and lets through only:
//   GET  /health                       is the gateway up (no ticket needed)
//   WS   /api/ws?src=<stream>&t=<tk>   live video from go2rtc (MSE over WebSocket)
//   GET  /api/frame.jpeg?src=..&t=..   one still frame
//   POST /api/ptz?cam=<camera>&t=..  {"dir": "left" | "right" | "up" | "down" | "stop"}
//   GET  /api/presence?t=..            people seen per camera, from deteksi.py on the
//                                      Pi (counts and boxes only, never a picture)
//   GET  /api/status?t=..              each camera online or not, and the bridge's health
// Every camera is a pair of streams in secret.yaml: "<camera>" (HD) and "<camera>_sd".
// A PTZ request without cam= turns plant_factory, as before there was a second camera.
// A ticket comes from the ERP (POST /api/cctv/ticket) after it has checked the
// user's Plant Factory access; it is "<expiry unix seconds>.<scope>.<HMAC-SHA256 hex
// of "<expiry>.<scope>">" signed with the shared CCTV_SECRET (same as
// web/src/lib/pf/cctv-ticket.ts). Scope "view" may watch; only "ptz" may turn a
// camera. An older ticket without a scope still plays video but never turns a camera.
// go2rtc's own API (which shows the camera password) is never reachable from outside.
//
// No dependencies: Node 18 or newer. Run it with:
//   node cctv-gateway.mjs
// Settings come from files next to this one (or the folder in CCTV_DIR):
//   secret.yaml       go2rtc streams with the camera address and password
//   cctv-secret.txt   the shared CCTV_SECRET (same value as on Vercel)
//   ingest-tokens     optional: "<camera>=<ERP device token>" per line, to report each
//                     camera's state to the ERP (see "camera status" below)

import { createHmac, createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIR = process.env.CCTV_DIR || path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.CCTV_PORT || 1985);
const GO2RTC = { host: "127.0.0.1", port: Number(process.env.GO2RTC_PORT || 1984) };
const DETEKSI = { host: "127.0.0.1", port: Number(process.env.DETEKSI_PORT || 1986) };
const ORIGINS = (process.env.CCTV_ORIGINS || "https://agrosphere.smart-agri.id,https://www.smart-agri.id,https://smart-agri.id,http://localhost:3000")
  .split(",").map((s) => s.trim()).filter(Boolean);
const PREVIEW_ORIGIN = /^https:\/\/[a-z0-9-]+\.vercel\.app$/;

const SECRET = readFileSync(path.join(DIR, "cctv-secret.txt"), "utf8").trim();
if (SECRET.length < 32) throw new Error("cctv-secret.txt must hold at least 32 characters");

// Every stream in secret.yaml, and each camera's address and login from its HD stream.
const ONVIF_PORT = Number(process.env.ONVIF_PORT || 8000);
const STREAMS = new Set();
const CAMS = new Map();
for (const line of readFileSync(path.join(DIR, "secret.yaml"), "utf8").split(/\r?\n/)) {
  const m = line.match(/^\s*([a-z0-9_]+):\s*rtsp:\/\/([^:]+):(.*)@([\d.]+):(\d+)/i);
  if (!m) continue;
  STREAMS.add(m[1]);
  if (!m[1].endsWith("_sd")) {
    CAMS.set(m[1], { user: decodeURIComponent(m[2]), pass: decodeURIComponent(m[3]), host: m[4], rtspPort: Number(m[5]), onvifPort: ONVIF_PORT, profile: null, stopTimer: null });
  }
}
if (!CAMS.size) throw new Error("secret.yaml has no camera stream");

/* ---------------------------------------------------------------- tickets */

/** The ticket's scope ("view" or "ptz"), or null when it is forged or out of date. */
function ticketScope(t) {
  const m = typeof t === "string" ? t.match(/^(\d{10})\.(?:(view|ptz)\.)?([0-9a-f]{64})$/) : null;
  if (!m || Number(m[1]) < Date.now() / 1000) return null;
  const payload = m[2] ? `${m[1]}.${m[2]}` : m[1];
  const want = createHmac("sha256", SECRET).update(payload).digest();
  if (!timingSafeEqual(want, Buffer.from(m[3], "hex"))) return null;
  // A ticket from before scopes (no scope in it) only watches.
  return m[2] ?? "view";
}

function allowedOrigin(origin) {
  return !!origin && (ORIGINS.includes(origin) || PREVIEW_ORIGIN.test(origin));
}

function cors(req, res) {
  const origin = req.headers.origin;
  if (allowedOrigin(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  }
}

function send(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
}

/* ------------------------------------------------------------------ ONVIF PTZ */

function soap(cam, body) {
  const nonce = randomBytes(16);
  const created = new Date().toISOString().replace(/\.\d+Z$/, "Z");
  const digest = createHash("sha1").update(Buffer.concat([nonce, Buffer.from(created + cam.pass)])).digest("base64");
  return `<?xml version="1.0" encoding="UTF-8"?><s:Envelope xmlns:s="http://www.w3.org/2003/05/soap-envelope" xmlns:trt="http://www.onvif.org/ver10/media/wsdl" xmlns:tptz="http://www.onvif.org/ver20/ptz/wsdl" xmlns:tt="http://www.onvif.org/ver10/schema"><s:Header><Security s:mustUnderstand="1" xmlns="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-secext-1.0.xsd"><UsernameToken><Username>${cam.user}</Username><Password Type="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-username-token-profile-1.0#PasswordDigest">${digest}</Password><Nonce EncodingType="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-soap-message-security-1.0#Base64Binary">${nonce.toString("base64")}</Nonce><Created xmlns="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-utility-1.0.xsd">${created}</Created></UsernameToken></Security></s:Header><s:Body>${body}</s:Body></s:Envelope>`;
}

async function onvif(cam, service, body) {
  const res = await fetch(`http://${cam.host}:${cam.onvifPort}/onvif/${service}`, {
    method: "POST",
    headers: { "Content-Type": "application/soap+xml" },
    body: soap(cam, body),
    signal: AbortSignal.timeout(5000),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`ONVIF ${service} ${res.status}`);
  return text;
}

async function profile(cam) {
  if (!cam.profile) {
    const xml = await onvif(cam, "media_service", "<trt:GetProfiles/>");
    cam.profile = xml.match(/Profiles[^>]*token="([^"]+)"/)?.[1] ?? null;
    if (!cam.profile) throw new Error("camera has no media profile");
  }
  return cam.profile;
}

const MOVES = { left: [-0.5, 0], right: [0.5, 0], up: [0, 0.5], down: [0, -0.5] };

async function ptz(cam, dir) {
  const token = await profile(cam);
  clearTimeout(cam.stopTimer);
  if (dir === "stop") {
    await onvif(cam, "ptz_services", `<tptz:Stop><tptz:ProfileToken>${token}</tptz:ProfileToken><tptz:PanTilt>true</tptz:PanTilt><tptz:Zoom>true</tptz:Zoom></tptz:Stop>`);
    return;
  }
  const [x, y] = MOVES[dir];
  await onvif(cam, "ptz_services", `<tptz:ContinuousMove><tptz:ProfileToken>${token}</tptz:ProfileToken><tptz:Velocity><tt:PanTilt x="${x}" y="${y}"/></tptz:Velocity></tptz:ContinuousMove>`);
  // A lost "stop" must never leave the camera turning: stop on our own after 1.5 s.
  cam.stopTimer = setTimeout(() => void ptz(cam, "stop").catch(() => {}), 1500);
}

/* ------------------------------------------------------------- camera status */

// Every CHECK_S seconds each camera is checked: does it answer on its RTSP port, and
// does go2rtc get a picture from it. The answer is served at /api/status for the ERP
// and, when the camera has an ERP device token in ingest-tokens (the same token the
// people count uses, "sudo cctv-kamera token <camera>"), sent to the ERP as the
// reading "kamera_online" (1 or 0) through POST /api/pf/ingest, where an alarm rule
// can watch it. A bridge that stops sending shows as "Stopped sending" in the ERP.
const CHECK_S = Math.max(15, Number(process.env.CCTV_CHECK_S || 60));
const INGEST_URL = process.env.INGEST_URL || "https://www.smart-agri.id/api/pf/ingest";
const INGEST_TOKENS = process.env.INGEST_TOKENS || path.join(DIR, "ingest-tokens");
const STARTED = Date.now();
const STATUS = new Map([...CAMS.keys()].map((name) => [name, { online: null, since: null, checkedAt: null, reason: "" }]));
const lastReportError = new Map();

/** ERP device tokens, "<camera>=<token>" per line. Read each round, so a new token needs no restart. */
function ingestTokens() {
  const tokens = new Map();
  try {
    for (const line of readFileSync(INGEST_TOKENS, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([a-z0-9_]+)\s*=\s*(\S+)\s*$/i);
      if (m && CAMS.has(m[1])) tokens.set(m[1], m[2]);
    }
  } catch { /* no file: nothing is reported */ }
  return tokens;
}

function portOpen(host, port, ms = 3000) {
  return new Promise((resolve) => {
    const s = net.connect({ host, port });
    const done = (ok) => { s.destroy(); resolve(ok); };
    s.setTimeout(ms, () => done(false));
    s.once("connect", () => done(true));
    s.once("error", () => done(false));
  });
}

/** Bytes of one still frame from go2rtc, 0 when there is none. */
function frameBytes(src, ms = 20000) {
  return new Promise((resolve) => {
    let bytes = 0;
    const req = http.get({ ...GO2RTC, path: `/api/frame.jpeg?src=${src}`, timeout: ms }, (r) => {
      if (r.statusCode !== 200) { r.resume(); return resolve(0); }
      r.on("data", (c) => { bytes += c.length; });
      r.on("end", () => resolve(bytes));
      r.on("error", () => resolve(0));
    });
    req.on("timeout", () => { req.destroy(); resolve(0); });
    req.on("error", () => resolve(0));
  });
}

async function report(name, token, online) {
  let error = "";
  try {
    const res = await fetch(INGEST_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "User-Agent": "smartagri-cctv-bridge" },
      body: JSON.stringify({ readings: [{ metric: "kamera_online", ts: new Date().toISOString(), value: online ? 1 : 0 }] }),
      signal: AbortSignal.timeout(10000),
    });
    const body = await res.json().catch(() => ({}));
    error = !res.ok ? `${res.status} ${body.error ?? ""}`.trim() : body.rejected ? `refused: ${(body.errors ?? []).join("; ")}` : "";
  } catch (e) {
    error = e instanceof Error ? e.message : "failed";
  }
  // Log only a change, so a long outage does not fill the journal.
  if (error !== (lastReportError.get(name) ?? "")) console.log(error ? `report ${name}: ${error}` : `report ${name}: sending again`);
  lastReportError.set(name, error);
}

async function checkCamera(name, cam, tokens) {
  let reason = "";
  if (!(await portOpen(cam.host, cam.rtspPort))) reason = "the camera does not answer on its video port (off, or its IP changed)";
  else if ((await frameBytes(`${name}_sd`)) < 1000) reason = "the camera answers but gives no picture (password, or go2rtc)";
  const online = !reason;
  const now = new Date().toISOString();
  const s = STATUS.get(name);
  if (s.online !== online) {
    console.log(`camera ${name}: ${online ? "online" : `offline, ${reason}`}`);
    s.since = now;
  }
  Object.assign(s, { online, checkedAt: now, reason });
  const token = tokens.get(name);
  if (token) await report(name, token, online);
}

async function checkAll() {
  const tokens = ingestTokens();
  for (const [name, cam] of CAMS) await checkCamera(name, cam, tokens).catch(() => {});
  setTimeout(checkAll, CHECK_S * 1000).unref();
}

function cpuTemp() {
  try {
    return Math.round(Number(readFileSync("/sys/class/thermal/thermal_zone0/temp", "utf8")) / 100) / 10;
  } catch {
    return null;
  }
}

function status() {
  return {
    cameras: [...STATUS].map(([name, s]) => ({ name, ...s })),
    bridge: { uptimeS: Math.round((Date.now() - STARTED) / 1000), cpuTempC: cpuTemp(), load1: Math.round(os.loadavg()[0] * 100) / 100, checkEveryS: CHECK_S, reporting: [...ingestTokens().keys()] },
  };
}

/* ---------------------------------------------------------------- the server */

const server = http.createServer(async (req, res) => {
  cors(req, res);
  const url = new URL(req.url, "http://gateway");
  if (req.method === "OPTIONS") return res.writeHead(allowedOrigin(req.headers.origin) ? 204 : 403).end();
  if (url.pathname === "/health") return send(res, 200, { ok: true });
  const scope = ticketScope(url.searchParams.get("t"));
  if (!scope) return send(res, 401, { error: "ticket missing or expired" });

  if (req.method === "GET" && url.pathname === "/api/status") return send(res, 200, status());

  if (req.method === "GET" && url.pathname === "/api/frame.jpeg") {
    const src = url.searchParams.get("src");
    if (!STREAMS.has(src)) return send(res, 404, { error: "unknown stream" });
    const up = http.get({ ...GO2RTC, path: `/api/frame.jpeg?src=${src}` }, (r) => {
      res.writeHead(r.statusCode ?? 502, { "Content-Type": r.headers["content-type"] ?? "image/jpeg", "Cache-Control": "no-store" });
      r.pipe(res);
    });
    up.on("error", () => send(res, 502, { error: "go2rtc is not running" }));
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/presence") {
    const up = http.get({ ...DETEKSI, path: "/status", timeout: 3000 }, (r) => {
      res.writeHead(r.statusCode === 200 ? 200 : 502, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      r.pipe(res);
    });
    up.on("timeout", () => up.destroy());
    up.on("error", () => { if (!res.headersSent) send(res, 503, { error: "person detection is not running" }); });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/ptz") {
    if (scope !== "ptz") return send(res, 403, { error: "this account may watch but not turn the camera" });
    const cam = CAMS.get(url.searchParams.get("cam") || "plant_factory");
    if (!cam) return send(res, 404, { error: "unknown camera" });
    let raw = "";
    req.on("data", (c) => { raw += c; if (raw.length > 200) req.destroy(); });
    req.on("end", async () => {
      let dir;
      try { dir = JSON.parse(raw).dir; } catch { /* bad body */ }
      if (dir !== "stop" && !(dir in MOVES)) return send(res, 400, { error: "dir must be left, right, up, down or stop" });
      try {
        await ptz(cam, dir);
        send(res, 200, { ok: true });
      } catch (e) {
        send(res, 502, { error: e instanceof Error ? e.message : "camera did not answer" });
      }
    });
    return;
  }

  send(res, 404, { error: "not found" });
});

// Live video: check the ticket and stream name, then hand the raw socket to go2rtc.
server.on("upgrade", (req, socket, head) => {
  const url = new URL(req.url, "http://gateway");
  const src = url.searchParams.get("src");
  const ok = url.pathname === "/api/ws" && STREAMS.has(src) && !!ticketScope(url.searchParams.get("t")) && allowedOrigin(req.headers.origin);
  if (!ok) {
    socket.end("HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n");
    return;
  }
  const upstream = net.connect(GO2RTC, () => {
    const headers = Object.entries(req.headers)
      .filter(([k]) => !["host", "origin", "cookie", "authorization"].includes(k))
      .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : v}`);
    upstream.write([`GET /api/ws?src=${src} HTTP/1.1`, `host: ${GO2RTC.host}:${GO2RTC.port}`, ...headers, "", ""].join("\r\n"));
    if (head?.length) upstream.write(head);
    upstream.pipe(socket);
    socket.pipe(upstream);
  });
  const close = () => { upstream.destroy(); socket.destroy(); };
  upstream.on("error", close);
  socket.on("error", close);
});

server.listen(PORT, "127.0.0.1", () => {
  const cams = [...CAMS].map(([name, c]) => `${name} ${c.host}`).join(", ");
  console.log(`cctv gateway on http://127.0.0.1:${PORT} -> go2rtc ${GO2RTC.host}:${GO2RTC.port}, cameras: ${cams}`);
  const reporting = [...ingestTokens().keys()];
  console.log(`checking cameras every ${CHECK_S} s; reporting to the ERP: ${reporting.length ? reporting.join(", ") : "none (no ingest-tokens)"}`);
  setTimeout(checkAll, 5000).unref();
});
