import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Circle,
  CircleAlert,
  CloudOff,
  Eye,
  FileUp,
  ImagePlus,
  Languages,
  Loader2,
  Pencil,
  Send,
  Trash2,
  TriangleAlert,
  Undo2,
  X,
} from "lucide-react";
import { body, display } from "../../lib/fonts";
import { useT, type Lang } from "../../lib/i18n";
import { LIMITS, PROBLEM_TEXT, problemsOf, type NewsFields, type NewsPost, type Problem } from "../../lib/news";
import {
  deleteNews,
  getNews,
  importWord,
  isPhoto,
  newsErrorText,
  publishNews,
  reopenNews,
  requestChanges,
  submitNews,
  translateNews,
  unpublishNews,
  uploadPhoto,
  type NewsMe,
} from "../../lib/news-data";
import { NOTE_CATEGORIES, NOTE_TAGS, noteCategoryLabel } from "../../lib/note-options";
import BodyEditor from "./BodyEditor";
import { useConfirm } from "./ConfirmDialog";
import NewsPreview from "./NewsPreview";
import { DANGER, Field, FOCUS, INPUT, Notice, PRIMARY, SECONDARY, StatusChip } from "./parts";
import { useDraft, type SaveState } from "./useDraft";

type Message = { tone: "info" | "error"; text: string };
type Busy = "submit" | "publish" | "unpublish" | "reopen" | "changes" | "delete" | "word" | "translate" | "cover" | null;

const LANG_LABEL: Record<Lang, string> = { id: "Bahasa Indonesia", en: "English" };
// Text fields that are part of the white sheet: the sheet is their frame.
const SHEET =
  "field-sizing-content block w-full resize-none rounded-md bg-transparent outline-offset-4 outline-none placeholder:font-normal placeholder:text-neutral-500 focus-visible:outline-2 focus-visible:outline-[#14919B]/50";
const count = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

