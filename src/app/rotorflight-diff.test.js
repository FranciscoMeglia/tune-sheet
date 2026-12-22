import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRotorflightDiff } from './rotorflight-diff.js';

test('maps Rotorflight PID and rate profile values to sheet keys', () => {
  const diff = `# name: M4 MAX Jonas W
set name = M4 MAX Jonas W
set tail_rotor_gear_ratio = 22,99
profile 0
set roll_p_gain = 60
set pitch_i_gain = 110
set yaw_ccw_stop_gain = 75
profile 1
set roll_p_gain = 80
rateprofile 0
set rates_type = ACTUAL
set roll_rc_rate = 17
set roll_srate = 25
set collective_rc_rate = 56
set collective_srate = 56
rateprofile 1
set rates_type = ACTUAL
set roll_rc_rate = 20
`;
  const result = parseRotorflightDiff(diff);
  assert.equal(result.values.title, 'M4 MAX Jonas W');
  assert.equal(result.values['p1.pid.roll.p'], '60');
  assert.equal(result.values['p1.pid.pitch.i'], '110');
  assert.equal(result.values['p1.tail.ccw'], '75');
  assert.equal(result.values['p2.pid.roll.p'], '80');
  assert.equal(result.values['r1.roll.rate'], '17');
  assert.equal(result.values['r1.roll.shape'], '25');
  assert.equal(result.values['r1.coll.rate'], '56');
  assert.equal(result.values['r2.roll.rate'], '20');
  assert.equal(result.values['rates.type'], 'ACTUAL rates');
});

test('maps servo groups to center pulse and update rate only', () => {
  const result = parseRotorflightDiff(`servo 1 1500 -500 500 500 500 333 0 3
servo 2 1510 -450 450 500 500 333 0 3
servo 3 1490 -400 400 500 500 333 0 3
servo 4 750 -250 250 250 250 560 0 0`);
  assert.equal(result.values['servo.cyclic'], undefined);
  assert.equal(result.values['servo.tail'], '750 µs · 560 Hz');
  const consistent = parseRotorflightDiff(`servo 1 1500 -500 500 500 500 333 0 3
servo 2 1500 -500 500 500 500 333 0 3
servo 3 1500 -500 500 500 500 333 0 3
servo 4 750 -250 250 250 250 560 0 0`);
  assert.equal(consistent.values['servo.cyclic'], '1500 µs · 333 Hz');
  assert.equal(consistent.values['servo.tail'], '750 µs · 560 Hz');
});

test('maps CRSF packet rate and telemetry ratio only when configured', () => {
  const configured = parseRotorflightDiff(`profile 2
set crsf_telemetry_link_rate = 500
set crsf_telemetry_link_ratio = 4`);
  assert.equal(configured.values['rx.packet_rate'], '500 Hz');
  assert.equal(configured.values['rx.telemetry'], '1:4');

  const absent = parseRotorflightDiff('set serialrx_provider = CRSF');
  assert.equal(absent.values['rx.packet_rate'], undefined);
  assert.equal(absent.values['rx.telemetry'], undefined);
});

test('warns when visible profiles are exceeded and draft is marked unsafe', () => {
  const result = parseRotorflightDiff(`# NOT FLIGHT-READY migration draft\nprofile 4\nset roll_p_gain = 99\nrateprofile 5\nset rates_type = ACTUAL`);
  assert.equal(result.values['p1.pid.roll.p'], undefined);
  assert.equal(result.values['r1.roll.rate'], undefined);
  assert.ok(result.warnings.some((warning) => warning.includes('PID profiles')));
  assert.ok(result.warnings.some((warning) => warning.includes('rate profiles')));
  assert.ok(result.warnings.some((warning) => warning.includes('non-flight-ready')));
});
