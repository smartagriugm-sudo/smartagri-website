// The publish route end to end, with Supabase and GitHub answered by a stub.
import { afterEach, describe, expect, it, vi } from "vitest";
import { H3 } from "h3";

const U = "11111111-1111-4111-8111-111111111111";
const PHOTO = `https://db.test/storage/v1/object/public/news/${U}/${U}/22222222-2222-4222-8222-222222222222.webp`;
const post = {
  id: U, author_id: U, status: "review", category: "News", date: "2026-12-31", title_id: "Panen Perdana", excerpt_id: "",
  body_id: `Isi.\n\n![Foto](${PHOTO})`, title_en: "", excerpt_en: "", body_en: "", author_name: "A", dateline: "", tags: ["UGM"],
  cover: PHOTO, slug: null as string | null, live: false, updated_at: "v1",
};

async function publish(input: object, opts: { allowed?: boolean; row?: Partial<typeof post>; files?: Record<string, string>; token?: string } = {}) {
  vi.resetModules();
  vi.stubEnv("VITE_SUPABASE_URL", "https://db.test");
  vi.stubEnv("VITE_SUPABASE_ANON_KEY", "anon");
  vi.stubEnv("NEWS_GITHUB_TOKEN", opts.token ?? "secret");
  const blobs: string[] = [];
  const marks: unknown[] = [];
  let tree: { path: string }[] = [];
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    const ok = (b: unknown) => new Response(JSON.stringify(b), { status: 200 });
    const sent = init?.body ? JSON.parse(String(init.body)) : null;
    if (url === PHOTO) return new Response("photo");
    if (url.startsWith("https://db.test/rest/v1/")) {
      const path = url.slice("https://db.test/rest/v1/".length);
      if (path === "rpc/news_can_publish") return ok(opts.allowed ?? true);
      if (path.startsWith("news_post?")) return ok([{ ...post, ...opts.row }]);
      if (path === "rpc/news_reserve_slug") return ok(sent.new_slug);
      if (path === "rpc/news_mark_published") return marks.push(sent), new Response(null, { status: 204 });
    }
    const gh = url.split("/smartagriugm-sudo/smartagri-website")[1];
    if (gh?.startsWith("/contents/")) {
      const text = opts.files?.[gh.slice("/contents/".length).split("?")[0]];
      return text ? ok({ content: Buffer.from(text).toString("base64") }) : new Response("{}", { status: 404 });
    }
    if (gh === "/git/blobs") return blobs.push(Buffer.from(sent.content, sent.encoding === "base64" ? "base64" : "utf8").toString()), ok({ sha: `b${blobs.length}` });
    if (gh === "/git/trees") return (tree = sent.tree), ok({ sha: "t2" });
    if (gh === "/git/ref/heads/main") return ok({ object: { sha: "head" } });
    if (gh === "/git/commits/head") return ok({ tree: { sha: "t1" } });
    if (gh === "/git/commits") return ok({ sha: "made" });
    if (gh === "/git/refs/heads/main") return ok({});
    throw new Error(`unexpected ${url}`);
  });
  const { default: handler } = await import("../../server/api/news/publish.post");
  const res = await new H3().post("/p", handler).request("/p", {
    method: "POST",
    headers: { authorization: "Bearer me", "content-type": "application/json" },
    body: JSON.stringify(input),
  });
  return { status: res.status, body: await res.json(), blobs, marks, paths: tree.map((f) => f.path) };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("POST /api/news/publish", () => {
  const NOTE = "web/src/content/notes/2026-12-31-panen-perdana.json";

  it("commits the article with its photo and marks it live", async () => {
    const r = await publish({ id: U, version: "v1", action: "publish" });
    expect(r.status).toBe(200);
    expect(r.paths).toEqual(["web/public/brand/uploads/notes/2026-12-31-panen-perdana-222222222222.webp", NOTE]);
    const note = JSON.parse(r.blobs.find((b) => b.startsWith("{"))!);
    expect(note).toMatchObject({ title: "Panen Perdana", cover: "/brand/uploads/notes/2026-12-31-panen-perdana-222222222222.webp" });
    expect(JSON.stringify(note)).not.toContain("db.test");
    expect(r.marks).toEqual([{ target: U, sha: "made", is_live: true }]);
  });

  it("never overwrites another article with the same date and title", async () => {
    const r = await publish({ id: U, version: "v1", action: "publish" }, { files: { [NOTE]: "{}" } });
    expect(r.body).toEqual({ slug: "2026-12-31-panen-perdana-2" });
  });

  it("refuses accounts that may not publish it, changed text, unreviewed text and a missing token", async () => {
    const input = { id: U, version: "v1", action: "publish" };
    expect((await publish(input, { allowed: false })).status).toBe(403);
    expect((await publish({ ...input, version: "v0" })).body).toEqual({ error: "changed" });
    expect((await publish(input, { row: { status: "draft" } })).body).toEqual({ error: "not_in_review" });
    expect((await publish(input, { token: "" })).status).toBe(503);
  });

  it("takes an article offline by hiding its file", async () => {
    const slug = "2026-12-31-panen-perdana";
    const r = await publish({ id: U, action: "unpublish" }, { row: { slug, live: true, status: "published" }, files: { [NOTE]: '{"title":"X"}' } });
    expect(JSON.parse(r.blobs[0])).toEqual({ title: "X", hidden: true });
    expect(r.marks).toEqual([{ target: U, sha: "made", is_live: false }]);
  });
});
