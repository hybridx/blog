import type { APIRoute } from 'astro';
import { listPosts } from '../lib/github';

const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export const GET: APIRoute = async ({ site }) => {
  const posts = await listPosts();
  const items = posts.map(({ title, excerpt, slug, date }) => {
    const link = new URL(`/blog/${slug}/`, site);
    return `<item><title>${escape(title)}</title><link>${link}</link><guid>${link}</guid>
      <description>${escape(excerpt || '')}</description><pubDate>${new Date(date).toUTCString()}</pubDate></item>`;
  });
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>
    <rss version="2.0"><channel><title>Notes from the Homelab</title><link>${site}</link>
    <description>Writing by Deepesh Nair</description>${items.join('')}</channel></rss>`, {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  });
};
