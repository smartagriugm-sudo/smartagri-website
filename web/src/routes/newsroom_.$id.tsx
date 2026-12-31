import { useCallback, useEffect, useState, type ComponentProps } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import NewsEditor from "../components/newsroom/NewsEditor";
import NewsroomFrame from "../components/newsroom/NewsroomFrame";
import { Notice, SECONDARY, Skeleton } from "../components/newsroom/parts";
import { useAuth } from "../lib/auth/auth";
import { headLang, useT } from "../lib/i18n";
import type { NewsPost } from "../lib/news";
import { getNews, newsErrorText, type NewsMe } from "../lib/news-data";

export const Route = createFileRoute("/newsroom_/$id")({
  component: NewsEditorPage,
  head: ({ matches }) => ({
    meta: [{ title: headLang(matches) === "id" ? "Tulis Berita | smartagri" : "Write News | smartagri" }, { name: "robots", content: "noindex, nofollow" }],
  }),
});

function NewsEditorPage() {
  const { id } = Route.useParams();
  return <NewsroomFrame quiet>{(me) => <Loaded key={id} id={id} me={me} />}</NewsroomFrame>;
}

function Loaded({ id, me }: { id: string; me: NewsMe }) {
  const t = useT();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [post, setPost] = useState<NewsPost | null | undefined>(undefined);
  const [error, setError] = useState<unknown>(null);
  const [message, setMessage] = useState<ComponentProps<typeof NewsEditor>["message"]>(null);

  const load = useCallback(async () => {
    try {
      setPost(await getNews(id));
    } catch (e) {
      setError(e);
    }
  }, [id]);
  useEffect(() => void load(), [load]);

  if (error || post === null) {
    return (
      <div className="mx-auto flex max-w-[640px] flex-col items-start gap-4 px-6 py-24">
        <Notice tone={error ? "error" : "info"}>
          {error
            ? t(newsErrorText(error))
            : t({ en: "This news does not exist, or it belongs to someone else.", id: "Berita ini tidak ada, atau milik penulis lain." })}
        </Notice>
        <Link to="/newsroom" className={SECONDARY}>
          {t({ en: "Back to the newsroom", id: "Kembali ke ruang berita" })}
        </Link>
      </div>
    );
  }
  if (!post) {
    return (
      <div className="mx-auto max-w-[1240px] px-3 pb-24 pt-14 md:px-4">
        <Skeleton rows={4} />
      </div>
    );
  }
  return (
    // A new version from the database starts the editor afresh.
    <NewsEditor
      key={post.updated_at}
      post={post}
      me={me}
      userId={user?.id ?? null}
      message={message}
      onMessage={setMessage}
      onReload={load}
      onDeleted={() => void navigate({ to: "/newsroom" })}
    />
  );
}
