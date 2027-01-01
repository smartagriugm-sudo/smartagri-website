// Small helpers shared by the detailed open field drawings.
export { at, Box, clamp, MINT, poly, r1, type Pt } from "./academy-art";

const parse = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
const channel = (v: number) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0");
/** Mixes two #rrggbb colours. */
export const mixHex = (a: string, b: string, f: number) => { const [p, q] = [parse(a), parse(b)]; return `#${p.map((v, i) => channel(v + (q[i] - v) * f)).join("")}`; };
const LIT = new Map<string, string>();
/** A colour under `lum` light: below 1 it goes to a cool dark, above 1 to white. */
export const lit = (base: string, lum: number) => {
  const k = Math.round(lum * 40) / 40;
  const key = base + k;
  let v = LIT.get(key);
  if (!v) { v = k > 1 ? mixHex(base, "#ffffff", (k - 1) * 1.4) : mixHex("#04161b", base, k); LIT.set(key, v); }
  return v;
};
