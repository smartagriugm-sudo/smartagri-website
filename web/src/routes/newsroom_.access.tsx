import { useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Check, Loader2, Search } from "lucide-react";
import NewsroomFrame from "../components/newsroom/NewsroomFrame";
import NewsroomHeader from "../components/newsroom/NewsroomHeader";
import { CHIP, INPUT, Notice, SECONDARY, Skeleton } from "../components/newsroom/parts";
import { labRoleLabel } from "../lib/account";
import { body } from "../lib/fonts";
import { headLang, useLang, useT, type Bi } from "../lib/i18n";
import { listAccess, newsErrorText, setAccess, type AccessLevel, type AccessRow, type NewsMe } from "../lib/news-data";

// Lab admins decide who may write news and who may publish it without a review.
// The database checks every change (news_set_access in supabase/news.sql).
export const Route = createFileRoute("/newsroom_/access")({
  component: () => <NewsroomFrame>{(me) => <Access me={me} />}</NewsroomFrame>,
  head: ({ matches }) => ({
    meta: [{ title: headLang(matches) === "id" ? "Akses Penulis | smartagri" : "Writer Access | smartagri" }, { name: "robots", content: "noindex, nofollow" }],
  }),
});

const LEVELS: { level: AccessLevel; label: Bi }[] = [
  { level: "none", label: { en: "No access", id: "Tanpa akses" } },
  { level: "write", label: { en: "Write", id: "Menulis" } },
  { level: "publish", label: { en: "Write and publish", id: "Menulis dan terbit" } },
];

