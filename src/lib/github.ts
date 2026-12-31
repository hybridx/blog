/**
 * GitHub content client: blog posts live as Markdown files in this repo
 * (hybridx/blog) under `content/`. The deployed site fetches them through
 * the GitHub API / raw endpoints - pushing a new post to `main` makes it
 * appear on the site (webhook invalidates the cache instantly, otherwise
 * the TTL revalidates within CACHE_TTL_MS).
 */

const REPO_OWNER = process.env.BLOG_REPO_OWNER || 'hybridx';
const REPO_NAME = process.env.BLOG_REPO_NAME || 'blog';
const REPO_BRANCH = process.env.BLOG_REPO_BRANCH || 'main';
const CONTENT_DIR = process.env.BLOG_CONTENT_DIR || 'content';
const GITHUB_TOKEN = process.env.GITHUB_PAT || '';

const API_BASE = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}`;
const RAW_BASE = `https://raw.githubusercontent.com/${REPO_OWNER}/${REPO_NAME}/${REPO_BRANCH}`;

export const CACHE_TTL_MS = 5 * 60 * 1000; // 5 min: implicit polling fallback

type CacheEntry<T> = { value: T; fetchedAt: number };

const cache = new Map<string, CacheEntry<unknown>>();

function getCached<T>(key: string): T | null {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.fetchedAt < CACHE_TTL_MS) return hit.value as T;
  return null;
}

function setCached<T>(key: string, value: T): void {
  cache.set(key, { value, fetchedAt: Date.now() });
}

export function clearContentCache(): void {
  cache.clear();
}

function ghHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const h: Record<string, string> = {
    'User-Agent': 'blog.181094.xyz content fetcher',
    Accept: 'application/vnd.github+json',
    ...extra,
  };
  if (GITHUB_TOKEN) h.Authorization = `Bearer ${GITHUB_TOKEN}`;
  return h;
}

async function ghFetch(url: string): Promise<Response> {
  const res = await fetch(url, { headers: ghHeaders() });
  if (res.status === 403 || res.status === 429) {
    throw new Error(`GitHub API rate limited (${res.status})`);
  }
  if (!res.ok) throw new Error(`GitHub API ${res.status} for ${url}`);
  return res;
}

export interface PostMeta {
  slug: string;
  title: string;
  date: string; // ISO date from frontmatter
  excerpt?: string;
}

export interface Post extends PostMeta {
  markdown: string;
}

interface GhContentEntry {
  name: string;
  path: string;
  type: string;
  download_url: string | null;
}

/**
 * List post metadata for every `content/*.md` file, newest first.
 */
export async function listPosts(): Promise<PostMeta[]> {
  const cacheKey = 'posts:list';
  const cached = getCached<PostMeta[]>(cacheKey);
  if (cached) return cached;

  const res = await ghFetch(`${API_BASE}/contents/${CONTENT_DIR}?t=${Date.now()}`);
  const entries = (await res.json()) as GhContentEntry[];
  const posts: PostMeta[] = [];

  for (const entry of entries) {
    if (entry.type !== 'file' || !entry.name.endsWith('.md')) continue;
    const slug = entry.name.replace(/\.md$/, '');
    const post = await getPost(slug).catch(() => null);
    if (post) posts.push({ slug: post.slug, title: post.title, date: post.date, excerpt: post.excerpt });
  }

  posts.sort((a, b) => (a.date < b.date ? 1 : -1));
  setCached(cacheKey, posts);
  return posts;
}

/**
 * Fetch one post by slug and parse its frontmatter.
 */
export async function getPost(slug: string): Promise<Post | null> {
  if (!/^[\w-]+$/.test(slug)) return null; // slug allow-list, no path tricks

  const cacheKey = `posts:item:${slug}`;
  const cached = getCached<Post>();
  if (cached) return cached;

  const rawRes = await fetch(`${RAW_BASE}/${CONTENT_DIR}/${slug}.md?t=${Date.now()}`, {
    headers: ghHeaders({ Accept: 'text/plain' }),
  });
  if (rawRes.status === 404) return null;
  if (!rawRes.ok) throw new Error(`raw.githubusercontent ${rawRes.status} for ${slug}`);
  const markdown = await rawRes.text();

  const { frontmatter, body } = parseFrontmatter(markdown);
  if (!frontmatter.title) return null;

  const post: Post = {
    slug,
    title: frontmatter.title,
    date: frontmatter.date || '',
    excerpt: frontmatter.excerpt,
    markdown: body,
  };
  setCached(cacheKey, post);
  return post;
}

/**
 * Minimal `---` frontmatter parser: `key: value` lines only (titles with
 * colons should be quoted; quotes are stripped).
 */
export function parseFrontmatter(src: string): {
  frontmatter: Record<string, string>;
  body: string;
} {
  const fm: Record<string, string> = {};
  let body = src;
  if (src.startsWith('---')) {
    const end = src.indexOf('\n---', 3);
    if (end !== -1) {
      const block = src.slice(3, end).trim();
      body = src.slice(end + 4).replace(/^\n+/, '');
      for (const line of block.split('\n')) {
        const m = line.match(/^([\w-]+)\s*:\s*(.*)$/);
        if (m) fm[m[1]] = m[2].replace(/^["']|["']$/g, '').trim();
      }
    }
  }
  return { frontmatter: fm, body };
}
