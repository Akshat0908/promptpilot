import { appendHistory, parseHistory, HISTORY_KEY } from './history.js';
export const DRAFT_KEY = 'promptpilot.draft.v1';
const KEYS = ['brief', 'audience', 'format', 'tone', 'constraints'];
export function normalizeDraft(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Invalid draft.');
  return Object.fromEntries(
    KEYS.map((key) => {
      const text = value[key] ?? (key === 'tone' ? 'Professional' : '');
      if (key === 'tone' && !['Professional', 'Friendly', 'Direct', 'Creative'].includes(text))
        throw new Error('Invalid draft tone.');
      if (typeof text !== 'string' || text.length > (key === 'brief' ? 6000 : 2000))
        throw new Error('Invalid draft field.');
      return [key, text];
    }),
  );
}

/** A small persistence boundary with an explicit in-memory fallback and injectable storage. */
export function createWorkspaceStore(storage) {
  let memoryHistory = [],
    memoryDraft = null,
    persistent = Boolean(storage);
  function read(key) {
    if (!persistent) return null;
    try {
      return storage?.getItem(key) ?? null;
    } catch {
      persistent = false;
      return null;
    }
  }
  function write(key, value) {
    try {
      if (!persistent || !storage) {
        persistent = false;
        return;
      }
      if (value === null) storage.removeItem(key);
      else storage.setItem(key, JSON.stringify(value));
    } catch {
      persistent = false;
    }
  }
  function history() {
    const saved = read(HISTORY_KEY);
    return persistent ? parseHistory(saved || '[]') : memoryHistory;
  }
  function draft() {
    const saved = read(DRAFT_KEY);
    if (!saved) return persistent ? null : memoryDraft;
    try {
      return normalizeDraft(JSON.parse(saved));
    } catch {
      return null;
    }
  }
  return {
    history,
    draft,
    isPersistent: () => persistent,
    saveReport(report) {
      memoryHistory = appendHistory(history(), report);
      write(HISTORY_KEY, memoryHistory);
      return memoryHistory;
    },
    saveDraft(value) {
      memoryDraft = normalizeDraft(value);
      write(DRAFT_KEY, memoryDraft);
    },
    clearDraft() {
      memoryDraft = null;
      write(DRAFT_KEY, null);
    },
    clearHistory() {
      memoryHistory = [];
      write(HISTORY_KEY, null);
    },
  };
}
