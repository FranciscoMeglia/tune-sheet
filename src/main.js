import './style.css';
import { toPng } from 'html-to-image';
import { rotorflight, vbar } from './templates.js';
import { rfExample, vbarExample } from './examples.js';

const STORE = 'tunesheet:v1';

const PRESETS = [
  { a: '#9b1c1c', b: '#1e3a8a', base: '#1a1a1e', accent: '#ef4444' }, // red / blue
  { a: '#8a4a1c', b: '#9a531c', base: '#1c1b1d', accent: '#f7931e' }, // ember
  { a: '#0e7490', b: '#1e40af', base: '#16181c', accent: '#22d3ee' }, // ocean
  { a: '#166534', b: '#3f6212', base: '#18191a', accent: '#4ade80' }, // forest
  { a: '#6d28d9', b: '#be185d', base: '#19171d', accent: '#c084fc' }, // violet
  { a: '#a16207', b: '#78350f', base: '#1b1a18', accent: '#facc15' }, // gold
  { a: '#71717a', b: '#52525b', base: '#18181b', accent: '#e4e4e7' }, // mono
];

// Swatches offered in the per-value color toolbar
const SWATCHES = ['accent', '#ffffff', '#ef4444', '#f59e0b', '#facc15', '#4ade80', '#22d3ee', '#60a5fa', '#c084fc', '#a1a1aa'];

const defaultDoc = (sys) => ({
  values: {},
  colors: {}, // per-value color overrides: key -> 'accent' | '#hex'
  theme: { ...(sys === 'vbar' ? PRESETS[0] : PRESETS[1]), int: 60, size: 70, value: '#ffffff' },
  diff: true, // VBar: auto-highlight values that differ between banks
  sigSize: 62,
  photo: null,
  photoScale: 100,
  photoX: 0,
  photoY: 0,
  flip: false,
});

const HEX = /^#[0-9a-f]{6}$/i;
const num = (v, def, min, max) => (Number.isFinite(+v) ? Math.min(max, Math.max(min, +v)) : def);
const strMap = (o, ok = () => true) =>
  Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([, v]) => typeof v === 'string' && ok(v)));

// Merge stored data over defaults (so older saves pick up new fields) and drop anything malformed
const normalize = (sys, d = {}) => {
  const def = defaultDoc(sys);
  const theme = { ...def.theme };
  for (const k of ['a', 'b', 'base', 'accent', 'value']) if (HEX.test(d.theme?.[k])) theme[k] = d.theme[k];
  theme.int = num(d.theme?.int, def.theme.int, 0, 100);
  theme.size = num(d.theme?.size, def.theme.size, 30, 120);
  return {
    ...def,
    values: strMap(d.values),
    colors: strMap(d.colors, (c) => c === 'accent' || HEX.test(c)),
    theme,
    diff: d.diff !== false,
    sigSize: num(d.sigSize, def.sigSize, 28, 120),
    photoScale: num(d.photoScale, def.photoScale, 40, 220),
    photoX: num(d.photoX, 0, -250, 250),
    photoY: num(d.photoY, 0, -120, 120),
    flip: d.flip === true,
    // legacy saves kept the photo in localStorage; it gets migrated to IndexedDB on startup
    photo: typeof d.photo === 'string' && d.photo.startsWith('data:image/') ? d.photo : null,
  };
};

const load = () => {
  try {
    const s = JSON.parse(localStorage.getItem(STORE));
    if (s?.docs) return { system: s.system === 'rf' ? 'rf' : 'vbar', docs: { vbar: normalize('vbar', s.docs.vbar), rf: normalize('rf', s.docs.rf) } };
  } catch {}
  return { system: 'vbar', docs: { vbar: defaultDoc('vbar'), rf: defaultDoc('rf') } };
};

const state = load();
const doc = () => state.docs[state.system];

// Settings + values go to localStorage; photos (large) go to IndexedDB
let saveTimer;
const save = () => {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(STORE, JSON.stringify(state, (k, v) => (k === 'photo' ? undefined : v)));
    } catch (e) {
      console.warn('Could not save to localStorage', e);
    }
  }, 300);
};

// Photos are kept for 24 hours, then deleted on the next visit (privacy on shared devices)
const PHOTO_TTL = 24 * 60 * 60 * 1000;

