// Newsroom data: Supabase (supabase/news.sql) and the /api/news routes. In
// development without Supabase the pages use a list kept in memory, so they can be
// opened and tried; nothing is saved or published then.
import { getAccessToken, supabase } from "./auth/supabase";
import type { Bi } from "./i18n-core";
import { IS_SAMPLE, readNewsMe, type NewsMe } from "./news-access";
import {
  FIELD_KEYS, fieldsOf, fromWord, isNewsPhoto, photoBase,
  type NewsFields, type NewsPost, type NewsText,
} from "./news";

const BASE = photoBase((import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? "");
export const isPhoto = (url: string) => (IS_SAMPLE ? url.startsWith("blob:") : isNewsPhoto(url, BASE));

export type { NewsMe };

const ERRORS: Record<string, Bi> = {
  not_installed: {
    en: "The newsroom database is missing or out of date. An admin needs to run supabase/news.sql.",
    id: "Database ruang berita belum disiapkan atau belum diperbarui. Admin perlu menjalankan supabase/news.sql.",
  },
  not_configured: {
    en: "Publishing is not set up on this deployment yet. See docs/setup/SETUP-NEWSROOM.md.",
    id: "Penerbitan belum disiapkan di server ini. Lihat docs/setup/SETUP-NEWSROOM.md.",
  },
  signed_out: { en: "Your session has ended. Sign in again.", id: "Sesi Anda berakhir. Silakan masuk lagi." },
  not_publisher: { en: "Your account cannot publish this news. Submit it for review instead.", id: "Akun Anda tidak dapat menerbitkan berita ini. Ajukan untuk ditinjau." },
  not_member: { en: "Only lab members can use this.", id: "Hanya anggota lab yang dapat memakai fitur ini." },
  not_in_review: { en: "This news is not waiting for review.", id: "Berita ini tidak sedang menunggu tinjauan." },
  changed: {
    en: "The news was changed elsewhere. Reload it and check the text again.",
    id: "Berita ini berubah di tempat lain. Muat ulang lalu periksa lagi isinya.",
  },
  incomplete: { en: "The news is not complete yet. Check the checklist.", id: "Berita belum lengkap. Periksa daftar kelengkapan." },
  too_many_photos: { en: "Use at most 40 photos in one article.", id: "Pakai paling banyak 40 foto dalam satu berita." },
  github: {
    en: "The website repository refused the change. Check NEWS_GITHUB_TOKEN, then try again.",
    id: "Repositori situs menolak perubahan. Periksa NEWS_GITHUB_TOKEN, lalu coba lagi.",
  },
  ai_offline: { en: "The translation server is offline. Try again later.", id: "Server terjemahan sedang tidak aktif. Coba lagi nanti." },
  ai_unclear: { en: "The translation came back incomplete. Try again.", id: "Hasil terjemahan tidak lengkap. Coba lagi." },
  not_image: {
    en: "This file cannot be read as a photo. Use JPG, PNG or WebP (HEIC from an iPhone must be converted first).",
    id: "File ini tidak bisa dibaca sebagai foto. Pakai JPG, PNG, atau WebP (HEIC dari iPhone perlu dikonversi dulu).",
  },
  photo_failed: { en: "The photo could not be uploaded. Try again.", id: "Foto gagal diunggah. Coba lagi." },
  word_failed: { en: "This Word file could not be read. Use a .docx file.", id: "File Word ini tidak bisa dibaca. Pakai file .docx." },
};
const GENERIC: Bi = { en: "Something went wrong. Try again.", id: "Terjadi kesalahan. Coba lagi." };

export class NewsError extends Error {}
export function newsErrorText(e: unknown): Bi {
  return (e instanceof Error && ERRORS[e.message]) || GENERIC;
}

function check(error: { code?: string; message: string } | null) {
  if (!error) return;
  // Table or function missing: news.sql has not been run.
  if (["42P01", "42883", "PGRST202", "PGRST205"].includes(error.code ?? "")) throw new NewsError("not_installed");
  throw new NewsError(error.message);
}

function client() {
  if (!supabase) throw new NewsError("not_configured");
  return supabase;
}

// ---- Sample list (development without Supabase) ----
const now = () => new Date().toISOString();
const blank = (): NewsFields => ({
  category: "News", date: new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }),
  title_id: "", excerpt_id: "", body_id: "", title_en: "", excerpt_en: "", body_en: "",
  author_name: "", dateline: "", tags: [], cover: "",
});
const samplePost = (id: string, over: Partial<NewsPost>): NewsPost => ({
  ...blank(), id, author_id: "me", status: "draft", slug: null, live: false, review_note: "",
  submitted_at: null, published_at: null, created_at: now(), updated_at: now(), ...over,
});
let sample: NewsPost[] = IS_SAMPLE
  ? [
      samplePost("s1", { status: "review", submitted_at: now(), title_id: "Contoh berita yang menunggu tinjauan", body_id: "Teks contoh.\n\n## Subjudul\n\nParagraf kedua.", author_name: "Penulis Contoh", tags: ["UGM"] }),
      samplePost("s2", { status: "changes", review_note: "Tambahkan foto kegiatan.", title_id: "Contoh berita yang perlu revisi", body_id: "Teks contoh." }),
      samplePost("s3", { title_id: "Contoh draf", body_id: "Teks contoh." }),
    ]
  : [];
