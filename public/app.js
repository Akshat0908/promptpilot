import { analyze, samples } from './engine.js';
import {
  normalizeReport,
  importReport,
  editPrompt,
  recordEvaluation,
  MAX_IMPORT_BYTES,
} from './reports.js';
import { createWorkspaceStore, DRAFT_KEY } from './storage.js';
import { HISTORY_KEY } from './history.js';
import { requestRefinement } from './api.js';
import {
  element as $,
  textNode,
  selectView,
  renderReport,
  renderEvaluationSummary,
  downloadReport,
} from './views.js';

const FIELD_NAMES = ['brief', 'audience', 'format', 'constraints'];
let browserStorage;
try {
  browserStorage = window.localStorage;
} catch {
  /* Private browsers may deny storage. */
}
const workspace = createWorkspaceStore(browserStorage);
const state = {
  tone: 'Professional',
  current: null,
  aiEnabled: false,
  busy: false,
  controller: null,
};
let draftTimer, toastTimer;

function notify(message) {
  $('toast').textContent = message;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    $('toast').hidden = true;
  }, 5000);
}
function input() {
  return {
    ...Object.fromEntries(FIELD_NAMES.map((name) => [name, $(name).value])),
    tone: state.tone,
  };
}
function signature(value) {
  return JSON.stringify(
    Object.fromEntries(
      ['brief', 'audience', 'format', 'constraints', 'tone'].map((key) => [
        key,
        (value[key] || '').trim(),
      ]),
    ),
  );
}
function isStale() {
  return Boolean(state.current && signature(input()) !== signature(state.current.input));
}
function updateControls() {
  const stale = isStale();
  $('stale-notice').hidden = !stale;
  document.querySelectorAll('[data-requires-current]').forEach((button) => {
    button.disabled = !state.current || stale || state.busy;
  });
  $('ai').title = state.aiEnabled
    ? 'Send this brief to Gemini after confirmation'
    : 'AI refinement is not configured on this deployment';
  $('ai').disabled = !state.aiEnabled || !state.current || stale || state.busy;
  $('cancel-ai').hidden = !state.busy;
  $('result').setAttribute('aria-busy', String(state.busy));
  $('ai').textContent = state.busy ? 'Refining…' : 'Refine with AI';
  document
    .querySelectorAll(
      '#prompt-form input, #prompt-form textarea, #prompt-form select, #prompt-form button, [data-sample], #reset, #history-nav, #import-trigger',
    )
    .forEach((control) => {
      control.disabled = state.busy;
    });
}
function updateDraftStatus() {
  $('draft-status').textContent = workspace.isPersistent()
    ? 'Draft saved on this device'
    : 'Storage unavailable · export to keep your work';
}
function persistDraft() {
  clearTimeout(draftTimer);
  workspace.saveDraft(input());
  updateDraftStatus();
}
function draftChanged() {
  $('char-count').textContent = `${$('brief').value.length.toLocaleString()} / 6,000`;
  $('brief').removeAttribute('aria-invalid');
  $('form-error').textContent = '';
  updateControls();
  clearTimeout(draftTimer);
  draftTimer = setTimeout(persistDraft, 300);
}
function setTone(tone) {
  state.tone = ['Professional', 'Friendly', 'Direct', 'Creative'].includes(tone)
    ? tone
    : 'Professional';
  document.querySelectorAll('[data-tone]').forEach((button) => {
    const selected = button.dataset.tone === state.tone;
    button.classList.toggle('selected', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
}
function fill(value) {
  // Imported formats may be valid even when not included in the preset menu.
  $('format').querySelector('[data-custom]')?.remove();
  if (value.format && ![...$('format').options].some((option) => option.value === value.format)) {
    const option = textNode('option', value.format);
    option.value = value.format;
    option.dataset.custom = 'true';
    $('format').append(option);
  }
  FIELD_NAMES.forEach((name) => {
    $(name).value = value[name] || '';
  });
  setTone(value.tone);
  draftChanged();
}
function showError(error, target = 'form-error') {
  $(target).textContent =
    error instanceof Error ? error.message : 'This action could not be completed.';
  if (target === 'form-error') {
    $('brief').setAttribute('aria-invalid', 'true');
    $('brief').focus();
  } else $(target).focus();
}
function refreshHistoryCount() {
  $('history-count').textContent = workspace.history().length;
}
function saveCurrent() {
  workspace.saveReport(state.current);
  refreshHistoryCount();
  if (!workspace.isPersistent()) notify('Storage is unavailable. Export JSON to keep this prompt.');
}
function observe(name, status, notes) {
  if (!state.current || isStale() || state.busy) {
    notify('Build your updated draft before recording results.');
    return;
  }
  try {
    state.current = recordEvaluation(state.current, name, status, notes);
    renderEvaluationSummary(state.current);
    saveCurrent();
    notify('Observation saved. This is your assessment, not an automated model grade.');
  } catch (error) {
    notify(error.message);
  }
}
function display(report, { save = true } = {}) {
  state.current = normalizeReport(report);
  renderReport(state.current, observe);
  selectView('prompt-view');
  updateControls();
  if (save) saveCurrent();
}
function build() {
  display(analyze(input()));
  persistDraft();
  $('form-error').textContent = '';
  $('brief').removeAttribute('aria-invalid');
  notify('Your structured prompt is ready.');
}

async function confirmAction(title, message, label) {
  const dialog = $('decision-dialog');
  $('decision-title').textContent = title;
  $('decision-message').textContent = message;
  $('decision-accept').textContent = label;
  dialog.returnValue = 'cancel';
  return new Promise((resolve) => {
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'confirm'), {
      once: true,
    });
    dialog.showModal();
  });
}
function showHistory() {
  const list = $('history-list');
  list.replaceChildren();
  const history = workspace.history();
  if (!history.length)
    list.append(
      textNode('p', 'No saved prompts yet. Build a prompt or import an export to get started.'),
    );
  history.forEach((report) => {
    const button = textNode('button', report.input.brief.slice(0, 130), 'history-item');
    button.append(
      textNode(
        'small',
        `${report.score}/100 structure · ${new Date(report.createdAt).toLocaleString()}`,
      ),
    );
    button.addEventListener('click', () => {
      fill(report.input);
      display(report, { save: false });
      persistDraft();
      $('history-dialog').close();
      notify('Saved prompt restored.');
    });
    list.append(button);
  });
  $('history-dialog').showModal();
}

$('prompt-form').addEventListener('submit', (event) => {
  event.preventDefault();
  if (state.busy) return;
  try {
    build();
  } catch (error) {
    showError(error);
  }
});
$('prompt-form').addEventListener('input', draftChanged);
$('prompt-form').addEventListener('change', draftChanged);
document.querySelectorAll('[data-tone]').forEach((button) =>
  button.addEventListener('click', () => {
    setTone(button.dataset.tone);
    draftChanged();
  }),
);
document.querySelectorAll('[data-sample]').forEach((button) =>
  button.addEventListener('click', () => {
    if (state.busy) return;
    try {
      fill(samples[button.dataset.sample]);
      build();
    } catch (error) {
      showError(error);
    }
  }),
);
const tabs = [...document.querySelectorAll('[data-view]')];
tabs.forEach((button, index) => {
  button.addEventListener('click', () => selectView(button.dataset.view));
  button.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? tabs.length - 1
          : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    tabs[next].focus();
    selectView(tabs[next].dataset.view);
  });
});
$('copy').addEventListener('click', async () => {
  if (!state.current || isStale()) return;
  try {
    await navigator.clipboard.writeText(state.current.prompt);
    notify('Prompt copied.');
  } catch {
    $('prompt-text').focus();
    notify('Clipboard unavailable. Select the prompt text and copy it manually.');
  }
});
$('export').addEventListener('click', () => {
  if (!state.current || isStale()) return;
  downloadReport(state.current);
  notify('Prompt and evaluation notes exported.');
});
$('edit-prompt').addEventListener('click', () => {
  $('edited-prompt').value = state.current.prompt;
  $('edit-error').textContent = '';
  $('edit-dialog').showModal();
});
$('edit-form').addEventListener('submit', (event) => {
  event.preventDefault();
  try {
    display(editPrompt(state.current, $('edited-prompt').value));
    $('edit-dialog').close();
    notify('Prompt updated. Previous evaluation observations were cleared for this revision.');
  } catch (error) {
    showError(error, 'edit-error');
  }
});
$('import-trigger').addEventListener('click', () => $('import-file').click());
$('import-file').addEventListener('change', async () => {
  const file = $('import-file').files?.[0];
  $('import-file').value = '';
  if (!file) return;
  try {
    if (file.size > MAX_IMPORT_BYTES)
      throw new Error('Choose a PromptPilot JSON file smaller than 250 KB.');
    const report = importReport(await file.text());
    if ($('brief').value.trim() && signature(input()) !== signature(report.input)) {
      if (
        !(await confirmAction(
          'Open this prompt?',
          'The imported prompt will replace your current draft. Saved history stays available.',
          'Open prompt',
        ))
      )
        return;
    }
    fill(report.input);
    display(report);
    persistDraft();
    notify('Prompt imported. Scores and test definitions were recalculated from the brief.');
  } catch (error) {
    notify(error.message);
  }
});
$('reset').addEventListener('click', async () => {
  if (state.busy) return;
  if (
    $('brief').value.trim() &&
    (!state.current || isStale()) &&
    !(await confirmAction(
      'Start a new draft?',
      'Your current draft has not been built or saved in history. Starting a new draft clears it.',
      'Start new',
    ))
  )
    return;
  clearTimeout(draftTimer);
  workspace.clearDraft();
  $('prompt-form').reset();
  setTone('Professional');
  state.current = null;
  $('empty').hidden = false;
  $('result').hidden = true;
  $('mode').textContent = 'Local rules';
  $('form-error').textContent = '';
  $('brief').removeAttribute('aria-invalid');
  $('char-count').textContent = '0 / 6,000';
  $('draft-status').textContent = 'New draft · stays on this device';
  updateControls();
  $('brief').focus();
});
$('history-nav').addEventListener('click', showHistory);
$('guide-nav').addEventListener('click', () => $('guide-dialog').showModal());
document
  .querySelectorAll('dialog .close')
  .forEach((button) => button.addEventListener('click', () => button.closest('dialog').close()));
