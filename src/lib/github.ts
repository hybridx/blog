/**
 * Serve a complete snapshot from memory. The deployed Markdown is available
 * even on a cold start with no DNS. GitHub updates it in the background.
 */
import { createHash } from 'node:crypto';

const REPO_OWNER = process.env.BLOG_REPO_OWNER || 'hybridx';
const REPO_NAME = process.env.BLOG_REPO_NAME || 'blog';
const REPO_BRANCH = process.env.BLOG_REPO_BRANCH || 'main';
const CONTENT_DIR = process.env.BLOG_CONTENT_DIR || 'content';
const GITHUB_TOKEN = process.env.GITHUB_PAT || '';

const API_BASE = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}`;
const CACHE_TTL_MS = 5 * 60 * 1000;
const POST_FILE = /^([\w-]+)\.md$/;

export interface PostMeta {
  slug: string;
  title: string;
  date: string; // ISO date from frontmatter
  excerpt?: string;
  topic: string;
  minutes: number;
}

export interface Post extends PostMeta {
  markdown: string;
}

interface GhContentEntry {
  name: string;
  type: string;
  sha: string;
}

function parsePost(slug: string, source: string): Post | null {
  const { frontmatter, body } = parseFrontmatter(source);
  if (!frontmatter.title || !/^\d{4}-\d{2}-\d{2}$/.test(frontmatter.date) || !body.trim()) return null;
  return {
    slug,
    title: frontmatter.title,
    date: frontmatter.date || '',
    excerpt: frontmatter.excerpt,
    topic: frontmatter.topic || 'Engineering',
    minutes: Math.max(1, Math.ceil(body.trim().split(/\s+/).length / 220)),
    markdown: body,
  };
}

function bundledPosts(): CachedPost[] {
  // Never serve this repo's posts for a different configured content source.
  if (`${REPO_OWNER}/${REPO_NAME}/${REPO_BRANCH}/${CONTENT_DIR}` !== 'hybridx/blog/main/content') return [];

  const files = import.meta.glob<string>('../../content/*.md', {
    eager: true,
    query: '?raw',
    import: 'default',
  });
  const posts: CachedPost[] = [];
  for (const [path, source] of Object.entries(files)) {
    const slug = POST_FILE.exec(path.split('/').pop()!)?.[1];
    const post = slug && parsePost(slug, source);
    if (post) {
      // Match Git's blob identifier so unchanged files cost no API calls on startup.
      const sha = createHash('sha1').update(`blob ${Buffer.byteLength(source)}\0`).update(source).digest('hex');
      posts.push({ ...post, sha });
    }
  }
  return posts;
}

type CachedPost = Post & { sha?: string };

let posts = bundledPosts();
let nextRefresh = 0;
let refreshing: Promise<void> | undefined;
let poll: NodeJS.Timeout | undefined;

async function fetchPosts(): Promise<CachedPost[]> {
  const signal = AbortSignal.timeout(5000);
  const headers: Record<string, string> = { 'User-Agent': 'blog.181094.xyz content fetcher' };
  if (GITHUB_TOKEN) headers.Authorization = `Bearer ${GITHUB_TOKEN}`;

  const url = `${API_BASE}/contents/${CONTENT_DIR}?ref=${encodeURIComponent(REPO_BRANCH)}&t=${Date.now()}`;
  const res = await fetch(url, { headers, signal });
  if (!res.ok) throw new Error(`GitHub contents HTTP ${res.status}`);
  const entries: GhContentEntry[] = await res.json();

  // Read the exact blobs from the listing so a concurrent push cannot mix versions.
  const files = entries.filter((entry) => entry.type === 'file' && POST_FILE.test(entry.name));
  return Promise.all(files.map(async ({ name, sha }): Promise<CachedPost> => {
    const slug = name.slice(0, -3);
    const cached = posts.find((post) => post.slug === slug && post.sha === sha);
    if (cached) return cached;
    const blob = await fetch(`${API_BASE}/git/blobs/${sha}`, {
      headers: { ...headers, Accept: 'application/vnd.github.raw+json' },
      signal,
    });
    if (!blob.ok) throw new Error(`GitHub blob HTTP ${blob.status}`);
    const post = parsePost(slug, await blob.text());
    if (!post) throw new Error(`Invalid post: ${name}`);
    return { ...post, sha };
  }));
}

export function refreshContent(): Promise<void> {
  if (refreshing) return refreshing;
  refreshing = fetchPosts()
    .then((updated) => {
      if (!updated.length) throw new Error('No valid posts returned');
      posts = updated;
      nextRefresh = Date.now() + CACHE_TTL_MS;
    })
    .catch((err) => {
      nextRefresh = Date.now() + 30_000;
      console.warn('Keeping previous blog content after refresh failure', err.message);
    })
    .finally(() => {
      refreshing = undefined;
      // Keep quiet sites current even if the inbound webhook cannot reach the host.
      if (import.meta.env.PROD) {
        clearTimeout(poll);
        poll = setTimeout(refreshContent, CACHE_TTL_MS).unref();
      }
    });
  return refreshing;
}

// Start revalidation when the server loads the content module.
if (import.meta.env.PROD) void refreshContent();

async function currentPosts(): Promise<Post[]> {
  if (Date.now() >= nextRefresh) {
    const pending = refreshContent();
    if (!posts.length) await pending;
  }
  if (!posts.length) throw new Error('No content snapshot available');
  return posts;
}

export async function listPosts(): Promise<PostMeta[]> {
  return (await currentPosts())
    .map(({ slug, title, date, excerpt, topic, minutes }) => ({ slug, title, date, excerpt, topic, minutes }))
    .sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
}

export async function getPost(slug: string): Promise<Post | null> {
  if (!/^[\w-]+$/.test(slug)) return null;
  return (await currentPosts()).find((post) => post.slug === slug) ?? null;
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
