import test from 'node:test';
import assert from 'node:assert/strict';
import { parseVbarSetup, readRecords } from './vbar-parser.js';
import { setupFile } from './vbar-test-setups.js';

// The expected values were read from the radio's screen, not from the parser.
const EXPECTED = {
  goblin: {
    modelName: 'Neu 700 _800', motorTail: false, headspeed: [1500, 1900, 2200],
    main: { exponential: [25, 30, 35], agility: [120, 130, 140], stickDirect: [40, 50, 60], controlResponse: [70, 75, 80], gain: [92, 96, 100], integral: [50, 59, 36], collectiveBalance: [35, 40, 45], stopSupport: [20, 28, 36] },
    mainExtended: { lightness: [10, 20, 30], iDischarge: [10, 20, 40], pitchPump: [10, 20, 40], shiverFilter: [10, 17, 19], elevatorPrecomp: [10, 40, 20] },
    tail: { exponential: [45, 50, 55], rotationRate: [130, 140, 150], controlResponse: [160, 180, 200], gain: [80, 70, 60], proportional: [25, 40, 30], integral: [20, 10, 30], tailWagSuppression: [20, 10, 40], torqueExtension: [0, 0, 0], collectivePrecomp: [21, 23, 25], cyclicPrecomp: [7, 9, 11] },
    tailExtended: { iLimiter: [20, 30, 10], iDischarge: [20, 30, 40], differential: [20, 40, 10], stopGainA: [20, 40, 30], stopGainB: [30, 10, 20], optimizerA: [30, 10, 40], optimizerB: [30, 20, 10] },
    governor: { gain: [33, 35, 37], integral: [22, 25, 28], basicThrottle: [50, 55, 60], collectiveAdd: [13, 15, 17], cyclicAdd: [5, 6, 8], propLimitPlus: [30, 20, 40], propLimitMinus: [30, 40, 10], collectiveDynamic: [30, 40, 20] },
    governorSetup: { lowThrottleLimit: 26, runupLimit: 4, arThrottle: 14, outputLimits: [100, 100], gearRatio: 9.17, polePairs: 5, rpmRange: 4800, outputType: null, mode: null, outputDirection: null },
    swashplate: { type: null, servos: null, reverse: ['Nor', 'Rev', 'Nor'], collectiveMin: -88, collectiveMax: 81, cyclicCalibration: 64, trims: [0, 0, 0] },
    tailSetup: { servo: '1000 Hz · 760 µs', direction: 'Rev', leftLimit: 80, rightLimit: 112 },
  },
  stratos: {
    modelName: 'STRATOS 200', motorTail: true, headspeed: [3780, 4500, 5220],
    main: { exponential: [50, 50, 50], agility: [100, 120, 120], stickDirect: [50, 55, 55], controlResponse: [30, 40, 70], gain: [44, 44, 44], integral: [60, 60, 60], collectiveBalance: [50, 65, 65], stopSupport: [10, 15, 15] },
    mainExtended: { lightness: [15, 10, 5], iDischarge: [0, 0, 0], pitchPump: [12, 31, 42], shiverFilter: [11, 11, 11], elevatorPrecomp: [0, 0, 0] },
    tail: { exponential: [40, 40, 40], rotationRate: [100, 120, 120], controlResponse: [100, 200, 200], gain: [26, 32, 32], proportional: [110, 110, 110], integral: [75, 75, 75], tailWagSuppression: [0, 0, 0], torqueExtension: [10, 30, 20], collectivePrecomp: [20, 20, 20], cyclicPrecomp: [15, 15, 15] },
    tailExtended: { iLimiter: [15, 15, 20], iDischarge: [5, 5, 10], differential: [10, 10, 10], stopGainA: [20, 40, 40], stopGainB: [20, 40, 40], optimizerA: [30, 30, 30], optimizerB: [30, 30, 30] },
    governor: { gain: [16, 16, 16], integral: [12, 12, 12], basicThrottle: [40, 45, 55], collectiveAdd: [5, 5, 5], cyclicAdd: [5, 5, 5], propLimitPlus: [100, 100, 100], propLimitMinus: [100, 100, 100], collectiveDynamic: [0, 0, 0] },
    governorSetup: { lowThrottleLimit: 8, runupLimit: 6, arThrottle: 0, outputLimits: [100, 100], gearRatio: 1, polePairs: 12, rpmRange: 14400, outputType: null, mode: null, outputDirection: null },
    swashplate: { type: null, servos: null, reverse: ['Rev', 'Rev', 'Rev'], collectiveMin: -72, collectiveMax: 72, cyclicCalibration: 71, trims: [0, 0, 0] },
    tailSetup: { servo: 'XLPower Stratos', direction: 'Nor', leftLimit: 86, rightLimit: 100 },
  },
};

for (const [file, expected] of Object.entries(EXPECTED)) {
  test(`${file} matches the radio`, () => {
    const s = parseVbarSetup(setupFile(file));
    for (const [key, value] of Object.entries(expected)) assert.deepEqual(s[key], value, key);
    assert.deepEqual(s.warnings, []);
  });
}
test('accepts an ArrayBuffer', () => {
  const b = setupFile('goblin');
  assert.equal(parseVbarSetup(new Uint8Array(b).buffer).modelName, 'Neu 700 _800');
});
test('rejects a wrong size', () => {
  assert.throws(() => readRecords(new Uint8Array(100)), { code: 'BAD_SIZE' });
});
test('rejects content that is not VBar', () => {
  assert.throws(() => readRecords(new Uint8Array(2400).fill(65)), { code: 'BAD_FORMAT' });
});
test('rejects a file without data', () => {
  assert.throws(() => readRecords(new Uint8Array(2400)), { code: 'BAD_FORMAT' });
});
test('an unknown RPM Range never makes up the RPM', () => {
  const b = new Uint8Array(setupFile('goblin')); b[404 * 4 + 1] = 2;
  const s = parseVbarSetup(b);
  assert.deepEqual(s.headspeed, [null, null, null]);
  assert.ok(s.review.includes('headspeed'));
});
