import { analyze, samples } from './engine.js';
import { parseHistory, appendHistory, isSavedReport, HISTORY_KEY } from './history.js';
const $ = (id) => document.getElementById(id);
const fields = ['brief', 'audience', 'format', 'constraints'];
let tone = 'Professional',
  current = null,
  busy = false;
const storageKey = HISTORY_KEY;
function loadHistory() {
  try {
    return parseHistory(localStorage.getItem(storageKey));
  } catch {
    return [];
  }
}
let history = loadHistory();
function showFormError(error) {
  $('form-error').textContent =
    error instanceof Error ? error.message : 'The prompt could not be built.';
  $('brief').setAttribute('aria-invalid', 'true');
  $('brief').focus();
}
function setBusy(value) {
  busy = value;
  $('result').setAttribute('aria-busy', String(value));
  document
    .querySelectorAll(
      '#prompt-form input, #prompt-form textarea, #prompt-form select, #prompt-form button, [data-sample], #reset, #history-nav, #ai',
    )
    .forEach((control) => (control.disabled = value));
  $('ai').textContent = value ? 'Refining…' : 'Refine with AI';
}
function toast(message) {
  $('toast').textContent = message;
  $('toast').style.display = 'block';
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => ($('toast').style.display = 'none'), 3500);
}
function updateCount() {
  $('history-count').textContent = String(history.length);
}
function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(history));
  } catch {
    toast('Browser storage is unavailable. Export JSON to keep your prompt.');
  }
  updateCount();
}
function node(tag, text, cls) {
  const element = document.createElement(tag);
  element.textContent = text;
  if (cls) element.className = cls;
  return element;
}
function setTone(value) {
  tone = value;
  document.querySelectorAll('[data-tone]').forEach((b) => {
    const selected = b.dataset.tone === tone;
    b.classList.toggle('selected', selected);
    b.setAttribute('aria-pressed', String(selected));
  });
}
function read() {
  return { ...Object.fromEntries(fields.map((k) => [k, $(k).value])), tone };
}
function fill(input) {
  fields.forEach((k) => ($(k).value = input[k] || ''));
  setTone(input.tone || 'Professional');
  count();
}
function count() {
  $('char-count').textContent = `${$('brief').value.length.toLocaleString()} / 6,000`;
}
function view(id) {
  document.querySelectorAll('[data-view]').forEach((b) => {
    const selected = b.dataset.view === id;
    b.setAttribute('aria-selected', String(selected));
    b.tabIndex = selected ? 0 : -1;
  });
  ['prompt-view', 'checks-view', 'tests-view'].forEach((k) => ($(k).hidden = k !== id));
}
function render(result) {
  current = result;
  $('empty').hidden = true;
  $('result').hidden = false;
  $('score').textContent = result.score;
  $('score-title').textContent =
    result.score >= 83
      ? 'Ready to put to the test'
      : result.score >= 50
        ? 'A strong start'
        : 'Room to add clarity';
  $('prompt-text').textContent = result.prompt;
  $('mode').textContent = result.mode === 'gemini' ? 'Gemini refined' : 'Local rules';
  $('checks').replaceChildren(
    ...result.checks.map((c) => {
      const row = node('div', '', 'check-row');
      row.append(
        node('strong', `${c.pass ? '✓' : '○'} ${c.name}`, c.pass ? 'pass' : 'fail'),
        node('p', c.pass ? 'Included in your brief.' : c.tip),
      );
      return row;
    }),
  );
  $('tests').replaceChildren(
    ...result.tests.map((t) => {
      const item = node('div', '', 'test-case');
      item.append(
        node('strong', t.name),
        node('p', `Input: ${t.input}`),
        node('p', `Expected: ${t.expected}`),
      );
      return item;
    }),
  );
  $('warnings').replaceChildren(...result.warnings.map((w) => node('p', w, 'warning')));
  view('prompt-view');
}
function build() {
  const result = analyze(read());
  render(result);
  history = appendHistory(history, result);
  save();
  $('form-error').textContent = '';
  $('brief').removeAttribute('aria-invalid');
  return result;
}
$('prompt-form').addEventListener('submit', (e) => {
  e.preventDefault();
  if (busy) return;
  try {
    build();
    toast('Your structured prompt is ready.');
  } catch (error) {
    showFormError(error);
  }
});
$('brief').addEventListener('input', () => {
  count();
  $('brief').removeAttribute('aria-invalid');
  $('form-error').textContent = '';
});
document
  .querySelectorAll('[data-tone]')
  .forEach((b) => b.addEventListener('click', () => setTone(b.dataset.tone)));
