import { evaluationSummary } from './reports.js';
export const element = (id) => document.getElementById(id);
export function textNode(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}
export function selectView(id) {
  document.querySelectorAll('[data-view]').forEach((button) => {
    const selected = button.dataset.view === id;
    button.setAttribute('aria-selected', String(selected));
    button.tabIndex = selected ? 0 : -1;
    element(button.dataset.view).hidden = !selected;
  });
}
export function renderReport(report, onEvaluation) {
  element('empty').hidden = true;
  element('result').hidden = false;
  element('score').textContent = report.score;
  element('score-title').textContent =
    report.score >= 83
      ? 'Ready to put to the test'
      : report.score >= 50
        ? 'A strong start'
        : 'Room to add clarity';
  element('prompt-text').textContent = report.prompt;
  element('mode').textContent = {
    gemini: 'Gemini refined',
    edited: 'Edited by you',
    'local-rules': 'Local rules',
  }[report.mode];
  element('checks').replaceChildren(
    ...report.checks.map((check) => {
      const row = textNode('div', '', 'check-row');
      row.append(
        textNode('strong', `${check.pass ? '✓' : '○'} ${check.name}`, check.pass ? 'pass' : 'fail'),
        textNode('p', check.pass ? 'Included in your brief.' : check.tip),
      );
      return row;
    }),
  );
  element('warnings').replaceChildren(
    ...report.warnings.map((warning) => textNode('p', warning, 'warning')),
  );
  element('tests').replaceChildren(
    ...report.tests.map((test, index) => {
      const row = textNode('section', '', 'test-case');
      const title = textNode('h3', test.name);
      const status = document.createElement('select');
      status.id = `evaluation-${index}`;
      status.setAttribute('aria-label', `${test.name}: observed result`);
      for (const [value, label] of [
        ['not-run', 'Not run'],
        ['pass', 'Pass (observed)'],
        ['fail', 'Fail (observed)'],
      ]) {
        const option = textNode('option', label);
        option.value = value;
        status.append(option);
      }
      status.value = report.evaluations?.[test.name]?.status || 'not-run';
      const notes = document.createElement('textarea');
      notes.id = `evaluation-notes-${index}`;
      notes.maxLength = 2000;
      notes.rows = 2;
      notes.setAttribute('aria-label', `${test.name}: observations`);
      notes.placeholder = 'Paste a response excerpt or record what you observed…';
      notes.value = report.evaluations?.[test.name]?.notes || '';
      const save = textNode('button', 'Save observation', 'button ghost');
      save.type = 'button';
      save.addEventListener('click', () => onEvaluation(test.name, status.value, notes.value));
      row.append(
        title,
        textNode('p', `Input: ${test.input}`),
        textNode('p', `Expected: ${test.expected}`),
        status,
        notes,
        save,
      );
      return row;
    }),
  );
  renderEvaluationSummary(report);
}
export function renderEvaluationSummary(report) {
  const summary = evaluationSummary(report);
  element('evaluation-summary').textContent =
    `${summary.pass} passed · ${summary.fail} failed · ${summary.total - summary.pass - summary.fail} not run — recorded by you`;
}
export function downloadReport(report) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = 'promptpilot-prompt.json';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
