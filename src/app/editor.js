/**
 * Editing values directly on the sheet: filling fields from state, saving what's typed,
 * numeric-only fields, tag/notes fields, keyboard navigation and derived values.
 */
import { $, $$, sheet, placeCaretAtEnd, focusAndSelect } from './dom.js';
import { currentDoc, currentSystem, persist } from './store.js';
import { applyValueColor } from './color-toolbar.js';
import { escapeHtml } from '../sheet/fields.js';

/* ───────────── numeric fields ───────────── */

// Fields with class "num" accept digits, a decimal separator and +/- signs only.
const NOT_NUMERIC = /[^0-9.,+\-−]/;
const isNumeric = (el) => el.classList.contains('num');
const keepNumeric = (text) => text.replace(new RegExp(NOT_NUMERIC.source, 'g'), '');

/* ───────────── filling the sheet ───────────── */

/** Writes the current doc's values into the freshly rendered sheet. */
export function fillSheet() {
  const { values } = currentDoc();
  for (const el of $$('.v', sheet)) {
    let value = values[el.dataset.k] ?? '';
    // e.g. text saved before a field became numeric
    if (isNumeric(el) && NOT_NUMERIC.test(value)) values[el.dataset.k] = value = keepNumeric(value);
    el.textContent = value;
    applyValueColor(el);
  }
  $$('.lf', sheet).forEach(showList);
}

/* ───────────── list fields (tags / notes) ───────────── */

const listItems = (el) =>
  (currentDoc().values[el.dataset.k] ?? '')
    .split(el.dataset.mode === 'tags' ? /[,\n]/ : /\n/)
    .map((s) => s.trim())
    .filter(Boolean);

/** Display mode: pills or bullets. */
function showList(el) {
  el.classList.remove('lf-edit');
  el.removeAttribute('contenteditable');
  el.tabIndex = 0;

  const items = listItems(el);
  if (!items.length) {
    const placeholder = document.createElement('span');
    placeholder.className = 'ph';
    placeholder.textContent = el.dataset.ph;
    el.replaceChildren(placeholder);
    return;
  }
  el.innerHTML =
    el.dataset.mode === 'tags'
      ? items.map((t) => `<span class="pill">${escapeHtml(t)}</span>`).join('')
      : `<ul>${items.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}</ul>`;
}

/** Edit mode: the raw text. */
function editList(el) {
  if (el.classList.contains('lf-edit')) return;
  const raw = currentDoc().values[el.dataset.k] ?? '';
  el.classList.add('lf-edit');
  try {
    el.contentEditable = 'plaintext-only';
  } catch {
    el.contentEditable = 'true';
  }
  el.textContent = el.dataset.mode === 'tags' ? raw.split(/\s*,\s*/).filter(Boolean).join(', ') : raw;
  el.focus();
  placeCaretAtEnd(el);
}

/* ───────────── derived values ───────────── */

/** Recomputes things that depend on several values: bank highlighting and gear ratios. */
export function updateDerived() {
  const highlight = currentSystem().bankDiff && currentDoc().diff;
  sheet.classList.toggle('no-diff', !highlight);

  const rows = new Map();
  for (const td of $$('.td[data-row]', sheet)) rows.set(td.dataset.row, [...(rows.get(td.dataset.row) ?? []), td]);
  for (const cells of rows.values()) {
    const filled = cells.map((td) => td.textContent.trim()).filter(Boolean);
    const differs = highlight && filled.length > 1 && new Set(filled).size > 1;
    cells.forEach((td) => td.classList.toggle('diff', differs));
  }

  const { values } = currentDoc();
  for (const el of $$('[data-ratio]', sheet)) {
    const pinion = parseFloat(values[`${el.dataset.ratio}.a`]);
    const gear = parseFloat(values[`${el.dataset.ratio}.b`]);
    el.textContent = pinion > 0 && gear > 0 ? ` · ${(gear / pinion).toFixed(2)}:1` : '';
  }
}

/** Shrinks the title and signature to fit their box (down to a minimum) before the CSS ellipsis kicks in. */
export function fitText() {
  for (const [el, minRatio] of [
    [$('.ttl h1', sheet), 0.6],
    [$('.sig-v', sheet), 0.45],
  ]) {
    if (!el) continue;
    el.style.fontSize = '';
    const base = parseFloat(getComputedStyle(el).fontSize);
    let size = base;
    // two passes: padding makes the first estimate slightly optimistic
    for (let i = 0; i < 2 && el.scrollWidth > el.clientWidth; i++) {
      size = Math.max(base * minRatio, (size * el.clientWidth) / el.scrollWidth);
      el.style.fontSize = `${size}px`;
    }
  }
}

/* ───────────── events ───────────── */

function onBeforeInput(e) {
  // block non-numeric characters before they're inserted
  if (e.data && e.target.closest?.('.v.num') && NOT_NUMERIC.test(e.data)) e.preventDefault();
}

function onInput(e) {
  const el = e.target.closest('.v, .lf');
  if (!el) return;

  // fallback for insertions that skip beforeinput (drag & drop, IME)
  if (isNumeric(el) && NOT_NUMERIC.test(el.textContent)) {
    el.textContent = keepNumeric(el.textContent);
    placeCaretAtEnd(el);
  }

  const text = el.classList.contains('lf') ? el.innerText : el.textContent;
  currentDoc().values[el.dataset.k] = text.replace(/ /g, ' ');
  if (el.classList.contains('v') && !el.textContent) el.innerHTML = ''; // keep :empty (placeholder) working
  if (el.dataset.k === 'title' || el.dataset.k === 'signature') fitText();
  updateDerived();
  persist();
}

function onKeyDown(e) {
  const value = e.target.closest('.v');
  const list = e.target.closest('.lf');

  // Enter moves to the next field, like Tab
  if (value && e.key === 'Enter') {
    e.preventDefault();
    const fields = $$('.v, .lf', sheet);
    const next = fields[fields.indexOf(value) + 1];
    if (!next) value.blur();
    else if (next.classList.contains('lf')) editList(next);
    else focusAndSelect(next);
  }
  if (list && !list.classList.contains('lf-edit') && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    editList(list);
  }
  if ((value || list) && e.key === 'Escape') e.target.blur();
}

function onFocusOut(e) {
  const list = e.target.closest('.lf');
  if (list) showList(list);

  const value = e.target.closest('.v');
  if (!value) return;
  // typing past a clipped box scrolls it; scroll back so the start of the text (and the ellipsis) shows
  for (let el = value; el && el !== sheet; el = el.parentElement) el.scrollLeft = 0;
  const trimmed = value.textContent.trim();
  if (trimmed !== value.textContent) {
    value.textContent = trimmed;
    currentDoc().values[value.dataset.k] = trimmed;
    persist();
  }
}

function onPaste(e) {
  if (!e.target.closest('.v, .lf')) return;
  // always paste plain text (and only what the field accepts)
  e.preventDefault();
  let text = e.clipboardData.getData('text/plain');
  if (e.target.closest('.v.num')) text = keepNumeric(text);
  else if (e.target.closest('.v')) text = text.replace(/\s*\n\s*/g, ' '); // single-line field
  if (text) document.execCommand('insertText', false, text);
}

export function initEditor() {
  sheet.addEventListener('beforeinput', onBeforeInput);
  sheet.addEventListener('input', onInput);
  sheet.addEventListener('keydown', onKeyDown);
  sheet.addEventListener('focusout', onFocusOut);
  sheet.addEventListener('paste', onPaste);
  sheet.addEventListener('click', (e) => {
    const list = e.target.closest('.lf');
    if (list) editList(list);
  });
}