document.querySelectorAll('[data-sample]').forEach((b) =>
  b.addEventListener('click', () => {
    if (busy) return;
    fill(samples[b.dataset.sample]);
    build();
    toast('Sample loaded. Make it your own.');
  }),
);
const tabs = [...document.querySelectorAll('[data-view]')];
tabs.forEach((b, i) => {
  b.addEventListener('click', () => view(b.dataset.view));
  b.addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const next =
      e.key === 'Home'
        ? 0
        : e.key === 'End'
          ? tabs.length - 1
          : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    tabs[next].focus();
    view(tabs[next].dataset.view);
  });
});
$('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(current.prompt);
    toast('Prompt copied.');
  } catch {
    toast('Clipboard unavailable. Select the prompt text and copy manually.');
  }
});
$('export').addEventListener('click', () => {
  if (!current) return;
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(current, null, 2)], { type: 'application/json' }),
  );
  const a = node('a', '');
  a.href = url;
  a.download = 'promptpilot-prompt.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('Prompt and test cases exported.');
});
$('reset').addEventListener('click', () => {
  if (busy) return;
  $('prompt-form').reset();
  setTone('Professional');
  current = null;
  $('empty').hidden = false;
  $('result').hidden = true;
  $('form-error').textContent = '';
  count();
  $('brief').focus();
});
function showHistory() {
  const list = $('history-list');
  list.replaceChildren();
  if (!history.length)
    list.append(node('p', 'No saved prompts yet. Build your first prompt to get started.'));
  history.forEach((h) => {
    const b = node('button', h.input.brief.slice(0, 130), 'history-item');
    b.append(node('small', `${h.score ?? '—'}/100 · ${new Date(h.createdAt).toLocaleString()}`));
    b.addEventListener('click', () => {
      try {
        fill(h.input);
        render({ ...analyze(h.input), prompt: h.prompt, mode: h.mode, createdAt: h.createdAt });
        $('history-dialog').close();
        toast('Saved prompt restored.');
      } catch {
        toast('This saved prompt could not be restored.');
      }
    });
    list.append(b);
  });
  $('history-dialog').showModal();
}
$('history-nav').addEventListener('click', showHistory);
$('guide-nav').addEventListener('click', () => $('guide-dialog').showModal());
document
  .querySelectorAll('dialog .close')
  .forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));
$('clear-history').addEventListener('click', () => {
  history = [];
  save();
  $('history-list').replaceChildren(node('p', 'History cleared.'));
  toast('Saved history cleared.');
});
$('ai').addEventListener('click', async () => {
  if (!current || busy) return;
  const input = read();
  try {
    analyze(input);
  } catch (error) {
    showFormError(error);
    return;
  }
  if (
    !window.confirm(
      'Send the current brief, audience, format, tone, and constraints to Google Gemini for refinement? Saved history is not sent.',
    )
  )
    return;
  setBusy(true);
  try {
    const response = await fetch('/api/refine', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(25000),
    });
    const data = await response.json();
    if (!response.ok)
      throw new Error(typeof data.error === 'string' ? data.error : 'AI refinement failed.');
    if (!isSavedReport(data))
      throw new Error(
        'The server returned an invalid prompt report. Your local prompt is still available.',
      );
    render({
      ...analyze(data.input),
      prompt: data.prompt,
      mode: data.mode,
      createdAt: data.createdAt,
    });
    history = appendHistory(history, data);
    save();
    toast('Gemini refinement is ready.');
  } catch (error) {
    toast(
      error.name === 'TimeoutError'
        ? 'AI request timed out. Your local prompt is still available.'
        : error instanceof Error
          ? error.message
          : 'AI refinement failed. Your local prompt is still available.',
    );
  } finally {
    setBusy(false);
  }
});
async function checkAI() {
  try {
    const response = await fetch('/api/config');
    if (!response.ok) throw new Error();
    const config = await response.json();
    if (!config.aiEnabled) throw new Error();
    $('ai').disabled = false;
    $('ai').title = 'Send your brief to Gemini';
    $('ai-note').textContent =
      `Optional AI refinement via ${config.model}. You will be asked before your brief is sent.`;
  } catch {
    $('ai').disabled = true;
    $('ai').title = 'Requires a server with GEMINI_API_KEY configured';
    $('ai-note').textContent =
      'Local mode is ready. Optional AI refinement requires GEMINI_API_KEY on the Node server.';
  }
}
view('prompt-view');
updateCount();
checkAI();