const photoDB = (() => {
  let dbp;
  const open = () =>
    (dbp ??= new Promise((res, rej) => {
      const r = indexedDB.open('tunesheet', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('photos');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    }));
  const run = async (mode, fn) => {
    const db = await open();
    return new Promise((res, rej) => {
      const t = db.transaction('photos', mode);
      const req = fn(t.objectStore('photos'));
      t.oncomplete = () => res(req.result);
      t.onerror = () => rej(t.error);
    });
  };
  const set = (k, data) =>
    run('readwrite', (s) => (data ? s.put({ data, savedAt: Date.now() }, k) : s.delete(k))).catch((e) =>
      console.warn('Could not save photo', e)
    );
  // Returns the photo, or null (and deletes it) when it's missing, malformed or older than PHOTO_TTL
  const get = async (k) => {
    const rec = await run('readonly', (s) => s.get(k)).catch(() => null);
    if (rec && typeof rec.data === 'string' && Date.now() - rec.savedAt < PHOTO_TTL) return rec.data;
    if (rec) await set(k, null);
    return null;
  };
  return { get, set };
})();

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const sheet = $('#sheet');

/* ───────────── render ───────────── */

function render() {
  hideTool();
  sheet.innerHTML = state.system === 'vbar' ? vbar() : rotorflight();
  sheet.dataset.system = state.system;
  const { values } = doc();
  $$('.v', sheet).forEach((el) => {
    let v = values[el.dataset.k] ?? '';
    if (isNum(el) && NUM_BAD.test(v)) values[el.dataset.k] = v = cleanNum(v); // e.g. text saved before the field was numeric
    el.textContent = v;
    applyColor(el);
  });
  $$('.lf', sheet).forEach(renderList);
  $$('#system button').forEach((b) => b.classList.toggle('on', b.dataset.sys === state.system));
  $('#diff-wrap').style.display = state.system === 'vbar' ? '' : 'none';
  applyTheme();
  applyPhoto();
  updateDerived();
  syncControls();
  fitText();
  fit();
}

function applyTheme() {
  const d = doc();
  const t = d.theme;
  const a = hexA(t.a, t.int / 100);
  const b = hexA(t.b, (t.int / 100) * 0.85);
  const s = t.size;
  sheet.style.background = [
    `radial-gradient(ellipse ${s}% ${s * 0.55}% at 0% 0%, ${a}, transparent 75%)`,
    `radial-gradient(ellipse ${s}% ${s * 0.55}% at 100% 100%, ${b}, transparent 75%)`,
    t.base,
  ].join(',');
  sheet.style.setProperty('--accent', t.accent);
  sheet.style.setProperty('--value', t.value);
  sheet.style.setProperty('--sig', `${d.sigSize}px`);
  document.documentElement.style.setProperty('--ui-accent', t.accent);
}

// Shrink the title and the signature to fit their box (down to a minimum) before the CSS ellipsis kicks in
function fitText() {
  for (const [el, minRatio] of [[$('.ttl h1', sheet), 0.6], [$('.sig-v', sheet), 0.45]]) {
    if (!el) continue;
    el.style.fontSize = '';
    const base = parseFloat(getComputedStyle(el).fontSize);
    let size = base;
    // two passes: padding makes the first ratio slightly optimistic
    for (let i = 0; i < 2 && el.scrollWidth > el.clientWidth; i++) {
      size = Math.max(base * minRatio, (size * el.clientWidth) / el.scrollWidth);
      el.style.fontSize = `${size}px`;
    }
  }
}

function applyPhoto() {
  const d = doc();
  const box = $('[data-photo]', sheet);
  const img = $('img', box);
  box.classList.toggle('has', !!d.photo);
  if (d.photo) img.src = d.photo;
  else img.removeAttribute('src');
  img.style.transform = `translate(${d.photoX}px, ${d.photoY}px) scale(${d.photoScale / 100}) scaleX(${d.flip ? -1 : 1})`;
}

function applyColor(el) {
  const c = doc().colors[el.dataset.k];
  el.style.color = !c ? '' : c === 'accent' ? 'var(--accent)' : c;
}

function updateDerived() {
  // VBar: highlight values that differ between banks
  const on = state.system === 'vbar' && doc().diff;
  sheet.classList.toggle('no-diff', !on);
  const rows = new Map();
  $$('.td[data-row]', sheet).forEach((td) => {
    const k = td.dataset.row;
    if (!rows.has(k)) rows.set(k, []);
    rows.get(k).push(td);
  });
  for (const tds of rows.values()) {
    const vals = tds.map((td) => td.textContent.trim()).filter(Boolean);
    const diff = on && vals.length > 1 && new Set(vals).size > 1;
    tds.forEach((td) => td.classList.toggle('diff', diff));
  }
  // Rotorflight: gear ratios
  $$('[data-ratio]', sheet).forEach((el) => {
    const k = el.dataset.ratio;
    const a = parseFloat(doc().values[`gear.${k}.a`]);
    const b = parseFloat(doc().values[`gear.${k}.b`]);
    el.textContent = a > 0 && b > 0 ? ` · ${(b / a).toFixed(2)}:1` : '';
  });
}

/* list fields: tags (comma separated) / notes (one per line) */
function renderList(el) {
  const raw = (doc().values[el.dataset.k] ?? '').trim();
  const mode = el.dataset.mode;
  const items = raw
    .split(mode === 'tags' ? /[,\n]/ : /\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  el.classList.remove('lf-edit');
  el.removeAttribute('contenteditable');
  el.tabIndex = 0;
  if (!items.length) {
    const ph = document.createElement('span');
    ph.className = 'ph';
    ph.textContent = el.dataset.ph;
    el.replaceChildren(ph);
    return;
  }
  el.innerHTML =
    mode === 'tags'
      ? items.map((t) => `<span class="pill">${escapeHtml(t)}</span>`).join('')
      : `<ul>${items.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}</ul>`;
}

function editList(el) {
  if (el.classList.contains('lf-edit')) return;
  const raw = doc().values[el.dataset.k] ?? '';
  el.classList.add('lf-edit');
  try {
    el.contentEditable = 'plaintext-only';
  } catch {
    el.contentEditable = 'true';
  }
  el.textContent = el.dataset.mode === 'tags' ? raw.split(/\s*,\s*/).filter(Boolean).join(', ') : raw;
  el.focus();
  const r = document.createRange();
  r.selectNodeContents(el);
  r.collapse(false);
  const sel = getSelection();
  sel.removeAllRanges();
  sel.addRange(r);
}

/* ───────────── sheet editing ───────────── */

// Numeric fields (class "num") accept digits, a decimal separator and +/- signs only
const NUM_BAD = /[^0-9.,+\-−]/;
const isNum = (el) => el.classList.contains('num');
const cleanNum = (t) => t.replace(new RegExp(NUM_BAD.source, 'g'), '');

// Block disallowed characters before they're inserted (typing, autocorrect, etc.)
sheet.addEventListener('beforeinput', (e) => {
  const v = e.target.closest?.('.v.num');
  if (v && e.data && NUM_BAD.test(e.data)) e.preventDefault();
});

sheet.addEventListener('input', (e) => {
  const el = e.target.closest('.v, .lf');
  if (!el) return;
  // Fallback for inputs that skip beforeinput (drag & drop, IME): strip anything not numeric
  if (isNum(el) && NUM_BAD.test(el.textContent)) {
    el.textContent = cleanNum(el.textContent);
    placeCaretAtEnd(el);
  }
  const text = el.classList.contains('lf') ? el.innerText : el.textContent;
  doc().values[el.dataset.k] = text.replace(/ /g, ' ');
  if (el.classList.contains('v') && !el.textContent) el.innerHTML = ''; // keep :empty working
  if (el.dataset.k === 'title' || el.dataset.k === 'signature') fitText();
  updateDerived();
  save();
});

sheet.addEventListener('keydown', (e) => {
  const v = e.target.closest('.v');
  if (v && e.key === 'Enter') {
    e.preventDefault();
    const all = $$('.v, .lf', sheet);
    const next = all[all.indexOf(v) + 1];
    if (next) next.classList.contains('lf') ? editList(next) : selectAll(next);
    else v.blur();
  }
  const lf = e.target.closest('.lf');
  if (lf && !lf.classList.contains('lf-edit') && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    editList(lf);
  }
  if ((lf || v) && e.key === 'Escape') {
    e.target.blur();
    hideTool();
  }
});

sheet.addEventListener('focusout', (e) => {
  const lf = e.target.closest('.lf');
  if (lf) renderList(lf);
  const v = e.target.closest('.v');
  if (v) {
    // typing past a clipped box scrolls it; scroll back so the start of the text (and the ellipsis) shows
    for (let p = v; p && p !== sheet; p = p.parentElement) p.scrollLeft = 0;
    const t = v.textContent.trim();
    if (t !== v.textContent) {
      v.textContent = t;
      doc().values[v.dataset.k] = t;
      save();
    }
  }
});

// Force plain text on paste (for browsers without plaintext-only)
sheet.addEventListener('paste', (e) => {
  if (!e.target.closest('.v, .lf')) return;
  e.preventDefault();
  let text = e.clipboardData.getData('text/plain');
  if (e.target.closest('.v.num')) text = cleanNum(text);
  else if (e.target.closest('.v')) text = text.replace(/\s*\n\s*/g, ' '); // single-line fields
  if (text) document.execCommand('insertText', false, text);
});

sheet.addEventListener('click', (e) => {
  const lf = e.target.closest('.lf');
  if (lf) return editList(lf);
  if (e.target.closest('[data-photo]')) $('#photo-file').click();
});

function placeCaretAtEnd(el) {
  const r = document.createRange();
  r.selectNodeContents(el);
  r.collapse(false);
  const sel = getSelection();
  sel.removeAllRanges();
  sel.addRange(r);
}

function selectAll(el) {
  el.focus();
  const r = document.createRange();
  r.selectNodeContents(el);
  const sel = getSelection();
  sel.removeAllRanges();
  sel.addRange(r);
}

/* ───────────── per-value color toolbar ───────────── */

const tool = $('#vtool');
let toolTarget = null;

tool.innerHTML =
  `<button class="reset" data-c="" title="Default color">Auto</button><i></i>` +
  SWATCHES.map(
    (c) =>
      `<button data-c="${c}" title="${c === 'accent' ? 'Accent color' : c}" style="background:${c === 'accent' ? 'var(--ui-accent)' : c}"></button>`
  ).join('') +
  `<label class="custom" title="Custom color"><input type="color" id="vtool-custom" /></label>`;

// Keep focus on the value while clicking swatches
tool.addEventListener('mousedown', (e) => {
  if (e.target.closest('button')) e.preventDefault();
});
tool.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b && toolTarget) setValueColor(b.dataset.c);
});
$('#vtool-custom').addEventListener('input', (e) => toolTarget && setValueColor(e.target.value));

