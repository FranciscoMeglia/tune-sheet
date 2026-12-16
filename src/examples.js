// Example data so people can see a filled sheet ("Load example").

const banks = (prefix, rows) => {
  const o = {};
  for (const [k, ...v] of rows) {
    if (v.length === 1 && typeof v[0] === 'string' && isNaN(v[0])) o[`${prefix}.${k}`] = v[0];
    else {
      const [a, b = a, c = b] = v.map(String);
      o[`${prefix}.${k}.b1`] = a;
      o[`${prefix}.${k}.b2`] = b;
      o[`${prefix}.${k}.b3`] = c;
    }
  }
  return o;
};

export const vbarExample = {
  title: 'ILgoblin Competizione',
  subtitle: 'Name - ILGOBLIN COMPETIZIONE',
  badge: 'VBAR CONTROL EVO',
  brand: 'VBar EVO',
  signature: 'Francisco Meglia',
  'hs.sub': 'VBar Governor',
  'hs.b1': '4380',
  'hs.b2': '5100',
  'hs.b3': '5520',
  ...banks('main', [
    ['exponential', 30], ['agility', 142], ['stick_direct', 71], ['control_response', 40, 40, 60],
    ['gain', 44], ['integral', 60], ['collect_balance', 50, 65, 65], ['stop_support', 10, 15, 15],
    ['lightness', 15, 10, 5], ['i_discharge', 0], ['pitch_pump', 0], ['shiver_filter_hz', 11],
    ['elev_precomp', 0], ['swash_algorithm', 'Optimized Swash V8.2'],
  ]),
  ...banks('tail', [
    ['exponential', 40], ['rotation_rate', 160], ['control_response', 100, 200, 200], ['gain', 28, 30, 30],
    ['proportional', 110], ['integral', 75], ['tail_wag_supr', 0], ['torque_extension', 35],
    ['coll_precomp', 9, 13, 14], ['cycl_precomp', 5, 6, 6], ['preload', 15, 15, 20],
    ['pitchcorrection', 5, 5, 10], ['differential', 10], ['stop_gain_a', 20, 40, 40],
    ['stop_gain_b', 20, 40, 40], ['optimizer_a', 20, 30, 30], ['optimizer_b', 30], ['optimizer', 'Automatic'],
  ]),
  'gov.sub': 'Hobbywing · VBar mode',
  ...banks('gov', [
    ['gain', 17, 16, 16], ['integral', 20], ['basic_throttle', 50, 55, 60], ['coll_ad', 15], ['cyclic_ad', 5],
    ['prop_limit_plus', 20], ['prop_limit_minus', 20], ['coll_dynamic', 0],
  ]),
  'govset.low_throttle_limit': '22',
  'govset.runup_limit': '8',
  'govset.ar_throttle': '10',
  'govset.output_type': 'XLPower Stratos',
  'govset.output_setup': '100 | 100 · Norm.',
  'govset.gear_ratio': '1.000 | 12',
  'govset.mode': 'ESC = Master · RPM = Slave',
  'swash.type': 'HR-3 (120° Rev.)',
  'swash.servos': '333 Hz · 1500/1520 µs',
  'swash.reverse_ch1_3': 'Rev | Rev | Rev',
  'swash.collective': '−90 / +86',
  'swash.cyclic_calib_8': '71',
  'tailset.servo': 'XLPower Stratos',
  'tailset.direction': 'Nor.',
  'tailset.left_limit': '86',
  'tailset.right_limit': '100',
  'mount.sensor': 'Face up · Wire rear',
  'mount.rotation': 'CW main rotor',
  'mount.trims_ch1_3': '0 | 0 | 0',
};

const rfProfile = (n, rollP, pitchP, pitchD, rpm) => {
  const o = {};
  const pid = {
    roll: [rollP, 90, 0, 115, 7, 60, 0],
    pitch: [pitchP, 90, pitchD, 115, 7, 60, 0],
    yaw: [108, 205, 0, 10, 0, null, 0], // no HSI offset on yaw (fixed dash on the sheet)
  };
  const cols = ['p', 'i', 'd', 'ff', 'b', 'o', 'sb'];
  for (const [ax, vals] of Object.entries(pid)) vals.forEach((v, i) => v !== null && (o[`p${n}.pid.${ax}.${cols[i]}`] = String(v)));
  const bw = { roll: [250, 20, 20], pitch: [250, 20, 20], yaw: [250, 30, 30] };
  for (const [ax, vals] of Object.entries(bw)) ['pid', 'd', 'b'].forEach((c, i) => (o[`p${n}.bw.${ax}.${c}`] = String(vals[i])));
  o[`p${n}.tail.cw`] = '70';
  o[`p${n}.tail.ccw`] = '57';
  o[`p${n}.gov.rpm`] = String(rpm);
  Object.assign(o, { [`p${n}.gov.gain`]: '55', [`p${n}.gov.p`]: '18', [`p${n}.gov.i`]: '60', [`p${n}.gov.d`]: '3', [`p${n}.gov.ff`]: '12' });
  return o;
};

const rfRates = (n) => {
  const o = { [`r${n}.ring`]: '150' };
  const rows = { roll: [350, 16, 45], pitch: [350, 16, 45], yaw: [700, 16, 50], coll: ['13.00', 13, 0] };
  for (const [ax, vals] of Object.entries(rows)) ['rate', 'shape', 'expo'].forEach((c, i) => (o[`r${n}.${ax}.${c}`] = String(vals[i])));
  return o;
};

export const rfExample = {
  title: 'ILgoblin Competizione',
  subtitle: "Pilot's File",
  badge: 'NEXUS XR',
  brand: 'Rotorflight',
  signature: 'Francisco Meglia',
  ...rfProfile(1, 85, 100, 70, 1150),
  ...rfProfile(2, 40, 160, 40, 2000),
  ...rfProfile(3, 85, 160, 55, 2100),
  'rates.type': 'Rotorflight Rates',
  ...rfRates(1),
  ...rfRates(2),
  ...rfRates(3),
  'servo.cyclic': '760 µs · 800 Hz',
  'servo.tail': '250 µs · 1700 Hz',
  'gear.main.a': '13',
  'gear.main.b': '125',
  'gear.tail.a': '24',
  'gear.tail.b': '119',
  'rx.packet_rate': '500 Hz',
  'rx.telemetry': '1:4',
  'tags.servos': 'Theta C1 @ 8.4v, Theta T1 @ 8.4v',
  'tags.motor': 'Xnova Lightning 4530-525',
  'tags.blades': 'Azure 700 Xtreme, Azure 115 Xtreme',
  'tags.esc': 'HobbyWing 260A V5',
  notes: 'Tail servo is in Sanwa mode to run at 250us center pulse and a higher refresh rate.',
};
