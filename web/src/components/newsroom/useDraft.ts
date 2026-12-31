import { useCallback, useEffect, useRef, useState } from "react";
import { fieldsOf, type NewsFields, type NewsPost } from "../../lib/news";
import { NewsError, sameFields, saveNews } from "../../lib/news-data";

export type SaveState = "saved" | "dirty" | "saving" | "error" | "conflict";
const AUTOSAVE_MS = 1500;

// The text being edited, saved a moment after typing stops. One save runs at a
// time, each naming the version it started from, so two open tabs never overwrite
// each other silently. `flush` saves now (before submitting or publishing).
export function useDraft(post: NewsPost) {
  const [fields, setFields] = useState<NewsFields>(() => fieldsOf(post));
  const [state, setState] = useState<SaveState>("saved");
  const latest = useRef(fields);
  const saved = useRef(fields);
  const version = useRef(post.updated_at);
  const timer = useRef<number | undefined>(undefined);
  const running = useRef<Promise<void> | null>(null);
  const conflict = useRef(false);
  const { id } = post;

  const flush = useCallback(async (): Promise<void> => {
    window.clearTimeout(timer.current);
    while (running.current) await running.current.catch(() => undefined);
    if (conflict.current) throw new NewsError("changed");
    if (sameFields(latest.current, saved.current)) return;
    const snapshot = latest.current;
    setState("saving");
    const run = (async () => {
      const row = await saveNews(id, snapshot, version.current);
      version.current = row.updated_at;
      saved.current = snapshot;
    })();
    running.current = run;
    try {
      await run;
      setState(sameFields(latest.current, snapshot) ? "saved" : "dirty");
    } catch (e) {
      conflict.current = e instanceof NewsError && e.message === "changed";
      setState(conflict.current ? "conflict" : "error");
      throw e;
    } finally {
      running.current = null;
    }
  }, [id]);

  const schedule = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void flush().catch(() => undefined), AUTOSAVE_MS);
  }, [flush]);

  /** Changes fields; a function receives the text as it is now (after an upload, say). */
  const set = useCallback(
    (patch: Partial<NewsFields> | ((f: NewsFields) => Partial<NewsFields>)) => {
      const next = { ...latest.current, ...(typeof patch === "function" ? patch(latest.current) : patch) };
      latest.current = next;
      setFields(next);
      if (conflict.current) return;
      setState("dirty");
      schedule();
    },
    [schedule],
  );

  // Leaving within the site saves what is left; closing the tab asks first.
  useEffect(() => {
    const onLeave = (e: BeforeUnloadEvent) => {
      if (!sameFields(latest.current, saved.current)) e.preventDefault();
    };
    window.addEventListener("beforeunload", onLeave);
    return () => {
      window.removeEventListener("beforeunload", onLeave);
      if (!conflict.current) void flush().catch(() => undefined);
    };
  }, [flush]);

  return { fields, set, state, flush };
}
