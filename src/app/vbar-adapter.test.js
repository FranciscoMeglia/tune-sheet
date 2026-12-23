import test from 'node:test';
import assert from 'node:assert/strict';
import { parseVbarSetup } from './vbar-parser.js';
import { vbarToSheet } from './vbar-adapter.js';
import { setupFile } from './vbar-test-setups.js';
import example from '../systems/vbar/example.js';

const setup = (name) => parseVbarSetup(setupFile(name));
const banks = (values, key) => [1, 2, 3].map((n) => values[`${key}.b${n}`]);

// Sheet fields that can't be read from the file: left for the user.
const NOT_IN_FILE = [
  'title', 'signature', 'badge', 'brand', 'hs.sub', 'gov.sub', 'main.swash_algorithm', 'tail.optimizer',
  'govset.output_type', 'govset.mode', 'swash.type', 'swash.servos', 'mount.sensor', 'mount.rotation',
];

test('fills every sheet field the file has, and only those', () => {
  const { values, importedCount } = vbarToSheet(setup('goblin'));
  assert.deepEqual([...Object.keys(values), ...NOT_IN_FILE].sort(), Object.keys(example).sort());
  assert.equal(importedCount, Object.keys(values).length);
});

test('formats the Goblin (tail servo) for the sheet', () => {
  const { values } = vbarToSheet(setup('goblin'));
  assert.equal(values.subtitle, 'Name - Neu 700 _800');
  assert.deepEqual([values['hs.b1'], values['hs.b2'], values['hs.b3']], ['1500', '1900', '2200']);
  assert.deepEqual(banks(values, 'main.gain'), ['92', '96', '100']);
  assert.deepEqual(banks(values, 'tail.preload'), ['20', '30', '10']);
  assert.deepEqual(banks(values, 'gov.prop_limit_minus'), ['30', '40', '10']);
  assert.equal(values['govset.gear_ratio'], '9.170 | 5');
  assert.equal(values['govset.output_setup'], '100 | 100');
  assert.equal(values['swash.collective'], '−88 / +81');
  assert.equal(values['swash.reverse_ch1_3'], 'Nor | Rev | Nor');
  assert.equal(values['tailset.right_limit'], '112');
});

test('formats the Stratos (tail motor) and keeps zeros', () => {
  const { values } = vbarToSheet(setup('stratos'));
  assert.deepEqual(banks(values, 'tail.torque_extension'), ['10', '30', '20']);
  assert.deepEqual(banks(values, 'gov.coll_dynamic'), ['0', '0', '0']);
  assert.equal(values['govset.ar_throttle'], '0');
  assert.equal(values['govset.gear_ratio'], '1.000 | 12');
});

test('keeps what was entered by hand', () => {
  const current = {
    title: 'My heli', subtitle: 'Pilot', signature: 'Me', 'swash.type': 'H-3', 'main.gain.b1': '1',
    'govset.output_setup': '80 | 90 · Rev.',
  };
  const { values } = vbarToSheet(setup('goblin'), current);
  for (const key of ['title', 'subtitle', 'signature', 'swash.type']) assert.equal(values[key], current[key]);
  assert.equal(values['main.gain.b1'], '92');
  assert.equal(values['govset.output_setup'], '100 | 100 · Rev.');
});

test('unknown codes are left empty, not guessed or carried over', () => {
  const file = setupFile('goblin');
  file[404 * 4 + 1] = 2; // RPM Range
  file[343 * 4 + 1] = 5; // Tail Servo
  const { values } = vbarToSheet(parseVbarSetup(file), { 'hs.b1': '1800', 'tailset.servo': 'Other' });
  assert.equal(values['hs.b1'], undefined);
  assert.equal(values['tailset.servo'], undefined);
});