function patchSample(id: string, over: Partial<NewsPost>): NewsPost {
  sample = sample.map((p) => (p.id === id ? { ...p, ...over, updated_at: now() } : p));
  return sample.find((p) => p.id === id)!;
}

// ---- Reading ----
export async function newsMe(): Promise<NewsMe> {
  const { me, error } = await readNewsMe();
  check(error);
  // The first version of news.sql answered without `writer`.
  if (me && me.writer === undefined) throw new NewsError("not_installed");
  return me ?? { admin: false, writer: false, publisher: false };
}

// ---- Access (admins) ----
export type AccessLevel = "none" | "write" | "publish";
export type AccessRow = { user_id: string; full_name: string; email: string; lab_role: string; admin: boolean; level: AccessLevel };

let sampleAccess: AccessRow[] = [
  { user_id: "a1", full_name: "Admin Contoh", email: "admin@example.com", lab_role: "dosen", admin: true, level: "publish" },
  { user_id: "a2", full_name: "Penulis Contoh", email: "penulis@example.com", lab_role: "staf", admin: false, level: "publish" },
  { user_id: "a3", full_name: "Peneliti Contoh", email: "peneliti@example.com", lab_role: "peneliti", admin: false, level: "write" },
  { user_id: "a4", full_name: "Mahasiswa Contoh", email: "mahasiswa@example.com", lab_role: "s1", admin: false, level: "none" },
];

export async function listAccess(): Promise<AccessRow[]> {
  if (IS_SAMPLE) return [...sampleAccess];
  const { data, error } = await client().rpc("news_access_list");
  check(error);
  return data as AccessRow[];
}

export async function setAccess(member: string, level: AccessLevel): Promise<void> {
  if (IS_SAMPLE) {
    sampleAccess = sampleAccess.map((r) => (r.user_id === member ? { ...r, level } : r));
    return;
  }
  const { error } = await client().rpc("news_set_access", { member, new_level: level });
  check(error);
}

export async function listNews(): Promise<NewsPost[]> {
  if (IS_SAMPLE) return [...sample];
  const { data, error } = await client().from("news_post").select("*").order("updated_at", { ascending: false });
  check(error);
  return data as NewsPost[];
}

/** Account names of the authors, for admins; empty for everyone else. */
export async function newsAuthors(): Promise<Map<string, string>> {
  if (IS_SAMPLE) return new Map();
  const { data } = await client().rpc("news_authors");
  return new Map(((data as { id: string; full_name: string }[] | null) ?? []).map((a) => [a.id, a.full_name]));
}

export async function getNews(id: string): Promise<NewsPost | null> {
  if (IS_SAMPLE) return sample.find((p) => p.id === id) ?? null;
  const { data, error } = await client().from("news_post").select("*").eq("id", id).maybeSingle();
  // An address that is not a uuid is simply not a news item.
  if (error?.code === "22P02") return null;
  check(error);
  return data as NewsPost | null;
}

// ---- Writing ----
export async function createNews(authorName: string): Promise<string> {
  if (IS_SAMPLE) {
    const post = samplePost(crypto.randomUUID(), { author_name: authorName });
    sample = [post, ...sample];
    return post.id;
  }
  const { data, error } = await client().from("news_post").insert({ author_name: authorName }).select("id").single();
  check(error);
  return (data as { id: string }).id;
}

/** Saves the text if nobody changed it since `version`; throws "changed" otherwise. */
export async function saveNews(id: string, fields: NewsFields, version: string): Promise<NewsPost> {
  if (IS_SAMPLE) return patchSample(id, fields);
  const { data, error } = await client()
    .from("news_post")
    .update(fieldsOf(fields))
    .eq("id", id)
    .eq("updated_at", version)
    .select("*")
    .maybeSingle();
  check(error);
  if (!data) throw new NewsError("changed");
  return data as NewsPost;
}

async function step(fn: string, id: string, args: object, over: Partial<NewsPost>): Promise<void> {
  if (IS_SAMPLE) return void patchSample(id, over);
  const { error } = await client().rpc(fn, { target: id, ...args });
  check(error);
}
export const submitNews = (id: string) => step("news_submit", id, {}, { status: "review", submitted_at: now(), review_note: "" });
export const reopenNews = (id: string) => step("news_reopen", id, {}, { status: "draft" });
export const requestChanges = (id: string, note: string) =>
  step("news_request_changes", id, { note }, { status: "changes", review_note: note });

