import { describe, expect, it } from "vitest";
import { findNote } from "./notes";
import { RESEARCH_AREAS } from "./research";
import { TECHNOLOGIES } from "./technology";
import { TECHNOLOGY_TOPICS, TOPICS } from "./technology-story";

describe("technology story", () => {
  it("gives every technology at least three different pictures", () => {
    expect(Object.keys(TECHNOLOGY_TOPICS).sort()).toEqual(TECHNOLOGIES.map((t) => t.id).sort());
    for (const [id, topics] of Object.entries(TECHNOLOGY_TOPICS)) {
      expect(topics.length, id).toBeGreaterThanOrEqual(3);
      expect(new Set(topics).size, id).toBe(topics.length);
    }
    const first = Object.values(TECHNOLOGY_TOPICS).map((t) => t[0]);
    expect(new Set(first).size).toBe(first.length);
  });

  it("uses every topic, explained and proven in both languages", () => {
    expect([...new Set(Object.values(TECHNOLOGY_TOPICS).flat())].sort()).toEqual(Object.keys(TOPICS).sort());
    for (const [id, topic] of Object.entries(TOPICS)) {
      expect(RESEARCH_AREAS.some((a) => a.slug === topic.area), id).toBe(true);
      if ("note" in topic && topic.note) expect(findNote(topic.note), id).toBeDefined();
      for (const text of [topic.title, topic.how, topic.proof]) {
        expect(text.en, id).not.toBe("");
        expect(text.id, id).not.toBe("");
      }
    }
  });

  it("links technologies and research areas that exist", () => {
    for (const t of TECHNOLOGIES) {
      for (const id of t.related) expect(TECHNOLOGIES.some((x) => x.id === id), `${t.id} > ${id}`).toBe(true);
      for (const label of t.areas) expect(RESEARCH_AREAS.some((a) => a.label === label), `${t.id} > ${label}`).toBe(true);
    }
  });
});
