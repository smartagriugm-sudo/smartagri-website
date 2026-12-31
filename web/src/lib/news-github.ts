// Server-only: writes files to the website's repository as one commit, through
// GitHub's Git data API. Used by POST /api/news/publish. The token
// (NEWS_GITHUB_TOKEN) lives in the deployment's environment, never in the repo.

export type RepoFile = { path: string; content: string; encoding: "utf-8" | "base64" };

export class GitHubError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function repoClient(repo: string, branch: string, token: string, fetcher: typeof fetch = fetch) {
  const api = `https://api.github.com/repos/${repo}`;

  async function call<T>(path: string, init?: { method: string; body: unknown }): Promise<T> {
    const res = await fetcher(`${api}${path}`, {
      method: init?.method ?? "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "smartagri-newsroom",
        ...(init ? { "Content-Type": "application/json" } : {}),
      },
      body: init ? JSON.stringify(init.body) : undefined,
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) throw new GitHubError(res.status, `GitHub answered ${res.status} for ${path.split("?")[0]}`);
    return (await res.json()) as T;
  }

  /** Text of a file on the branch, or null when it does not exist. */
  async function read(path: string): Promise<string | null> {
    try {
      const file = await call<{ content: string }>(`/contents/${path}?ref=${encodeURIComponent(branch)}`);
      return Buffer.from(file.content, "base64").toString("utf8");
    } catch (e) {
      if (e instanceof GitHubError && e.status === 404) return null;
      throw e;
    }
  }

  /** One commit with all files. Tries again when someone else pushed meanwhile. */
  async function commit(files: RepoFile[], message: string): Promise<string> {
    const tree = await Promise.all(
      files.map(async (f) => {
        const blob = await call<{ sha: string }>("/git/blobs", {
          method: "POST",
          body: { content: f.content, encoding: f.encoding },
        });
        return { path: f.path, mode: "100644", type: "blob", sha: blob.sha };
      }),
    );
    for (let attempt = 1; ; attempt++) {
      const head = await call<{ object: { sha: string } }>(`/git/ref/heads/${branch}`);
      const parent = head.object.sha;
      const base = await call<{ tree: { sha: string } }>(`/git/commits/${parent}`);
      const next = await call<{ sha: string }>("/git/trees", {
        method: "POST",
        body: { base_tree: base.tree.sha, tree },
      });
      // Nothing changed (published again as is): no empty commit.
      if (next.sha === base.tree.sha) return parent;
      const made = await call<{ sha: string }>("/git/commits", {
        method: "POST",
        body: { message, tree: next.sha, parents: [parent] },
      });
      try {
        await call(`/git/refs/heads/${branch}`, { method: "PATCH", body: { sha: made.sha, force: false } });
        return made.sha;
      } catch (e) {
        const raced = e instanceof GitHubError && (e.status === 422 || e.status === 409);
        if (!raced || attempt === 3) throw e;
      }
    }
  }

  return { read, commit };
}
