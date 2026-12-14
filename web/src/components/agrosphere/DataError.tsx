import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { body } from "../../lib/fonts";
import { dataErrorText } from "../../lib/agrosphere-errors";
import { useLang, useT } from "../../lib/i18n";

/** A failed read in agrosphere: what happened in plain words, a way to try again,
 *  and (for lab admins only) the technical message. Announced to screen readers. */
export function DataError({
  raw,
  onRetry,
  showDetail = false,
  note,
  align = "start",
}: {
  raw: string;
  onRetry: () => unknown;
  showDetail?: boolean;
  /** An extra line, e.g. that older data is still shown. */
  note?: string;
  align?: "start" | "center";
}) {
  const t = useT();
  const lang = useLang();
  const [busy, setBusy] = useState(false);
  const retry = async () => {
    setBusy(true);
    try {
      await onRetry();
    } finally {
      // Keep the spinner briefly so a quick retry is still visible.
      window.setTimeout(() => setBusy(false), 600);
    }
  };
  return (
    <div
      role="alert"
      className={`rounded-2xl border border-[#C4342F]/20 bg-[#C4342F]/[0.04] px-5 py-4 text-[14px] leading-[1.5] text-[#8F2420] ${
        align === "center" ? "text-center" : ""
      }`}
      style={body}
    >
      <p>{dataErrorText(raw, lang)}</p>
      {note && <p className="mt-1 text-[#6B3A37]">{note}</p>}
      <div className={`mt-3 flex flex-wrap items-center gap-3 ${align === "center" ? "justify-center" : ""}`}>
        <button
          type="button"
          onClick={() => void retry()}
          disabled={busy}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#0B6477]/25 bg-white px-4 text-[14px] font-medium text-[#0B6477] transition-colors hover:border-[#0B6477]/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B6477] disabled:cursor-wait disabled:opacity-70"
        >
          <RefreshCw className={`h-4 w-4 ${busy ? "animate-spin motion-reduce:animate-none" : ""}`} aria-hidden />
          {busy ? t({ en: "Trying again…", id: "Mencoba lagi…" }) : t({ en: "Try again", id: "Coba lagi" })}
        </button>
        {showDetail && (
          <details className="min-w-0 text-[12.5px] text-[#6B3A37]">
            <summary className="cursor-pointer">{t({ en: "Detail for admins", id: "Detail untuk admin" })}</summary>
            <code className="mt-1 block break-words">{raw}</code>
          </details>
        )}
      </div>
    </div>
  );
}
