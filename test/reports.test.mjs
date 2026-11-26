import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze, samples } from '../public/engine.js';
import {
  importReport,
  normalizeReport,
  editPrompt,
  recordEvaluation,
  evaluationSummary,
  MAX_IMPORT_BYTES,
} from '../public/reports.js';
const report = () => analyze(samples.business);
test('export and import preserve prompt and observations but recompute derived checks', () => {
  const observed = recordEvaluation(
    report(),
    'Happy path',
    'pass',
    'Observed a complete action plan.',
  );
  const reopened = importReport(
    JSON.stringify({ ...observed, score: 0, checks: [{ name: '<script>' }], tests: [] }),
  );
  assert.equal(reopened.score, 100);
  assert.equal(reopened.tests.length, 5);
  assert.equal(reopened.evaluations['Happy path'].notes, 'Observed a complete action plan.');
  assert.deepEqual(evaluationSummary(reopened), { pass: 1, fail: 0, total: 5 });
});
test('editing a prompt creates an honest mode and clears old test observations', () => {
  const observed = recordEvaluation(report(), 'Happy path', 'fail', 'Missing a constraint.');
  const edited = editPrompt(observed, 'A manually improved prompt.');
  assert.equal(edited.mode, 'edited');
  assert.deepEqual(edited.evaluations, {});
  assert.equal(edited.score, observed.score);
  assert.equal(observed.mode, 'local-rules');
});
test('imports reject malformed, unsupported and oversized content', () => {
  for (const value of [
    '{',
    'null',
    '[]',
    JSON.stringify({ ...report(), version: 2 }),
    'x'.repeat(MAX_IMPORT_BYTES + 1),
  ])
    assert.throws(() => importReport(value));
  assert.throws(() => importReport('₹'.repeat(40_000)));
});
test('notes and assessment states are bounded and validated', () => {
  assert.throws(() => recordEvaluation(report(), 'Unknown case', 'pass', ''));
  assert.throws(() => recordEvaluation(report(), 'Happy path', 'automatic', ''));
  assert.throws(() => recordEvaluation(report(), 'Happy path', 'pass', 'x'.repeat(2001)));
});
test('normalization strips unrecognized fields and safely retains text', () => {
  const clean = normalizeReport({
    ...report(),
    apiKey: 'should-not-travel',
    prompt: '<script>Not executable</script>',
    evaluations: { ignored: { arbitrary: 'data' } },
  });
  assert.equal(clean.apiKey, undefined);
  assert.equal(clean.prompt, '<script>Not executable</script>');
  assert.deepEqual(clean.evaluations, {});
});

test('maximum-sized valid exports reopen even with heavily escaped text', () => {
  const input = {
    brief: 'Explain ' + '"'.repeat(5992),
    audience: '"'.repeat(2000),
    format: '"'.repeat(2000),
    constraints: '"'.repeat(2000),
    tone: 'Professional',
  };
  const original = { ...analyze(input), prompt: '\\'.repeat(30000) };
  assert.equal(importReport(JSON.stringify(original)).prompt.length, 30000);
});
