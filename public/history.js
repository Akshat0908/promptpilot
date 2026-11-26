import { normalizeReport } from './reports.js';
export const HISTORY_KEY = 'promptpilot.history.v1';
export const HISTORY_LIMIT = 20;
const MAX_STORAGE_LENGTH = 2_000_000;

/** Invalid records are skipped individually, so one corrupt entry cannot erase the rest. */
export function parseHistory(serialized) {
  if (typeof serialized !== 'string' || serialized.length > MAX_STORAGE_LENGTH) return [];
  let items;
  try {
    items = JSON.parse(serialized);
  } catch {
    return [];
  }
  if (!Array.isArray(items)) return [];
  const valid = [];
  for (const item of items) {
    try {
      valid.push(normalizeReport(item));
    } catch {
      /* Ignore an invalid storage entry. */
    }
    if (valid.length === HISTORY_LIMIT) break;
  }
  return valid;
}
export function isSavedReport(report) {
  try {
    normalizeReport(report);
    return true;
  } catch {
    return false;
  }
}
export function appendHistory(history, report) {
  const clean = normalizeReport(report);
  return [clean, ...history.filter((item) => item.prompt !== clean.prompt)].slice(0, HISTORY_LIMIT);
}
