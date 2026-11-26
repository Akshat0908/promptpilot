import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze, samples } from '../public/engine.js';
import { parseHistory, appendHistory, isSavedReport, HISTORY_LIMIT } from '../public/history.js';

test('history tolerates corrupt browser storage', () => {
  for (const value of ['', '{', 'null', '{}', '[null,{},42]'])
    assert.deepEqual(parseHistory(value), []);
});
test('history preserves the actual AI-authored prompt', () => {
  const report = {
    ...analyze(samples.business),
    mode: 'gemini',
    prompt: 'An actual provider response.',
  };
  assert.equal(parseHistory(JSON.stringify([report]))[0].prompt, report.prompt);
});
test('history rejects malformed or oversized saved reports', () => {
  const valid = analyze(samples.business);
  for (const patch of [
    { score: 101 },
    { score: -1 },
    { mode: 'unknown' },
    { createdAt: 'invalid' },
    { prompt: '' },
    { prompt: 'x'.repeat(30001) },
  ]) {
    assert.equal(isSavedReport({ ...valid, ...patch }), false);
  }
});
test('history deduplicates prompts and bounds stored entries', () => {
  const report = analyze(samples.business);
  assert.equal(appendHistory([report], report).length, 1);
  const many = Array.from({ length: 30 }, (_, i) => ({ ...report, prompt: `Prompt ${i}` }));
  assert.equal(appendHistory(many, report).length, HISTORY_LIMIT);
  assert.equal(parseHistory(JSON.stringify(many)).length, HISTORY_LIMIT);
});
