import { describe, expect, it } from "vitest";
import { notes } from "./notes";
import { albums } from "./gallery";
import { PUBLICATIONS } from "./publications";

// Guards against content that breaks the page layout. Both problems came in
// through the WordPress importer: no-break spaces glued whole paragraphs into
// one word that ran past the margin, and image markers the translator rewrote
// leaked into the article as raw text.
const NO_BREAK = new RegExp(`[${String.fromCharCode(0xa0, 0x202f, 0x2007, 0x2060, 0xfeff)}]`);
const IMAGE_PLACEHOLDER = /!?\[{1,2}IMAGE_\d+\]{1,2}/;

function texts(): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  for (const n of notes) {
    for (const [field, value] of Object.entries({
      title: n.title,
      excerpt: n.excerpt,
      body: n.body,
      "original.title": n.original?.title,
      "original.excerpt": n.original?.excerpt,
      "original.body": n.original?.body,
    })) {
      if (value) out.push([`note ${n.slug} ${field}`, value]);
    }
  }
  for (const a of albums) {
    for (const value of [a.title, a.excerpt, a.titleId, a.excerptId]) if (value) out.push([`album ${a.slug}`, value]);
  }
  for (const p of PUBLICATIONS) {
    for (const value of [p.title, p.abstract]) if (value) out.push([`publication ${p.slug}`, value]);
  }
  return out;
}

describe("content hygiene", () => {
  it("shows no no-break spaces, so long text can wrap", () => {
    expect(texts().filter(([, v]) => NO_BREAK.test(v)).map(([k]) => k)).toEqual([]);
  });

  it("leaks no translator image placeholders into articles", () => {
    expect(texts().filter(([, v]) => IMAGE_PLACEHOLDER.test(v)).map(([k]) => k)).toEqual([]);
  });
});
