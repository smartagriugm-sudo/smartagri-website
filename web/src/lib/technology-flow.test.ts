import { describe, expect, it } from "vitest";
import { TECHNOLOGIES } from "./technology";
import { PEOPLE, QUESTIONS, STAGES } from "./technology-flow";

describe("technology flow", () => {
  const items = STAGES.flatMap((s) => s.items);

  it("puts every technology in exactly one stage", () => {
    expect(items.filter((x) => x !== PEOPLE).sort()).toEqual(TECHNOLOGIES.map((x) => x.id).sort());
  });

  it("answers every question through all stages and uses every technology", () => {
    for (const q of QUESTIONS) {
      for (const s of STAGES) expect(s.items.some((x) => q.path.includes(x)), `${q.id} > ${s.id}`).toBe(true);
      for (const x of q.path) expect(items, q.id).toContain(x);
    }
    expect(new Set(QUESTIONS.flatMap((q) => q.path))).toEqual(new Set(items));
  });
});
