import {
  ICONS,
  header,
  section,
  grid,
  stack,
  card,
  table,
  keyValues,
  gearRatio,
  equipmentTags,
  notes,
  field,
  footer,
} from '../../sheet/index.js';
import example from './example.js';
import './style.css';

const AXES = ['Roll', 'Pitch', 'Yaw'];

// HSI offset (O) has no yaw equivalent in Rotorflight, so that cell is a fixed dash.
const PID_ROWS = ['Roll', 'Pitch', { label: 'Yaw', fixed: { o: '—' } }];

const tailStopGains = (p) => `
<div class="rf-stop">
  <span class="rf-stop-icon">${ICONS.cw}</span>
  <div>${field(`${p}.tail.cw`, { numeric: true, className: 'rf-big' })}<small>CW</small></div>
  <span class="rf-stop-icon">${ICONS.ccw}</span>
  <div>${field(`${p}.tail.ccw`, { numeric: true, className: 'rf-big' })}<small>CCW</small></div>
</div>`;

const governor = (p) => `
<div class="rf-gov-rpm">${field(`${p}.gov.rpm`, { placeholder: '0000', numeric: true, className: 'huge' })}<span class="unit">rpm</span></div>
<div class="rf-chips">
  ${['Gain', 'P', 'I', 'D', 'FF']
    .map((label) => `<div class="rf-chip">${field(`${p}.gov.${label.toLowerCase()}`, { numeric: true })}<span>${label}</span></div>`)
    .join('')}
</div>`;

const pidProfile = (n) => {
  const p = `p${n}`;
  return `
${section(`PID Profile ${n}`)}
${grid(
  [
    card(
      ['PID gains', 'O = HSI offset', 'SB = Setpoint boost'],
      table(`${p}.pid`, { columns: ['P', 'I', 'D', 'FF', 'B', 'O', 'SB'], rows: PID_ROWS, labelWidth: '64px' })
    ),
    card(['Bandwidth', 'Hz'], table(`${p}.bw`, { columns: ['PID', 'D', 'B'], rows: AXES, labelWidth: '58px' })),
    card('Tail stop<br/>gains', tailStopGains(p)),
    card('Governor', governor(p)),
  ],
  '2.1fr 1.1fr 0.68fr 1.05fr'
)}`;
};

const ratesCard = (n) =>
  card(
    [`Rates ${n}`, `Cyclic ring ${field(`r${n}.ring`, { placeholder: '—', numeric: true, className: 'inl' })}`],
    table(`r${n}`, { columns: ['Rate', 'Shape', 'Expo'], rows: [...AXES, 'Coll.'], labelWidth: '0.8fr' })
  );

const template = () => `
${header({ subtitleIcon: 'user' })}

${pidProfile(1)}
${pidProfile(2)}
${pidProfile(3)}

${section('Rates', { subtitleKey: 'rates.type', subtitlePlaceholder: 'Rates type' })}
${grid([ratesCard(1), ratesCard(2), ratesCard(3)])}

${section('Setup')}
${grid([
  card(
    'Servos',
    keyValues('servo', [
      { label: 'Cyclic', placeholder: '760 µs · 800 Hz' },
      { label: 'Tail', placeholder: '250 µs · 1700 Hz' },
    ])
  ),
  card(
    'Gearing',
    keyValues('gear', [
      { label: 'Main', html: gearRatio('gear.main') },
      { label: 'Tail', html: gearRatio('gear.tail') },
    ])
  ),
  card(
    'Receiver',
    keyValues('rx', [
      { label: 'Packet rate', placeholder: '500 Hz' },
      { label: 'Telemetry', placeholder: '1:4' },
    ])
  ),
])}

${grid(
  [
    stack(
      section('Setup tags'),
      card(
        'Equipment',
        equipmentTags('tags', [
          { label: 'Servos', color: '#3b82f6' },
          { label: 'Motor', color: '#f59e0b' },
          { label: 'Blades', color: '#ef4444' },
          { label: 'ESC', color: '#a855f7' },
        ]),
        { fill: true }
      )
    ),
    stack(section('Setup notes'), card('Notes', notes('notes'), { fill: true })),
  ],
  2
)}

${footer()}`;

/** @type {import('../index.js').SystemDefinition} */
export default {
  id: 'rotorflight',
  name: 'Rotorflight',
  theme: { a: '#8a4a1c', b: '#9a531c', base: '#1c1b1d', accent: '#f7931e' },
  bankDiff: false,
  template,
  example,
};
