/**
 * Registry of flybarless systems. To add one, create a folder next to this file
 * (copy rotorflight/ as a starting point) and add it to SYSTEMS below.
 * The order here is the order of the buttons in the sidebar.
 */
import vbar from './vbar/index.js';
import rotorflight from './rotorflight/index.js';

/**
 * @typedef {object} SystemDefinition
 * @property {string} id         Unique and stable: used for saved data and file names. Lowercase, no spaces.
 * @property {string} name       Label of the sidebar button.
 * @property {{a: string, b: string, base: string, accent: string}} theme
 *           Default colors (hex): top-left glow, bottom-right glow, background, accent.
 * @property {boolean} bankDiff  Offer "Highlight bank differences" (for sheets using bankTable()).
 * @property {(doc: import('../app/store.js').Doc) => string} template
 *           Returns the sheet's HTML, built with the helpers in src/sheet/.
 * @property {Object<string, string>} example  Values loaded by "Load example", keyed like the fields.
 */

/** @type {SystemDefinition[]} */
export const SYSTEMS = [vbar, rotorflight];

if (import.meta.env.DEV) validate(SYSTEMS);

/** Returns the system with that id, or the first one. */
export const getSystem = (id) => SYSTEMS.find((s) => s.id === id) ?? SYSTEMS[0];

/** Development-only checks that catch common mistakes in new system definitions. */
function validate(systems) {
  const ids = new Set();
  for (const s of systems) {
    const where = `System "${s.id ?? s.name ?? '?'}"`;
    if (!/^[a-z0-9-]+$/.test(s.id ?? '')) console.error(`${where}: id must be lowercase letters, digits or dashes.`);
    if (ids.has(s.id)) console.error(`${where}: duplicate id.`);
    ids.add(s.id);
    if (typeof s.template !== 'function') console.error(`${where}: template must be a function returning HTML.`);
    for (const k of ['a', 'b', 'base', 'accent'])
      if (!/^#[0-9a-f]{6}$/i.test(s.theme?.[k] ?? '')) console.error(`${where}: theme.${k} must be a 6-digit hex color.`);
  }
}
