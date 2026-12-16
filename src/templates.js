// Markup for both tune sheets. Every editable value is a <span class="v" data-k="...">.
// Values are filled in by main.js from state, so templates stay pure markup.

const CE = (() => {
  const el = document.createElement('span');
  try {
    el.contentEditable = 'plaintext-only';
    return el.contentEditable === 'plaintext-only' ? 'plaintext-only' : 'true';
  } catch {
    return 'true';
  }
})();

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Editable field */
export const F = (k, ph = '–', cls = '') =>
  `<span class="v ${cls}" data-k="${k}" data-ph="${esc(ph)}" contenteditable="${CE}" spellcheck="false"></span>`;

/** Multi-value field rendered as pills (tags) or bullets (notes) */
const L = (k, mode, ph, color = '') =>
  `<div class="lf lf-${mode}" data-k="${k}" data-mode="${mode}" data-ph="${esc(ph)}" style="--tag:${color}"></div>`;

const slug = (s) =>
  s
    .replace(/\+\s*$/, ' plus')
    .replace(/[–-]\s*$/, ' minus')
    .toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

const ICON = {
  chip: `<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3.5" y="3.5" width="9" height="9" rx="1.5"/><rect x="6" y="6" width="4" height="4" fill="currentColor" stroke="none"/><path d="M6 1.5v2M10 1.5v2M6 12.5v2M10 12.5v2M1.5 6h2M1.5 10h2M12.5 6h2M12.5 10h2"/></svg>`,
  user: `<svg viewBox="0 0 20 20" width="20" height="20"><circle cx="10" cy="10" r="10" fill="currentColor"/><circle cx="10" cy="8" r="3.2" fill="#1b1b1f"/><path d="M4.6 16a6.2 6.2 0 0 1 10.8 0" fill="#1b1b1f"/></svg>`,
  cw: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v5h-5"/></svg>`,
  ccw: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.34-5.66"/><path d="M4 4v5h5"/></svg>`,
};

const header = ({ userIcon }) => `
<header class="hd">
  <div class="photo" data-photo>
    <img alt="" draggable="false" />
    <div class="photo-ph">Click or drop a photo<br/>of your model<br/><small>Transparent PNG works best</small></div>
  </div>
  <div class="ttl">
    <h1>${F('title', 'Model name')}</h1>
    <div class="sub">${userIcon ? `<span class="sub-ic">${ICON.user}</span>` : ''}${F('subtitle', 'Subtitle / pilot')}</div>
    <div class="badge">${ICON.chip}${F('badge', 'CONTROLLER')}</div>
  </div>
  <div class="brand">
    <div class="ts">Tune Sheet</div>
    ${F('brand', 'System')}
  </div>
</header>`;

const sec = (title, subKey, subPh) => `
<div class="sec"><h2>${title}</h2>${subKey ? F(subKey, subPh, 'sec-sub') : ''}<i></i></div>`;

const card = (label, body, cls = '') => `
<div class="card ${cls}">${label ? `<div class="cl">${label}</div>` : ''}${body}</div>`;

/** Generic grid table of numeric values. cols: [{k,label}], rows: [{k,label, fixed?}] -> key `${prefix}.${row}.${col}`.
 *  `fixed` maps a column to static (non-editable) text, for parameters that don't exist on that axis. */
const table = (prefix, cols, rows, { labelW = '1.1fr', colW = '1fr', cls = '' } = {}) => {
  let h = `<div class="tbl ${cls}" style="grid-template-columns:minmax(0, ${labelW}) repeat(${cols.length}, minmax(0, ${colW}))"><span></span>`;
  h += cols.map((c) => `<span class="th">${c.label}</span>`).join('');
  for (const r of rows) {
    h += `<span class="rl">${r.label}</span>`;
    h += cols
      .map((c) => `<span class="td">${r.fixed?.[c.k] ?? F(`${prefix}.${r.k}.${c.k}`, '–', 'num')}</span>`)
      .join('');
  }
  return h + '</div>';
};

/** Key/value rows: [label, placeholder, customHtml?, numeric?] */
const kv = (prefix, rows) =>
  `<div class="kv">${rows
    .map(
      ([label, ph, custom, num]) =>
        `<div class="kvr"><span class="rl">${label}</span><span class="kvv">${custom ?? F(`${prefix}.${slug(label)}`, ph, num ? 'num' : '')}</span></div>`
    )
    .join('')}</div>`;

const signature = () => `
<div class="sig"><div class="sig-l">Setup by</div>${F('signature', 'Your signature', 'sig-v')}</div>`;