function setValueColor(c) {
  const k = toolTarget.dataset.k;
  if (c) doc().colors[k] = c;
  else delete doc().colors[k];
  applyColor(toolTarget);
  markTool();
  save();
}

function showTool(el) {
  toolTarget = el;
  tool.classList.add('on');
  markTool();
  placeTool();
}

function hideTool() {
  toolTarget = null;
  tool.classList.remove('on');
}

function markTool() {
  const c = doc().colors[toolTarget.dataset.k] ?? '';
  $$('button', tool).forEach((b) => b.classList.toggle('sel', b.dataset.c === c));
  if (c.startsWith('#')) $('#vtool-custom').value = c;
}

function placeTool() {
  if (!toolTarget) return;
  const r = toolTarget.getBoundingClientRect();
  const w = tool.offsetWidth;
  const x = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2));
  const above = r.top - tool.offsetHeight - 8;
  tool.style.left = `${x}px`;
  tool.style.top = `${above > 8 ? above : r.bottom + 8}px`;
}

document.addEventListener('focusin', (e) => {
  const v = e.target.closest?.('#sheet .v');
  if (v) showTool(v);
  else if (!tool.contains(e.target)) hideTool();
});
document.addEventListener('mousedown', (e) => {
  if (!tool.contains(e.target) && !e.target.closest('#sheet .v')) hideTool();
});
$('#stage').addEventListener('scroll', placeTool, { passive: true });
window.addEventListener('resize', placeTool);

