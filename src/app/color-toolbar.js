/**
 * Floating toolbar to give a single value its own color. It appears above the focused value
 * and lives outside the sheet, so it never shows up in the export.
 */
import { $, $$, sheet } from './dom.js';
import { currentDoc, persist } from './store.js';

const SWATCHES = ['accent', '#ffffff', '#ef4444', '#f59e0b', '#facc15', '#4ade80', '#22d3ee', '#60a5fa', '#c084fc', '#a1a1aa'];

const toolbar = $('#vtool');
let target = null; // the value being colored

/** Applies the saved color override (if any) to a value element. */
export function applyValueColor(el) {
  const color = currentDoc().colors[el.dataset.k];
  el.style.color = !color ? '' : color === 'accent' ? 'var(--accent)' : color;
}

export function hideColorToolbar() {
  target = null;
  toolbar.classList.remove('on');
}

/** Keeps the toolbar next to its value (on scroll, resize or zoom changes). */
export function positionColorToolbar() {
  if (!target) return;
  const rect = target.getBoundingClientRect();
  const width = toolbar.offsetWidth;
  const left = Math.max(8, Math.min(innerWidth - width - 8, rect.left + rect.width / 2 - width / 2));
  const above = rect.top - toolbar.offsetHeight - 8;
  toolbar.style.left = `${left}px`;
  toolbar.style.top = `${above > 8 ? above : rect.bottom + 8}px`;
}

function show(el) {
  target = el;
  toolbar.classList.add('on');
  markSelected();
  positionColorToolbar();
}

function markSelected() {
  const color = currentDoc().colors[target.dataset.k] ?? '';
  $$('button', toolbar).forEach((b) => b.classList.toggle('sel', b.dataset.c === color));
  if (color.startsWith('#')) $('#vtool-custom').value = color;
}

function setColor(color) {
  const { colors } = currentDoc();
  if (color) colors[target.dataset.k] = color;
  else delete colors[target.dataset.k];
  applyValueColor(target);
  markSelected();
  persist();
}

export function initColorToolbar() {
  toolbar.innerHTML =
    `<button class="reset" data-c="" title="Default color">Auto</button><i></i>` +
    SWATCHES.map((c) => {
      const isAccent = c === 'accent';
      return `<button data-c="${c}" title="${isAccent ? 'Accent color' : c}" style="background:${isAccent ? 'var(--ui-accent)' : c}"></button>`;
    }).join('') +
    `<label class="custom" title="Custom color"><input type="color" id="vtool-custom" /></label>`;

  // Clicking a swatch must not steal focus from the value being edited.
  toolbar.addEventListener('mousedown', (e) => {
    if (e.target.closest('button')) e.preventDefault();
  });
  toolbar.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (button && target) setColor(button.dataset.c);
  });
  $('#vtool-custom').addEventListener('input', (e) => target && setColor(e.target.value));

  document.addEventListener('focusin', (e) => {
    const value = e.target.closest?.('#sheet .v');
    if (value) show(value);
    else if (!toolbar.contains(e.target)) hideColorToolbar();
  });
  document.addEventListener('mousedown', (e) => {
    if (!toolbar.contains(e.target) && !e.target.closest('#sheet .v')) hideColorToolbar();
  });
  sheet.addEventListener('keydown', (e) => e.key === 'Escape' && hideColorToolbar());
  $('#stage').addEventListener('scroll', positionColorToolbar, { passive: true });
  addEventListener('resize', positionColorToolbar);
}
