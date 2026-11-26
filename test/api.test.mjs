import { test } from 'node:test';
import assert from 'node:assert/strict';
import { requestRefinement } from '../public/api.js';
import { analyze, samples } from '../public/engine.js';
test('browser API sends only the provided input and normalizes the result', async () => {
  const result = await requestRefinement(samples.business, {
    fetchImpl: async (url, init) => {
      assert.equal(url, '/api/refine');
      assert.deepEqual(JSON.parse(init.body), samples.business);
      return new Response(JSON.stringify({ ...analyze(samples.business), mode: 'gemini' }));
    },
  });
  assert.equal(result.mode, 'gemini');
});
test('browser cancellation reports a cancelled request without replacing local output', async () => {
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    requestRefinement(samples.business, {
      signal: controller.signal,
      fetchImpl: async () => {
        throw new DOMException('Aborted', 'AbortError');
      },
    }),
    /cancelled/,
  );
});
test('network and non-JSON errors produce actionable messages', async () => {
  await assert.rejects(
    requestRefinement(samples.business, {
      fetchImpl: async () => {
        throw new Error('Offline');
      },
    }),
    /unchanged/,
  );
  await assert.rejects(
    requestRefinement(samples.business, { fetchImpl: async () => new Response('<html>') }),
    /unreadable/,
  );
});
test('invalid reports and quota errors do not get treated as successful prompts', async () => {
  await assert.rejects(
    requestRefinement(samples.business, { fetchImpl: async () => new Response('{}') }),
    /invalid/,
  );
  await assert.rejects(
    requestRefinement(samples.business, {
      fetchImpl: async () =>
        new Response(JSON.stringify({ error: 'Too many requests.' }), { status: 429 }),
    }),
    /wait/,
  );
});
