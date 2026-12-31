import { useCallback, useEffect, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ImageIcon, Loader2, Plus, Search } from "lucide-react";
import NewsroomFrame from "../components/newsroom/NewsroomFrame";
import NewsroomHeader from "../components/newsroom/NewsroomHeader";
import { CHIP, FOCUS, INPUT, Notice, PRIMARY, SECONDARY, Skeleton, StatusChip } from "../components/newsroom/parts";
import { useAuth } from "../lib/auth/auth";
import { body } from "../lib/fonts";
import { headLang, localeOf, useLang, useT } from "../lib/i18n";
import { STATUS_LABEL, type NewsPost, type NewsStatus } from "../lib/news";
import { createNews, listNews, newsAuthors, newsErrorText, type NewsMe } from "../lib/news-data";
import { noteCategoryLabel } from "../lib/note-options";

export const Route = createFileRoute("/newsroom")({
  component: () => <NewsroomFrame>{(me) => <Newsroom me={me} />}</NewsroomFrame>,
  head: ({ matches }) => ({
    meta: [
      { title: headLang(matches) === "id" ? "Ruang Berita | smartagri" : "Newsroom | smartagri" },
      // Private, gated internal tool: keep it out of search engines.
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
});

const FILTERS: ("all" | NewsStatus)[] = ["all", "review", "changes", "draft", "published"];

function Newsroom({ me }: { me: NewsMe }) {
  const t = useT();
  const lang = useLang();
  const navigate = useNavigate();
  const { user, account } = useAuth();
  const [posts, setPosts] = useState<NewsPost[] | null>(null);
  const [authors, setAuthors] = useState<Map<string, string>>(new Map());
  const [error, setError] = useState<unknown>(null);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("all");
  const [mine, setMine] = useState(false);
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);

  const load = useCallback(() => {
    setError(null);
    listNews().then(setPosts, setError);
    if (me.admin) newsAuthors().then(setAuthors, () => undefined);
  }, [me.admin]);
  useEffect(load, [load]);

  const create = async () => {
    setCreating(true);
    setError(null);
    try {
      const id = await createNews(account?.name ?? "");
      await navigate({ to: "/newsroom/$id", params: { id } });
    } catch (e) {
      setError(e);
      setCreating(false);
    }
  };

  const q = query.trim().toLowerCase();
  const scoped = (posts ?? []).filter(
    (p) =>
      (!mine || p.author_id === user?.id) &&
      (!q || `${p.title_id} ${p.title_en} ${p.author_name} ${authors.get(p.author_id ?? "") ?? ""}`.toLowerCase().includes(q)),
  );
  // What waits for this person: for an admin news to review, for a writer news sent back.
  const waits = (p: NewsPost) => (me.admin && p.status === "review") || (p.status === "changes" && p.author_id === (user?.id ?? "me"));
  const matching = scoped.filter((p) => filter === "all" || p.status === filter);
  const shown = [...matching.filter(waits), ...matching.filter((p) => !waits(p))];
  const inReview = (posts ?? []).filter((p) => p.status === "review").length;
  const sentBack = (posts ?? []).filter((p) => p.status === "changes" && waits(p)).length;
  const day = (iso: string) => new Date(iso).toLocaleDateString(localeOf(lang), { day: "numeric", month: "short", year: "numeric" });

  const lead = !posts
    ? t({ en: "News from the lab for Field Notes.", id: "Berita lab untuk Catatan Lapangan." })
    : me.admin && inReview
      ? t({ en: `${inReview} waiting for your review.`, id: `${inReview} berita menunggu tinjauan Anda.` })
      : sentBack
        ? t({ en: `${sentBack} sent back to you for changes.`, id: `${sentBack} berita perlu Anda revisi.` })
        : me.publisher
          ? t({ en: "Write news and publish it to Field Notes.", id: "Tulis berita dan terbitkan ke Catatan Lapangan." })
          : t({
              en: "Write news and submit it. After a lab admin approves it, it appears in Field Notes.",
              id: "Tulis berita lalu ajukan. Setelah disetujui admin lab, berita tampil di Catatan Lapangan.",
            });

  const writeButton = (
    <button type="button" onClick={() => void create()} disabled={creating} className={PRIMARY} style={body}>
      {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
      {t({ en: "Write news", id: "Tulis berita" })}
    </button>
  );

  return (
    <div className="mx-auto max-w-[1100px] px-4 pb-24 pt-10 sm:px-6 md:pt-14">
      <NewsroomHeader me={me} lead={lead} action={writeButton} />

      {error != null && (
        <div className="mt-6 flex flex-col items-start gap-3">
          <Notice tone="error">{t(newsErrorText(error))}</Notice>
          {!posts && (
            <button type="button" onClick={load} className={SECONDARY}>
              {t({ en: "Try again", id: "Coba lagi" })}
            </button>
          )}
        </div>
      )}

      {!posts ? (
        error == null && <Skeleton rows={4} />
      ) : posts.length === 0 ? (
        <div
          className="mt-8 flex flex-col items-center gap-4 rounded-2xl border border-dashed border-[#0B6477]/25 bg-white px-6 py-16 text-center"
          style={body}
        >
          <p className="max-w-[420px] text-[15px] leading-relaxed text-neutral-700">
            {t({
              en: "No news yet. Start with a draft: it is saved as you type and nobody sees it until you send it.",
              id: "Belum ada berita. Mulai dari draf: tersimpan otomatis saat Anda mengetik dan belum tampil di situs sebelum diterbitkan.",
            })}
          </p>
          {writeButton}
        </div>
      ) : (
        <>
          <div className="mt-6 flex flex-wrap items-center gap-3" style={body}>
            <div role="group" aria-label={t({ en: "Filter by status", id: "Saring menurut status" })} className="flex flex-wrap gap-1.5">
              {FILTERS.map((f) => (
                <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className={CHIP}>
                  {f === "all" ? t({ en: "All", id: "Semua" }) : t(STATUS_LABEL[f])}{" "}
                  <span className="tabular-nums">{f === "all" ? scoped.length : scoped.filter((p) => p.status === f).length}</span>
                </button>
              ))}
            </div>
            <div className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 sm:ml-auto sm:w-auto">
              {me.admin && user && (
                <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-sm text-neutral-700">
                  <input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} className={`h-4 w-4 accent-[#0B6477] ${FOCUS}`} />
                  {t({ en: "Only mine", id: "Hanya milik saya" })}
                </label>
              )}
              <span className="relative block min-w-0 flex-1 sm:w-60 sm:flex-none">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  aria-label={t({ en: "Search news", id: "Cari berita" })}
                  placeholder={t({ en: "Search title or author", id: "Cari judul atau penulis" })}
                  className={`${INPUT} pl-9`}
                />
              </span>
            </div>
          </div>

          {shown.length === 0 ? (
            <div
              className="mt-5 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-[#0B6477]/25 bg-white px-6 py-12 text-center text-[15px] text-neutral-700"
              style={body}
            >
              {t({ en: "No news matches this filter.", id: "Tidak ada berita yang cocok." })}
              <button
                type="button"
                onClick={() => {
                  setFilter("all");
                  setMine(false);
                  setQuery("");
                }}
                className={SECONDARY}
              >
                {t({ en: "Show all", id: "Tampilkan semua" })}
              </button>
            </div>
          ) : (
            <ul className="mt-5 divide-y divide-[#0B6477]/10 overflow-hidden rounded-2xl border border-[#0B6477]/12 bg-white" style={body}>
              {shown.map((p) => (
                <li key={p.id}>
                  <Link
                    to="/newsroom/$id"
                    params={{ id: p.id }}
                    className="flex items-start gap-3.5 p-3.5 transition-colors hover:bg-[#F3F7F6] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#0B6477] sm:items-center sm:gap-4 sm:p-4"
                  >
                    <span className="grid h-14 w-[72px] shrink-0 place-items-center overflow-hidden rounded-lg bg-[#E6EFED] text-[#0B6477]/50 sm:h-[60px] sm:w-24">
                      {p.cover ? <img src={p.cover} alt="" loading="lazy" className="h-full w-full object-cover" /> : <ImageIcon className="h-5 w-5" />}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-4">
                      <span className="min-w-0 sm:flex-1">
                        <span className="line-clamp-2 text-[15px] font-medium leading-snug text-neutral-900 [overflow-wrap:anywhere]">
                          {(lang === "id" ? p.title_id || p.title_en : p.title_en || p.title_id).trim() || t({ en: "Untitled", id: "Tanpa judul" })}
                        </span>
                        <span className="mt-1 block text-[13px] leading-snug text-neutral-600">
                          {[
                            p.author_name || authors.get(p.author_id ?? ""),
                            noteCategoryLabel(p.category, lang),
                            p.status === "review" && p.submitted_at
                              ? t({ en: `Submitted ${day(p.submitted_at)}`, id: `Diajukan ${day(p.submitted_at)}` })
                              : t({ en: `Edited ${day(p.updated_at)}`, id: `Diubah ${day(p.updated_at)}` }),
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                        {p.status === "changes" && p.review_note && (
                          <span className="mt-1 line-clamp-1 text-[13px] leading-snug text-[#7A2E0E]">
                            {t({ en: "Note: ", id: "Catatan: " })}
                            {p.review_note}
                          </span>
                        )}
                      </span>
                      <StatusChip status={p.status} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {me.admin && (
        <p className="mt-6 text-sm text-neutral-700" style={body}>
          {t({ en: "Older articles, publications and the gallery are edited in the ", id: "Artikel lama, publikasi, dan galeri disunting lewat " })}
          <a href="/admin" className={`font-medium text-[#0B6477] underline underline-offset-2 ${FOCUS}`}>
            {t({ en: "admin CMS", id: "CMS admin" })}
          </a>
          .
        </p>
      )}
    </div>
  );
}
