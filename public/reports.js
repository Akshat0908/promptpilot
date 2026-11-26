import { analyze, normalize } from './engine.js';

export const MAX_IMPORT_BYTES = 250_000;
export const EVALUATION_STATUSES = Object.freeze(['not-run', 'pass', 'fail']);
const MODES = ['local-rules', 'gemini', 'edited'];

export function normalizeEvaluations(value = {}) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Evaluation notes must be an object.');
  }
  const result = {};
  for (const [name, entry] of Object.entries(value)) {
    if (
      ![
        'Happy path',
        'Missing context',
        'Conflicting requirements',
        'Untrusted source',
        'Uncertainty',
      ].includes(name)
    )
      continue;
    if (
      !entry ||
      !EVALUATION_STATUSES.includes(entry.status) ||
      typeof entry.notes !== 'string' ||
      entry.notes.length > 2000
    ) {
      throw new Error('An evaluation entry is invalid. Notes must be under 2,000 characters.');
    }
    result[name] = { status: entry.status, notes: entry.notes };
  }
  return result;
}

/** Rebuild derived checks; imported scores, markup and test definitions are never trusted. */
export function normalizeReport(value) {
  if (!value || value.version !== 1 || !MODES.includes(value.mode))
    throw new Error('Unsupported prompt report.');
  normalize(value.input);
  if (typeof value.prompt !== 'string' || !value.prompt.trim() || value.prompt.length > 30_000)
    throw new Error('The saved prompt must contain between 1 and 30,000 characters.');
  if (!Number.isFinite(value.score) || value.score < 0 || value.score > 100)
    throw new Error('The prompt report has an invalid score.');
  if (typeof value.createdAt !== 'string' || !Number.isFinite(Date.parse(value.createdAt)))
    throw new Error('The prompt report has an invalid date.');
  const report = analyze(value.input);
  return {
    ...report,
    mode: value.mode,
    prompt: value.prompt,
    createdAt: new Date(value.createdAt).toISOString(),
    evaluations: normalizeEvaluations(value.evaluations),
  };
}

export function importReport(text) {
  if (typeof text !== 'string' || new TextEncoder().encode(text).byteLength > MAX_IMPORT_BYTES)
    throw new Error('Choose a PromptPilot JSON file smaller than 250 KB.');
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('This file is not valid JSON. Choose a PromptPilot export.');
  }
  return normalizeReport(parsed);
}

export function editPrompt(report, prompt) {
  return normalizeReport({ ...report, prompt, mode: 'edited', evaluations: {} });
}

export function recordEvaluation(report, name, status, notes) {
  if (!report.tests.some((test) => test.name === name)) throw new Error('Unknown evaluation case.');
  return normalizeReport({
    ...report,
    evaluations: { ...report.evaluations, [name]: { status, notes } },
  });
}

export function evaluationSummary(report) {
  const entries = report.tests.map((test) => report.evaluations?.[test.name]?.status || 'not-run');
  return {
    pass: entries.filter((value) => value === 'pass').length,
    fail: entries.filter((value) => value === 'fail').length,
    total: entries.length,
  };
}