function Access({ me }: { me: NewsMe }) {
  const t = useT();
  const lang = useLang();
  const [rows, setRows] = useState<AccessRow[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [query, setQuery] = useState("");
  const [onlyWriters, setOnlyWriters] = useState(false);
  const [saving, setSaving] = useState<ReadonlySet<string>>(new Set());
  const [done, setDone] = useState<{ id: string; text: string } | null>(null);

  const load = useCallback(() => {
    setError(null);
    listAccess().then(setRows, setError);
  }, []);
  useEffect(() => {
    if (me.admin) load();
  }, [me.admin, load]);
  // The check mark beside a saved row goes away by itself.
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  if (!me.admin) {
    return (
      <div className="mx-auto max-w-[640px] px-6 py-24">
        <Notice>{t({ en: "Only a lab admin can manage who writes news.", id: "Hanya admin lab yang dapat mengatur siapa yang menulis berita." })}</Notice>
      </div>
    );
  }

  const change = async (row: AccessRow, level: AccessLevel) => {
    if (level === row.level || saving.has(row.user_id)) return;
    const put = (l: AccessLevel) => setRows((all) => all?.map((r) => (r.user_id === row.user_id ? { ...r, level: l } : r)) ?? null);
    setError(null);
    setDone(null);
    put(level);
    setSaving((s) => new Set(s).add(row.user_id));
    try {
      await setAccess(row.user_id, level);
      const name = row.full_name || row.email;
      const label = t(LEVELS.find((l) => l.level === level)!.label);
      setDone({ id: row.user_id, text: t({ en: `Saved for ${name}: ${label}`, id: `Tersimpan untuk ${name}: ${label}` }) });
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setDone(null), 4000);
    } catch (e) {
      put(row.level);
      setError(e);
    } finally {
      setSaving((s) => {
        const next = new Set(s);
        next.delete(row.user_id);
        return next;
      });
    }
  };

  const members = (rows ?? []).filter((r) => !r.admin);
  const admins = (rows ?? []).filter((r) => r.admin);
  const writers = members.filter((r) => r.level !== "none").length;
  const publishers = members.filter((r) => r.level === "publish").length;
  const q = query.trim().toLowerCase();
  // A row changed to "no access" just now stays in view, so it can be put back.
  const shown = members.filter(
    (r) => (!onlyWriters || r.level !== "none" || done?.id === r.user_id) && (!q || `${r.full_name} ${r.email}`.toLowerCase().includes(q)),
  );

  return (
    <div className="mx-auto max-w-[1100px] px-4 pb-24 pt-10 sm:px-6 md:pt-14">
      <NewsroomHeader
        me={me}
        lead={t({
          en: "Choose who may write news, and who may publish it without waiting for an admin.",
          id: "Tentukan siapa yang boleh menulis berita, dan siapa yang boleh menerbitkan tanpa menunggu admin.",
        })}
      />

      <dl className="mt-6 grid gap-x-8 gap-y-3 text-sm leading-relaxed text-neutral-700 md:grid-cols-2" style={body}>
        <div>
          <dt className="font-medium text-neutral-900">{t(LEVELS[1].label)}</dt>
          <dd>
            {t({ en: "Writes and submits news. An admin checks and publishes it.", id: "Menulis dan mengajukan berita. Admin meninjau lalu menerbitkannya." })}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-neutral-900">{t(LEVELS[2].label)}</dt>
          <dd>
            {t({
              en: "Publishes, edits and takes offline their own news on the public site, without a review.",
              id: "Menerbitkan, menyunting, dan menurunkan beritanya sendiri di situs publik, tanpa tinjauan.",
            })}
          </dd>
        </div>
      </dl>

      <div className="mt-7 flex flex-wrap items-center gap-3" style={body}>
        <div className="flex gap-1.5" role="group" aria-label={t({ en: "Filter members", id: "Saring anggota" })}>
          {[false, true].map((only) => (
            <button key={String(only)} type="button" aria-pressed={onlyWriters === only} onClick={() => setOnlyWriters(only)} className={CHIP}>
              {only ? t({ en: "Has access", id: "Punya akses" }) : t({ en: "All members", id: "Semua anggota" })}{" "}
              {rows && <span className="tabular-nums">{only ? writers : members.length}</span>}
            </button>
          ))}
        </div>
        <span className="relative block w-full sm:ml-auto sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={t({ en: "Search members", id: "Cari anggota" })}
            placeholder={t({ en: "Search name or email", id: "Cari nama atau email" })}
            className={`${INPUT} pl-9`}
          />
        </span>
      </div>

      <p role="status" className="sr-only">
        {done?.text}
      </p>
      {error != null && (
        <div className="mt-5 flex flex-col items-start gap-3">
          <Notice tone="error">{t(newsErrorText(error))}</Notice>
          {!rows && (
            <button type="button" onClick={load} className={SECONDARY}>
              {t({ en: "Try again", id: "Coba lagi" })}
            </button>
          )}
        </div>
      )}

      {!rows ? (
        error == null && <Skeleton rows={5} />
      ) : (
        <>
          {shown.length === 0 ? (
            <p className="mt-5 rounded-2xl border border-dashed border-[#0B6477]/25 bg-white px-6 py-14 text-center text-[15px] text-neutral-600" style={body}>
              {q
                ? t({ en: "No member matches this search.", id: "Tidak ada anggota yang cocok dengan pencarian." })
                : onlyWriters
                  ? t({ en: "Nobody besides the admins can write news yet.", id: "Belum ada yang bisa menulis berita selain admin." })
                  : t({ en: "There are no approved lab members yet.", id: "Belum ada anggota lab yang disetujui." })}
            </p>
          ) : (
            <ul className="mt-5 divide-y divide-[#0B6477]/10 rounded-2xl border border-[#0B6477]/12 bg-white" style={body}>
              {shown.map((r) => (
                <li key={r.user_id} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3.5">
                  <Person row={r} role={labRoleLabel(r.lab_role, lang)} />
                  <span className="grid h-5 w-5 shrink-0 place-items-center text-[#0B6477]" aria-hidden="true">
                    {saving.has(r.user_id) ? <Loader2 className="h-4 w-4 animate-spin" /> : done?.id === r.user_id && <Check className="h-4 w-4" />}
                  </span>
                  <fieldset className="grid w-full grid-cols-[auto_auto_1fr] rounded-lg bg-[#EDF3F2] p-1 sm:flex sm:w-auto">
                    <legend className="sr-only">{t({ en: `Access of ${r.full_name || r.email}`, id: `Akses ${r.full_name || r.email}` })}</legend>
                    {LEVELS.map(({ level, label }) => (
                      <label
                        key={level}
                        className="flex min-h-10 cursor-pointer items-center justify-center rounded-md px-2.5 text-center text-[13px] font-medium leading-tight text-neutral-700 transition-colors hover:text-neutral-900 has-checked:bg-white has-checked:text-[#0B6477] has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-[#0B6477] sm:min-h-9 sm:px-3"
                      >
                        <input
                          type="radio"
                          name={`access-${r.user_id}`}
                          checked={r.level === level}
                          onChange={() => void change(r, level)}
                          className="sr-only"
                        />
                        {t(label)}
                      </label>
                    ))}
                  </fieldset>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-sm leading-relaxed text-neutral-700" style={body}>
            {t({
              en: `${writers} of ${members.length} members can write, ${publishers} of them without a review.`,
              id: `${writers} dari ${members.length} anggota bisa menulis, ${publishers} di antaranya tanpa tinjauan.`,
            })}{" "}
            {t({ en: "Lab admins always have full access: ", id: "Admin lab selalu punya akses penuh: " })}
            {admins.map((a) => a.full_name || a.email).join(", ")}.
          </p>
        </>
      )}
    </div>
  );
}

function Person({ row, role }: { row: AccessRow; role: string }) {
  const name = row.full_name || row.email;
  return (
    <span className="flex min-w-0 flex-1 basis-52 items-center gap-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#E6EFED] text-sm font-semibold text-[#0B6477]" aria-hidden="true">
        {name[0]?.toUpperCase()}
      </span>
      <span className="min-w-0">
        <span className="block text-[15px] font-medium leading-snug text-neutral-900 [overflow-wrap:anywhere]">{name}</span>
        <span className="block text-[13px] leading-snug text-neutral-600 [overflow-wrap:anywhere]">
          {[role, row.full_name && row.email].filter(Boolean).join(" · ")}
        </span>
      </span>
    </span>
  );
}
