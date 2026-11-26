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
