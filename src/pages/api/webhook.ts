import type { APIRoute } from 'astro';
import crypto from 'node:crypto';
import { refreshContent } from '../../lib/github';

/**
 * GitHub push webhook: verifies X-Hub-Signature-256 against WEBHOOK_SECRET
 * and starts a refresh without interrupting readers.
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

  const signature = request.headers.get('x-hub-signature-256');
  if (!signature || !/^sha256=[a-f0-9]{64}$/.test(signature)) {
    return new Response(null, { status: 401 });
  }
  const rawBody = await request.text();
  if (!verifySignature(rawBody, signature, secret)) {
    return new Response(JSON.stringify({ ok: false, error: 'invalid signature' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (request.headers.get('x-github-event') === 'push') {
    let payload;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return new Response(null, { status: 400 });
    }
    const repo = `${process.env.BLOG_REPO_OWNER || 'hybridx'}/${process.env.BLOG_REPO_NAME || 'blog'}`;
    if (payload?.repository?.full_name === repo && payload.ref === 'refs/heads/' + (process.env.BLOG_REPO_BRANCH || 'main')) {
      void refreshContent();
    }
  }
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};
