import { header, section, grid, stack, card, bankTable, keyValues, field, footer } from '../../sheet/index.js';
import example from './example.js';
import './style.css';

const LOOP = ['Stick', 'Control loop', 'Output'];

const MAIN_ROTOR = [
  'Exponential',
  'Agility',
  'Stick Direct',
  'Control Response',
  'Gain',
  'Integral',
  'Collect. Balance',
  'Stop Support',
  { heading: 'Main extended' },
  'Lightness',
  'I Discharge',
  'Pitch Pump',
  'Shiver Filter (Hz)',
  'Elev. Precomp.',
  { label: 'Swash Algorithm', text: true, placeholder: 'Optimized Swash V8.2' },
];

/**
 * The radio names some tail parameters differently depending on whether the tail has a motor or
 * a servo. The keys are the same in both cases, so switching never loses values.
 */
const tailRotor = (motorTail) => [
  'Exponential',
  'Rotation Rate',
  'Control Response',
  'Gain',
  'Proportional',
  'Integral',
  'Tail Wag Supr.',
  ...(motorTail ? ['Torque Extension'] : []),
  'Coll. Precomp.',
  'Cycl. Precomp.',
  { heading: 'Tail extended' },
  { key: 'preload', label: motorTail ? 'Preload' : 'I Limiter' },
  { key: 'pitchcorrection', label: motorTail ? 'Pitchcorrection' : 'I Discharge' },
  'Differential',
  'Stop Gain A',
  'Stop Gain B',
  'Optimizer A',
  'Optimizer B',
  { label: 'Optimizer', text: true, placeholder: 'Automatic' },
];

const GOVERNOR = ['Gain', 'Integral', 'Basic Throttle', 'Coll. Ad', 'Cyclic Ad', 'Prop. Limit +', 'Prop. Limit –', 'Coll. Dynamic'];

/** Big headspeed number per bank. */
const headspeedCard = (bank) =>
  card(
    '',
    `<div class="vbar-bank">
      <span class="cl">Bank ${bank}</span>
      <span class="vbar-bank-value">${field(`hs.b${bank}`, { placeholder: '0000', numeric: true, className: 'huge' })}<span class="unit">rpm</span></span>
    </div>`,
    { className: 'vbar-bank-card' }
  );

const template = ({ motorTail }) => `
${header()}

${section('Headspeed', { subtitleKey: 'hs.sub', subtitlePlaceholder: 'VBar Governor' })}
${grid([1, 2, 3].map(headspeedCard))}

${grid(
  [
    stack(section('Main Rotor'), card(LOOP, bankTable('main', MAIN_ROTOR))),
    stack(section('Tail Rotor'), card(LOOP, bankTable('tail', tailRotor(motorTail)))),
  ],
  2,
  { alignTop: true }
)}

${section('Governor', { subtitleKey: 'gov.sub', subtitlePlaceholder: 'Hobbywing · VBar mode' })}
${grid(
  [
    card(['Control loop', 'Output'], bankTable('gov', GOVERNOR)),
    card(
      'Governor setup',
      keyValues('govset', [
        { label: 'Low Throttle Limit', placeholder: '22', numeric: true },
        { label: 'Runup Limit', placeholder: '8', numeric: true },
        { label: 'AR Throttle', placeholder: '10', numeric: true },
        { label: 'Output Type', placeholder: 'XLPower Stratos' },
        { label: 'Output Setup', placeholder: '100 | 100 · Norm.' },
        { label: 'Gear Ratio', placeholder: '1.000 | 12' },
        { label: 'Mode', placeholder: 'ESC = Master · RPM = Slave' },
      ])
    ),
  ],
  '1.25fr 1fr'
)}

${section('Setup')}
${grid([
  card(
    'Swashplate',
    keyValues('swash', [
      { label: 'Type', placeholder: 'HR-3 (120°)' },
      { label: 'Servos', placeholder: '333 Hz · 1520 µs' },
      { label: 'Reverse Ch1–3', placeholder: 'Nor | Nor | Nor' },
      { label: 'Collective', placeholder: '−12 / +12' },
      { label: 'Cyclic Calib. @ 8°', numeric: true },
    ])
  ),
  card(
    'Tail',
    keyValues('tailset', [
      { label: 'Servo', placeholder: 'Model' },
      { label: 'Direction', placeholder: 'Nor.' },
      { label: 'Left Limit', numeric: true },
      { label: 'Right Limit', numeric: true },
    ])
  ),
  card(
    'Mounting',
    keyValues('mount', [
      { label: 'Sensor', placeholder: 'Face up · Wire rear' },
      { label: 'Rotation', placeholder: 'CW main rotor' },
      { label: 'Trims Ch1–3', placeholder: '0 | 0 | 0' },
    ])
  ),
])}

${footer({ legend: 'Values that change between banks' })}`;

/** @type {import('../index.js').SystemDefinition} */
export default {
  id: 'vbar',
  name: 'VBar EVO',
  theme: { a: '#9b1c1c', b: '#1e3a8a', base: '#1a1a1e', accent: '#ef4444' },
  bankDiff: true,
  template,
  example,
};