/* ───────────── photo ───────────── */

async function setPhoto(file) {
  if (!file || !file.type.startsWith('image/')) return;
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
  } catch {
    URL.revokeObjectURL(url);
    return confirmModal({ title: 'Could not read image', text: 'That file could not be opened as an image. Try a PNG or JPG.', ok: 'OK', single: true });
  }
  // Downscale to max 1800px: plenty for a 4x export and keeps localStorage small. PNG keeps transparency.
  const max = 1800;
  const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * k);
  c.height = Math.round(img.naturalHeight * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(url);
  Object.assign(doc(), { photo: c.toDataURL('image/png'), photoScale: 100, photoX: 0, photoY: 0 });
  photoDB.set(state.system, doc().photo);
  applyPhoto();
  syncControls();
  save();
}

$('#photo-pick').onclick = () => $('#photo-file').click();
$('#photo-file').onchange = (e) => {
  setPhoto(e.target.files[0]);
  e.target.value = '';
};
$('#photo-clear').onclick = () => {
  doc().photo = null;
  photoDB.set(state.system, null);
  applyPhoto();
  save();
};
for (const [id, key] of [['photo-scale', 'photoScale'], ['photo-x', 'photoX'], ['photo-y', 'photoY']]) {
  $(`#${id}`).oninput = (e) => {
    doc()[key] = +e.target.value;
    applyPhoto();
    save();
  };
}
$('#photo-flip').onchange = (e) => {
  doc().flip = e.target.checked;
  applyPhoto();
  save();
};

