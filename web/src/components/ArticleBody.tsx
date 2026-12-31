import { isValidElement, useEffect, useState, type ReactNode } from "react";
import Markdown, { defaultUrlTransform } from "react-markdown";
import remarkGfm from "remark-gfm";
import { body } from "../lib/fonts";

// The text of a Field Note, as its page and the newsroom preview both render it.

// Natural sizes of article images, read up front (headers only) so portrait
// photos can be laid out side by side before the reader scrolls to them.
function useImageSizes(srcs: string[]) {
  const key = srcs.join("|");
  const [sizes, setSizes] = useState<Record<string, [number, number]>>({});
  useEffect(() => {
    if (!key) return;
    key.split("|").forEach((src) => {
      const probe = new Image();
      probe.onload = () =>
        setSizes((s) => ({ ...s, [src]: [probe.naturalWidth, probe.naturalHeight] }));
      probe.src = src;
    });
  }, [key]);
  return sizes;
}

const isPortrait = (size?: [number, number]) => !!size && size[1] > size[0] * 1.05;

// Writers position images via the alt text in the CMS markdown editor:
//   ![Caption|left](/brand/uploads/x.jpg)  → floats left, text wraps right
//   ![Caption|right](/brand/uploads/x.jpg) → floats right, text wraps left
//   ![Caption](/brand/uploads/x.jpg)       → full column width (default);
//                                            a lone portrait shot is narrowed
//                                            and centred instead
function ArticleImage(props: { src?: string; alt?: string }) {
  const [caption, align] = (props.alt ?? "").split("|");
  const sizes = useImageSizes(props.src && !align ? [props.src] : []);
  const cls =
    align === "left"
      ? "sm:float-left sm:w-1/2 sm:mr-6 my-2 rounded-2xl"
      : align === "right"
        ? "sm:float-right sm:w-1/2 sm:ml-6 my-2 rounded-2xl"
        : isPortrait(props.src ? sizes[props.src] : undefined)
          ? "mx-auto block w-full sm:w-2/3 rounded-2xl"
          : "w-full rounded-2xl";
  return (
    <img
      src={props.src}
      alt={caption}
      loading="lazy"
      decoding="async"
      className={cls}
    />
  );
}

type HastNode = {
  type?: string;
  tagName?: string;
  value?: string;
  properties?: { src?: string; alt?: string; dataImageRun?: string };
  children?: HastNode[];
};

const isBlank = (n: HastNode) => n.type === "text" && !(n.value ?? "").trim();

// The single <img> of a paragraph that holds nothing else, if it is one.
function loneImage(n: HastNode): HastNode | null {
  if (n.tagName !== "p") return null;
  const kids = (n.children ?? []).filter((k) => !isBlank(k));
  return kids.length === 1 && kids[0].tagName === "img" ? kids[0] : null;
}

// Rehype step: photos written one per paragraph, back to back, become one
// "image run" so the renderer can line portrait shots up side by side.
function rehypeImageRuns() {
  return (tree: HastNode) => {
    const out: HastNode[] = [];
    let run: HastNode[] = [];
    let pending: HastNode[] = []; // blank text between paragraphs in a run
    const flush = () => {
      if (run.length >= 2) {
        out.push({
          type: "element",
          tagName: "div",
          properties: { dataImageRun: "" },
          children: run,
        });
      } else if (run.length === 1) {
        out.push({ type: "element", tagName: "p", properties: {}, children: run });
      }
      out.push(...pending);
      run = [];
      pending = [];
    };
    for (const node of tree.children ?? []) {
      const img = loneImage(node);
      if (img) {
        run.push(img);
        pending = [];
      } else if (run.length && isBlank(node)) {
        pending.push(node);
      } else {
        flush();
        out.push(node);
      }
    }
    flush();
    tree.children = out;
  };
}

// Splits n items into the fewest rows of at most 3, as even as possible
// (4 → 2 + 2, 5 → 3 + 2).
function balancedRows<T>(items: T[]): T[][] {
  const rows = Math.ceil(items.length / 3);
  const out: T[][] = [];
  let i = 0;
  for (let r = 0; r < rows; r++) {
    const size = Math.ceil((items.length - i) / (rows - r));
    out.push(items.slice(i, i + size));
    i += size;
  }
  return out;
}

// Renders an image run: consecutive portrait shots sit up to three per row
// at a shared 3:4 crop; landscape shots keep the full column width.
function ImageRun({ images }: { images: { src: string; alt: string }[] }) {
  const sizes = useImageSizes(images.map((i) => i.src));
  const blocks: { portrait: boolean; items: typeof images }[] = [];
  for (const img of images) {
    const portrait = isPortrait(sizes[img.src]);
    const last = blocks[blocks.length - 1];
    if (portrait && last?.portrait) last.items.push(img);
    else blocks.push({ portrait, items: [img] });
  }
  return (
    <div className="not-prose my-8 flex flex-col gap-4">
      {blocks.flatMap((block, b) =>
        block.portrait && block.items.length > 1
          ? balancedRows(block.items).map((row, r) => (
              <div
                key={`${b}-${r}`}
                className="grid gap-4"
                style={{ gridTemplateColumns: `repeat(${row.length}, minmax(0, 1fr))` }}
              >
                {row.map((img) => (
                  <img
                    key={img.src}
                    src={img.src}
                    alt={img.alt}
                    loading="lazy"
                    decoding="async"
                    className="aspect-[3/4] w-full rounded-xl object-cover"
                  />
                ))}
              </div>
            ))
          : block.items.map((img) => (
              <img
                key={img.src}
                src={img.src}
                alt={img.alt}
                loading="lazy"
                decoding="async"
                className={`rounded-2xl ${
                  block.portrait ? "mx-auto w-full sm:w-2/3" : "w-full"
                }`}
              />
            )),
      )}
    </div>
  );
}

