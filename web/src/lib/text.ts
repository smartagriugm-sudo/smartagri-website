// Text cleanup for content that comes from elsewhere (the old WordPress site,
// machine translation, the CMS). WordPress often joins every word of a
// paragraph with no-break spaces (U+00A0); a browser then sees the whole
// paragraph as one unbreakable word and it runs past the page margin. These
// characters never carry meaning in our content, so they become plain spaces.

/** Space characters that forbid a line break (no-break, narrow no-break, figure). */
const NO_BREAK_SPACES = /[\u00a0\u202f\u2007]/g;
/** Invisible joiners that glue words together (word joiner, BOM used as ZWNBSP). */
const JOINERS = /[\u2060\ufeff]/g;

export function breakableSpaces(s: string): string;
export function breakableSpaces(s: string | undefined): string | undefined;
export function breakableSpaces(s: string | undefined) {
  return s === undefined ? s : s.replace(NO_BREAK_SPACES, " ").replace(JOINERS, "");
}

// Displayed text never carries an em dash; same rule as `noEmDash` in
// scripts/import-wp.mjs (a dash between words becomes a colon).
const EM_DASH = new RegExp(`\\s*${String.fromCharCode(0x2014)}(\\*{0,2})\\s*`, "g");

/** Brand text rules: plain spaces, no em dash. */
export function noEmDash(s: string): string;
export function noEmDash(s: string | undefined): string | undefined;
export function noEmDash(s: string | undefined) {
  return s === undefined ? s : breakableSpaces(s).replace(EM_DASH, ":$1 ");
}