export default function NewsEditor({
  post,
  me,
  userId,
  message,
  onMessage,
  onReload,
  onDeleted,
}: {
  post: NewsPost;
  me: NewsMe;
  userId: string | null;
  /** Kept by the page, so it survives the reload after a workflow step. */
  message: Message | null;
  onMessage: (m: Message | null) => void;
  onReload: () => Promise<void>;
  onDeleted: () => void;
}) {
  const t = useT();
  const { fields, set, state, flush } = useDraft(post);
  const [lang, setLang] = useState<Lang>(post.title_id || post.body_id || !post.title_en ? "id" : "en");
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState<Busy>(null);
  const [note, setNote] = useState<string | null>(null);
  // Missing parts are only marked as mistakes once someone tried to send the news.
  const [tried, setTried] = useState(false);
  const [dropping, setDropping] = useState(false);
  const { ask, dialog } = useConfirm();
  const checklist = useRef<HTMLElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);
  const wordInput = useRef<HTMLInputElement>(null);

  const mine = !userId || post.author_id === userId;
  const writing = post.status === "draft" || post.status === "changes";
  // Without a review: an admin any news, a trusted writer their own.
  const publisher = me.admin || (me.publisher && mine);
  const canEdit = me.admin ? post.status !== "published" : mine && writing;
  const problems = problemsOf(fields, isPhoto);
  const other: Lang = lang === "id" ? "en" : "id";
  const key = <K extends "title" | "excerpt" | "body">(k: K, l: Lang = lang) => `${k}_${l}` as const;

  const fail = (e: unknown) => onMessage({ tone: "error", text: t(newsErrorText(e)) });

  /** False when the text is incomplete: then the list of what is missing is shown. */
  const complete = () => {
    if (!problems.length) return true;
    setTried(true);
    setPreview(false);
    onMessage(null);
    window.requestAnimationFrame(() => {
      checklist.current?.focus({ preventScroll: true });
      checklist.current?.scrollIntoView({ block: "center" });
    });
    return false;
  };

  /** Opens the language and puts the cursor in the field that a checklist line is about. */
  const goTo = (field: string, l?: Lang) => {
    setPreview(false);
    if (l) setLang(l);
    window.setTimeout(() => {
      const el = document.querySelector<HTMLElement>(`[data-news-field="${field}"]`);
      el?.scrollIntoView({ block: "center" });
      el?.focus({ preventScroll: true });
    }, 60);
  };

  /** Runs one action at a time and reports how it went. */
  const run = async (name: Exclude<Busy, null>, action: () => Promise<string | void>) => {
    if (busy) return;
    setBusy(name);
    onMessage(null);
    try {
      const done = await action();
      if (done) onMessage({ tone: "info", text: done });
    } catch (e) {
      fail(e);
    } finally {
      setBusy(null);
    }
  };

  const submit = () =>
    complete() &&
    run("submit", async () => {
      await flush();
      await submitNews(post.id);
      await onReload();
      return t({ en: "Sent for review. A lab admin will check and publish it.", id: "Berita diajukan. Admin lab akan meninjau dan menerbitkannya." });
    });

  const publish = async () => {
    if (!complete()) return;
    const yes = await ask({
      title: post.live ? t({ en: "Publish the changes?", id: "Terbitkan perubahan?" }) : t({ en: "Publish this news?", id: "Terbitkan berita ini?" }),
      text: t({
        en: "Everyone can read it on the public website in about 1 to 3 minutes.",
        id: "Semua orang dapat membacanya di situs publik dalam sekitar 1 sampai 3 menit.",
      }),
      action: t({ en: "Publish", id: "Terbitkan" }),
    });
    if (!yes) return;
    void run("publish", async () => {
      await flush();
      if (writing) await submitNews(post.id);
      const ready = await getNews(post.id);
      if (!ready) throw new Error("changed");
      try {
        await publishNews(ready);
      } finally {
        await onReload();
      }
      return t({
        en: "Published. The site is being rebuilt; the article appears in about 1 to 3 minutes.",
        id: "Berita diterbitkan. Situs sedang dibangun ulang; artikel tampil dalam sekitar 1 sampai 3 menit.",
      });
    });
  };

  const unpublish = async () => {
    const yes = await ask({
      title: t({ en: "Take this news offline?", id: "Turunkan berita ini?" }),
      text: t({
        en: "Readers can no longer open it. It returns to the drafts and can be published again.",
        id: "Pembaca tidak bisa membukanya lagi. Berita kembali menjadi draf dan bisa diterbitkan lagi.",
      }),
      action: t({ en: "Take offline", id: "Turunkan" }),
      danger: true,
    });
    if (!yes) return;
    void run("unpublish", async () => {
      await unpublishNews(post);
      await onReload();
      return t({
        en: "Taken offline. It disappears from the site in about 1 to 3 minutes.",
        id: "Berita diturunkan. Artikel hilang dari situs dalam sekitar 1 sampai 3 menit.",
      });
    });
  };

  const reopen = () =>
    run("reopen", async () => {
      await reopenNews(post.id);
      await onReload();
    });

  const sendBack = () =>
    run("changes", async () => {
      await flush();
      await requestChanges(post.id, note ?? "");
      await onReload();
      return t({ en: "Sent back to the author.", id: "Berita dikembalikan ke penulis." });
    });

  const remove = async () => {
    const yes = await ask({
      title: t({ en: "Delete this draft?", id: "Hapus draf ini?" }),
      text: t({ en: "The text and its photos are deleted. This cannot be undone.", id: "Teks dan fotonya ikut terhapus. Tindakan ini tidak bisa dibatalkan." }),
      action: t({ en: "Delete draft", id: "Hapus draf" }),
      danger: true,
    });
    if (!yes) return;
    void run("delete", async () => {
      await flush();
      await deleteNews(post);
      onDeleted();
    });
  };

  const addPhoto = async (file: File): Promise<string | null> => {
    try {
      return await uploadPhoto(post.id, file);
    } catch (e) {
      fail(e);
      return null;
    }
  };

  const setCover = (file: File | undefined) => {
    if (!file) return;
    void run("cover", async () => {
      const cover = await uploadPhoto(post.id, file);
      set({ cover });
    });
  };

  const readWord = async (file: File) => {
    const yes =
      !fields[key("body")].trim() ||
      (await ask({
        title: t({ en: "Replace the current text?", id: "Ganti teks saat ini?" }),
        text: t({
          en: `The ${LANG_LABEL[lang]} text is replaced with the content of ${file.name}.`,
          id: `Teks ${LANG_LABEL[lang]} diganti dengan isi ${file.name}.`,
        }),
        action: t({ en: "Replace text", id: "Ganti teks" }),
        danger: true,
      }));
    if (!yes) return;
    void run("word", async () => {
      const doc = await importWord(post.id, file);
      set((f) => ({ [key("body")]: doc.body, ...(doc.title && !f[key("title")].trim() ? { [key("title")]: doc.title } : {}) }) as Partial<NewsFields>);
      return doc.skipped
        ? t({
            en: `Word file imported. ${doc.skipped} picture(s) could not be read; add them by hand.`,
            id: `File Word dimasukkan. ${doc.skipped} gambar tidak bisa dibaca; tambahkan secara manual.`,
          })
        : t({ en: "Word file imported. Check the text before sending it.", id: "File Word dimasukkan. Periksa lagi isinya sebelum diajukan." });
    });
  };

  const translate = async () => {
    const yes =
      !(fields[key("body")].trim() || fields[key("title")].trim()) ||
      (await ask({
        title: t({ en: "Replace the current text?", id: "Ganti teks saat ini?" }),
        text: t({ en: `The ${LANG_LABEL[lang]} text is replaced with a new translation.`, id: `Teks ${LANG_LABEL[lang]} diganti dengan terjemahan baru.` }),
        action: t({ en: "Replace text", id: "Ganti teks" }),
        danger: true,
      }));
    if (!yes) return;
    void run("translate", async () => {
      const result = await translateNews(
        { title: fields[key("title", other)], excerpt: fields[key("excerpt", other)], body: fields[key("body", other)] },
        other,
      );
      set({
        [key("title")]: result.title.slice(0, LIMITS.title),
        [key("excerpt")]: result.excerpt.slice(0, LIMITS.excerpt),
        [key("body")]: result.body,
      } as Partial<NewsFields>);
      return t({
        en: "Machine translation filled in. Read it through before sending it.",
        id: "Terjemahan mesin sudah diisi. Baca dan perbaiki dulu sebelum diajukan.",
      });
    });
  };

  const spin = (name: Busy, icon: ReactNode) => (busy === name ? <Loader2 className="h-4 w-4 animate-spin" /> : icon);
  const canTranslate = !!fields[key("title", other)].trim() && !!fields[key("body", other)].trim();
  const blocked = state === "conflict" || !!busy;
  const words = count(fields[key("body")]);
  const optional = <span className="text-neutral-600">({t({ en: "recommended", id: "disarankan" })})</span>;

  const actions = (
    <>
      {canEdit && (
        <button
          type="button"
          aria-label={preview ? t({ en: "Edit", id: "Sunting" }) : t({ en: "Preview", id: "Pratinjau" })}
          onClick={() => setPreview((p) => !p)}
          className={SECONDARY}
        >
          {preview ? <Pencil className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          <span className="max-sm:hidden">{preview ? t({ en: "Edit", id: "Sunting" }) : t({ en: "Preview", id: "Pratinjau" })}</span>
        </button>
      )}
      {((post.status === "published" && (mine || me.admin)) || (post.status === "review" && mine && !me.admin)) && (
        <button type="button" onClick={() => void reopen()} disabled={!!busy} className={SECONDARY}>
          {spin("reopen", post.status === "review" ? <Undo2 className="h-4 w-4" /> : <Pencil className="h-4 w-4" />)}
          {post.status === "review" ? t({ en: "Take back", id: "Tarik kembali" }) : t({ en: "Edit article", id: "Sunting artikel" })}
        </button>
      )}
      {me.admin && post.status === "review" && (
        <button type="button" onClick={() => setNote((n) => (n === null ? "" : null))} aria-expanded={note !== null} className={SECONDARY}>
          <Undo2 className="h-4 w-4" />
          {t({ en: "Ask for changes", id: "Minta revisi" })}
        </button>
      )}
      {writing && !publisher && (
        <button type="button" onClick={() => void submit()} disabled={blocked} className={`${PRIMARY} max-sm:flex-1`}>
          {spin("submit", <Send className="h-4 w-4" />)}
          {t({ en: "Submit for review", id: "Ajukan" })}
        </button>
      )}
      {publisher && post.status !== "published" && (
        <button type="button" onClick={() => void publish()} disabled={blocked} className={`${PRIMARY} max-sm:flex-1`}>
          {spin("publish", <Send className="h-4 w-4" />)}
          {post.live ? t({ en: "Publish changes", id: "Terbitkan perubahan" }) : t({ en: "Publish", id: "Terbitkan" })}
        </button>
      )}
    </>
  );

  return (
    <>
      {dialog}
      {/* Status and actions, under the sticky site header. On a phone the actions sit at
          the bottom of the screen, near the thumb, and leave the text more room. */}
      <div className="sticky top-[84px] z-30 px-3 md:px-4">
        <div className="mx-auto flex max-w-[1240px] items-center gap-3 rounded-xl border border-[#0B6477]/15 bg-white px-2 py-1.5 sm:px-3 sm:py-2" style={body}>
          <Link
            to="/newsroom"
            aria-label={t({ en: "Back to the newsroom", id: "Kembali ke ruang berita" })}
            className={`inline-flex h-10 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-neutral-700 hover:text-[#0B6477] ${FOCUS}`}
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">{t({ en: "Newsroom", id: "Ruang berita" })}</span>
          </Link>
          <StatusChip status={post.status} />
          {canEdit && <SaveLabel state={state} onRetry={() => void flush().catch(fail)} />}
          <div className="ml-auto hidden items-center gap-2 sm:flex">{actions}</div>
        </div>
        {/* The result of an action stays in view, wherever the page is scrolled to. */}
        <div aria-live="polite" className="mx-auto max-w-[1240px]">
          {message && (
            <div
              className={`mt-2 flex items-start gap-3 rounded-xl border px-4 py-2.5 text-sm leading-relaxed shadow-sm ${message.tone === "error" ? "border-[#FDA29B] bg-[#FEF3F2] text-[#912018]" : "border-[#14919B]/40 bg-[#E9F8F4] text-[#0B4A3A]"}`}
              style={body}
            >
              {message.tone === "error" ? <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" /> : <Check className="mt-0.5 h-4 w-4 shrink-0" />}
              <span className="flex-1">{message.text}</span>
              <button
                type="button"
                onClick={() => onMessage(null)}
                aria-label={t({ en: "Close message", id: "Tutup pesan" })}
                className={`-m-1.5 rounded-md p-2 hover:bg-black/5 ${FOCUS}`}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="mx-auto max-w-[1240px] px-3 pb-24 pt-5 max-sm:pb-6 md:px-4">
        <div className="flex flex-col gap-3">
          {state === "conflict" && (
            <Notice tone="warn">
              {t({
                en: "This news was changed elsewhere, so your latest edits here are not saved. Copy what you need, then reload.",
                id: "Berita ini berubah di tempat lain, jadi suntingan terakhir Anda di sini belum tersimpan. Salin yang diperlukan, lalu muat ulang.",
              })}{" "}
              <button type="button" onClick={() => void onReload()} className="font-medium underline">
                {t({ en: "Reload", id: "Muat ulang" })}
              </button>
            </Notice>
          )}
          {post.status === "changes" && post.review_note && (
            <Notice tone="warn">
              <span className="font-medium">{t({ en: "Note from the reviewer", id: "Catatan peninjau" })}</span>
              <span className="mt-1 block whitespace-pre-wrap">{post.review_note}</span>
            </Notice>
          )}
          {post.live && post.status !== "published" && (
            <Notice>
              {t({
                en: "The published version stays on the site until these changes are published.",
                id: "Versi yang sudah terbit tetap tampil di situs sampai perubahan ini diterbitkan.",
              })}
            </Notice>
          )}
          {note !== null && (
            <div className="rounded-xl border border-[#0B6477]/15 bg-white p-4">
              <Field label={t({ en: "What needs to change?", id: "Apa yang perlu diperbaiki?" })}>
                {(c) => <textarea {...c} autoFocus value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} rows={3} className={INPUT} />}
              </Field>
              <button type="button" disabled={!note.trim() || !!busy} onClick={() => void sendBack()} className={`${PRIMARY} mt-3`}>
                {spin("changes", <Undo2 className="h-4 w-4" />)}
                {t({ en: "Send to the author", id: "Kirim ke penulis" })}
              </button>
            </div>
          )}
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section className="min-w-0">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div
                role="group"
                aria-label={t({ en: "Language of the text", id: "Bahasa teks" })}
                className="inline-flex rounded-lg bg-[#E2ECEA] p-1"
                style={body}
              >
                {(["id", "en"] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    aria-pressed={lang === l}
                    onClick={() => setLang(l)}
                    className={`inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-sm font-medium text-neutral-700 aria-pressed:bg-white aria-pressed:text-neutral-900 aria-pressed:shadow-sm ${FOCUS}`}
                  >
                    {LANG_LABEL[l]}
                    {fields[key("title", l)].trim() && fields[key("body", l)].trim() && (
                      <Check className="h-3.5 w-3.5 text-[#0B6477]" aria-label={t({ en: "filled in", id: "sudah terisi" })} />
                    )}
                  </button>
                ))}
              </div>
              {canEdit && !preview && (
                <div className="flex flex-wrap gap-2">
                  <input
                    ref={wordInput}
                    type="file"
                    accept=".docx"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (file) void readWord(file);
                    }}
                  />
                  <button type="button" onClick={() => wordInput.current?.click()} disabled={!!busy} className={SECONDARY}>
                    {spin("word", <FileUp className="h-4 w-4" />)}
                    {t({ en: "Import from Word", id: "Impor dari Word" })}
                  </button>
                  {canTranslate && (
                    <button type="button" onClick={() => void translate()} disabled={!!busy} className={SECONDARY}>
                      {spin("translate", <Languages className="h-4 w-4" />)}
                      {lang === "en"
                        ? t({ en: "Translate from Indonesian", id: "Terjemahkan dari Indonesia" })
                        : t({ en: "Translate from English", id: "Terjemahkan dari Inggris" })}
                    </button>
                  )}
                </div>
              )}
            </div>

            {preview || !canEdit ? (
              <NewsPreview fields={fields} lang={lang} />
            ) : (
              // While a file or translation is being read, typing would be overwritten.
              <fieldset
                disabled={busy === "translate" || busy === "word"}
                className="min-w-0 divide-y divide-[#0B6477]/10 rounded-2xl border border-[#0B6477]/15 bg-white"
              >
                <div className="p-4 md:px-6 md:py-5">
                  <Field label={t({ en: "Title", id: "Judul" })} aside={<Counter n={fields[key("title")].length} max={LIMITS.title} />}>
                    {(c) => (
                      <textarea
                        {...c}
                        data-news-field="title"
                        aria-invalid={tried && !fields[key("title")].trim() && !!problems.length}
                        value={fields[key("title")]}
                        maxLength={LIMITS.title}
                        rows={1}
                        onChange={(e) => set({ [key("title")]: e.target.value.replace(/\n/g, " ") } as Partial<NewsFields>)}
                        placeholder={lang === "id" ? "Judul yang jelas dan singkat" : "A short, clear title"}
                        className={`${SHEET} text-[22px] font-semibold leading-snug tracking-[-0.025em] text-neutral-900 md:text-[28px]`}
                        style={display}
                      />
                    )}
                  </Field>
                </div>
                <div className="p-4 md:px-6 md:py-5">
                  <Field
                    label={t({ en: "Summary", id: "Ringkasan" })}
                    hint={t({
                      en: "Shown on the article card. Left empty, the first sentences of the text are used.",
                      id: "Tampil di kartu artikel. Bila kosong, kalimat awal berita dipakai.",
                    })}
                    aside={<Counter n={fields[key("excerpt")].length} max={LIMITS.excerpt} />}
                  >
                    {(c) => (
                      <textarea
                        {...c}
                        value={fields[key("excerpt")]}
                        maxLength={LIMITS.excerpt}
                        rows={2}
                        onChange={(e) => set({ [key("excerpt")]: e.target.value } as Partial<NewsFields>)}
                        placeholder={lang === "id" ? "2 atau 3 kalimat (opsional)" : "2 or 3 sentences (optional)"}
                        className={`${SHEET} min-h-[3.2em] text-base leading-relaxed text-neutral-800`}
                      />
                    )}
                  </Field>
                </div>
                <BodyEditor
                  key={lang}
                  label={t({ en: "Text", id: "Isi berita" })}
                  aside={
                    <span className="text-[12px] tabular-nums text-neutral-600">
                      {words} {t({ en: "words", id: "kata" })}
                      {words > 0 && ` · ${Math.max(1, Math.round(words / 200))} ${t({ en: "min read", id: "menit baca" })}`}
                    </span>
                  }
                  invalid={tried && !fields[key("body")].trim() && !!problems.length}
                  value={fields[key("body")]}
                  onChange={(text) => set({ [key("body")]: text } as Partial<NewsFields>)}
                  onPhoto={addPhoto}
                  placeholder={
                    lang === "id"
                      ? "Tulis berita di sini: apa kegiatannya, siapa yang terlibat, kapan, di mana, dan apa hasilnya."
                      : "Write the news here: what happened, who took part, when, where, and what came out of it."
                  }
                />
              </fieldset>
            )}
          </section>

          <aside className="flex min-w-0 flex-col gap-4">
            {canEdit && (
              <section
                ref={checklist}
                tabIndex={-1}
                aria-labelledby="news-checklist"
                className={`rounded-2xl border bg-white p-4 outline-none ${tried && problems.length ? "border-[#D92D20]" : "border-[#0B6477]/15"}`}
              >
                <h2 id="news-checklist" className="text-[15px] font-medium text-neutral-900" style={display}>
                  {tried && problems.length ? t({ en: "Complete this first", id: "Lengkapi dulu" }) : t({ en: "Checklist", id: "Kelengkapan" })}
                </h2>
                <ul className="mt-2 flex flex-col text-sm leading-snug" style={body}>
                  {problems.length === 0 && <Todo done>{t({ en: "Title and text", id: "Judul dan isi berita" })}</Todo>}
                  {problems.map((p) => {
                    const at = placeOf(p, fields);
                    return (
                      <Todo key={p} wrong={tried} onClick={() => goTo(at.field, at.lang)}>
                        {t(PROBLEM_TEXT[p])}
                      </Todo>
                    );
                  })}
                  <Todo done={!!fields.cover} onClick={() => goTo("cover")}>
                    {t({ en: "Cover photo", id: "Foto sampul" })} {optional}
                  </Todo>
                  <Todo done={!!fields.author_name.trim()} onClick={() => goTo("author")}>
                    {t({ en: "Author name", id: "Nama penulis" })} {optional}
                  </Todo>
                  <Todo done={!!fields.title_en.trim() && !!fields.body_en.trim()} onClick={() => goTo("title", "en")}>
                    {t({ en: "English version", id: "Versi bahasa Inggris" })} {optional}
                  </Todo>
                </ul>
                {(writing || (post.status === "review" && !me.admin)) && (
                  <p className="mt-3 border-t border-[#0B6477]/10 pt-3 text-[13px] leading-snug text-neutral-600" style={body}>
                    {publisher
                      ? t({ en: "You can publish this news without a review.", id: "Anda dapat menerbitkan berita ini tanpa tinjauan." })
                      : t({ en: "After you submit it, a lab admin checks and publishes it.", id: "Setelah diajukan, admin lab meninjau lalu menerbitkannya." })}
                  </p>
                )}
              </section>
            )}

            <Panel title={t({ en: "Cover photo", id: "Foto sampul" })}>
              <input
                ref={coverInput}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  setCover(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              {fields.cover ? (
                <div className="relative">
                  <img src={fields.cover} alt={t({ en: "Cover photo", id: "Foto sampul" })} className="aspect-[16/10] w-full rounded-xl object-cover" />
                  {canEdit && (
                    <div className="mt-2 flex gap-2">
                      <button type="button" disabled={!!busy} onClick={() => coverInput.current?.click()} className={`${SECONDARY} flex-1`}>
                        {spin("cover", <ImagePlus className="h-4 w-4" />)}
                        {t({ en: "Replace", id: "Ganti" })}
                      </button>
                      <button
                        type="button"
                        onClick={() => set({ cover: "" })}
                        className={SECONDARY}
                        aria-label={t({ en: "Remove cover photo", id: "Hapus foto sampul" })}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              ) : !canEdit ? (
                <p className="text-sm text-neutral-600" style={body}>
                  {t({ en: "No cover photo.", id: "Tanpa foto sampul." })}
                </p>
              ) : (
                <button
                  type="button"
                  data-news-field="cover"
                  disabled={!!busy}
                  onClick={() => coverInput.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDropping(true);
                  }}
                  onDragLeave={() => setDropping(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDropping(false);
                    setCover(e.dataTransfer.files[0]);
                  }}
                  className={`flex aspect-[16/10] w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 text-center text-sm text-neutral-700 transition-colors enabled:hover:border-[#14919B] enabled:hover:text-[#0B6477] ${FOCUS} ${dropping ? "border-[#14919B] bg-[#DDF3EE]" : "border-[#0B6477]/40 bg-[#F3F7F6]"}`}
                  style={body}
                >
                  {spin("cover", <ImagePlus className="h-5 w-5" />)}
                  <span className="font-medium">{t({ en: "Choose or drop a photo", id: "Pilih atau jatuhkan foto" })}</span>
                  <span className="text-[13px] text-neutral-600">{t({ en: "Landscape, at least 1200 px wide", id: "Mendatar, lebar minimal 1200 px" })}</span>
                </button>
              )}
            </Panel>

            <Panel title={t({ en: "Details", id: "Detail" })}>
              <fieldset disabled={!canEdit} className="flex flex-col gap-4">
                <Field label={t({ en: "Category", id: "Kategori" })}>
                  {(c) => (
                    <select {...c} value={fields.category} onChange={(e) => set({ category: e.target.value })} className={INPUT}>
                      {NOTE_CATEGORIES.map((name) => (
                        <option key={name} value={name}>
                          {t({ en: name, id: noteCategoryLabel(name, "id") })}
                        </option>
                      ))}
                    </select>
                  )}
                </Field>
                <Field label={t({ en: "Date", id: "Tanggal" })}>
                  {(c) => (
                    <input
                      {...c}
                      data-news-field="date"
                      type="date"
                      required
                      value={fields.date}
                      onChange={(e) => e.target.value && set({ date: e.target.value })}
                      className={INPUT}
                    />
                  )}
                </Field>
                <Field label={t({ en: "Author", id: "Penulis" })}>
                  {(c) => (
                    <input
                      {...c}
                      data-news-field="author"
                      value={fields.author_name}
                      maxLength={LIMITS.name}
                      onChange={(e) => set({ author_name: e.target.value })}
                      className={INPUT}
                    />
                  )}
                </Field>
                <Field label={t({ en: "Location", id: "Lokasi" })}>
                  {(c) => (
                    <input
                      {...c}
                      value={fields.dateline}
                      maxLength={LIMITS.name}
                      placeholder="Sleman, Yogyakarta"
                      onChange={(e) => set({ dateline: e.target.value })}
                      className={INPUT}
                    />
                  )}
                </Field>
                <div style={body} hidden={!canEdit && !fields.tags.length}>
                  <p id="news-tags" className="mb-2 text-[13px] font-medium text-neutral-800">
                    {t({ en: "Tags", id: "Tag" })}
                  </p>
                  <div role="group" aria-labelledby="news-tags" data-news-field="tags" tabIndex={-1} className="flex flex-wrap gap-1.5 outline-none">
                    {NOTE_TAGS.filter((tag) => canEdit || fields.tags.includes(tag)).map((tag) => {
                      const on = fields.tags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          aria-pressed={on}
                          onClick={() => set({ tags: on ? fields.tags.filter((x) => x !== tag) : [...fields.tags, tag] })}
                          className={`min-h-9 rounded-full border border-[#0B6477]/20 bg-white px-3 text-[13px] text-neutral-700 transition-colors enabled:hover:border-[#14919B] aria-pressed:border-[#0B6477] aria-pressed:bg-[#0B6477] aria-pressed:text-white md:min-h-7 md:px-2.5 md:text-[12px] ${FOCUS}`}
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </fieldset>
            </Panel>

            {(post.live || (canEdit && !post.slug)) && (
              <div className="flex flex-col items-start gap-1">
                {post.live && post.slug && (
                  <Link
                    to="/field-notes/$slug"
                    params={{ slug: post.slug }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-[#0B6477] hover:underline"
                    style={body}
                  >
                    {t({ en: "Open the article", id: "Buka artikel" })}
                    <ArrowUpRight className="h-4 w-4" />
                  </Link>
                )}
                {post.live && publisher && (
                  <button type="button" onClick={() => void unpublish()} disabled={!!busy} className={DANGER}>
                    {spin("unpublish", <CloudOff className="h-4 w-4" />)}
                    {t({ en: "Take offline", id: "Turunkan dari situs" })}
                  </button>
                )}
                {!post.slug && canEdit && (
                  <button type="button" onClick={() => void remove()} disabled={!!busy} className={DANGER}>
                    {spin("delete", <Trash2 className="h-4 w-4" />)}
                    {t({ en: "Delete draft", id: "Hapus draf" })}
                  </button>
                )}
              </div>
            )}
          </aside>
        </div>
      </div>

      <div
        className="sticky bottom-0 z-30 flex flex-wrap gap-2 border-t border-[#0B6477]/15 bg-white px-3 pb-[max(10px,env(safe-area-inset-bottom))] pt-2.5 sm:hidden"
        style={body}
      >
        {actions}
      </div>
    </>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-[#0B6477]/15 bg-white p-4">
      <h2 className="mb-3 text-[15px] font-medium text-neutral-900" style={display}>
        {title}
      </h2>
      {children}
    </section>
  );
}

/** A line of the checklist; an open one leads to its field. */
function Todo({ done = false, wrong = false, onClick, children }: { done?: boolean; wrong?: boolean; onClick?: () => void; children: ReactNode }) {
  const t = useT();
  const line = "flex min-h-8 w-full items-start gap-2 py-1.5 text-left";
  if (done) {
    return (
      <li className={`${line} text-neutral-800`}>
        <Check className="mt-px h-4 w-4 shrink-0 text-[#0B6477]" aria-label={t({ en: "Done:", id: "Sudah:" })} />
        <span>{children}</span>
      </li>
    );
  }
  return (
    <li>
      <button type="button" onClick={onClick} className={`${line} rounded-md hover:underline ${FOCUS} ${wrong ? "text-[#B42318]" : "text-neutral-800"}`}>
        {wrong ? (
          <TriangleAlert className="mt-px h-4 w-4 shrink-0" aria-hidden="true" />
        ) : (
          <Circle className="mt-px h-4 w-4 shrink-0 text-neutral-400" aria-hidden="true" />
        )}
        <span>{children}</span>
      </button>
    </li>
  );
}

/** The field, and the language, where a problem is solved. */
function placeOf(p: Problem, f: NewsFields): { field: string; lang?: Lang } {
  if (p === "id_incomplete") return { field: f.title_id.trim() ? "body" : "title", lang: "id" };
  if (p === "en_incomplete") return { field: f.title_en.trim() ? "body" : "title", lang: "en" };
  if (p === "no_text") return { field: "title" };
  if (p === "bad_date") return { field: "date" };
  return { field: p === "bad_tag" ? "tags" : "body" };
}

/** Shown only when the limit is near. */
function Counter({ n, max }: { n: number; max: number }) {
  if (n < max * 0.7) return null;
  return (
    <span className={`text-[12px] tabular-nums ${n >= max ? "text-[#B42318]" : "text-neutral-600"}`}>
      {n}/{max}
    </span>
  );
}

function SaveLabel({ state, onRetry }: { state: SaveState; onRetry: () => void }) {
  const t = useT();
  // "Saving..." only after a moment, so quick saves do not flicker.
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (state !== "saving") return setSlow(false);
    const timer = window.setTimeout(() => setSlow(true), 400);
    return () => window.clearTimeout(timer);
  }, [state]);
  if (state === "error" || state === "conflict") {
    return (
      <span role="alert" className="text-[13px] text-[#B42318]">
        {t({ en: "Not saved.", id: "Belum tersimpan." })}{" "}
        {state === "error" && (
          <button type="button" onClick={onRetry} className="font-medium underline">
            {t({ en: "Try again", id: "Coba lagi" })}
          </button>
        )}
      </span>
    );
  }
  return (
    <span className="whitespace-nowrap text-[13px] text-neutral-600">
      {state === "saved"
        ? t({ en: "Saved", id: "Tersimpan" })
        : slow
          ? t({ en: "Saving...", id: "Menyimpan..." })
          : t({ en: "Not saved yet", id: "Belum disimpan" })}
    </span>
  );
}
