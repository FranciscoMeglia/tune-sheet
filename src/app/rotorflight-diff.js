const PROFILE_COUNT = 3;
const PID_TERMS = { p: 'p', i: 'i', d: 'd', f: 'ff', b: 'b', o: 'o' };
const AXES = ['roll', 'pitch', 'yaw'];
const RATE_SETTING = /^(rates_type|rateprofile_name|cyclic_ring|(?:roll|pitch|yaw|collective)_(?:rc_rate|srate|expo|accel_limit|response)|setpoint_boost_(?:gain|cutoff))$/;
const GLOBAL_SETTING = /^(crsf_telemetry_link_rate|crsf_telemetry_link_ratio)$/;

export function parseRotorflightDiff(text) {
  const values = {};
  const settings = new Map();
  const servos = new Map();
  let pidProfile = 0;
  let rateProfile = 0;
  const usedPidProfiles = new Set();
  const usedRateProfiles = new Set();

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    let match = line.match(/^servo\s+(\d+)\s+(.+)$/i);
    if (match) {
      const output = Number(match[1]);
      const params = match[2].trim().split(/\s+/);
      if (params.length === 8 && params.every((value) => /^[-+]?\d+$/.test(value))) {
        servos.set(output, params);
      }
      continue;
    }

    match = line.match(/^profile\s+(\d+)\b/i);
    if (match) {
      pidProfile = Number(match[1]);
      continue;
    }
    match = line.match(/^rateprofile\s+(\d+)\b/i);
    if (match) {
      rateProfile = Number(match[1]);
      continue;
    }
    match = line.match(/^set\s+([a-z0-9_]+)\s*=\s*(.*?)\s*$/i);
    if (match) {
      const name = match[1].toLowerCase();
      if (GLOBAL_SETTING.test(name)) {
        settings.set(`global:${name}`, match[2]);
      } else if (RATE_SETTING.test(name)) {
        usedRateProfiles.add(rateProfile);
        settings.set(`rate:${rateProfile}:${name}`, match[2]);
      } else {
        usedPidProfiles.add(pidProfile);
        settings.set(`pid:${pidProfile}:${name}`, match[2]);
      }
    }
  }

  const getPid = (pid, key) => settings.get(`pid:${pid}:${key}`);
  const getRate = (rate, key) => settings.get(`rate:${rate}:${key}`);
  const getGlobal = (key) => settings.get(`global:${key}`);
  const put = (key, value) => {
    if (value !== undefined && value !== '') values[key] = value;
  };

  put('title', getPid(0, 'name') ?? getPid(0, 'display_name'));

  for (let profile = 0; profile < PROFILE_COUNT; profile += 1) {
    const sheetProfile = profile + 1;
    for (const axis of AXES) {
      for (const [source, target] of Object.entries(PID_TERMS)) {
        put(`p${sheetProfile}.pid.${axis}.${target}`, getPid(profile, `${axis}_${source}_gain`));
      }
      for (const term of ['d', 'b']) {
        put(`p${sheetProfile}.bw.${axis}.${term}`, getPid(profile, `${axis}_${term}_cutoff`));
      }
    }
    put(`p${sheetProfile}.tail.cw`, getPid(profile, 'yaw_cw_stop_gain'));
    put(`p${sheetProfile}.tail.ccw`, getPid(profile, 'yaw_ccw_stop_gain'));
    for (const [source, target] of Object.entries({
      gov_headspeed: 'rpm', gov_gain: 'gain', gov_p_gain: 'p', gov_i_gain: 'i', gov_d_gain: 'd', gov_f_gain: 'ff',
    })) put(`p${sheetProfile}.gov.${target}`, getPid(profile, source));
  }

  for (let profile = 0; profile < PROFILE_COUNT; profile += 1) {
    const sheetProfile = profile + 1;
    const rateType = getRate(profile, 'rates_type');
    put('rates.type', rateType ? `${rateType} rates` : undefined);
    for (const axis of AXES) {
      put(`r${sheetProfile}.${axis}.rate`, getRate(profile, `${axis}_rc_rate`));
      put(`r${sheetProfile}.${axis}.shape`, getRate(profile, `${axis}_srate`));
      put(`r${sheetProfile}.${axis}.expo`, getRate(profile, `${axis}_expo`));
    }
    put(`r${sheetProfile}.coll.rate`, getRate(profile, 'collective_rc_rate'));
    put(`r${sheetProfile}.coll.shape`, getRate(profile, 'collective_srate'));
    put(`r${sheetProfile}.coll.expo`, getRate(profile, 'collective_expo'));
    put(`r${sheetProfile}.ring`, getRate(profile, 'cyclic_ring'));
  }

  for (const [setting, prefix] of [['main_rotor_gear_ratio', 'gear.main'], ['tail_rotor_gear_ratio', 'gear.tail']]) {
    const ratio = getPid(0, setting)?.split(',').map((part) => part.trim());
    if (ratio?.length === 2) {
      put(`${prefix}.a`, ratio[0]);
      put(`${prefix}.b`, ratio[1]);
    }
  }

  const servoSummary = (outputs) => {
    const rows = outputs.map((output) => servos.get(output)).filter(Boolean);
    if (!rows.length) return undefined;
    const centers = [...new Set(rows.map(([center]) => center))];
    const rates = [...new Set(rows.map((params) => params[5]))];
    if (centers.length !== 1 || rates.length !== 1) return undefined;
    return `${centers[0]} µs · ${rates[0]} Hz`;
  };
  put('servo.cyclic', servoSummary([1, 2, 3]));
  put('servo.tail', servoSummary([4]));

  const packetRate = getGlobal('crsf_telemetry_link_rate');
  if (packetRate && Number(packetRate) > 0) put('rx.packet_rate', `${packetRate} Hz`);
  const telemetryRatio = getGlobal('crsf_telemetry_link_ratio');
  if (telemetryRatio && Number(telemetryRatio) > 0) put('rx.telemetry', `1:${telemetryRatio}`);

  const commentName = text.match(/^\s*#\s*name:\s*(.+?)\s*$/im)?.[1];
  if (!values.title && commentName) values.title = commentName;

  const warnings = [];
  if ([...usedPidProfiles].some((index) => index >= PROFILE_COUNT)) warnings.push('Only PID profiles 1–3 are shown; higher profiles were not imported.');
  if ([...usedRateProfiles].some((index) => index >= PROFILE_COUNT)) warnings.push('Only rate profiles 1–3 are shown; higher profiles were not imported.');
  if (/not flight-ready|migration draft/i.test(text)) warnings.push('Source file is marked as a non-flight-ready migration draft.');

  return { values, settingCount: settings.size, warnings };
}
