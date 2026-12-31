import { useEffect, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Link2 } from "lucide-react";
import { A } from "../lib/assets";
import { accent, body, display } from "../lib/fonts";
import { headLang, useLang, useT } from "../lib/i18n";
import {
  findNote,
  hasIndonesian,
  localizeNote,
  noteCategoryLabel,
  notes,
  type Note,
} from "../lib/notes";
import SiteHeader from "../components/SiteHeader";
import Footer from "../components/Footer";
import ArticleBody, { slugify } from "../components/ArticleBody";
import AmbientWash from "../components/AmbientWash";
import { CategoryChip, EASE, META, NoteCard, initials } from "../components/NoteParts";

export const Route = createFileRoute("/field-notes_/$slug")({
  component: NoteDetailPage,
  loader: ({ params }) => findNote(params.slug),
  head: ({ loaderData, matches }) => {
    const l = headLang(matches);
    const note = loaderData ? localizeNote(loaderData, l) : undefined;
    return {
      meta: [
        {
          title: `${note?.title ?? (l === "id" ? "Catatan Lapangan" : "Field Notes")} | smartagri`,
        },
        ...(note?.excerpt ? [{ name: "description", content: note.excerpt }] : []),
      ],
    };
  },
});

// ~200 words per minute, rounded, never below 1.
function readingMinutes(markdown?: string): number {
  const words = (markdown ?? "").trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

function headingsOf(markdown?: string) {
  return [...(markdown ?? "").matchAll(/^(##|###)\s+(.+)$/gm)].map((m) => {
    const text = m[2].replace(/[*_`]/g, "").trim();
    return { id: slugify(text), text, level: m[1].length };
  });
}

// Highlights the heading currently being read (scroll spy).
function useActiveHeading(ids: string[]) {
  const key = ids.join("|");
  const [active, setActive] = useState(ids[0] ?? "");
  useEffect(() => {
    if (!key) return;
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting);
        if (visible.length) setActive(visible[0].target.id);
      },
      { rootMargin: "-20% 0px -65% 0px" },
    );
    key.split("|").forEach((id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, [key]);
  return active;
}

function CopyLink() {
  const t = useT();
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard?.writeText(window.location.href).then(() => {
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1800);
        });
      }}
      className="inline-flex items-center gap-2 rounded-full border border-[#0B6477]/20 bg-white/80 px-4 py-2 text-sm font-medium text-[#0B6477] transition-colors hover:border-[#0B6477]/50"
      style={body}
    >
      {copied ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
      {copied
        ? t({ en: "Link copied", id: "Tautan disalin" })
        : t({ en: "Copy link", id: "Salin tautan" })}
    </button>
  );
}

const AUTHOR_FALLBACK = "Smart Agriculture Research Center";

function Avatar({ note, size = "h-10 w-10" }: { note: Note; size?: string }) {
  return note.author ? (
    <span
      className={`grid ${size} shrink-0 place-items-center rounded-full bg-[#F3F7F6] text-[13px] font-semibold text-[#0B6477]`}
      style={body}
    >
      {initials(note.author)}
    </span>
  ) : (
    <span className={`grid ${size} shrink-0 place-items-center rounded-full bg-[#F3F7F6]`}>
      <img src={A.iconColor} alt="" className="h-4 w-auto" />
    </span>
  );
}

// Side column: "On this page" for notes with two or more sections, otherwise
// the note's details. Sticky beside the article on large screens.
function Aside({ note, minutes }: { note: Note; minutes: number }) {
  const lang = useLang();
  const t = useT();
  const toc = headingsOf(note.body);
  const active = useActiveHeading(toc.length >= 2 ? toc.map((h) => h.id) : []);

  if (toc.length >= 2) {
    return (
      <nav aria-label={t({ en: "On this page", id: "Di halaman ini" })}>
        <p className={`mb-4 text-neutral-500 ${META}`} style={body}>
          {t({ en: "On this page", id: "Di halaman ini" })}
        </p>
        <ul className="flex flex-col border-l border-[#0B6477]/15" style={body}>
          {toc.map((h) => (
            <li key={h.id}>
              <a
                href={`#${h.id}`}
                className={`-ml-px block border-l-2 py-1.5 text-sm transition-colors ${
                  h.level === 3 ? "pl-6" : "pl-4"
                } ${
                  active === h.id
                    ? "border-[#14919B] text-neutral-900"
                    : "border-transparent text-neutral-500 hover:text-neutral-800"
                }`}
              >
                {h.text}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    );
  }

  const rows: [string, string][] = [
    [t({ en: "Category", id: "Kategori" }), noteCategoryLabel(note.category, lang)],
    [t({ en: "Published", id: "Terbit" }), note.date],
    ...(note.dateline
      ? ([[t({ en: "Location", id: "Lokasi" }), note.dateline]] as [string, string][])
      : []),
    [t({ en: "Reading time", id: "Waktu baca" }), `${minutes} ${t({ en: "min", id: "menit" })}`],
  ];
  return (
    <div>
      <p className={`mb-4 text-neutral-500 ${META}`} style={body}>
        {t({ en: "In this note", id: "Tentang catatan ini" })}
      </p>
      <dl className="flex flex-col border-l border-[#0B6477]/15" style={body}>
        {rows.map(([k, v]) => (
          <div key={k} className="py-1.5 pl-4">
            <dt className="text-[12px] text-neutral-500">{k}</dt>
            <dd className="m-0 text-sm text-neutral-800">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

// Same category first, then the newest notes, never the one being read.
function relatedTo(note: Note) {
  const others = notes.filter((n) => n.slug !== note.slug);
  return [
    ...others.filter((n) => n.category === note.category),
    ...others.filter((n) => n.category !== note.category),
  ].slice(0, 3);
}

const rise = (delay: number) => ({
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  transition: { delay, duration: 0.6, ease: EASE },
});

function NoteDetailPage() {
  const lang = useLang();
  const t = useT();
  const loaded = Route.useLoaderData();
  const note = loaded ? localizeNote(loaded, lang) : undefined;

  if (!note) {
    return (
      <main>
        <SiteHeader />
        <section className="bg-[#F3F7F6]">
          <div className="max-w-[760px] mx-auto px-6 py-24 text-center flex flex-col items-center gap-4">
            <h1
              className="text-3xl md:text-4xl font-semibold text-neutral-900"
              style={display}
            >
              {t({ en: "Article not found", id: "Artikel tidak ditemukan" })}
            </h1>
            <p className="text-neutral-500" style={body}>
              {t({
                en: "The note you're looking for doesn't exist or may have been moved.",
                id: "Catatan yang Anda cari tidak ada atau mungkin telah dipindahkan.",
              })}
            </p>
            <Link
              to="/field-notes"
              className="px-7 py-3 rounded-2xl border border-[#0B6477] text-[#0B6477] font-medium hover:bg-[#0B6477] hover:text-white transition-colors"
              style={body}
            >
              {t({ en: "Back to Field Notes", id: "Kembali ke Catatan Lapangan" })}
            </Link>
          </div>
        </section>
        <Footer />
      </main>
    );
  }

  const minutes = readingMinutes(note.body);
  const related = relatedTo(note).map((n) => localizeNote(n, lang));
  const category = noteCategoryLabel(note.category, lang);

  return (
    <main>
      <SiteHeader />
      <div className="relative overflow-clip bg-white">
        <AmbientWash count={4} />

        <article className="relative" key={note.slug}>
          {/* Masthead: back link, category, title sliding up, dek, byline. */}
          <header className="mx-auto max-w-[1200px] px-6 pt-10 md:px-12 md:pt-16">
            <motion.div {...rise(0)}>
              <Link
                to="/field-notes"
                className="group inline-flex items-center gap-2 text-sm font-medium text-neutral-600 hover:text-[#0B6477]"
                style={body}
              >
                <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
                {t({ en: "Field Notes", id: "Catatan Lapangan" })}
              </Link>
            </motion.div>
            <motion.div {...rise(0.08)} className="mt-6">
              <CategoryChip>{note.eyebrow || category}</CategoryChip>
            </motion.div>
            <div className="mt-5 overflow-hidden pb-[0.08em]">
              <motion.h1
                initial={{ y: "40%", opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.12, duration: 0.9, ease: EASE }}
                className="max-w-[920px] text-[clamp(2rem,4.6vw,3.9rem)] font-semibold leading-[1.06] tracking-[-0.035em] text-neutral-900"
                style={display}
              >
                {note.title}
              </motion.h1>
            </div>
            {note.subtitle && (
              <motion.p
                {...rise(0.3)}
                className="mt-6 max-w-[680px] text-lg leading-relaxed text-neutral-500 md:text-xl"
                style={body}
              >
                {note.subtitle}
              </motion.p>
            )}
            <motion.div
              {...rise(0.4)}
              className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3"
            >
              <div className="flex items-center gap-3">
                <Avatar note={note} />
                <span style={body}>
                  <span className="block text-sm font-medium text-neutral-900">
                    {note.author ?? AUTHOR_FALLBACK}
                  </span>
                  {note.dateline && (
                    <span className="block text-[13px] text-neutral-500">
                      {note.dateline}
                    </span>
                  )}
                </span>
              </div>
              <span className={`text-neutral-500 ${META}`} style={body}>
                {note.date} · {minutes} {t({ en: "min read", id: "menit baca" })}
              </span>
            </motion.div>
          </header>

          {note.cover && (
            <motion.figure
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.45, duration: 0.9, ease: EASE }}
              className="mx-auto mt-10 max-w-[1200px] px-6 md:mt-14 md:px-12"
            >
              <div className="relative overflow-hidden rounded-[28px] shadow-[0_30px_80px_-40px_rgba(8,49,58,0.5)]">
                <img
                  src={note.cover}
                  alt=""
                  className="aspect-[16/10] w-full object-cover md:aspect-[16/8]"
                />
                <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#08313A]/60 to-transparent" />
                <span
                  className={`absolute bottom-5 left-6 text-white/85 ${META}`}
                  style={body}
                >
                  {category}
                </span>
              </div>
            </motion.figure>
          )}

          {/* Body: sticky side column + article. */}
          <div className="mx-auto grid grid-cols-1 max-w-[1200px] gap-12 px-6 pb-20 pt-14 md:px-12 md:pt-20 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-16">
            <aside className="hidden lg:block">
              <div className="sticky top-28">
                <Aside note={note} minutes={minutes} />
                <div className="mt-8">
                  <CopyLink />
                </div>
              </div>
            </aside>

            <div className="min-w-0 max-w-[700px]">
              {lang === "id" && !hasIndonesian(note) && (
                <p className="mb-8 text-sm text-neutral-500" style={body}>
                  Catatan ini baru tersedia dalam bahasa Inggris.
                </p>
              )}
              <ArticleBody markdown={note.body} fallback={note.excerpt} />

              {note.tags && note.tags.length > 0 && (
                <div className="mt-12 flex flex-wrap items-center gap-2">
                  {note.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-[#0B6477]/20 bg-white/70 px-3 py-1 text-sm text-[#0B6477]"
                      style={body}
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {/* Sign-off: who wrote it, share link, original source. */}
              <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-[#0B6477]/12 pt-8">
                <div className="flex items-center gap-3">
                  <Avatar note={note} size="h-11 w-11" />
                  <span style={body}>
                    <span className="block text-[13px] text-neutral-500">
                      {t({ en: "Written by", id: "Ditulis oleh" })}
                    </span>
                    <span className="block text-[15px] font-medium text-neutral-900">
                      {note.author ?? AUTHOR_FALLBACK}
                    </span>
                  </span>
                </div>
                <CopyLink />
              </div>
              {note.sourceUrl && (
                <p className="mt-6 text-sm text-neutral-500" style={body}>
                  {t({
                    en: "Originally published on our previous site.",
                    id: "Pertama kali terbit di situs lama kami.",
                  })}{" "}
                  <a
                    href={note.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[#0B6477] hover:underline"
                  >
                    {t({ en: "Read the original", id: "Baca artikel asli" })}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </p>
              )}
            </div>
          </div>
        </article>

        {/* Keep reading: three more notes, same category first. */}
        {related.length > 0 && (
          <section className="relative border-t border-[#0B6477]/10">
            <div className="mx-auto max-w-[1200px] px-6 py-20 md:px-12 md:py-24">
              <div className="mb-10 flex items-end justify-between gap-6">
                <h2
                  className="text-4xl font-semibold leading-[1.02] tracking-[-0.035em] text-neutral-900 md:text-5xl"
                  style={display}
                >
                  {t({ en: "Keep", id: "Baca" })}
                  <br />
                  <span style={accent}>{t({ en: "reading.", id: "lainnya." })}</span>
                </h2>
                <Link
                  to="/field-notes"
                  className="group inline-flex items-center gap-2 border-b border-[#0B6477]/30 pb-1.5 text-sm font-medium uppercase tracking-[0.08em] text-[#0B6477] transition-colors hover:border-[#0B6477]"
                  style={body}
                >
                  {t({ en: "All notes", id: "Semua catatan" })}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Link>
              </div>
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {related.map((n, i) => (
                  <motion.div
                    key={n.slug}
                    initial={{ opacity: 0, y: 24 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ delay: i * 0.08, duration: 0.55, ease: EASE }}
                    className={i === 2 ? "md:hidden lg:block" : ""}
                  >
                    <NoteCard note={n} index={i + 1} />
                  </motion.div>
                ))}
              </div>
            </div>
          </section>
        )}
      </div>
      <Footer />
    </main>
  );
}