sheet.addEventListener('dragover', (e) => {
  const box = e.target.closest('[data-photo]');
  e.preventDefault();
  $$('[data-photo]', sheet).forEach((b) => b.classList.toggle('drag', b === box));
});
sheet.addEventListener('dragleave', () => $$('[data-photo]', sheet).forEach((b) => b.classList.remove('drag')));
sheet.addEventListener('drop', (e) => {
  e.preventDefault();
  $$('[data-photo]', sheet).forEach((b) => b.classList.remove('drag'));
  setPhoto(e.dataTransfer.files[0]);
});

/* ───────────── theme / value / signature controls ───────────── */

$('#presets').innerHTML = PRESETS.map(
  (p, i) =>
    `<button data-i="${i}" title="Preset ${i + 1}" style="background:radial-gradient(circle at 0 0, ${p.a}, transparent 75%), radial-gradient(circle at 100% 100%, ${p.b}, transparent 75%), ${p.base}"></button>`
).join('');
$('#presets').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  Object.assign(doc().theme, PRESETS[b.dataset.i]);
  applyTheme();
  syncControls();
  save();
};
for (const [id, key, num] of [
  ['bg-a', 'a'], ['bg-b', 'b'], ['bg-base', 'base'], ['accent', 'accent'], ['value-color', 'value'],
  ['bg-int', 'int', 1], ['bg-size', 'size', 1],
]) {
  $(`#${id}`).oninput = (e) => {
    doc().theme[key] = num ? +e.target.value : e.target.value;
    applyTheme();
    save();
  };
}
$('#sig-size').oninput = (e) => {
  doc().sigSize = +e.target.value;
  applyTheme();
  fitText();
  save();
};
$('#diff').onchange = (e) => {
  doc().diff = e.target.checked;
  updateDerived();
  save();
};

function syncControls() {
  const d = doc();
  $('#photo-scale').value = d.photoScale;
  $('#photo-x').value = d.photoX;
  $('#photo-y').value = d.photoY;
  $('#photo-flip').checked = d.flip;
  $('#bg-a').value = d.theme.a;
  $('#bg-b').value = d.theme.b;
  $('#bg-base').value = d.theme.base;
  $('#accent').value = d.theme.accent;
  $('#value-color').value = d.theme.value;
  $('#bg-int').value = d.theme.int;
  $('#bg-size').value = d.theme.size;
  $('#sig-size').value = d.sigSize;
  $('#diff').checked = d.diff;
}

/* ───────────── system / example ───────────── */

$('#system').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b || b.dataset.sys === state.system) return;
  state.system = b.dataset.sys;
  render();
  save();
};

$('#example').onclick = async () => {
  const hasData = Object.values(doc().values).some((v) => v?.trim());
  if (
    hasData &&
    !(await confirmModal({
      title: 'Load example?',
      text: 'This will replace the values you have entered on this sheet with the example data. Your photo and colors will be kept.',
      ok: 'Replace values',
    }))
  )
    return;
  doc().values = { ...(state.system === 'vbar' ? vbarExample : rfExample) };
  doc().colors = {};
  render();
  save();
};

$('#remove-example').onclick = async () => {
  const hasData = Object.values(doc().values).some((v) => v?.trim()) || !!doc().photo;
  if (!hasData) return;
  if (
    !(await confirmModal({
      title: 'Remove example?',
      text: 'This will clear all values and the model photo on this sheet. Your background colors will be kept.',
      ok: 'Clear sheet',
    }))
  )
    return;
  Object.assign(doc(), { values: {}, colors: {}, photo: null, photoScale: 100, photoX: 0, photoY: 0, flip: false });
  photoDB.set(state.system, null);
  render();
  save();
};

