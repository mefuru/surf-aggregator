// Astronomical tide prediction using harmonic constants for Lembar port, Lombok
// Sum-of-cosines algorithm with principal harmonic constituents
// Constants sourced from NOAA/BIG tidal datum

// Harmonic constituents for Lembar port
// Each: [name, amplitude (m), phase (degrees), speed (degrees/hour)]
const CONSTITUENTS = [
  ['M2',  0.540, 142.0, 28.984104],
  ['S2',  0.250, 168.0, 30.000000],
  ['N2',  0.120,  98.0, 28.439730],
  ['K2',  0.070, 162.0, 30.082138],
  ['K1',  0.310, 212.0, 15.041069],
  ['O1',  0.180, 194.0, 13.943036],
  ['P1',  0.100, 208.0, 14.958931],
  ['Q1',  0.035, 170.0, 13.398661],
  ['M4',  0.030, 284.0, 57.968208],
  ['MS4', 0.020, 310.0, 58.984104],
  ['MN4', 0.015, 260.0, 57.423834],
  ['2N2', 0.015,  54.0, 27.895355],
  ['S1',  0.010, 180.0, 15.000000],
  ['L2',  0.018, 166.0, 29.528479],
  ['T2',  0.015, 165.0, 29.958933],
  ['MU2', 0.020, 116.0, 27.968208],
  ['NU2', 0.012, 138.0, 28.512583],
  ['J1',  0.018, 230.0, 15.585443],
  ['OO1', 0.010, 245.0, 16.139102],
  ['M1',  0.008, 200.0, 14.496694],
  ['MK3', 0.008, 354.0, 44.025173],
  ['2MK3',0.006,  10.0, 42.927140],
  ['MO3', 0.005, 346.0, 42.927140],
  ['SO3', 0.004,  20.0, 43.943036],
  ['2MS6',0.003, 200.0, 87.968208],
  ['2SM6',0.002, 230.0, 88.984104],
  ['SA',  0.060,  10.0,  0.041069],
  ['SSA', 0.030, 340.0,  0.082138],
  ['MM',  0.025, 290.0,  0.544375],
  ['MF',  0.020, 130.0,  1.098033],
];

// Mean sea level offset for Lembar (meters above chart datum)
const Z0 = 1.15;

// Reference epoch: Jan 1, 2024 00:00 UTC
const EPOCH = new Date(Date.UTC(2024, 0, 1, 0, 0, 0));

function hoursFromEpoch(date) {
  return (date.getTime() - EPOCH.getTime()) / 3600000;
}

function degToRad(deg) {
  return deg * Math.PI / 180;
}

export function predictTide(date) {
  try {
    if (!(date instanceof Date) || isNaN(date.getTime())) {
      return null;
    }

    const t = hoursFromEpoch(date);
    let height = Z0;

    for (const [, amplitude, phase, speed] of CONSTITUENTS) {
      height += amplitude * Math.cos(degToRad(speed * t - phase));
    }

    // Clamp to reasonable range (chart datum to ~3m)
    height = Math.max(0, Math.min(3.0, height));

    return {
      height: Math.round(height * 100) / 100,
      state: classifyTideState(date)
    };
  } catch (e) {
    console.warn('Tide calculation error:', e);
    return null;
  }
}

function classifyTideState(date) {
  const current = predictTideRaw(date);
  const later = predictTideRaw(new Date(date.getTime() + 3600000));

  if (current == null || later == null) return 'unknown';

  const diff = later - current;
  if (Math.abs(diff) < 0.03) return 'slack';
  return diff > 0 ? 'rising' : 'falling';
}

function predictTideRaw(date) {
  const t = hoursFromEpoch(date);
  let height = Z0;
  for (const [, amplitude, phase, speed] of CONSTITUENTS) {
    height += amplitude * Math.cos(degToRad(speed * t - phase));
  }
  return height;
}

export function getHourlyTides(dateString, hours = 24) {
  const tides = [];
  const baseDate = new Date(dateString + 'T00:00:00');

  for (let h = 0; h < hours; h++) {
    const d = new Date(baseDate.getTime() + h * 3600000);
    const tide = predictTide(d);
    tides.push({
      hour: h,
      ...tide
    });
  }
  return tides;
}

export function getDailyTideSummary(dateString) {
  const hourly = getHourlyTides(dateString);
  let min = Infinity, max = -Infinity;
  let minHour = 0, maxHour = 0;

  for (const t of hourly) {
    if (t.height < min) { min = t.height; minHour = t.hour; }
    if (t.height > max) { max = t.height; maxHour = t.hour; }
  }

  return {
    low: { height: min, hour: minHour },
    high: { height: max, hour: maxHour },
    range: max - min
  };
}