export async function deleteNews(post: NewsPost): Promise<void> {
  if (IS_SAMPLE) {
    sample = sample.filter((p) => p.id !== post.id);
    return;
  }
  const db = client();
  const { data, error } = await db.from("news_post").delete().eq("id", post.id).select("id");
  check(error);
  if (!data?.length) throw new NewsError("changed");
  // Its photos are of no use any more; a leftover does no harm.
  const folder = `${post.author_id}/${post.id}`;
  const { data: files } = await db.storage.from("news").list(folder);
  if (files?.length) await db.storage.from("news").remove(files.map((f) => `${folder}/${f.name}`));
}

async function api<T>(path: string, body: unknown): Promise<T> {
  const token = await getAccessToken();
  if (!token) throw new NewsError("signed_out");
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || !data) throw new NewsError(data?.error ?? "failed");
  return data;
}

export async function publishNews(post: NewsPost): Promise<void> {
  if (IS_SAMPLE) return void patchSample(post.id, { status: "published", live: true, slug: post.slug ?? "sample", published_at: now() });
  await api("/api/news/publish", { id: post.id, version: post.updated_at, action: "publish" });
}
export async function unpublishNews(post: NewsPost): Promise<void> {
  if (IS_SAMPLE) return void patchSample(post.id, { status: "draft", live: false });
  await api("/api/news/publish", { id: post.id, action: "unpublish" });
}

export async function translateNews(text: NewsText, from: "id" | "en"): Promise<NewsText> {
  if (IS_SAMPLE) throw new NewsError("ai_offline");
  return api<NewsText>("/api/news/translate", { ...text, from });
}

// ---- Photos ----
const MAX_SIDE = 2048;

/** Any photo the browser can read, as WebP of at most 2048 px (JPEG where WebP cannot be written). */
async function toWebp(file: Blob): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new NewsError("not_image");
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new NewsError("photo_failed");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const write = (type: string) => new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.85));
  const webp = await write("image/webp");
  if (webp?.type === "image/webp") return webp;
  const jpeg = await write("image/jpeg");
  if (!jpeg) throw new NewsError("photo_failed");
  return jpeg;
}

/** Uploads a photo for a draft and returns its address. */
export async function uploadPhoto(newsId: string, file: Blob): Promise<string> {
  const photo = await toWebp(file);
  if (IS_SAMPLE) return URL.createObjectURL(photo);
  const db = client();
  const { data } = await db.auth.getSession();
  const uid = data.session?.user.id;
  if (!uid) throw new NewsError("signed_out");
  const path = `${uid}/${newsId}/${crypto.randomUUID()}.${photo.type === "image/webp" ? "webp" : "jpg"}`;
  const { error } = await db.storage.from("news").upload(path, photo, { contentType: photo.type, cacheControl: "31536000" });
  if (error) throw new NewsError("photo_failed");
  return BASE + path;
}

// ---- Word ----
type Mammoth = {
  convertToMarkdown: (
    input: { arrayBuffer: ArrayBuffer },
    options: { convertImage: unknown },
  ) => Promise<{ value: string }>;
  images: {
    imgElement: (
      f: (image: { contentType: string; read: (encoding: "base64") => Promise<string> }) => Promise<{ src: string }>,
    ) => unknown;
  };
};

/** Title and text of a .docx, with its photos uploaded to the draft. */
export async function importWord(newsId: string, file: File): Promise<{ title: string; body: string; skipped: number }> {
  let skipped = 0;
  let markdown: string;
  try {
    const loaded = (await import("mammoth")) as unknown as Mammoth & { default?: Mammoth };
    const mammoth = loaded.default ?? loaded;
    const result = await mammoth.convertToMarkdown(
      { arrayBuffer: await file.arrayBuffer() },
      {
        convertImage: mammoth.images.imgElement(async (image) => {
          try {
            const bytes = Uint8Array.from(atob(await image.read("base64")), (c) => c.charCodeAt(0));
            return { src: await uploadPhoto(newsId, new Blob([bytes], { type: image.contentType })) };
          } catch {
            // A drawing or chart the browser cannot read: leave it out and say so.
            skipped++;
            return { src: "" };
          }
        }),
      },
    );
    markdown = result.value;
  } catch {
    throw new NewsError("word_failed");
  }
  return { ...fromWord(markdown.replace(/!\[[^\]]*\]\(\s*\)/g, "")), skipped };
}

export function sameFields(a: NewsFields, b: NewsFields): boolean {
  return FIELD_KEYS.every((k) => (k === "tags" ? a.tags.join("|") === b.tags.join("|") : a[k] === b[k]));
}
