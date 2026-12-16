/**
 * Low-level field markup.
 *
 * Every value on a sheet is an editable element identified by a key (`data-k`).
 * Keys are what gets saved, so once a sheet is published its keys must not change
 * or people would lose their saved values.
 */

// `plaintext-only` keeps pasted formatting out of the sheet; fall back where unsupported.
const EDITABLE = (() => {
  const el = document.createElement('span');
  try {
    el.contentEditable = 'plaintext-only';
    return el.contentEditable === 'plaintext-only' ? 'plaintext-only' : 'true';
  } catch {
    return 'true';
  }
})();

/** Escapes text for use inside HTML attributes and content. */
export const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/**
 * Turns a label into a key segment: "Coll. Precomp." -> "coll_precomp".
 * A trailing "+" / "–" becomes "plus" / "minus" so "Prop. Limit +" and "Prop. Limit –" don't collide.
 */
export const slug = (label) =>
  label
    .replace(/\+\s*$/, ' plus')
    .replace(/[–-]\s*$/, ' minus')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');

/**
 * A single-line editable value.
 *
 * @param {string} key                 Storage key, e.g. "main.gain.b1".
 * @param {object} [options]
 * @param {string} [options.placeholder="–"]  Shown while empty (never exported).
 * @param {boolean} [options.numeric=false]   Only digits, "." "," "+" "-" can be typed.
 * @param {string} [options.className]        Extra classes for styling.
 */
export const field = (key, { placeholder = '–', numeric = false, className = '' } = {}) => {
  const classes = ['v', numeric && 'num', className].filter(Boolean).join(' ');
  return `<span class="${classes}" data-k="${key}" data-ph="${escapeHtml(placeholder)}" contenteditable="${EDITABLE}" spellcheck="false"></span>`;
};

/**
 * A multi-value field. Shown as pills ("tags", comma separated) or bullets ("notes", one per line)
 * and edited as plain text when clicked.
 *
 * @param {string} key
 * @param {object} options
 * @param {'tags'|'notes'} options.mode
 * @param {string} options.placeholder
 * @param {string} [options.color]  Pill color for tags.
 */
export const listField = (key, { mode, placeholder, color = '' }) =>
  `<div class="lf lf-${mode}" data-k="${key}" data-mode="${mode}" data-ph="${escapeHtml(placeholder)}" style="--tag:${color}"></div>`;
