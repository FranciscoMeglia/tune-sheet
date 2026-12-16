import { tableValues, prefixed } from '../../sheet/example-helpers.js';

const PID = ['p', 'i', 'd', 'ff', 'b', 'o', 'sb'];

const profile = (n, { rollP, pitchP, pitchD, rpm }) => ({
  ...tableValues(`p${n}.pid`, PID, {
    roll: [rollP, 90, 0, 115, 7, 60, 0],
    pitch: [pitchP, 90, pitchD, 115, 7, 60, 0],
    yaw: [108, 205, 0, 10, 0, null, 0], // no HSI offset on yaw
  }),
  ...tableValues(`p${n}.bw`, ['pid', 'd', 'b'], {
    roll: [250, 20, 20],
    pitch: [250, 20, 20],
    yaw: [250, 30, 30],
  }),
  ...prefixed(`p${n}.tail`, { cw: 70, ccw: 57 }),
  ...prefixed(`p${n}.gov`, { rpm, gain: 55, p: 18, i: 60, d: 3, ff: 12 }),
});

const rates = (n) => ({
  [`r${n}.ring`]: '150',
  ...tableValues(`r${n}`, ['rate', 'shape', 'expo'], {
    roll: [350, 16, 45],
    pitch: [350, 16, 45],
    yaw: [700, 16, 50],
    coll: ['13.00', 13, 0],
  }),
});

export default {
  title: 'ILgoblin Competizione',
  subtitle: "Pilot's File",
  badge: 'NEXUS XR',
  brand: 'Rotorflight',
  signature: 'Francisco Meglia',

  ...profile(1, { rollP: 85, pitchP: 100, pitchD: 70, rpm: 1150 }),
  ...profile(2, { rollP: 40, pitchP: 160, pitchD: 40, rpm: 2000 }),
  ...profile(3, { rollP: 85, pitchP: 160, pitchD: 55, rpm: 2100 }),

  'rates.type': 'Rotorflight Rates',
  ...rates(1),
  ...rates(2),
  ...rates(3),

  ...prefixed('servo', { cyclic: '760 µs · 800 Hz', tail: '250 µs · 1700 Hz' }),
  ...prefixed('gear.main', { a: 13, b: 125 }),
  ...prefixed('gear.tail', { a: 24, b: 119 }),
  ...prefixed('rx', { packet_rate: '500 Hz', telemetry: '1:4' }),

  ...prefixed('tags', {
    servos: 'Theta C1 @ 8.4v, Theta T1 @ 8.4v',
    motor: 'Xnova Lightning 4530-525',
    blades: 'Azure 700 Xtreme, Azure 115 Xtreme',
    esc: 'HobbyWing 260A V5',
  }),
  notes: 'Tail servo is in Sanwa mode to run at 250us center pulse and a higher refresh rate.',
};
