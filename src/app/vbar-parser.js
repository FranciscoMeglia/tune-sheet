// Reads VBar EVO setups (READ ONLY). No dependencies: works in the browser and in Node.
// The map was worked out by comparing files with the radio's screens; it is not official Mikado documentation.
// Probable, not confirmed: RPM Range (404), Trims (324, 329, 334), Tail Direction (344) and Tail Servo (343).

export const FILE_SIZE = 2400; // 600 records of 4 bytes
const BANK_SIZE = 50; // blocks: 0 = active bank, 1 = B1, 2 = B2, 3 = B3, 4 = AR

const same = (v) => v;
const x2 = (v) => 2 * v;
const rate = (v) => (v < 0 ? -2 * v : v);
const half = (v) => 50 + v / 2;

// key: [position within the bank, conversion to the value shown on the radio]
export const BANK_FIELDS = {
  main: {
    exponential: [3, same], agility: [1, rate], stickDirect: [6, same],
    controlResponse: [0, same], gain: [2, (v) => 4 * v], integral: [9, same],
    collectiveBalance: [39, same], stopSupport: [45, same],
  },
  mainExtended: {
    lightness: [48, same], iDischarge: [5, same], pitchPump: [7, same],
    shiverFilter: [38, same], elevatorPrecomp: [4, same],
  },
  tail: {
    exponential: [17, same], rotationRate: [15, rate], controlResponse: [41, x2],
    gain: [16, x2], proportional: [20, same], integral: [21, same],
    tailWagSuppression: [44, same], torqueExtension: [40, same],
    collectivePrecomp: [18, same], cyclicPrecomp: [19, same],
  },
  tailExtended: {
    iLimiter: [42, same], iDischarge: [43, same], differential: [22, same],
    stopGainA: [23, same], stopGainB: [24, same],
    optimizerA: [25, same], optimizerB: [26, same],
  },
  governor: {
    gain: [28, same], integral: [34, same], basicThrottle: [36, half],
    collectiveAdd: [30, same], cyclicAdd: [31, same],
    propLimitPlus: [35, same], propLimitMinus: [33, Math.abs],
    collectiveDynamic: [32, same],
  },
};

// RPM Range: only these two codes are verified.
const RPM_RANGES = { 1: 14400, 3: 4800 };
const TAIL_SERVOS = { 1: '1000 Hz · 760 µs', 9: 'XLPower Stratos' };

// Setup: stored per bank, but it should be the same in all of them.
const SETUP_FIELDS = { 10: 'Collective (negative)', 14: 'Collective (positive)', 13: 'Cyclic Calib.' };

export const MANUAL_FIELDS = [
  'mainExtended.swashAlgorithm', 'tailExtended.optimizer',
  'governorSetup.outputType', 'governorSetup.mode', 'governorSetup.outputDirection',
  'swashplate.type', 'swashplate.servos', 'mounting.sensor', 'mounting.rotation',
];

export class VbarParseError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'VbarParseError';
    this.code = code;
  }
}

/** @param {ArrayBuffer|Uint8Array} input */
export function readRecords(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.byteLength !== FILE_SIZE) {
    throw new VbarParseError('BAD_SIZE', `Expected ${FILE_SIZE} bytes but got ${bytes.byteLength}.`);
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const raw = [];
  let used = 0;
  for (let i = 0; i < FILE_SIZE / 4; i++) {
    const flag = view.getUint16(i * 4 + 2, false); // 0 = unused record
    if (flag !== 0) used++;
    if (flag > 2) {
      throw new VbarParseError('BAD_FORMAT', 'The file does not have the format of a VBar setup.');
    }
    raw.push(view.getInt16(i * 4, false)); // signed big-endian
  }
  if (used === 0) throw new VbarParseError('BAD_FORMAT', 'The file does not contain any values.');
  return raw;
}

/** Converts a VBar setup into named values (see vbar-adapter.js for the sheet's keys). */
export function parseVbarSetup(input) {
  const raw = readRecords(input);
  const at = (bank, pos) => raw[bank * BANK_SIZE + pos];
  const warnings = [];
  const review = []; // paths of the fields the user should check

  const banks = {}; // each parameter: [B1, B2, B3]
  const autorotation = {}; // AR bank, rotors only
  for (const [section, fields] of Object.entries(BANK_FIELDS)) {
    banks[section] = {};
    if (section !== 'governor') autorotation[section] = {};
    for (const [key, [pos, convert]] of Object.entries(fields)) {
      banks[section][key] = [1, 2, 3].map((b) => convert(at(b, pos)));
      if (section !== 'governor') autorotation[section][key] = convert(at(4, pos));
    }
  }

  const rpmRange = RPM_RANGES[raw[404]] ?? null;
  let headspeed = [null, null, null];
  if (rpmRange) {
    headspeed = [1, 2, 3].map((b) => rpmRange / 2 + (rpmRange / 240) * at(b, 29));
  } else {
    review.push('headspeed', 'governorSetup.rpmRange');
    warnings.push(`Unknown RPM Range (code ${raw[404]}): enter Headspeed by hand.`);
  }

  for (const pos of Object.keys(SETUP_FIELDS).map(Number)) {
    if (new Set([1, 2, 3].map((b) => at(b, pos))).size > 1) {
      warnings.push(`${SETUP_FIELDS[pos]} changes between banks; the Bank 1 value is used.`);
    }
  }

  const tailServo = TAIL_SERVOS[raw[343]] ?? null;
  review.push('tailSetup.servo', 'tailSetup.direction', 'swashplate.trims');
  if (!tailServo) warnings.push(`Unknown Tail Servo (code ${raw[343]}): enter it by hand.`);

  const motorTail = raw[343] === 9 || banks.tail.torqueExtension.some((v) => v !== 0);
  const reverse = (v) => (v ? 'Rev' : 'Nor');
  const cyclic = at(1, 13);

  return {
    modelName: raw.slice(382, 394)
      .filter((c) => c >= 32 && c < 127).map((c) => String.fromCharCode(c)).join('').trim(),
    motorTail,
    headspeed,
    ...banks,
    autorotation,
    governorSetup: {
      lowThrottleLimit: half(raw[356]), runupLimit: raw[353], arThrottle: half(raw[359]),
      outputLimits: [Math.abs(raw[357]), raw[358]],
      gearRatio: (raw[352] * 100 + raw[351]) / 1000,
      polePairs: raw[354], rpmRange,
      outputType: null, mode: null, outputDirection: null,
    },
    swashplate: {
      type: null, servos: null,
      reverse: [325, 330, 335].map((i) => reverse(raw[i])),
      collectiveMin: at(1, 10), collectiveMax: at(1, 14),
      cyclicCalibration: cyclic ? Math.round(2560 / cyclic) : null,
      trims: [324, 329, 334].map((i) => raw[i]),
    },
    tailSetup: {
      servo: tailServo, direction: reverse(raw[344]),
      leftLimit: 2 * raw[347], rightLimit: 2 * raw[346],
    },
    mounting: { sensor: null, rotation: null },
    manual: [...MANUAL_FIELDS],
    review,
    warnings,
  };
}
