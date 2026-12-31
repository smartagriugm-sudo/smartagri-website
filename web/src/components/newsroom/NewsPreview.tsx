import { body, display } from "../../lib/fonts";
import { localeOf, useT, type Lang } from "../../lib/i18n";
import { autoExcerpt, type NewsFields } from "../../lib/news";
import { covers, noteCategoryLabel } from "../../lib/notes";
import ArticleBody from "../ArticleBody";
import { CategoryChip, META } from "../NoteParts";
import { Notice } from "./parts";

// The article as readers will see it, in one language, plus its card.
export default function NewsPreview({ fields, lang }: { fields: NewsFields; lang: Lang }) {
  const t = useT();
  const [title, excerpt, text] = lang === "id" ? [fields.title_id, fields.excerpt_id, fields.body_id] : [fields.title_en, fields.excerpt_en, fields.body_en];
  const summary = excerpt.trim() || autoExcerpt(text);
  const date = new Date(`${fields.date}T00:00:00`).toLocaleDateString(localeOf(lang), { year: "numeric", month: "long", day: "numeric" });
  const heading = title.trim() || t({ en: "Untitled", id: "Tanpa judul" });
  if (!title.trim() && !text.trim()) {
    return (
      <Notice>
        {t(
          lang === "id"
            ? { en: "There is no Indonesian text yet.", id: "Belum ada teks bahasa Indonesia." }
            : {
                en: "There is no English text yet. Readers of the English site will see the Indonesian text.",
                id: "Belum ada teks bahasa Inggris. Pembaca situs versi Inggris akan melihat teks Indonesia.",
              },
        )}
      </Notice>
    );
  }
  return (
    <div>
      <article className="rounded-2xl border border-[#0B6477]/12 bg-white p-6 md:p-10">
        <CategoryChip>{noteCategoryLabel(fields.category, lang)}</CategoryChip>
        <h2
          className="mt-5 text-[clamp(1.75rem,3.4vw,2.9rem)] font-semibold leading-[1.08] tracking-[-0.03em] text-neutral-900 [overflow-wrap:anywhere]"
          style={display}
        >
          {heading}
        </h2>
        <p className="mt-5 text-sm text-neutral-500" style={body}>
          {[fields.author_name.trim() || "Smart Agriculture Research Center", fields.dateline.trim(), date].filter(Boolean).join(" · ")}
        </p>
        {fields.cover && <img src={fields.cover} alt="" className="mt-8 aspect-[16/9] w-full rounded-2xl object-cover" />}
        <div className="mt-10 max-w-[700px] [overflow-wrap:anywhere]">
          <ArticleBody markdown={text} fallback={summary} />
        </div>
        {fields.tags.length > 0 && (
          <div className="mt-10 flex flex-wrap gap-2">
            {fields.tags.map((tag) => (
              <span key={tag} className="rounded-full border border-[#0B6477]/20 px-3 py-1 text-sm text-[#0B6477]" style={body}>
                {tag}
              </span>
            ))}
          </div>
        )}
      </article>
      <p className="mb-3 mt-10 text-[13px] font-medium text-neutral-500" style={body}>
        {t({ en: "Card in the Field Notes list", id: "Kartu di daftar Catatan Lapangan" })}
      </p>
      <div className="max-w-[380px] overflow-hidden rounded-2xl border border-[#0B6477]/12 bg-white">
        <div className="aspect-[16/10]" style={{ background: covers[0] }}>
          {fields.cover && <img src={fields.cover} alt="" className="h-full w-full object-cover" />}
        </div>
        <div className="p-5">
          <p className={`text-neutral-500 ${META}`} style={body}>
            {date}
          </p>
          <p className="mt-2 text-lg font-medium leading-snug tracking-[-0.02em] text-neutral-900" style={display}>
            {heading}
          </p>
          <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-neutral-600" style={body}>
            {summary}
          </p>
        </div>
      </div>
    </div>
  );
}
