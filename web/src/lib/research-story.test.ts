import { describe, expect, it } from "vitest";
import { RESEARCH_AREAS, researchAreasFor } from "./research";
import { RESEARCH_OVERVIEW, RESEARCH_STORY } from "./research-story";

describe("research story", () => {
  it("explains every capability of every area in both languages", () => {
    for (const lang of ["en", "id"] as const) {
      for (const area of researchAreasFor(lang)) {
        const story = RESEARCH_STORY[area.slug];
        expect(story, area.slug).toHaveLength(area.capabilities.length);
        for (const s of story) {
          expect(s.how[lang].length).toBeGreaterThan(40);
          expect(s.proof[lang]).not.toBe("");
        }
      }
    }
    expect(Object.keys(RESEARCH_STORY).sort()).toEqual(RESEARCH_AREAS.map((a) => a.slug).sort());
  });

  it("describes the overview landscape of every area in both languages", () => {
    expect(Object.keys(RESEARCH_OVERVIEW).sort()).toEqual(RESEARCH_AREAS.map((a) => a.slug).sort());
    for (const { label, steps } of Object.values(RESEARCH_OVERVIEW)) {
      for (const text of [label, ...steps]) {
        expect(text.en).not.toBe("");
        expect(text.id).not.toBe("");
      }
    }
  });
});
