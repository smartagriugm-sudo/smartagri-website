import { describe, expect, it } from "vitest";
import { breakableSpaces } from "./text";

const ch = (code: number) => String.fromCharCode(code);
const NBSP = ch(0xa0);
const NARROW = ch(0x202f);
const FIGURE = ch(0x2007);
const WORD_JOINER = ch(0x2060);
const BOM = ch(0xfeff);

describe("breakableSpaces", () => {
  it("turns no-break spaces into plain spaces so text can wrap", () => {
    expect(breakableSpaces(`Desa${NBSP}Gaden,${NARROW}Klaten${FIGURE}2026`)).toBe("Desa Gaden, Klaten 2026");
  });
  it("drops invisible joiners", () => {
    expect(breakableSpaces(`pada${WORD_JOINER}fase${BOM}`)).toBe("padafase");
  });
  it("keeps ordinary text, markdown and undefined as they are", () => {
    const md = "**Klaten**, 11 dan 18 November\n\n- item";
    expect(breakableSpaces(md)).toBe(md);
    expect(breakableSpaces(undefined)).toBeUndefined();
  });
});