/* ───────────────────────── ROTORFLIGHT ───────────────────────── */

const AX = [
  { k: 'roll', label: 'Roll' },
  { k: 'pitch', label: 'Pitch' },
  { k: 'yaw', label: 'Yaw' },
];

// HSI offset (O) has no yaw equivalent in Rotorflight, so that cell is a fixed dash
const PID_AX = [AX[0], AX[1], { ...AX[2], fixed: { o: '—' } }];

const rfProfile = (n) => {
  const p = `p${n}`;
  const pidCols = ['P', 'I', 'D', 'FF', 'B', 'O', 'SB'].map((l) => ({ k: l.toLowerCase(), label: l }));
  const bwCols = ['PID', 'D', 'B'].map((l) => ({ k: l.toLowerCase(), label: l }));
  const chips = ['Gain', 'P', 'I', 'D', 'FF']
    .map((l) => `<div class="chip">${F(`${p}.gov.${l.toLowerCase()}`, '–', 'num')}<span>${l}</span></div>`)
    .join('');
  return `
  ${sec(`PID Profile ${n}`)}
  <div class="grid rf-prof">
    ${card('PID gains <b>·</b> O = HSI offset <b>·</b> SB = Setpoint boost', table(`${p}.pid`, pidCols, PID_AX, { labelW: '64px' }))}
    ${card('Bandwidth <b>·</b> Hz', table(`${p}.bw`, bwCols, AX, { labelW: '58px' }))}
    ${card(
      'Tail stop<br/>gains',
      `<div class="stop">
        <span class="stop-ic">${ICON.cw}</span><div>${F(`${p}.tail.cw`, '–', 'big num')}<small>CW</small></div>
        <span class="stop-ic">${ICON.ccw}</span><div>${F(`${p}.tail.ccw`, '–', 'big num')}<small>CCW</small></div>
      </div>`
    )}
    ${card(
      'Governor',
      `<div class="gov-rpm">${F(`${p}.gov.rpm`, '0000', 'huge num')}<span>rpm</span></div><div class="chips">${chips}</div>`
    )}
  </div>`;
};

const rfRates = (n) => {
  const cols = ['Rate', 'Shape', 'Expo'].map((l) => ({ k: l.toLowerCase(), label: l }));
  const rows = [...AX, { k: 'coll', label: 'Coll.' }];
  return card(`Rates ${n} <b>·</b> Cyclic ring ${F(`r${n}.ring`, '—', 'inl num')}`, table(`r${n}`, cols, rows, { labelW: '0.8fr' }));
};

const gear = (k) =>
  `${F(`gear.${k}.a`, '13', 'gear num')}<span class="gsep">:</span>${F(`gear.${k}.b`, '125', 'gear num')}<span class="ratio" data-ratio="${k}"></span>`;

export const rotorflight = () => `
${header({ userIcon: true })}
${rfProfile(1)}
${rfProfile(2)}
${rfProfile(3)}
${sec('Rates', 'rates.type', 'Rates type')}
<div class="grid g3">${rfRates(1)}${rfRates(2)}${rfRates(3)}</div>
${sec('Setup')}
<div class="grid g3">
  ${card('Servos', kv('servo', [['Cyclic', '760 µs · 800 Hz'], ['Tail', '250 µs · 1700 Hz']]))}
  ${card('Gearing', kv('gear', [['Main', '', gear('main')], ['Tail', '', gear('tail')]]))}
  ${card('Receiver', kv('rx', [['Packet rate', '500 Hz'], ['Telemetry', '1:4']]))}
</div>
<div class="grid g2-tags">
  <div>
    ${sec('Setup tags')}
    ${card(
      'Equipment',
      `<div class="tags">
        ${[
          ['Servos', '#3b82f6'],
          ['Motor', '#f59e0b'],
          ['Blades', '#ef4444'],
          ['ESC', '#a855f7'],
        ]
          .map(
            ([l, c]) =>
              `<span class="tag-l"><i style="background:${c}"></i>${l}</span>${L(`tags.${slug(l)}`, 'tags', '+ add (comma separated)', c)}`
          )
          .join('')}
      </div>`,
      'fill'
    )}
  </div>
  <div>
    ${sec('Setup notes')}
    ${card('Notes', L('notes', 'notes', '+ add notes (one per line)'), 'fill')}
  </div>
</div>
<footer class="ft"><span></span>${signature()}</footer>`;

/* ───────────────────────── VBAR ───────────────────────── */

const BANKS = [1, 2, 3].map((n) => ({ k: `b${n}`, label: `B${n}` }));

