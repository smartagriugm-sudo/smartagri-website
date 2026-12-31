import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { accent, body, display } from "../../lib/fonts";
import { useT } from "../../lib/i18n";
import type { NewsMe } from "../../lib/news-access";
import { FOCUS } from "./parts";

const TAB = `inline-flex h-11 items-center border-b-2 border-transparent text-[15px] font-medium text-neutral-600 transition-colors hover:text-[#0B6477] ${FOCUS}`;
const ACTIVE = { className: "!border-[#14919B] !text-neutral-900" };

/** Title of the newsroom pages; an admin also gets the tabs News and Access. */
export default function NewsroomHeader({ me, lead, action }: { me: NewsMe; lead: ReactNode; action?: ReactNode }) {
  const t = useT();
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-5">
        <div>
          <h1 className="text-[clamp(1.9rem,3.6vw,2.75rem)] font-semibold leading-[1.08] tracking-[-0.03em] text-neutral-900" style={display}>
            {t({ en: "News", id: "Ruang " })}
            <span style={accent}>{t({ en: "room", id: "berita" })}</span>
          </h1>
          <p className="mt-2.5 max-w-[600px] text-base leading-relaxed text-neutral-700" style={body}>
            {lead}
          </p>
        </div>
        {action}
      </div>
      {me.admin && (
        <nav aria-label={t({ en: "Newsroom", id: "Ruang berita" })} className="mt-7 flex gap-6 border-b border-[#0B6477]/15" style={body}>
          <Link to="/newsroom" activeOptions={{ exact: true }} activeProps={ACTIVE} className={TAB}>
            {t({ en: "News", id: "Berita" })}
          </Link>
          <Link to="/newsroom/access" activeProps={ACTIVE} className={TAB}>
            {t({ en: "Writer access", id: "Akses penulis" })}
          </Link>
        </nav>
      )}
    </>
  );
}
