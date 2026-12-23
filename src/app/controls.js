/** Sidebar controls: system picker, photo placement, colors, signature size and example data. */
import { $, $$ } from './dom.js';
import { SYSTEMS } from '../systems/index.js';
import { state, currentDoc, currentSystem, persist, createDoc, hasValues, PHOTO_DEFAULTS } from './store.js';
import { PRESETS, applyTheme } from './theme.js';
import { applyPhoto, clearPhoto } from './photo.js';
import { updateDerived, fitText } from './editor.js';
import { confirmDialog } from './modal.js';

/** Mirrors the current doc into the sidebar inputs (after switching system, loading, etc.). */
export function syncControls() {
  const doc = currentDoc();
  $$('#system button').forEach((b) => b.classList.toggle('on', b.dataset.sys === state.system));
  $('#rotorflight-import-section').hidden = state.system !== 'rotorflight';
  $('#vbar-import-section').hidden = state.system !== 'vbar';
  $('#motor-tail').checked = doc.motorTail;
  $('#diff-wrap').hidden = !currentSystem().bankDiff;
  $('#diff').checked = doc.diff;

  $('#photo-scale').value = doc.photoScale;
  $('#photo-x').value = doc.photoX;
  $('#photo-y').value = doc.photoY;
  $('#photo-flip').checked = doc.flip;

  $('#bg-a').value = doc.theme.a;
  $('#bg-b').value = doc.theme.b;
  $('#bg-base').value = doc.theme.base;
  $('#accent').value = doc.theme.accent;
  $('#value-color').value = doc.theme.value;
  $('#bg-int').value = doc.theme.int;
  $('#bg-size').value = doc.theme.size;
  $('#sig-size').value = doc.sigSize;
}

function initSystemPicker(render) {
  const picker = $('#system');
  picker.innerHTML = SYSTEMS.map((s) => `<button type="button" data-sys="${s.id}">${s.name}</button>`).join('');
  picker.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button || button.dataset.sys === state.system) return;
    state.system = button.dataset.sys;
    render();
    persist();
  });
}

function initPhotoControls() {
  const sliders = { 'photo-scale': 'photoScale', 'photo-x': 'photoX', 'photo-y': 'photoY' };
  for (const [id, key] of Object.entries(sliders)) {
    $(`#${id}`).addEventListener('input', (e) => {
      currentDoc()[key] = Number(e.target.value);
      applyPhoto();
      persist();
    });
  }
  $('#photo-flip').addEventListener('change', (e) => {
    currentDoc().flip = e.target.checked;
    applyPhoto();
    persist();
  });
  $('#photo-clear').addEventListener('click', () => {
    clearPhoto();
    syncControls();
  });
}

function initThemeControls() {
  const presets = $('#presets');
  presets.innerHTML = PRESETS.map(
    (p, i) =>
      `<button type="button" data-i="${i}" title="Preset ${i + 1}" style="background:radial-gradient(circle at 0 0, ${p.a}, transparent 75%), radial-gradient(circle at 100% 100%, ${p.b}, transparent 75%), ${p.base}"></button>`
  ).join('');
  presets.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button) return;
    Object.assign(currentDoc().theme, PRESETS[button.dataset.i]);
    applyTheme(currentDoc());
    syncControls();
    persist();
  });

  // input id → [theme key, is numeric]
  const inputs = {
    'bg-a': ['a'],
    'bg-b': ['b'],
    'bg-base': ['base'],
    accent: ['accent'],
    'value-color': ['value'],
    'bg-int': ['int', true],
    'bg-size': ['size', true],
  };
  for (const [id, [key, numeric]] of Object.entries(inputs)) {
    $(`#${id}`).addEventListener('input', (e) => {
      currentDoc().theme[key] = numeric ? Number(e.target.value) : e.target.value;
      applyTheme(currentDoc());
      persist();
    });
  }

  $('#sig-size').addEventListener('input', (e) => {
    currentDoc().sigSize = Number(e.target.value);
    applyTheme(currentDoc());
    fitText();
    persist();
  });
  $('#diff').addEventListener('change', (e) => {
    currentDoc().diff = e.target.checked;
    updateDerived();
    persist();
  });
}

function initExampleButtons(render) {
  $('#example').addEventListener('click', async () => {
    const doc = currentDoc();
    const confirmed =
      !hasValues(doc) ||
      (await confirmDialog({
        title: 'Load example?',
        text: 'This will replace the values you have entered on this sheet with the example data. Your photo and colors will be kept.',
        confirmLabel: 'Replace values',
      }));
    if (!confirmed) return;
    doc.values = { ...currentSystem().example };
    doc.colors = {};
    doc.motorTail = true; // the VBar example has a tail motor
    render();
    persist();
  });

  $('#remove-example').addEventListener('click', async () => {
    const doc = currentDoc();
    if (!hasValues(doc) && !doc.photo) return;
    const confirmed = await confirmDialog({
      title: 'Remove example?',
      text: 'This will clear all values and the model photo on this sheet. Your background colors will be kept.',
      confirmLabel: 'Clear sheet',
    });
    if (!confirmed) return;
    doc.values = {};
    doc.colors = {};
    clearPhoto();
    render();
    persist();
  });
}

/**
 * "Reset" buttons in the section headings. Each one restores only its own section's settings
 * to the defaults of the current system; values and the photo itself are never touched.
 */
function initResetButtons(render) {
  const pick = (obj, keys) => Object.fromEntries(keys.map((k) => [k, obj[k]]));

  const resetters = {
    photo: (doc) => {
      Object.assign(doc, PHOTO_DEFAULTS);
      applyPhoto();
    },
    background: (doc, defaults) => {
      Object.assign(doc.theme, pick(defaults.theme, ['a', 'b', 'base', 'accent', 'int', 'size']));
      applyTheme(doc);
    },
    values: (doc, defaults) => {
      doc.theme.value = defaults.theme.value;
      doc.colors = {};
      render(); // re-applies every value's color
    },
    signature: (doc, defaults) => {
      doc.sigSize = defaults.sigSize;
      applyTheme(doc);
      fitText();
    },
  };

  $('.side').addEventListener('click', (e) => {
    const reset = resetters[e.target.closest('[data-reset]')?.dataset.reset];
    if (!reset) return;
    reset(currentDoc(), createDoc(currentSystem()));
    syncControls();
    persist();
  });
}

/**
 * @param {object} options
 * @param {() => void} options.render  Re-renders the whole sheet.
 */
export function initControls({ render }) {
  initSystemPicker(render);
  initPhotoControls();
  initThemeControls();
  initExampleButtons(render);
  initResetButtons(render);
}
