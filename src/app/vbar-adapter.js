/** Maps a parsed VBar setup (vbar-parser.js) to the keys of the VBar sheet (systems/vbar). */

/** Parser section → [sheet prefix, { parser field: sheet row }]. Every one has a value per bank. */
const BANK_ROWS = {
  main: ['main', {
    exponential: 'exponential', agility: 'agility', stickDirect: 'stick_direct', controlResponse: 'control_response',
    gain: 'gain', integral: 'integral', collectiveBalance: 'collect_balance', stopSupport: 'stop_support',
  }],
  mainExtended: ['main', {
    lightness: 'lightness', iDischarge: 'i_discharge', pitchPump: 'pitch_pump', shiverFilter: 'shiver_filter_hz',
    elevatorPrecomp: 'elev_precomp',
  }],
  tail: ['tail', {
    exponential: 'exponential', rotationRate: 'rotation_rate', controlResponse: 'control_response', gain: 'gain',
    proportional: 'proportional', integral: 'integral', tailWagSuppression: 'tail_wag_supr',
    torqueExtension: 'torque_extension', collectivePrecomp: 'coll_precomp', cyclicPrecomp: 'cycl_precomp',
  }],
  // preload / pitchcorrection are called I Limiter / I Discharge on helis with a tail servo
  tailExtended: ['tail', {
    iLimiter: 'preload', iDischarge: 'pitchcorrection', differential: 'differential', stopGainA: 'stop_gain_a',
    stopGainB: 'stop_gain_b', optimizerA: 'optimizer_a', optimizerB: 'optimizer_b',
  }],
  governor: ['gov', {
    gain: 'gain', integral: 'integral', basicThrottle: 'basic_throttle', collectiveAdd: 'coll_ad', cyclicAdd: 'cyclic_ad',
    propLimitPlus: 'prop_limit_plus', propLimitMinus: 'prop_limit_minus', collectiveDynamic: 'coll_dynamic',
  }],
};

const OUTPUT_SETUP = 'govset.output_setup';
const DIRECTION_SEPARATOR = ' · ';

const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

/**
 * Merges an imported setup into the sheet's values. Whatever the file doesn't have is kept.
 *
 * @param {ReturnType<import('./vbar-parser.js').parseVbarSetup>} setup
 * @param {Object<string,string>} [current]  Values already on the sheet.
 * @returns {{values: Object<string,string>, importedCount: number}}
 */
export function vbarToSheet(setup, current = {}) {
  const values = { ...current };
  let importedCount = 0;

  // `null` means the parser couldn't read it: clear it, so a value from another setup never
  // passes as imported. 0 is a valid value.
  const put = (key, value) => {
    if (value === null || value === undefined) {
      delete values[key];
      return;
    }
    values[key] = String(value);
    importedCount += 1;
  };

  // the subtitle may hold something else, like the pilot's name: only replace a previous model name
  if (setup.modelName && (!values.subtitle?.trim() || /^Name - /.test(values.subtitle))) {
    put('subtitle', `Name - ${setup.modelName}`);
  }

  setup.headspeed.forEach((rpm, i) => put(`hs.b${i + 1}`, rpm));
  for (const [section, [prefix, rows]] of Object.entries(BANK_ROWS)) {
    for (const [field, row] of Object.entries(rows)) {
      setup[section][field].forEach((value, i) => put(`${prefix}.${row}.b${i + 1}`, value));
    }
  }

  const { governorSetup: gov, swashplate: swash, tailSetup: tail } = setup;
  put('govset.low_throttle_limit', gov.lowThrottleLimit);
  put('govset.runup_limit', gov.runupLimit);
  put('govset.ar_throttle', gov.arThrottle);
  put('govset.gear_ratio', `${gov.gearRatio.toFixed(3)} | ${gov.polePairs}`);
  const direction = current[OUTPUT_SETUP]?.split(DIRECTION_SEPARATOR)[1]?.trim();
  // the file has the limits but not the direction after them ("100 | 100 · Norm."): keep the one typed
  put(OUTPUT_SETUP, gov.outputLimits.join(' | ') + (direction ? DIRECTION_SEPARATOR + direction : ''));

  put('swash.reverse_ch1_3', swash.reverse.join(' | '));
  put('swash.collective', `${signed(swash.collectiveMin)} / ${signed(swash.collectiveMax)}`);
  put('swash.cyclic_calib_8', swash.cyclicCalibration);
  put('mount.trims_ch1_3', swash.trims.join(' | '));

  put('tailset.servo', tail.servo);
  put('tailset.direction', tail.direction);
  put('tailset.left_limit', tail.leftLimit);
  put('tailset.right_limit', tail.rightLimit);

  return { values, importedCount };
}
