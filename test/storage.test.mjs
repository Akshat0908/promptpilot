import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorkspaceStore, normalizeDraft, DRAFT_KEY } from '../public/storage.js';
import { HISTORY_KEY } from '../public/history.js';
import { samples, analyze } from '../public/engine.js';
function memoryStorage() {
  const data = new Map();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: (key) => data.delete(key),
  };
}
test('drafts recover across store instances without requiring a completed brief', () => {
  const storage = memoryStorage();
  const first = createWorkspaceStore(storage);
  first.saveDraft({ brief: 'Work in progress', tone: 'Friendly' });
  assert.equal(createWorkspaceStore(storage).draft().brief, 'Work in progress');
  first.clearDraft();
  assert.equal(first.draft(), null);
});
test('unavailable storage keeps current-session history without throwing', () => {
  const store = createWorkspaceStore({
    getItem() {
      throw new Error('Denied');
    },
  });
  store.saveReport(analyze(samples.business));
  assert.equal(store.isPersistent(), false);
  assert.equal(store.history().length, 1);
  store.saveDraft(samples.business);
  assert.deepEqual(store.draft(), samples.business);
});
test('quota failure falls back to memory rather than reloading stale persisted content', () => {
  const storage = memoryStorage();
  const store = createWorkspaceStore(storage);
  store.saveReport(analyze(samples.business));
  storage.setItem = () => {
    throw new Error('Full');
  };
  store.saveReport(analyze(samples.learning));
  assert.equal(store.isPersistent(), false);
  assert.equal(store.history().length, 2);
  store.clearHistory();
  assert.deepEqual(store.history(), []);
});
test('saving a report merges with another tab instead of erasing its entries', () => {
  const storage = memoryStorage();
  const first = createWorkspaceStore(storage);
  const second = createWorkspaceStore(storage);
  first.saveReport(analyze(samples.business));
  second.saveReport(analyze(samples.learning));
  assert.equal(first.history().length, 2);
  first.saveReport(analyze(samples.coding));
  assert.equal(second.history().length, 3);
});
test('clear history does not remove drafts or unrelated app data', () => {
  const storage = memoryStorage();
  const store = createWorkspaceStore(storage);
  storage.setItem('unrelated', 'kept');
  store.saveDraft(samples.business);
  store.saveReport(analyze(samples.business));
  store.clearHistory();
  assert.equal(storage.getItem(HISTORY_KEY), null);
  assert.ok(storage.getItem(DRAFT_KEY));
  assert.equal(storage.getItem('unrelated'), 'kept');
});
test('corrupt drafts and oversized or unexpected fields do not reach the editor', () => {
  const storage = memoryStorage();
  storage.setItem(DRAFT_KEY, '{');
  assert.equal(createWorkspaceStore(storage).draft(), null);
  assert.throws(() => normalizeDraft({ brief: 'x'.repeat(6001) }));
  assert.throws(() => normalizeDraft({ brief: 7 }));
  assert.throws(() => normalizeDraft({ tone: 'invented' }));
});

test('clearing data in one tab is respected by other existing stores', () => {
  const storage = memoryStorage();
  const first = createWorkspaceStore(storage);
  const second = createWorkspaceStore(storage);
  first.saveReport(analyze(samples.business));
  first.saveDraft(samples.business);
  second.clearHistory();
  second.clearDraft();
  assert.deepEqual(first.history(), []);
  assert.equal(first.draft(), null);
});
