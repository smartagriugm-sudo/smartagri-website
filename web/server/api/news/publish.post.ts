import { defineEventHandler, getRequestHeader, readBody } from 'h3'
import { jsonResponse } from '../../../src/lib/ai/ollama'
import { GitHubError, repoClient, type RepoFile } from '../../../src/lib/news-github'
import {
  isNewsPhoto,
  noteFileOf,
  photoBase,
  photoFileName,
  photosOf,
  problemsOf,
  slugOf,
  type NewsPost,
} from '../../../src/lib/news'

// POST /api/news/publish { id, version, action }: puts an article on the
// site, or takes it offline (action 'unpublish'): a lab admin any, a writer with the
// right to publish their own. The article and its
// photos become one commit on the website's repository, as with the /admin CMS, and
// the hosting builds it. Everything is read and marked with the caller's own session,
// so supabase/news.sql decides (news_can_publish). Setup: docs/setup/SETUP-NEWSROOM.md.
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
const ANON = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const NOTES = 'web/src/content/notes'
const PHOTOS = 'web/public/brand/uploads/notes'
const MAX_PHOTOS = 40
const MAX_PHOTO_BYTES = 5 * 1024 * 1024

const fail = (error: string, status: number) => jsonResponse({ error }, status)

export default defineEventHandler(async (event) => {
  const token = process.env.NEWS_GITHUB_TOKEN
  if (!SUPABASE_URL || !ANON || !token) return fail('not_configured', 503)
  const auth = getRequestHeader(event, 'authorization') ?? ''
  if (!auth.startsWith('Bearer ')) return fail('signed_out', 401)

  const input = (await readBody(event).catch(() => null)) as { id?: unknown; version?: unknown; action?: unknown } | null
  const id = typeof input?.id === 'string' && UUID.test(input.id) ? input.id : null
  const action = input?.action === 'unpublish' ? 'unpublish' : input?.action === 'publish' ? 'publish' : null
  if (!id || !action) return fail('bad_request', 400)

  const db = async (path: string, args?: unknown) => {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      method: args ? 'POST' : 'GET',
      headers: { apikey: ANON, Authorization: auth, 'Content-Type': 'application/json' },
      body: args ? JSON.stringify(args) : undefined,
      signal: AbortSignal.timeout(10000),
    })
    if (!res.ok) throw new Error(`Supabase answered ${res.status}`)
    const text = await res.text()
    return text ? (JSON.parse(text) as unknown) : null
  }

  const repo = repoClient(
    process.env.NEWS_GITHUB_REPO || 'smartagriugm-sudo/smartagri-website',
    process.env.NEWS_GITHUB_BRANCH || 'main',
    token,
  )

  try {
    if ((await db('rpc/news_can_publish', { target: id })) !== true) return fail('not_publisher', 403)
    const [post] = (await db(`news_post?id=eq.${id}&select=*`)) as NewsPost[]
    if (!post) return fail('not_found', 404)

    if (action === 'unpublish') {
      if (!post.slug || !post.live) return fail('not_live', 409)
      const path = `${NOTES}/${post.slug}.json`
      const current = await repo.read(path)
      // Already gone from the repository: only the record is behind.
      const sha = current
        ? await repo.commit(
            [{ path, content: `${JSON.stringify({ ...JSON.parse(current), hidden: true }, null, 2)}\n`, encoding: 'utf-8' }],
            `Take news offline: ${post.slug}`,
          )
        : ''
      await db('rpc/news_mark_published', { target: id, sha, is_live: false })
      return jsonResponse({ slug: post.slug }, 200)
    }

    // Publish exactly the text the publisher was looking at.
    if (post.updated_at !== input?.version) return fail('changed', 409)
    if (post.status !== 'review') return fail('not_in_review', 409)
    const base = photoBase(SUPABASE_URL)
    if (problemsOf(post, (u) => isNewsPhoto(u, base)).length) return fail('incomplete', 422)
    const photos = photosOf(post, base)
    if (photos.length > MAX_PHOTOS) return fail('too_many_photos', 422)

    // Another article may already use the same date and title.
    let slug = post.slug
    if (!slug) {
      const wanted = slugOf(post)
      let free = wanted
      for (let n = 2; await repo.read(`${NOTES}/${free}.json`); n++) free = `${wanted}-${n}`
      slug = (await db('rpc/news_reserve_slug', { target: id, new_slug: free })) as string
    }

    const files: RepoFile[] = await Promise.all(
      photos.map(async (url) => {
        const res = await fetch(url, { signal: AbortSignal.timeout(15000), redirect: 'error' })
        if (!res.ok) throw new Error('A photo could not be read')
        const bytes = Buffer.from(await res.arrayBuffer())
        if (bytes.length > MAX_PHOTO_BYTES) throw new Error('A photo is too large')
        return { path: `${PHOTOS}/${photoFileName(url, slug)}`, content: bytes.toString('base64'), encoding: 'base64' as const }
      }),
    )
    const note = noteFileOf(post, (u) => (isNewsPhoto(u, base) ? `/brand/uploads/notes/${photoFileName(u, slug)}` : u))
    files.push({ path: `${NOTES}/${slug}.json`, content: `${JSON.stringify(note, null, 2)}\n`, encoding: 'utf-8' })

    const sha = await repo.commit(files, `${post.live ? 'Update' : 'Publish'} news: ${note.title}`)
    await db('rpc/news_mark_published', { target: id, sha, is_live: true })
    return jsonResponse({ slug }, 200)
  } catch (e) {
    console.error('news publish failed:', e instanceof Error ? e.message : e)
    return fail(e instanceof GitHubError ? 'github' : 'failed', 502)
  }
})
