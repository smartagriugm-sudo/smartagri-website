import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Bold, Heading2, Heading3, Image as ImageIcon, Info, Italic, Link2, List, ListOrdered, Loader2, Minus, Plus, Quote, Table } from "lucide-react";
import { body } from "../../lib/fonts";
import { useT } from "../../lib/i18n";
import { continueList, insertBlock, link, prefixLines, wrap, type Edit } from "../../lib/markdown-edit";
import { MenuItem, Tool, ToolMenu } from "../kanban/MarkdownEditor";
import { useDismiss } from "../kanban/parts";
import { INPUT, PRIMARY } from "./parts";

type Position = "full" | "left" | "right";

// The article text: a markdown textarea with a toolbar, shortcuts, and photos that
// are uploaded from the button, by pasting or by dropping them on the text.
export default function BodyEditor({
  value,
  onChange,
  onPhoto,
  placeholder,
  label,
  aside,
  invalid,
}: {
  value: string;
  onChange: (text: string) => void;
  /** Uploads one photo; returns its address, or null when it failed (already reported). */
  onPhoto: (file: File) => Promise<string | null>;
  placeholder: string;
  label: string;
  /** Beside the label: the word count. */
  aside?: ReactNode;
  invalid?: boolean;
}) {
  const t = useT();
  const id = useId();
  const area = useRef<HTMLTextAreaElement>(null);
  const pending = useRef<{ start: number; end: number } | null>(null);
  const [busy, setBusy] = useState(false);

  // Put the selection back once React has shown the new text.
  useEffect(() => {
    const sel = pending.current;
    if (!sel || !area.current) return;
    pending.current = null;
    area.current.focus();
    area.current.setSelectionRange(sel.start, sel.end);
  }, [value]);

  const apply = (fn: (text: string, start: number, end: number) => Edit) => {
    const el = area.current;
    if (!el) return;
    const r = fn(el.value, el.selectionStart, el.selectionEnd);
    pending.current = { start: r.start, end: r.end };
    onChange(r.text);
  };

  const addPhotos = async (files: File[], caption = "", position: Position = "full") => {
    if (!files.length || busy) return;
    setBusy(true);
    const urls: string[] = [];
    for (const f of files) {
      const url = await onPhoto(f);
      if (url) urls.push(url);
    }
    setBusy(false);
    if (!urls.length) return;
    // Characters that would end the caption early are dropped.
    const alt = caption.replace(/[[\]|\n]/g, " ").trim() + (position === "full" || urls.length > 1 ? "" : `|${position}`);
    const md = urls.map((u) => `![${alt}](${u})`).join(" ");
    apply((text, s, e) => insertBlock(text, s, e, md, md.length));
  };

  return (
    <div style={body}>
      <div className="flex items-baseline justify-between gap-3 px-4 pt-4 md:px-6 md:pt-5">
        <label htmlFor={id} className="text-[13px] font-medium text-neutral-800">
          {label}
        </label>
        {aside}
      </div>
      <div
        role="toolbar"
        aria-label={t({ en: "Formatting", id: "Format" })}
        className="z-10 flex flex-wrap items-center gap-0.5 border-b border-[#0B6477]/10 bg-white px-2.5 py-2 md:px-4.5 lg:sticky lg:top-[146px] max-md:[&>button]:h-10 max-md:[&>button]:min-w-10 max-md:[&>div>button]:h-10"
      >
        <Tool label={t({ en: "Heading", id: "Subjudul" })} onClick={() => apply((x, s, e) => prefixLines(x, s, e, "## "))}>
          <Heading2 className="h-4 w-4" />
        </Tool>
        <Tool label={t({ en: "Smaller heading", id: "Subjudul kecil" })} onClick={() => apply((x, s, e) => prefixLines(x, s, e, "### "))}>
          <Heading3 className="h-4 w-4" />
        </Tool>
        <span className="mx-0.5 h-5 w-px bg-[#0B6477]/10" aria-hidden="true" />
        <Tool label={t({ en: "Bold (Ctrl+B)", id: "Tebal (Ctrl+B)" })} onClick={() => apply((x, s, e) => wrap(x, s, e, "**"))}>
          <Bold className="h-4 w-4" />
        </Tool>
        <Tool label={t({ en: "Italic (Ctrl+I)", id: "Miring (Ctrl+I)" })} onClick={() => apply((x, s, e) => wrap(x, s, e, "_"))}>
          <Italic className="h-4 w-4" />
        </Tool>
        <Tool label={t({ en: "Link (Ctrl+K)", id: "Tautan (Ctrl+K)" })} onClick={() => apply((x, s, e) => link(x, s, e))}>
          <Link2 className="h-4 w-4" />
        </Tool>
        <span className="mx-0.5 h-5 w-px bg-[#0B6477]/10" aria-hidden="true" />
        <Tool label={t({ en: "Bulleted list", id: "Daftar berbutir" })} onClick={() => apply((x, s, e) => prefixLines(x, s, e, "- "))}>
          <List className="h-4 w-4" />
        </Tool>
        <Tool label={t({ en: "Numbered list", id: "Daftar bernomor" })} onClick={() => apply((x, s, e) => prefixLines(x, s, e, "1. "))}>
          <ListOrdered className="h-4 w-4" />
        </Tool>
        <Tool label={t({ en: "Quote", id: "Kutipan" })} onClick={() => apply((x, s, e) => prefixLines(x, s, e, "> "))}>
          <Quote className="h-4 w-4" />
        </Tool>
        <ToolMenu label={t({ en: "Insert elements", id: "Sisipkan elemen" })} icon={<Plus className="h-4 w-4" />}>
          {(close) => (
            <>
              <MenuItem
                icon={<Table className="h-4 w-4" />}
                label={t({ en: "Table", id: "Tabel" })}
                onClick={() => {
                  close();
                  const h = t({ en: "Column", id: "Kolom" });
                  const c = t({ en: "Text", id: "Isi" });
                  apply((x, s, e) => insertBlock(x, s, e, `| ${h} | ${h} |\n| --- | --- |\n| ${c} | ${c} |`, 2, h.length));
                }}
              />
              <MenuItem
                icon={<Info className="h-4 w-4" />}
                label={t({ en: "Info box", id: "Kotak info" })}
                onClick={() => {
                  close();
                  const title = t({ en: "Title", id: "Judul kotak" });
                  apply((x, s, e) => insertBlock(x, s, e, `> [!INFO] ${title}\n>\n> ${t({ en: "Text", id: "Isi" })}`, 10, title.length));
                }}
              />
              <MenuItem
                icon={<Minus className="h-4 w-4" />}
                label={t({ en: "Divider", id: "Garis pemisah" })}
                onClick={() => {
                  close();
                  apply((x, s, e) => insertBlock(x, s, e, "---", 3));
                }}
              />
            </>
          )}
        </ToolMenu>
        <PhotoMenu busy={busy} onAdd={addPhotos} />
      </div>
      <textarea
        ref={area}
        id={id}
        data-news-field="body"
        aria-invalid={invalid}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onPaste={(e) => {
          const files = [...e.clipboardData.files].filter((f) => f.type.startsWith("image/"));
          // Text copied from Word also carries a picture of itself: keep the text.
          if (!files.length || e.clipboardData.getData("text/plain")) return;
          e.preventDefault();
          void addPhotos(files);
        }}
        onDrop={(e) => {
          const files = [...e.dataTransfer.files];
          if (!files.length) return;
          e.preventDefault();
          void addPhotos(files.filter((f) => f.type.startsWith("image/")));
        }}
        onKeyDown={(e) => {
          const el = e.currentTarget;
          const k = e.key.toLowerCase();
          if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (k === "b" || k === "i" || k === "k")) {
            e.preventDefault();
            apply((x, s, end) => (k === "k" ? link(x, s, end) : wrap(x, s, end, k === "b" ? "**" : "_")));
          } else if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && el.selectionStart === el.selectionEnd) {
            const r = continueList(el.value, el.selectionStart);
            if (r) {
              e.preventDefault();
              apply(() => r);
            }
          }
        }}
        className="field-sizing-content block min-h-[420px] w-full resize-y bg-transparent rounded-b-2xl px-4 py-4 text-base leading-relaxed text-neutral-800 outline-none placeholder:text-neutral-500 md:px-6 md:py-5"
      />
    </div>
  );
}

