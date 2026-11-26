import { normalize } from './engine.js';

export const HISTORY_KEY = 'promptpilot.history.v1';
export const HISTORY_LIMIT = 20;

/** Browser storage is untrusted: validate entries before restoring or rendering. */
export function parseHistory(serialized) {
  let items;
  try {
    items = JSON.parse(serialized || '[]');
  } catch {
    return [];
  }
  if (!Array.isArray(items)) return [];
  return items.filter(isSavedReport).slice(0, HISTORY_LIMIT);
}

export function isSavedReport(report) {
  try {
    normalize(report?.input);
    return (
      report.version === 1 &&
      ['local-rules', 'gemini'].includes(report.mode) &&
      typeof report.prompt === 'string' &&
      report.prompt.length > 0 &&
      report.prompt.length <= 30_000 &&
      Number.isFinite(report.score) &&
      report.score >= 0 &&
      report.score <= 100 &&
      typeof report.createdAt === 'string' &&
      Number.isFinite(Date.parse(report.createdAt))
    );
  } catch {
    return false;
  }
}

export function appendHistory(history, report) {
  if (!isSavedReport(report)) throw new Error('The prompt report is invalid.');
  // Rebuilding the identical prompt should not bury other useful work.
  return [report, ...history.filter((item) => item.prompt !== report.prompt)].slice(
    0,
    HISTORY_LIMIT,
  );
}