function ArticleDiv({
  node,
  children,
  ...rest
}: {
  node?: HastNode;
  children?: ReactNode;
}) {
  if (node?.properties?.dataImageRun !== undefined) {
    const images = (node.children ?? [])
      .filter((k) => k.tagName === "img")
      .map((k) => ({
        src: k.properties?.src ?? "",
        alt: (k.properties?.alt ?? "").split("|")[0],
      }));
    return <ImageRun images={images} />;
  }
  return <div {...rest}>{children}</div>;
}

// Two or more images written on the same line render as a side-by-side
// gallery row (3 per row max, wrapping to the next line):
//   ![](/brand/uploads/a.jpg) ![](/brand/uploads/b.jpg) ![](/brand/uploads/c.jpg)
function ArticleParagraph({
  node,
  children,
}: {
  node?: HastNode;
  children?: React.ReactNode;
}) {
  const kids = node?.children ?? [];
  const images = kids.filter((kid) => kid.tagName === "img");
  const onlyImages =
    images.length >= 2 &&
    kids.every(
      (kid) =>
        kid.tagName === "img" ||
        kid.tagName === "br" ||
        (kid.type === "text" && !(kid.value ?? "").trim()),
    );

  if (onlyImages) {
    const columns = Math.min(images.length, 3);
    return (
      <div
        className="grid gap-4 my-6"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {images.map((img, i) => (
          <img
            key={i}
            src={img.properties?.src}
            alt={(img.properties?.alt ?? "").split("|")[0]}
            loading="lazy"
            decoding="async"
            className="w-full h-auto rounded-xl !my-0"
          />
        ))}
      </div>
    );
  }
  return <p>{children}</p>;
}

function hastText(node?: HastNode): string {
  if (!node) return "";
  if (node.value) return node.value;
  return (node.children ?? []).map(hastText).join("");
}

// A blockquote whose first line is `[!LABEL] Title` renders as a soft, rounded
// callout box (used for the "About" boilerplate); every other blockquote is a
// pull quote (large text, mint rule) as in the Quayside journal.
function ArticleBlockquote({
  node,
  children,
}: {
  node?: HastNode;
  children?: React.ReactNode;
}) {
  const firstP = (node?.children ?? []).find((kid) => kid.tagName === "p");
  const marker = hastText(firstP).match(/^\[!(\w+)\]\s*(.*)$/);
  if (marker) {
    const title = marker[2];
    const rest = (Array.isArray(children) ? children : [children]).filter(
      (child) => typeof child !== "string" || child.trim(),
    );
    rest.shift(); // drop the marker paragraph
    return (
      <aside className="not-prose my-8 rounded-2xl border border-[#0B6477]/15 bg-[#F3F7F6] p-6 sm:p-8">
        {title && (
          <p
            className="mb-3 text-[13px] font-medium tracking-[0.03em] text-[#0B6477]"
            style={body}
          >
            {title}
          </p>
        )}
        <div
          className="text-[15px] font-normal leading-relaxed text-neutral-600 [&_em]:italic"
          style={body}
        >
          {rest}
        </div>
      </aside>
    );
  }
  return <blockquote>{children}</blockquote>;
}

// Heading ids for the "On this page" list, matched by the h2/h3 renderers.
export function slugify(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

function textOf(children: ReactNode): string {
  if (typeof children === "string" || typeof children === "number") {
    return String(children);
  }
  if (Array.isArray(children)) return children.map(textOf).join("");
  // Headings written in bold or italics arrive as elements: read inside them.
  if (isValidElement<{ children?: ReactNode }>(children)) {
    return textOf(children.props.children);
  }
  return "";
}

function ArticleH2({ children }: { children?: ReactNode }) {
  return (
    <h2 id={slugify(textOf(children))} className="scroll-mt-28">
      {children}
    </h2>
  );
}

function ArticleH3({ children }: { children?: ReactNode }) {
  return (
    <h3 id={slugify(textOf(children))} className="scroll-mt-28">
      {children}
    </h3>
  );
}

export default function ArticleBody({ markdown, fallback }: { markdown?: string; fallback: string }) {
  return (
    <div
      className="prose prose-neutral prose-lg max-w-none prose-headings:font-semibold prose-headings:tracking-[-0.025em] prose-h2:mt-14 prose-a:text-[#0B6477] prose-blockquote:my-10 prose-blockquote:border-l-[3px] prose-blockquote:border-l-[#45DFB1] prose-blockquote:pl-6 prose-blockquote:not-italic prose-blockquote:text-xl md:prose-blockquote:text-2xl prose-blockquote:font-medium prose-blockquote:leading-snug prose-blockquote:tracking-[-0.015em] prose-blockquote:text-neutral-800 prose-li:marker:text-[#14919B] prose-strong:text-neutral-900 [&::after]:content-[''] [&::after]:block [&::after]:clear-both"
      style={body}
    >
      {markdown ? (
        <Markdown
          remarkPlugins={[remarkGfm]}
          rehypePlugins={[rehypeImageRuns]}
          // blob: is a photo of the newsroom's sample mode, held in this tab only.
          urlTransform={(url, key) => (key === "src" && url.startsWith("blob:") ? url : defaultUrlTransform(url))}
          components={{
            img: ArticleImage,
            p: ArticleParagraph,
            div: ArticleDiv,
            blockquote: ArticleBlockquote,
            h2: ArticleH2,
            h3: ArticleH3,
          }}
        >
          {markdown}
        </Markdown>
      ) : (
        <p>{fallback}</p>
      )}
    </div>
  );
}
