/**
 * App state and its persistence in localStorage.
 *
 * Shape: { system: "<system id>", docs: { "<system id>": Doc } }
 * Each system keeps its own Doc, so switching systems never mixes values.
 * Photos are stored separately in IndexedDB (see photo-store.js).
 */
import { SYSTEMS, getSystem } from '../systems/index.js';

const STORAGE_KEY = 'tunesheet:v1';
const SAVE_DELAY_MS = 300;

/** System ids used by older versions of the app, mapped to the current ones. */
export const LEGACY_IDS = { rf: 'rotorflight' };

export const PHOTO_DEFAULTS = Object.freeze({ photoScale: 100, photoX: 0, photoY: 0, flip: false });

const HEX = /^#[0-9a-f]{6}$/i;

/**
 * @typedef {object} Doc
 * @property {Object<string,string>} values  Field values by key.
 * @property {Object<string,string>} colors  Per-value color overrides: 'accent' or '#rrggbb'.
 * @property {{a:string,b:string,base:string,accent:string,value:string,int:number,size:number}} theme
 * @property {boolean} diff       Highlight values that differ between banks.
 * @property {number} sigSize     Signature font size in px.
 * @property {string|null} photo  Data URL (kept in memory only; persisted in IndexedDB).
 * @property {number} photoScale
 * @property {number} photoX
 * @property {number} photoY
 * @property {boolean} flip
 * @property {boolean} motorTail  VBar: the tail has its own motor (as opposed to a tail servo).
 */

/** @returns {Doc} */
export const createDoc = (system) => ({
  values: {},
  colors: {},
  theme: { ...system.theme, value: '#ffffff', int: 60, size: 70 },
  diff: true,
  sigSize: 62,
  photo: null,
  ...PHOTO_DEFAULTS,
  motorTail: true,
});

export const hasValues = (doc) => Object.values(doc.values).some((v) => v?.trim());

const clamp = (value, fallback, min, max) => (Number.isFinite(+value) ? Math.min(max, Math.max(min, +value)) : fallback);

const stringMap = (obj, isValid = () => true) =>
  Object.fromEntries(
    Object.entries(obj && typeof obj === 'object' ? obj : {}).filter(([, v]) => typeof v === 'string' && isValid(v))
  );

/** Merges saved data over the defaults, dropping anything malformed (saved data is untrusted input). */
function normalizeDoc(system, raw = {}) {
  const doc = createDoc(system);
  for (const k of ['a', 'b', 'base', 'accent', 'value']) if (HEX.test(raw.theme?.[k])) doc.theme[k] = raw.theme[k];
  doc.theme.int = clamp(raw.theme?.int, doc.theme.int, 0, 100);
  doc.theme.size = clamp(raw.theme?.size, doc.theme.size, 30, 120);
  doc.values = stringMap(raw.values);
  doc.colors = stringMap(raw.colors, (c) => c === 'accent' || HEX.test(c));
  doc.diff = raw.diff !== false;
  doc.sigSize = clamp(raw.sigSize, doc.sigSize, 28, 120);
  doc.photoScale = clamp(raw.photoScale, PHOTO_DEFAULTS.photoScale, 40, 220);
  doc.photoX = clamp(raw.photoX, 0, -250, 250);
  doc.photoY = clamp(raw.photoY, 0, -120, 120);
  doc.flip = raw.flip === true;
  doc.motorTail = raw.motorTail !== false;
  return doc;
}

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved?.docs) {
      const docs = {};
      for (const [savedId, raw] of Object.entries(saved.docs)) {
        const id = LEGACY_IDS[savedId] ?? savedId;
        if (SYSTEMS.some((s) => s.id === id)) docs[id] = normalizeDoc(getSystem(id), raw);
      }
      return { system: getSystem(LEGACY_IDS[saved.system] ?? saved.system).id, docs };
    }
  } catch {
    // corrupted or unavailable storage: start fresh
  }
  return { system: SYSTEMS[0].id, docs: {} };
}

export const state = loadState();

/** The Doc of a system, created on first use. */
export const docFor = (id) => (state.docs[id] ??= createDoc(getSystem(id)));
export const currentSystem = () => getSystem(state.system);
export const currentDoc = () => docFor(state.system);

/* ───────────── persistence ───────────── */

let saveTimer = null;

function writeNow() {
  clearTimeout(saveTimer);
  saveTimer = null;
  try {
    // photos are large and live in IndexedDB
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state, (key, value) => (key === 'photo' ? undefined : value)));
  } catch (err) {
    console.warn('Could not save to localStorage', err);
  }
}

/** Saves the state shortly after the last change (debounced). */
export function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(writeNow, SAVE_DELAY_MS);
}

// Don't lose the last keystrokes if the tab is closed within the debounce delay.
// Only flush pending changes, so an idle tab never overwrites what another tab saved.
addEventListener('pagehide', () => {
  if (saveTimer !== null) writeNow();
});
