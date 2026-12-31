import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { once } from 'node:events';
import { readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { setImmediate } from 'node:timers/promises';
import test from 'node:test';

test('the built blog works offline and refreshes atomically', { timeout: 15000 }, async (t) => {
  process.env.ASTRO_NODE_AUTOSTART = 'disabled';
  process.env.WEBHOOK_SECRET = 'test-only';
  const request = globalThis.fetch;
  const schedule = globalThis.setTimeout;
  let poll;
  t.mock.method(globalThis, 'setTimeout', (callback, ms, ...args) => {
    if (ms === 300_000) poll = callback;
    return schedule(callback, ms, ...args);
  });
  let requests = 0;
  let scenario = 'offline';
  const stalled = Promise.withResolvers();
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (!String(url).startsWith('https://api.github.com/')) return request(url, options);
    requests++;
    if (scenario === 'offline') {
      await stalled.promise;
      throw new Error('Simulated DNS outage');
    }
    if (url.includes('/contents/')) {
      const files = [{ name: 'changed.md', type: 'file', sha: 'abc' }];
      if (scenario === 'partial') files.push({ name: 'broken.md', type: 'file', sha: 'def' });
      return Response.json(files);
    }
    if (url.endsWith('/def')) return new Response(null, { status: 503 });
    return new Response('---\ntitle: Updated post\ndate: 2026-12-31\n---\nFresh body<script>alert(1)</script>');
  });

  const { handler } = await import('../dist/server/entry.mjs');
  const server = createServer(handler).listen(0, '127.0.0.1');
  t.after(() => { stalled.resolve(); server.close(); });
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  const get = (path) => request(base + path, { signal: AbortSignal.timeout(3000) });
  const home = () => get('/').then(r => r.text());
  const pages = await Promise.all(Array.from({ length: 8 }, home));
  const files = readdirSync('content').filter(name => name.endsWith('.md'));
  assert.ok(files.length);
  const rss = await get('/rss.xml').then(r => r.text());
  for (const name of files) {
    const path = '/blog/' + name.slice(0, -3) + '/';
    assert.ok(pages.every(page => page.includes('href="' + path + '"')), path);
    assert.ok(rss.includes(path));
    const article = await get(path);
    assert.equal(article.status, 200);
    assert.match(await article.text(), /class="post-body"/);
    assert.match(article.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  }
  assert.equal(requests, 1);
  assert.equal((await get('/admin/')).status, 404);
  assert.equal((await get('/blog/missing-test-post/')).status, 404);
  assert.equal((await get('/api/health')).status, 200);
  stalled.resolve();
  await setImmediate();

  const push = (key, branch = 'main') => {
    const body = JSON.stringify({ repository: { full_name: 'hybridx/blog' }, ref: 'refs/heads/' + branch });
    return request(base + '/api/webhook', {
      method: 'POST', body,
      headers: {
        'content-type': 'application/json', 'x-github-event': 'push',
        'x-hub-signature-256': 'sha256=' + createHmac('sha256', key).update(body).digest('hex'),
      },
    });
  };
  assert.equal((await push('wrong')).status, 401);
  await push('test-only', 'other');
  assert.equal(requests, 1);
  scenario = 'fresh';
  assert.equal((await push('test-only')).status, 200);
  await setImmediate();
  assert.match(await home(), /Updated post/);
  const body = await get('/blog/changed/').then(r => r.text());
  assert.match(body, /Fresh body/);
  assert.doesNotMatch(body, /alert\(1\)/);
  scenario = 'partial';
  await push('test-only');
  await setImmediate();
  assert.equal(requests, 5);
  assert.match(await home(), /Updated post/);
  assert.doesNotMatch(await home(), /blog\/broken/);
  scenario = 'fresh';
  await poll();
  assert.equal(requests, 6, 'the scheduled refresh runs without a webhook or reader');
});
