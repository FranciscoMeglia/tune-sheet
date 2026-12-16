/**
 * Building blocks for tune sheets. A system's template is just these functions composed
 * into an HTML string. See README.md → "Adding a flybarless system".
 */
import { field, listField, slug } from './fields.js';

export const ICONS = {
  chip: `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3.5" y="3.5" width="9" height="9" rx="1.5"/><rect x="6" y="6" width="4" height="4" fill="currentColor" stroke="none"/><path d="M6 1.5v2M10 1.5v2M6 12.5v2M10 12.5v2M1.5 6h2M1.5 10h2M12.5 6h2M12.5 10h2"/></svg>`,
  user: `<svg viewBox="0 0 20 20" width="20" height="20"><circle cx="10" cy="10" r="10" fill="currentColor"/><circle cx="10" cy="8" r="3.2" fill="#1b1b1f"/><path d="M4.6 16a6.2 6.2 0 0 1 10.8 0" fill="#1b1b1f"/></svg>`,
  cw: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v5h-5"/></svg>`,
  ccw: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.34-5.66"/><path d="M4 4v5h5"/></svg>`,
};

/** Accepts "Label" or { key, label, ... } and always returns an object with a key. */
const toItem = (item) => (typeof item === 'string' ? { key: slug(item), label: item } : { key: slug(item.label), ...item });

/** "a · b · c" separator used in card labels. */
const joinLabel = (label) => (Array.isArray(label) ? label.join(' <b>·</b> ') : label);

/** Wraps each track in minmax(0, …) so content can never widen a column. */
const tracks = (columns) =>
  typeof columns === 'number'
    ? `repeat(${columns}, minmax(0, 1fr))`
    : columns
        .split(/\s+/)
        .map((t) => `minmax(0, ${t})`)
        .join(' ');

/* ───────────── layout ───────────── */

/**
 * Top of the sheet: model photo, title, subtitle, controller badge and "Tune Sheet" brand.
 * Keys: title, subtitle, badge, brand.
 */
export const header = ({ subtitleIcon = null } = {}) => `
<header class="hd">
  <div class="photo" data-photo>
    <img alt="" draggable="false" />
    <div class="photo-ph">Click or drop a photo<br/>of your model<br/><small>Transparent PNG works best</small></div>
  </div>
  <div class="ttl">
    <h1>${field('title', { placeholder: 'Model name' })}</h1>
    <div class="sub">${subtitleIcon ? `<span class="sub-ic">${ICONS[subtitleIcon]}</span>` : ''}${field('subtitle', { placeholder: 'Subtitle / pilot' })}</div>
    <div class="badge">${ICONS.chip}${field('badge', { placeholder: 'CONTROLLER' })}</div>
  </div>
  <div class="brand">
    <div class="ts">Tune Sheet</div>
    ${field('brand', { placeholder: 'System' })}
  </div>
</header>`;

/**
 * Section title with a rule, e.g. "MAIN ROTOR ────". Optionally with an editable subtitle.
 * @param {string} title
 * @param {object} [options]
 * @param {string} [options.subtitleKey]
 * @param {string} [options.subtitlePlaceholder]
 */
export const section = (title, { subtitleKey, subtitlePlaceholder = '' } = {}) => `
<div class="sec"><h2>${title}</h2>${subtitleKey ? field(subtitleKey, { placeholder: subtitlePlaceholder, className: 'sec-sub' }) : ''}<i></i></div>`;

/**
 * Lays items out side by side.
 * @param {string[]} items
 * @param {number|string} [columns=3]  A count, or relative widths like "2.1fr 1.1fr 0.68fr".
 * @param {object} [options]
 * @param {boolean} [options.alignTop=false]  Let items keep their own height instead of stretching.
 */
export const grid = (items, columns = 3, { alignTop = false } = {}) =>
  `<div class="grid" style="grid-template-columns:${tracks(columns)}${alignTop ? ';align-items:start' : ''}">${items.join('')}</div>`;

/** Stacks parts vertically inside one grid cell (e.g. a section title above its card). */
export const stack = (...parts) => `<div>${parts.join('')}</div>`;

/**
 * A rounded panel.
 * @param {string|string[]} label  Small caps title; an array is joined with " · ".
 * @param {string} body
 * @param {object} [options]
 * @param {boolean} [options.fill=false]  Grow to the height of its grid row.
 * @param {string} [options.className]
 */
export const card = (label, body, { fill = false, className = '' } = {}) => {
  const classes = ['card', fill && 'fill', className].filter(Boolean).join(' ');
  return `<div class="${classes}">${label ? `<div class="cl">${joinLabel(label)}</div>` : ''}${body}</div>`;
};

/* ───────────── value layouts ───────────── */

/**
 * A grid of numeric values. Key of each cell: `${prefix}.${row.key}.${column.key}`.
 *
 * @param {string} prefix
 * @param {object} options
 * @param {Array<string|{label:string,key?:string}>} options.columns
 * @param {Array<string|{label:string,key?:string,fixed?:Object<string,string>}>} options.rows
 *        `fixed` maps a column key to static text, for a parameter that doesn't exist on that row.
 * @param {string} [options.labelWidth="1.1fr"]
 * @param {string} [options.columnWidth="1fr"]
 */
