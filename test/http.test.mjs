import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRateLimiter } from '../lib/http.mjs';

test('rate limiting isolates clients and resets at the window boundary', () => {
  let time = 100;
  const consume = createRateLimiter({ limit: 2, windowMs: 50, now: () => time });
  assert.equal(consume('one'), true);
  assert.equal(consume('one'), true);
  assert.equal(consume('one'), false);
  assert.equal(consume('two'), true);
  time = 150;
  assert.equal(consume('one'), true);
});
test('rate limiter bounds memory without evicting active limits', () => {
  let time = 0;
  const consume = createRateLimiter({ capacity: 1, windowMs: 5, now: () => time });
  assert.equal(consume('one'), true);
  assert.equal(consume('two'), false);
  time = 5;
  assert.equal(consume('two'), true);
});
