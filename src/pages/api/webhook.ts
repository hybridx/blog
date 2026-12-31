import type { APIRoute } from 'astro';
import crypto from 'node:crypto';
import { clearContentCache } from '../../lib/github';

/**
 * GitHub push webhook: verifies X-Hub-Signature-256 against WEBHOOK_SECRET
 * and invalidates the content cache, so the next request re-fetches posts
 * from the repo. Push a post to main -> it appears on the site.
 */

function verifySignature(rawBody: string, signatureHeader: string | null, secret: string): boolean {
  if (!signatureHeader) return false;
  const expected =
    'sha256=' + crypto.createHmac('sha256', secret).update(rawBody, 'utf-8').digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(signatureHeader);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export const POST: APIRoute = async ({ request }) => {
  const secret = process.env.WEBHOOK_SECRET;
  if (!secret) {
    return new Response(JSON.stringify({ ok: false, error: 'webhook secret not configured' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const rawBody = await request.text();
  if (!verifySignature(rawBody, request.headers.get('x-hub-signature-256'), secret)) {
    return new Response(JSON.stringify({ ok: false, error: 'invalid signature' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  clearContentCache();
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};
