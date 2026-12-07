import { describe, expect, it } from "vitest";
import { accessOf } from "./access";
import { signCctvTicket, verifyCctvTicket } from "./cctv-ticket";

const secret = "a".repeat(64);
const now = 1_800_000_000;

describe("the camera pass", () => {
  it("carries its scope and checks out with the same secret", () => {
    const view = signCctvTicket(secret, "view", now + 300);
    const ptz = signCctvTicket(secret, "ptz", now + 300);
    expect(view).toMatch(/^1800000300\.view\.[0-9a-f]{64}$/);
    expect(verifyCctvTicket(secret, view, now)).toBe("view");
    expect(verifyCctvTicket(secret, ptz, now)).toBe("ptz");
  });

  it("refuses a pass that is out of date, signed with another secret or has its scope raised", () => {
    const view = signCctvTicket(secret, "view", now + 300);
    expect(verifyCctvTicket(secret, view, now + 301)).toBeNull();
    expect(verifyCctvTicket("b".repeat(64), view, now)).toBeNull();
    expect(verifyCctvTicket(secret, view.replace(".view.", ".ptz."), now)).toBeNull();
    expect(verifyCctvTicket(secret, "1800000300.deadbeef", now)).toBeNull();
    expect(verifyCctvTicket(secret, undefined, now)).toBeNull();
  });

  it("lets only roles that operate production turn the cameras", () => {
    expect(accessOf(["operator"], false).canOperate).toBe(true);
    expect(accessOf(["manajer_produksi"], false).canOperate).toBe(true);
    expect(accessOf([], true).canOperate).toBe(true);
    expect(accessOf(["peneliti"], false).canOperate).toBe(false);
    expect(accessOf(["pimpinan"], false).canOperate).toBe(false);
  });
});