export const table = (prefix, { columns, rows, labelWidth = '1.1fr', columnWidth = '1fr' }) => {
  const cols = columns.map(toItem);
  const head = cols.map((c) => `<span class="th">${c.label}</span>`).join('');
  const body = rows
    .map(toItem)
    .map((row) => {
      const cells = cols
        .map((c) => `<span class="td">${row.fixed?.[c.key] ?? field(`${prefix}.${row.key}.${c.key}`, { numeric: true })}</span>`)
        .join('');
      return `<span class="rl">${row.label}</span>${cells}`;
    })
    .join('');
  return `<div class="tbl" style="grid-template-columns:minmax(0, ${labelWidth}) repeat(${cols.length}, minmax(0, ${columnWidth}))"><span></span>${head}${body}</div>`;
};

/**
 * Rows of numeric values per bank / profile (B1, B2, B3…). Key of each cell: `${prefix}.${row}.b${n}`.
 * Values that differ between banks get highlighted when the system enables `bankDiff`.
 *
 * Rows can be:
 * - "Label"                                     a numeric row
 * - { label, text: true, placeholder }          one free-text value spanning all banks (key `${prefix}.${row}`)
 * - { heading: "Extended" }                     a small divider heading
 *
 * @param {string} prefix
 * @param {Array<string|object>} rows
 * @param {object} [options]
 * @param {number} [options.banks=3]
 */
export const bankTable = (prefix, rows, { banks = 3 } = {}) => {
  const bankKeys = Array.from({ length: banks }, (_, i) => i + 1);
  const head = bankKeys.map((n) => `<span class="th">B${n}</span>`).join('');
  const body = rows
    .map((item) => {
      if (item.heading) return `<span class="tsub">${item.heading}</span>`;
      const row = toItem(item);
      const key = `${prefix}.${row.key}`;
      const cells = row.text
        ? `<span class="td span-all" style="grid-column: span ${banks}">${field(key, { placeholder: row.placeholder })}</span>`
        : bankKeys.map((n) => `<span class="td" data-row="${key}">${field(`${key}.b${n}`, { numeric: true })}</span>`).join('');
      return `<span class="rl">${row.label}</span>${cells}`;
    })
    .join('');
  return `<div class="tbl banks" style="grid-template-columns:minmax(0, 1fr) repeat(${banks}, 58px)"><span></span>${head}${body}</div>`;
};

/**
 * Label / value rows. Key of each value: `${prefix}.${slug(label)}`.
 *
 * @param {string} prefix
 * @param {Array<{label:string, placeholder?:string, numeric?:boolean, html?:string}>} rows
 *        `html` replaces the default single field (e.g. with gearRatio()).
 */
export const keyValues = (prefix, rows) =>
  `<div class="kv">${rows
    .map(
      ({ label, placeholder, numeric, html }) =>
        `<div class="kvr"><span class="rl">${label}</span><span class="kvv">${html ?? field(`${prefix}.${slug(label)}`, { placeholder, numeric })}</span></div>`
    )
    .join('')}</div>`;

/**
 * "13:125 · 9.62:1": two tooth counts and the ratio, computed automatically.
 * Keys: `${key}.a` (pinion) and `${key}.b` (main gear).
 */
export const gearRatio = (key, { placeholders = ['13', '125'] } = {}) =>
  `${field(`${key}.a`, { placeholder: placeholders[0], numeric: true, className: 'gear' })}<span class="gsep">:</span>` +
  `${field(`${key}.b`, { placeholder: placeholders[1], numeric: true, className: 'gear' })}<span class="ratio" data-ratio="${key}"></span>`;

/**
 * Colored equipment tags (servos, motor, blades…). Key of each group: `${prefix}.${slug(label)}`.
 * @param {string} prefix
 * @param {Array<{label:string, color:string}>} groups
 */
export const equipmentTags = (prefix, groups) =>
  `<div class="tags">${groups
    .map(
      ({ label, color }) =>
        `<span class="tag-l"><i style="background:${color}"></i>${label}</span>` +
        listField(`${prefix}.${slug(label)}`, { mode: 'tags', placeholder: '+ add (comma separated)', color })
    )
    .join('')}</div>`;

/** Free-form notes, one bullet per line. */
export const notes = (key) => listField(key, { mode: 'notes', placeholder: '+ add notes (one per line)' });

/**
 * Bottom of the sheet: optional legend on the left and the "Setup by" signature (key: signature).
 * @param {object} [options]
 * @param {string} [options.legend]  e.g. "Values that change between banks" (hidden when highlighting is off).
 */
export const footer = ({ legend } = {}) => `
<footer class="ft">
  ${legend ? `<span class="legend"><i></i>${legend}</span>` : '<span></span>'}
  <div class="sig"><div class="sig-l">Setup by</div>${field('signature', { placeholder: 'Your signature', className: 'sig-v' })}</div>
</footer>`;
