import { test, after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from '../server.mjs';
let server, base;
before(async () => {
  server = createServer();
  await new Promise((r, j) => {
    server.once('error', j);
    server.listen(0, '127.0.0.1', r);
  });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => new Promise((r) => server.close(r)));
test('home and modules serve with security headers', async () => {
  for (const path of ['/', '/app.js', '/engine.js', '/style.css']) {
    const r = await fetch(base + path);
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
    assert.ok(r.headers.get('content-security-policy'));
  }
});
test('health and configuration expose no credentials', async () => {
  assert.equal((await (await fetch(base + '/healthz')).json()).status, 'ok');
  const data = await (await fetch(base + '/api/config')).json();
  assert.equal(typeof data.aiEnabled, 'boolean');
  assert.deepEqual(Object.keys(data).sort(), ['aiEnabled', 'model']);
});
test('unknown paths and unsupported methods are rejected', async () => {
  assert.equal((await fetch(base + '/.env')).status, 404);
  assert.equal((await fetch(base + '/api/refine')).status, 405);
  assert.equal((await fetch(base + '/', { method: 'DELETE' })).status, 405);
});
test('API validates origin, JSON and brief', async () => {
  const request = (body, headers = {}) =>
    fetch(base + '/api/refine', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body,
    });
  assert.equal((await request('{}', { Origin: 'https://evil.example' })).status, 403);
  assert.equal((await request('{')).status, 400);
  assert.equal((await request('{"brief":"tiny"}')).status, 400);
  assert.equal((await request(JSON.stringify({ brief: 'x'.repeat(21000) }))).status, 413);
});

test('HEAD returns headers without a response body', async () => {
  const response = await fetch(base + '/', { method: 'HEAD' });
  assert.equal(response.status, 200);
  assert.equal(await response.text(), '');
});
test('API rejects unsupported media types and configuration methods', async () => {
  const response = await fetch(base + '/api/refine', {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: '{}',
  });
  assert.equal(response.status, 415);
  assert.equal((await fetch(base + '/api/config', { method: 'POST' })).status, 405);
});
test('missing AI configuration has a usable fallback error', async () => {
  const isolated = createServer({ apiKey: '' });
  await new Promise((resolve, reject) => {
    isolated.once('error', reject);
    isolated.listen(0, '127.0.0.1', resolve);
  });
  try {
    const response = await fetch(`http://127.0.0.1:${isolated.address().port}/api/refine`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ brief: 'Explain rainwater harvesting to students.' }),
    });
    assert.equal(response.status, 503);
    assert.match((await response.json()).error, /Local mode works/);
  } finally {
    await new Promise((resolve) => isolated.close(resolve));
  }
});
test('injected provider completes the complete refinement HTTP path', async () => {
  const isolated = createServer({
    apiKey: 'test-only',
    fetchImpl: async () =>
      new Response(
        JSON.stringify({
          candidates: [
            {
              finishReason: 'STOP',
              content: { parts: [{ text: 'A refined prompt from the mocked provider.' }] },
            },
          ],
        }),
      ),
  });
  await new Promise((resolve, reject) => {
    isolated.once('error', reject);
    isolated.listen(0, '127.0.0.1', resolve);
  });
  try {
    const response = await fetch(`http://127.0.0.1:${isolated.address().port}/api/refine`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ brief: 'Explain rainwater harvesting to students.' }),
    });
    const report = await response.json();
    assert.equal(response.status, 200);
    assert.equal(report.mode, 'gemini');
    assert.match(report.prompt, /mocked provider/);
    assert.equal(report.tests.length, 5);
    assert.equal(JSON.stringify(report).includes('test-only'), false);
  } finally {
    await new Promise((resolve) => isolated.close(resolve));
  }
});

test('all frontend modules are served with same-origin protection', async () => {
  for (const path of ['/reports.js', '/storage.js', '/views.js', '/api.js']) {
    const response = await fetch(base + path);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cross-origin-resource-policy'), 'same-origin');
    assert.ok(response.headers.get('permissions-policy'));
  }
});
test('conditional static requests avoid resending unchanged content', async () => {
  const first = await fetch(base + '/engine.js');
  const etag = first.headers.get('etag');
  assert.ok(etag);
  const second = await fetch(base + '/engine.js', { headers: { 'If-None-Match': etag } });
  assert.equal(second.status, 304);
  assert.equal(await second.text(), '');
});
test('error responses include a non-sensitive request identifier', async () => {
  const response = await fetch(base + '/not-found?secret=do-not-echo');
  const body = await response.json();
  assert.equal(response.status, 404);
  assert.equal(body.requestId, response.headers.get('x-request-id'));
  assert.equal(JSON.stringify(body).includes('do-not-echo'), false);
});
test('rate-limited clients get a Retry-After header without reaching the provider', async () => {
  const isolated = createServer({ rateLimiter: () => false });
  await new Promise((resolve, reject) => {
    isolated.once('error', reject);
    isolated.listen(0, '127.0.0.1', resolve);
  });
  try {
    const response = await fetch(`http://127.0.0.1:${isolated.address().port}/api/refine`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    assert.equal(response.status, 429);
    assert.equal(response.headers.get('retry-after'), '60');
  } finally {
    await new Promise((resolve) => isolated.close(resolve));
  }
});

test('provider failures release the concurrency slot for the next request', async () => {
  const { createConcurrencyGate } = await import('../lib/http.mjs');
  let attempts = 0;
  const isolated = createServer({
    apiKey: 'test-only',
    acquireSlot: createConcurrencyGate(1),
    fetchImpl: async () => {
      attempts += 1;
      if (attempts === 1) throw new Error('Temporary failure');
      return new Response(
        JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Recovered prompt' }] } }] }),
      );
    },
  });
  await new Promise((resolve, reject) => {
    isolated.once('error', reject);
    isolated.listen(0, '127.0.0.1', resolve);
  });
  try {
    const call = () =>
      fetch(`http://127.0.0.1:${isolated.address().port}/api/refine`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ brief: 'Explain rainwater harvesting to students.' }),
      });
    assert.equal((await call()).status, 504);
    assert.equal((await call()).status, 200);
  } finally {
    await new Promise((resolve) => isolated.close(resolve));
  }
});
test('disconnecting a client aborts its upstream provider work', async () => {
  let started, sawAbort;
  const providerStarted = new Promise((resolve) => {
    started = resolve;
  });
  const providerAborted = new Promise((resolve) => {
    sawAbort = resolve;
  });
  const isolated = createServer({
    apiKey: 'test-only',
    fetchImpl: async (_url, init) => {
      started();
      await new Promise((_resolve, reject) => {
        init.signal.addEventListener(
          'abort',
          () => {
            sawAbort();
            reject(new Error('Aborted'));
          },
          { once: true },
        );
      });
    },
  });
  await new Promise((resolve, reject) => {
    isolated.once('error', reject);
    isolated.listen(0, '127.0.0.1', resolve);
  });
  const controller = new AbortController();
  try {
    const response = fetch(`http://127.0.0.1:${isolated.address().port}/api/refine`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ brief: 'Explain rainwater harvesting to students.' }),
      signal: controller.signal,
    }).catch(() => {});
    await providerStarted;
    controller.abort();
    await Promise.race([
      providerAborted,
      new Promise((_resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Provider was not cancelled')), 2000);
        timer.unref();
      }),
    ]);
    await response;
  } finally {
    controller.abort();
    isolated.closeAllConnections();
    await new Promise((resolve) => isolated.close(resolve));
  }
});