const bankTable = (prefix, rows) => {
  let h = `<div class="tbl banks" style="grid-template-columns:minmax(0, 1fr) repeat(3, 58px)"><span></span>`;
  h += BANKS.map((c) => `<span class="th">${c.label}</span>`).join('');
  for (const r of rows) {
    if (typeof r === 'string' && r.startsWith('#')) {
      h += `<span class="tsub">${r.slice(1)}</span>`;
      continue;
    }
    const [label, type, ph] = r;
    const rk = `${prefix}.${slug(label)}`;
    h += `<span class="rl">${label}</span>`;
    if (type === 'text') h += `<span class="td span3">${F(rk, ph)}</span>`;
    else h += BANKS.map((b) => `<span class="td" data-row="${rk}">${F(`${rk}.${b.k}`, '–', 'num')}</span>`).join('');
  }
  return h + '</div>';
};

const MAIN_ROWS = [
  ['Exponential'], ['Agility'], ['Stick Direct'], ['Control Response'], ['Gain'], ['Integral'],
  ['Collect. Balance'], ['Stop Support'],
  '#Main extended',
  ['Lightness'], ['I Discharge'], ['Pitch Pump'], ['Shiver Filter (Hz)'], ['Elev. Precomp.'],
  ['Swash Algorithm', 'text', 'Optimized Swash V8.2'],
];

const TAIL_ROWS = [
  ['Exponential'], ['Rotation Rate'], ['Control Response'], ['Gain'], ['Proportional'], ['Integral'],
  ['Tail Wag Supr.'], ['Torque Extension'], ['Coll. Precomp.'], ['Cycl. Precomp.'],
  '#Tail extended',
  ['Preload'], ['Pitchcorrection'], ['Differential'], ['Stop Gain A'], ['Stop Gain B'],
  ['Optimizer A'], ['Optimizer B'],
  ['Optimizer', 'text', 'Automatic'],
];

const GOV_ROWS = [
  ['Gain'], ['Integral'], ['Basic Throttle'], ['Coll. Ad'], ['Cyclic Ad'], ['Prop. Limit +'], ['Prop. Limit –'], ['Coll. Dynamic'],
];

export const vbar = () => `
${header({ userIcon: false })}
${sec('Headspeed', 'hs.sub', 'VBar Governor')}
<div class="grid g3">
  ${[1, 2, 3]
    .map((n) => card('', `<div class="bank"><span class="cl">Bank ${n}</span><span class="bank-v">${F(`hs.b${n}`, '0000', 'huge num')}<span>rpm</span></span></div>`, 'bank-card'))
    .join('')}
</div>
<div class="grid g2">
  <div>${sec('Main Rotor')}${card('Stick <b>·</b> Control loop <b>·</b> Output', bankTable('main', MAIN_ROWS))}</div>
  <div>${sec('Tail Rotor')}${card('Stick <b>·</b> Control loop <b>·</b> Output', bankTable('tail', TAIL_ROWS))}</div>
</div>
${sec('Governor', 'gov.sub', 'Hobbywing · VBar mode')}
<div class="grid g-gov">
  ${card('Control loop <b>·</b> Output', bankTable('gov', GOV_ROWS))}
  ${card(
    'Governor setup',
    kv('govset', [
      ['Low Throttle Limit', '22', null, true], ['Runup Limit', '8', null, true], ['AR Throttle', '10', null, true], ['Output Type', 'XLPower Stratos'],
      ['Output Setup', '100 | 100 · Norm.'], ['Gear Ratio', '1.000 | 12'], ['Mode', 'ESC = Master · RPM = Slave'],
    ])
  )}
</div>
${sec('Setup')}
<div class="grid g3">
  ${card('Swashplate', kv('swash', [['Type', 'HR-3 (120°)'], ['Servos', '333 Hz · 1520 µs'], ['Reverse Ch1–3', 'Nor | Nor | Nor'], ['Collective', '−12 / +12'], ['Cyclic Calib. @ 8°', '–', null, true]]))}
  ${card('Tail', kv('tailset', [['Servo', 'Model'], ['Direction', 'Nor.'], ['Left Limit', '–', null, true], ['Right Limit', '–', null, true]]))}
  ${card('Mounting', kv('mount', [['Sensor', 'Face up · Wire rear'], ['Rotation', 'CW main rotor'], ['Trims Ch1–3', '0 | 0 | 0']]))}
</div>
<footer class="ft">
  <span class="legend"><i></i>Values that change between banks</span>
  ${signature()}
</footer>`;
