import { describe, expect, it, vi } from "vitest";
import {
  autoExcerpt, fromWord, isNewsPhoto, noteFileOf, parseTranslation, photoBase, photoFileName, photosOf,
  problemsOf, slugOf, translationPrompt, type NewsFields,
} from "./news";
import { repoClient } from "./news-github";

const BASE = photoBase("https://x.supabase.co/");
const U = "11111111-1111-4111-8111-111111111111";
const photo = (n: number) => `${BASE}${U}/${U}/${n}2222222-2222-4222-8222-222222222222.webp`;
const isPhoto = (u: string) => isNewsPhoto(u, BASE);

const fields = (over: Partial<NewsFields> = {}): NewsFields => ({
  category: "News", date: "2026-12-31", title_id: "Panen Perdana", excerpt_id: "", body_id: "Isi berita.",
  title_en: "", excerpt_en: "", body_en: "", author_name: "", dateline: "", tags: [], cover: "", ...over,
});

describe("checks", () => {
  it("accepts one complete language and refuses half of one", () => {
    expect(problemsOf(fields(), isPhoto)).toEqual([]);
    expect(problemsOf(fields({ title_en: "Harvest" }), isPhoto)).toEqual(["en_incomplete"]);
    expect(problemsOf(fields({ title_id: "", body_id: " " }), isPhoto)).toEqual(["no_text"]);
  });
  it("refuses values outside the lists and impossible dates", () => {
    expect(problemsOf(fields({ category: "X", tags: ["Y"], date: "2026-02-30" }), isPhoto)).toEqual(["bad_date", "bad_category", "bad_tag"]);
  });
  it("only takes photos from the newsroom or the site", () => {
    expect(problemsOf(fields({ cover: photo(1), body_id: `![a](/brand/uploads/a.webp)` }), isPhoto)).toEqual([]);
    expect(problemsOf(fields({ body_id: "![a](https://evil.example/a.png)" }), isPhoto)).toEqual(["external_image"]);
    expect(isPhoto(`${BASE}../secret/a.webp`)).toBe(false);
    expect(isPhoto(`https://evil.example/${BASE}`)).toBe(false);
  });
});

describe("the published file", () => {
  const local = (u: string) => (isPhoto(u) ? `/brand/uploads/notes/${photoFileName(u, "2026-12-31-panen")}` : u);
  it("names the file after the date and title", () => {
    expect(slugOf(fields({ title_en: "Café & Co: First Harvest!" }))).toBe("2026-12-31-cafe-co-first-harvest");
    expect(slugOf(fields({ title_id: "???" }))).toBe("2026-12-31-news");
  });
  it("keeps Indonesian under original, with English as the base", () => {
    const n = noteFileOf(fields({ title_en: "First Harvest", body_en: "Text." }), local);
    expect(n.title).toBe("First Harvest");
    expect(n.original).toEqual({ lang: "id", title: "Panen Perdana", excerpt: "Isi berita.", body: "Isi berita." });
  });
  it("fills both when written only in Indonesian, and has no original when only in English", () => {
    const n = noteFileOf(fields(), local);
    expect([n.title, n.original?.title]).toEqual(["Panen Perdana", "Panen Perdana"]);
    expect(noteFileOf(fields({ title_id: "", body_id: "", title_en: "A", body_en: "B" }), local).original).toBeUndefined();
  });
  it("points photos at the repository and removes em dashes", () => {
    const f = fields({ cover: photo(1), body_id: `Sleman ${String.fromCharCode(0x2014)} hari ini\n\n![Foto|left](${photo(1)}) ![](${photo(2)})` });
    expect(photosOf(f, BASE)).toEqual([photo(1), photo(2)]);
    const n = noteFileOf(f, local);
    expect(n.cover).toBe("/brand/uploads/notes/2026-12-31-panen-122222222222.webp");
    expect(n.body).toContain("![Foto|left](/brand/uploads/notes/2026-12-31-panen-122222222222.webp)");
    expect(JSON.stringify(n)).not.toMatch(/supabase|\u2014/);
  });
  it("writes a summary from the text when there is none", () => {
    expect(autoExcerpt("## Judul\n\n**Satu** [dua](https://a.b) tiga\n\n![x](/a.webp)")).toBe("Judul Satu dua tiga");
  });
});

describe("translation", () => {
  it("keeps photos through the round trip and refuses an answer that lost one", () => {
    const { prompt, images } = translationPrompt({ title: "A", excerpt: "", body: "x ![k](/brand/a.webp) y" }, "id");
    expect(prompt).not.toContain("/brand/a.webp");
    expect(parseTranslation("<TITLE>B</TITLE><EXCERPT></EXCERPT><BODY>p [[IMAGE_0]] q</BODY>", images)?.body).toBe("p ![k](/brand/a.webp) q");
    expect(parseTranslation("<TITLE>B</TITLE><BODY>p q</BODY>", images)).toBeNull();
  });
});

describe("Word import", () => {
  it("takes the first line as the title and tidies the text", () => {
    expect(fromWord('<a id="_x"></a>__Panen Perdana__\n\nIsi berita\\.')).toEqual({ title: "Panen Perdana", body: "Isi berita." });
    expect(fromWord("Ini paragraf biasa.\n\nLagi.").title).toBe("");
  });
});

describe("repository commit", () => {
  const server = (conflicts: number) => {
    const calls: string[] = [];
    let left = conflicts;
    const f = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const path = String(url).split("/repos/o/r")[1];
      const method = init?.method ?? "GET";
      calls.push(`${method} ${path}`);
      const ok = (b: unknown) => new Response(JSON.stringify(b), { status: 200 });
      if (path.startsWith("/git/ref/")) return ok({ object: { sha: `head${left}` } });
      if (method === "GET" && path.startsWith("/git/commits/")) return ok({ tree: { sha: "base" } });
      if (method === "PATCH") return left-- > 0 ? new Response("{}", { status: 422 }) : ok({});
      if (path.startsWith("/contents/")) return new Response("{}", { status: 404 });
      return ok({ sha: path === "/git/commits" ? "made" : "x" });
    });
    return { calls, client: repoClient("o/r", "main", "t", f as typeof fetch) };
  };
  it("starts again from the new head when someone pushed first", async () => {
    const { calls, client } = server(1);
    expect(await client.commit([{ path: "a", content: "b", encoding: "utf-8" }], "m")).toBe("made");
    expect(calls.filter((c) => c.startsWith("PATCH"))).toHaveLength(2);
    expect(calls.filter((c) => c === "POST /git/blobs")).toHaveLength(1);
  });
  it("gives up after three tries, and reads a missing file as null", async () => {
    const { client } = server(9);
    await expect(client.commit([], "m")).rejects.toThrow("422");
    expect(await client.read("nope")).toBeNull();
  });
});
