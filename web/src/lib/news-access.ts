// Who may use the newsroom (supabase/news.sql decides; this is what the pages show).
// Kept apart from news-data.ts because the site header needs it on every page.
import { useEffect, useState } from "react";
import { useAuth } from "./auth/auth";
import { isAuthConfigured, supabase } from "./auth/supabase";

export const IS_SAMPLE = import.meta.env.DEV && !isAuthConfigured;

export type NewsMe = {
  /** Reviews everyone's news and decides who has access. */
  admin: boolean;
  /** May write news. */
  writer: boolean;
  /** May publish their own news without a review. */
  publisher: boolean;
};

/** What the sample list shows: /newsroom?as=writer or ?as=publisher; an admin otherwise. */
function sampleMe(): NewsMe {
  const as = new URLSearchParams(window.location.search).get("as");
  return { admin: !as, writer: as !== "none", publisher: !as || as === "publisher" };
}
let sample: NewsMe | null = null;

export async function readNewsMe() {
  if (IS_SAMPLE) return { me: (sample ??= sampleMe()), error: null };
  if (!supabase) return { me: null, error: null };
  const { data, error } = await supabase.rpc("news_me");
  return { me: (data as NewsMe[] | null)?.[0] ?? null, error };
}

let known: { user: string; writer: Promise<boolean> } | null = null;

/** Whether the signed-in account may write news, asked once per account and page load. */
export function useNewsWriter(): boolean {
  const { user } = useAuth();
  const id = user?.id;
  const [writer, setWriter] = useState(false);
  useEffect(() => {
    if (!id) return setWriter(false);
    if (known?.user !== id) {
      known = {
        user: id,
        writer: readNewsMe().then(
          ({ me }) => me?.writer === true,
          () => false,
        ),
      };
    }
    let active = true;
    void known.writer.then((w) => active && setWriter(w));
    return () => {
      active = false;
    };
  }, [id]);
  return writer;
}
