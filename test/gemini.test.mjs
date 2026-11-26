import { test } from 'node:test';
import assert from 'node:assert/strict';
import { refineWithGemini } from '../lib/gemini.mjs';
import { samples } from '../public/engine.js';

function provider(body, status = 200) {
  return async () => new Response(JSON.stringify(body), { status });
}
const options = { apiKey: 'test-key-not-a-secret', model: 'test-model' };
test('provider receives only current fields with server-side credentials', async () => {
  let captured;
  const prompt = await refineWithGemini(samples.business, {
    ...options,
    fetchImpl: async (url, init) => {
      captured = { url, init };
      return new Response(
        JSON.stringify({
          candidates: [
            {
              finishReason: 'STOP',
              content: {
                parts: [{ text: 'Internal thought', thought: true }, { text: 'Improved prompt' }],
              },
            },
          ],
        }),
      );
    },
  });
  assert.equal(prompt, 'Improved prompt');
  assert.equal(captured.init.headers['x-goog-api-key'], options.apiKey);
  assert.equal(captured.url.includes(options.apiKey), false);
  const body = JSON.parse(captured.init.body);
  assert.deepEqual(JSON.parse(body.contents[0].parts[0].text), samples.business);
});
test('provider outages map to an actionable gateway timeout', async () => {
  await assert.rejects(
    refineWithGemini(samples.business, {
      ...options,
      fetchImpl: async () => {
        throw new Error('network');
      },
    }),
    { status: 504 },
  );
});
test('provider errors never forward sensitive upstream response bodies', async () => {
  await assert.rejects(
    refineWithGemini(samples.business, {
      ...options,
      fetchImpl: provider({ error: options.apiKey }, 403),
    }),
    (error) => error.status === 502 && !error.message.includes(options.apiKey),
  );
});
test('invalid JSON is a provider error rather than an internal crash', async () => {
  await assert.rejects(
    refineWithGemini(samples.business, {
      ...options,
      fetchImpl: async () => new Response('<invalid>'),
    }),
    { status: 502 },
  );
});
for (const [name, candidate] of Object.entries({
  empty: {},
  wrongShape: { content: { parts: {} } },
  blocked: { finishReason: 'SAFETY' },
  truncated: { finishReason: 'MAX_TOKENS', content: { parts: [{ text: 'Partial' }] } },
  missingText: { content: { parts: [{ text: 42 }] } },
})) {
  test(`rejects ${name} provider output`, async () => {
    await assert.rejects(
      refineWithGemini(samples.business, {
        ...options,
        fetchImpl: provider({ candidates: [candidate] }),
      }),
      { status: 502 },
    );
  });
}

test('null provider parts are ignored without an internal error', async () => {
  const prompt = await refineWithGemini(samples.business, {
    ...options,
    fetchImpl: provider({ candidates: [{ content: { parts: [null, { text: 'Good prompt' }] } }] }),
  });
  assert.equal(prompt, 'Good prompt');
});
test('upstream response size is bounded before JSON is parsed', async () => {
  await assert.rejects(
    refineWithGemini(samples.business, {
      ...options,
      fetchImpl: async () => new Response('x'.repeat(256001)),
    }),
    { status: 502 },
  );
});
test('client cancellation is forwarded to the provider transport', async () => {
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    refineWithGemini(samples.business, {
      ...options,
      signal: controller.signal,
      fetchImpl: async (_url, init) => {
        assert.equal(init.signal.aborted, true);
        throw new Error('Aborted');
      },
    }),
    { status: 504 },
  );
});
