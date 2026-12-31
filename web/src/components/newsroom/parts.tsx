import { useId, type ReactNode } from "react";
import { body } from "../../lib/fonts";
import { useT } from "../../lib/i18n";
import { STATUS_LABEL, type NewsStatus } from "../../lib/news";

// Small pieces shared by the newsroom pages.
export const FOCUS = "outline-offset-2 focus-visible:outline-2 focus-visible:outline-[#0B6477]";
export const PRIMARY =
  "inline-flex h-11 md:h-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#45DFB1] px-4 text-sm font-medium text-[#0B2A22] transition-colors hover:bg-[#80ED99] disabled:cursor-not-allowed disabled:opacity-50 " +
  FOCUS;
export const SECONDARY =
  "inline-flex h-11 md:h-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-[#0B6477]/15 bg-white px-3.5 text-sm font-medium text-neutral-700 transition-colors hover:border-[#0B6477]/40 hover:text-neutral-900 disabled:cursor-not-allowed disabled:opacity-50 " +
  FOCUS;
export const DANGER =
  "inline-flex h-11 md:h-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 text-sm font-medium text-[#B42318] transition-colors hover:bg-[#FEF3F2] disabled:cursor-not-allowed disabled:opacity-50 " +
  FOCUS;
export const DANGER_SOLID =
  "inline-flex h-11 md:h-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#B42318] px-4 text-sm font-medium text-white transition-colors hover:bg-[#912018] " +
  FOCUS;
export const INPUT =
  "w-full rounded-lg border border-[#0B6477]/15 bg-white px-3 py-2.5 text-base md:text-sm text-neutral-800 outline-none transition-colors placeholder:text-neutral-500 focus:border-[#14919B] focus:ring-2 focus:ring-[#14919B]/20 disabled:bg-[#F3F7F6] disabled:text-neutral-500";

/** Filter button; pressed is the active filter. */
export const CHIP =
  "inline-flex h-10 items-center gap-1.5 rounded-full border border-[#0B6477]/20 bg-white px-3.5 text-sm text-neutral-700 transition-colors hover:border-[#0B6477]/50 aria-pressed:border-[#0B6477] aria-pressed:bg-[#0B6477] aria-pressed:text-white sm:h-9 " +
  FOCUS;

const STATUS_STYLE: Record<NewsStatus, string> = {
  draft: "bg-[#E6EFED] text-neutral-700",
  review: "bg-[#14919B]/12 text-[#0B6477]",
  changes: "bg-[#FEF0C7] text-[#93370D]",
  published: "bg-[#45DFB1]/25 text-[#0B4A3A]",
};

export function StatusChip({ status }: { status: NewsStatus }) {
  const t = useT();
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-[12px] font-medium ${STATUS_STYLE[status]}`} style={body}>
      {t(STATUS_LABEL[status])}
    </span>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warn" | "error"; children: ReactNode }) {
  const style = {
    info: "border-[#0B6477]/12 bg-[#F3F7F6] text-neutral-700",
    warn: "border-[#F5D08A] bg-[#FFFAEB] text-[#7A2E0E]",
    error: "border-[#FDA29B] bg-[#FEF3F2] text-[#912018]",
  }[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-xl border px-4 py-3 text-sm leading-relaxed ${style}`} style={body}>
      {children}
    </div>
  );
}

/** Rows in the shape of the list that is being read. */
export function Skeleton({ rows }: { rows: number }) {
  const t = useT();
  return (
    <div
      role="status"
      aria-label={t({ en: "Loading", id: "Memuat" })}
      className="mt-5 divide-y divide-[#0B6477]/10 rounded-2xl border border-[#0B6477]/12 bg-white"
    >
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 p-4 motion-safe:animate-pulse">
          <span className="h-12 w-16 rounded-lg bg-[#E6EFED]" />
          <span className="flex flex-1 flex-col gap-2">
            <span className="h-3.5 w-3/5 rounded bg-[#E6EFED]" />
            <span className="h-3 w-2/5 rounded bg-[#EDF3F2]" />
          </span>
        </div>
      ))}
    </div>
  );
}

/** Caption above a form control, with its hint and counter read as its description. */
export function Field({
  label,
  hint,
  aside,
  children,
}: {
  label: string;
  hint?: string;
  aside?: ReactNode;
  children: (control: { id: string; "aria-describedby": string | undefined }) => ReactNode;
}) {
  const id = useId();
  return (
    <div style={body}>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-[13px] font-medium text-neutral-800">
          {label}
        </label>
        {aside}
      </div>
      {children({ id, "aria-describedby": hint ? `${id}-hint` : undefined })}
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-[13px] leading-snug text-neutral-600">
          {hint}
        </p>
      )}
    </div>
  );
}
