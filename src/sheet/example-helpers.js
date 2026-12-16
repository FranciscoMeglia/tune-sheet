/**
 * Helpers to write example data (the "Load example" button) without spelling out every key.
 * They return plain objects of { key: "value" } that can be spread into an example.
 */

/**
 * Values for a bankTable().
 *   number         → same value in every bank        exponential: 30
 *   array          → one value per bank              control_response: [40, 40, 60]
 *   string         → a free-text row                 swash_algorithm: 'Optimized Swash V8.2'
 *
 * @param {string} prefix  Same prefix passed to bankTable().
 * @param {Object<string, number|Array<number|string>|string>} rows  Keyed by row key (slug of the label).
 * @param {number} [banks=3]
 */
export const bankValues = (prefix, rows, banks = 3) => {
  const out = {};
  for (const [row, value] of Object.entries(rows)) {
    if (typeof value === 'string') {
      out[`${prefix}.${row}`] = value;
      continue;
    }
    const perBank = Array.isArray(value) ? value : Array(banks).fill(value);
    perBank.forEach((v, i) => (out[`${prefix}.${row}.b${i + 1}`] = String(v)));
  }
  return out;
};

/**
 * Values for a table(). Each row is an array in column order; use null to skip a cell.
 *
 * @param {string} prefix          Same prefix passed to table().
 * @param {string[]} columnKeys    Column keys in order, e.g. ['p', 'i', 'd'].
 * @param {Object<string, Array<number|string|null>>} rows  Keyed by row key.
 */
export const tableValues = (prefix, columnKeys, rows) => {
  const out = {};
  for (const [row, values] of Object.entries(rows)) {
    values.forEach((v, i) => {
      if (v !== null) out[`${prefix}.${row}.${columnKeys[i]}`] = String(v);
    });
  }
  return out;
};

/**
 * Values for keyValues(): { label_key: value } → { "prefix.label_key": "value" }.
 * @param {string} prefix
 * @param {Object<string, number|string>} values
 */
export const prefixed = (prefix, values) =>
  Object.fromEntries(Object.entries(values).map(([k, v]) => [`${prefix}.${k}`, String(v)]));