$('clear-history').addEventListener('click', async () => {
  $('history-dialog').close();
  if (
    !(await confirmAction(
      'Clear saved history?',
      'This removes saved prompts from this browser. Export anything you need first. Your current draft stays open.',
      'Clear history',
    ))
  )
    return;
  workspace.clearHistory();
  refreshHistoryCount();
  notify(
    workspace.isPersistent()
      ? 'Saved history cleared.'
      : 'Storage is unavailable. Clear site data in your browser to remove persisted entries.',
  );
});
$('ai').addEventListener('click', async () => {
  if (!state.current || isStale() || state.busy) return;
  if (
    !(await confirmAction(
      'Refine with Gemini?',
      'Your current brief, audience, format, tone, and constraints will be sent through the server to Google Gemini. Saved history and evaluation notes are not sent. Remove sensitive information first.',
      'Send for refinement',
    ))
  )
    return;
  state.busy = true;
  state.controller = new AbortController();
  updateControls();
  try {
    const report = await requestRefinement(input(), { signal: state.controller.signal });
    display(report);
    notify('Gemini refinement is ready.');
  } catch (error) {
    notify(error.message);
  } finally {
    state.busy = false;
    state.controller = null;
    updateControls();
  }
});
$('cancel-ai').addEventListener('click', () => state.controller?.abort());
window.addEventListener('pagehide', () => {
  clearTimeout(draftTimer);
  workspace.saveDraft(input());
  state.controller?.abort();
});
window.addEventListener('storage', (event) => {
  if (event.key === HISTORY_KEY) refreshHistoryCount();
  if (event.key === DRAFT_KEY)
    notify('Another tab updated the saved draft. Your open draft is unchanged.');
});
async function configureAI() {
  // Static builds declare local mode; they never probe a nonexistent API route.
  if (document.querySelector('meta[name="promptpilot-mode"]')?.content === 'static') {
    $('ai-note').textContent =
      'Local mode · works without an API key. AI refinement is available on a configured server deployment.';
    return;
  }
  try {
    const response = await fetch('/api/config', { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error();
    const config = await response.json();
    state.aiEnabled = config.aiEnabled === true;
    $('ai-note').textContent = state.aiEnabled
      ? `Optional Gemini refinement via ${String(config.model).slice(0, 100)}. You choose before any brief is sent.`
      : 'Local mode · optional Gemini refinement is not configured on this server.';
  } catch {
    $('ai-note').textContent =
      'AI connection unavailable. All local workbench features remain ready.';
  }
  updateControls();
}
const draft = workspace.draft();
if (draft) {
  fill(draft);
  $('draft-status').textContent = 'Recovered your last draft on this device';
}
selectView('prompt-view');
refreshHistoryCount();
updateControls();
configureAI();