function PhotoMenu({ busy, onAdd }: { busy: boolean; onAdd: (files: File[], caption: string, position: Position) => Promise<void> }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [caption, setCaption] = useState("");
  const [position, setPosition] = useState<Position>("full");
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useDismiss(root, open, () => setOpen(false));
  return (
    <div ref={root} className="relative ml-1">
      <button
        type="button"
        aria-expanded={open}
        disabled={busy}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#F3F7F6] px-2.5 text-[13px] font-medium text-[#0B6477] transition-colors hover:bg-[#E6EFED] disabled:opacity-60"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageIcon className="h-4 w-4" />}
        {busy ? t({ en: "Uploading...", id: "Mengunggah..." }) : t({ en: "Photo", id: "Foto" })}
      </button>
      {open && (
        <div className="absolute right-0 top-full z-40 mt-1 flex w-72 max-w-[80vw] flex-col gap-3 rounded-xl border border-[#0B6477]/12 bg-white p-3 shadow-xl sm:left-0 sm:right-auto">
          <label className="text-[13px] font-medium text-neutral-800">
            {t({ en: "Photo description", id: "Keterangan foto" })}
            <input value={caption} onChange={(e) => setCaption(e.target.value)} className={`${INPUT} mt-1.5 font-normal`} />
          </label>
          <label className="text-[13px] font-medium text-neutral-800">
            {t({ en: "Position", id: "Posisi" })}
            <select value={position} onChange={(e) => setPosition(e.target.value as Position)} className={`${INPUT} mt-1.5 font-normal`}>
              <option value="full">{t({ en: "Full width", id: "Lebar penuh" })}</option>
              <option value="left">{t({ en: "Left, text beside it", id: "Kiri, teks di sampingnya" })}</option>
              <option value="right">{t({ en: "Right, text beside it", id: "Kanan, teks di sampingnya" })}</option>
            </select>
          </label>
          <input
            ref={input}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              const files = [...(e.target.files ?? [])];
              e.target.value = "";
              setOpen(false);
              setCaption("");
              setPosition("full");
              void onAdd(files, caption, position);
            }}
          />
          <button type="button" className={PRIMARY} onClick={() => input.current?.click()}>
            {t({ en: "Choose photos", id: "Pilih foto" })}
          </button>
          <p className="text-[13px] leading-snug text-neutral-600">
            {t({
              en: "Several photos at once are shown side by side. You can also paste or drop photos onto the text.",
              id: "Beberapa foto sekaligus tampil berdampingan. Foto juga bisa ditempel atau dijatuhkan ke teks.",
            })}
          </p>
        </div>
      )}
    </div>
  );
}
