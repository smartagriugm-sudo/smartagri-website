import { createHmac, timingSafeEqual } from "node:crypto";

// The camera pass the site gives and the gateway on the bridge checks
// (docs/setup/cctv/cctv-gateway.mjs carries a copy of verifyCctvTicket):
//   "<expiry unix seconds>.<scope>.<HMAC-SHA256 hex of "<expiry>.<scope>">"
// signed with the shared CCTV_SECRET. "view" lets the holder watch; "ptz" also
// lets them turn the cameras. Server only: it needs node:crypto.

export type CctvScope = "view" | "ptz";

export const CCTV_TICKET_SECONDS = 300;

function mac(secret: string, payload: string): string {
  return createHmac("sha256", secret).update(payload).digest("hex");
}

export function signCctvTicket(secret: string, scope: CctvScope, expires: number): string {
  const exp = String(Math.floor(expires));
  return `${exp}.${scope}.${mac(secret, `${exp}.${scope}`)}`;
}

/** The ticket's scope, or null when it is forged, malformed or out of date. */
export function verifyCctvTicket(secret: string, ticket: unknown, nowSeconds = Date.now() / 1000): CctvScope | null {
  const m = typeof ticket === "string" ? ticket.match(/^(\d{10})\.(view|ptz)\.([0-9a-f]{64})$/) : null;
  if (!m || Number(m[1]) < nowSeconds) return null;
  const want = Buffer.from(mac(secret, `${m[1]}.${m[2]}`), "hex");
  return timingSafeEqual(want, Buffer.from(m[3], "hex")) ? (m[2] as CctvScope) : null;
}