/* ───────────── modal ───────────── */

function confirmModal({ title, text, ok, single = false }) {
  const modal = $('#modal');
  $('#modal [data-answer="no"]').hidden = single;
  $('#modal-title').textContent = title;
  $('#modal-text').textContent = text;
  $('#modal-ok').textContent = ok;
  modal.classList.add('on');
  $('#modal-ok').focus();
  return new Promise((resolve) => {
    const close = (answer) => {
      modal.classList.remove('on');
      modal.removeEventListener('click', onClick);
      document.removeEventListener('keydown', onKey);
      resolve(answer);
    };
    const onClick = (e) => {
      const b = e.target.closest('[data-answer]');
      if (b) close(b.dataset.answer === 'yes');
      else if (e.target === modal) close(false); // click on backdrop
    };
    const onKey = (e) => e.key === 'Escape' && close(false);
    modal.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
  });
}

/* ───────────── export ───────────── */

$('#export').onclick = async () => {
  const btn = $('#export');
  const msg = $('#export-msg');
  btn.disabled = true;
  btn.textContent = 'Generating…';
  msg.textContent = '';
  document.activeElement?.blur?.();
  hideTool();
  sheet.classList.add('exporting');
  try {
    await document.fonts.ready;
    let ratio = +$('#quality').value;
    // iOS Safari caps canvas size at ~16.7M px
    const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const px = sheet.offsetWidth * sheet.offsetHeight;
    if (isIOS) ratio = Math.min(ratio, Math.sqrt(16_000_000 / px));
    const opts = {
      pixelRatio: ratio,
      cacheBust: true,
      backgroundColor: doc().theme.base,
      // skip the empty photo <img> (an image without src makes html-to-image fail) and editor-only UI
      filter: (n) => !(n.tagName === 'IMG' && !n.getAttribute('src')) && !n.classList?.contains('photo-ph'),
    };
    // Safari sometimes drops images/fonts on the first pass
    if (/^((?!chrome|android).)*safari/i.test(navigator.userAgent)) await toPng(sheet, opts);
    const url = await toPng(sheet, opts);
    download(url, `${fileBase()}.png`);
    msg.textContent = `Done · ${Math.round(sheet.offsetWidth * ratio)} × ${Math.round(sheet.offsetHeight * ratio)} px`;
  } catch (err) {
    console.error(err);
    msg.textContent = 'Export failed. Try a lower resolution.';
  } finally {
    sheet.classList.remove('exporting');
    btn.disabled = false;
    btn.textContent = 'Download PNG';
  }
};

/* ───────────── utils ───────────── */

function fileBase() {
  const title = (doc().values.title || 'tune-sheet').normalize('NFD').replace(/[̀-ͯ]/g, '');
  const s = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'tune-sheet';
  return `${s}-${state.system === 'vbar' ? 'vbar' : 'rotorflight'}`;
}

function download(url, name) {
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function hexA(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${Math.max(0, Math.min(1, alpha))})`;
}

function escapeHtml(s) {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}

/* Scale the 1200px sheet down to fit the stage */
const stage = $('#stage');
const inner = $('#stage-inner');
function fit() {
  const pad = window.innerWidth <= 900 ? 24 : 64;
  const s = Math.min(1, (stage.clientWidth - pad) / 1200);
  inner.style.transform = s < 1 ? `scale(${s})` : '';
  inner.style.height = s < 1 ? `${sheet.offsetHeight * s}px` : '';
  inner.style.marginLeft = s < 1 ? '0' : '';
  placeTool();
}
// Defer to the next frame so resizing inside the observer callback doesn't loop
let fitFrame;
const scheduleFit = () => {
  cancelAnimationFrame(fitFrame);
  fitFrame = requestAnimationFrame(fit);
};
new ResizeObserver(scheduleFit).observe(stage);
new ResizeObserver(scheduleFit).observe(sheet);
document.fonts.ready.then(fitText);

render();

// Load photos from IndexedDB; expired ones come back as null and are deleted.
// Legacy photos stored in localStorage (no timestamp) are dropped.
(async () => {
  for (const sys of ['vbar', 'rf']) {
    const d = state.docs[sys];
    d.photo = await photoDB.get(sys);
    if (!d.photo) Object.assign(d, { photoScale: 100, photoX: 0, photoY: 0, flip: false });
  }
  save(); // rewrites localStorage without legacy photos
  applyPhoto();
  syncControls();
})();
