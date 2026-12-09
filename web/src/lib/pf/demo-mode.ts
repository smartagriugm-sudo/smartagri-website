import { isErpDemoAddress } from "../agrosphere-host";

// Which Plant Factory this page is: the operational one, on real records, or the
// demo, on made-up records that never reach the database. The address decides:
// /plant-factory-showcase on agrosphere's host, /erp-showcase on the main site and in
// development (the showcase; the code calls it the demo). Inside the app both are the /erp routes (lib/agrosphere-host.ts).

let forced: boolean | null = null;

/** True on the demo's address. Read from the address bar, so only the browser can be in the demo. */
export function isErpDemo(): boolean {
  if (forced !== null) return forced;
  return typeof window !== "undefined" && isErpDemoAddress(window.location.pathname);
}

/** For tests: pretend to be (or not be) in the demo; null goes back to the address. */
export function forceErpDemo(on: boolean | null) {
  forced = on;
}
