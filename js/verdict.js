// 5-factor weighted scoring algorithm for surf conditions
// Returns verdict labels: EPIC / FIRING / GOOD / FAIR / POOR / FLAT

import { classifyWind, angularDiff, isAngleInRange, safeNum, swellTrend } from './utils.js';
import { predictTide } from './tides.js';

const VERDICT_LABELS = [
  { min: 90, label: 'EPIC' },
  { min: 80, label: 'FIRING' },
  { min: 65, label: 'GOOD' },
  { min: 45, label: 'FAIR' },
  { min: 25, label: 'POOR' },
  { min: 0,  label: 'FLAT' },
];

export function scoreToVerdict(score) {
  for (const v of VERDICT_LABELS) {
    if (score >= v.min) return v.label;
  }
  return 'FLAT';
}

export function computeVerdict(spot, conditions, tideData) {
  const factors = {};
  let tideAvailable = true;

  // --- Swell Height (25 points) ---
  const swellH = safeNum(conditions.swellHeight);
  if (swellH < spot.minSwell) {
    // FLAT override — not enough swell to ride
    return {
      score: 0,
      verdict: 'FLAT',
      factors: {
        swellHeight: { score: 0, max: 25, detail: `${swellH.toFixed(1)}m < ${spot.minSwell}m min` },
        swellPeriod: { score: 0, max: 20, detail: 'n/a (flat)' },
        swellDirection: { score: 0, max: 15, detail: 'n/a (flat)' },
        wind: { score: 0, max: 20, detail: 'n/a (flat)' },
        tide: { score: 0, max: 20, detail: 'n/a (flat)' },
      },
      trend: 'steady',
      flatOverride: true,
    };
  }

  if (swellH >= spot.minSwell && swellH <= spot.maxSwell) {
    // In optimal range — full points
    factors.swellHeight = {
      score: 25,
      max: 25,
      detail: `${swellH.toFixed(1)}m in range`
    };
  } else if (swellH > spot.maxSwell) {
    // Too big — degrades
    const excess = swellH - spot.maxSwell;
    const penalty = Math.min(20, excess * 10);
    factors.swellHeight = {
      score: Math.max(5, 25 - penalty),
      max: 25,
      detail: `${swellH.toFixed(1)}m above max ${spot.maxSwell}m`
    };
  } else {
    factors.swellHeight = { score: 0, max: 25, detail: `${swellH.toFixed(1)}m below min` };
  }

  // --- Swell Period (20 points) ---
  const period = safeNum(conditions.swellPeriod);
  if (period >= 14) {
    factors.swellPeriod = { score: 20, max: 20, detail: `${period.toFixed(0)}s excellent` };
  } else if (period >= 12) {
    factors.swellPeriod = { score: 17, max: 20, detail: `${period.toFixed(0)}s great` };
  } else if (period >= 10) {
    factors.swellPeriod = { score: 13, max: 20, detail: `${period.toFixed(0)}s good` };
  } else if (period >= 8) {
    factors.swellPeriod = { score: 8, max: 20, detail: `${period.toFixed(0)}s short` };
  } else {
    factors.swellPeriod = { score: 5, max: 20, detail: `${period.toFixed(0)}s wind swell` };
  }

  // --- Swell Direction (15 points) ---
  const swellDir = safeNum(conditions.swellDirection);
  const optimalCenter = (spot.optimalSwellDir[0] + spot.optimalSwellDir[1]) / 2;
  const dirDiff = angularDiff(swellDir, optimalCenter);
  const optimalHalfRange = (spot.optimalSwellDir[1] - spot.optimalSwellDir[0]) / 2;

  if (dirDiff <= optimalHalfRange) {
    factors.swellDirection = { score: 15, max: 15, detail: `${swellDir.toFixed(0)}° optimal` };
  } else if (dirDiff <= optimalHalfRange + 15) {
    factors.swellDirection = { score: 12, max: 15, detail: `${swellDir.toFixed(0)}° near optimal` };
  } else if (dirDiff <= optimalHalfRange + 30) {
    factors.swellDirection = { score: 8, max: 15, detail: `${swellDir.toFixed(0)}° acceptable` };
  } else if (dirDiff <= optimalHalfRange + 60) {
    factors.swellDirection = { score: 4, max: 15, detail: `${swellDir.toFixed(0)}° marginal` };
  } else {
    factors.swellDirection = { score: 0, max: 15, detail: `${swellDir.toFixed(0)}° wrong angle` };
  }

  // --- Wind (20 points) ---
  const windSpeed = safeNum(conditions.windSpeed);
  const windDir = safeNum(conditions.windDirection);
  const windClass = classifyWind(windDir, windSpeed, spot.facing);

  if (windClass === 'glassy') {
    factors.wind = { score: 20, max: 20, detail: `${windSpeed.toFixed(0)} km/h glassy` };
  } else if (windClass === 'offshore') {
    if (windSpeed <= 15) {
      factors.wind = { score: 18, max: 20, detail: `${windSpeed.toFixed(0)} km/h offshore` };
    } else if (windSpeed <= 25) {
      factors.wind = { score: 14, max: 20, detail: `${windSpeed.toFixed(0)} km/h strong offshore` };
    } else {
      factors.wind = { score: 8, max: 20, detail: `${windSpeed.toFixed(0)} km/h very strong offshore` };
    }
  } else if (windClass === 'cross-offshore') {
    factors.wind = { score: Math.max(4, 14 - windSpeed * 0.3), max: 20, detail: `${windSpeed.toFixed(0)} km/h cross-off` };
  } else if (windClass === 'cross') {
    factors.wind = { score: Math.max(2, 8 - windSpeed * 0.2), max: 20, detail: `${windSpeed.toFixed(0)} km/h cross` };
  } else if (windClass === 'cross-onshore') {
    factors.wind = { score: Math.max(0, 4 - windSpeed * 0.1), max: 20, detail: `${windSpeed.toFixed(0)} km/h cross-on` };
  } else {
    factors.wind = { score: 0, max: 20, detail: `${windSpeed.toFixed(0)} km/h onshore` };
  }

  // --- Tide (20 points) ---
  if (tideData && tideData.height != null) {
    const tideH = tideData.height;
    const [tideLow, tideHigh] = spot.optimalTide;

    if (tideH >= tideLow && tideH <= tideHigh) {
      factors.tide = { score: 20, max: 20, detail: `${tideH.toFixed(1)}m optimal` };
    } else if (tideH < tideLow) {
      const below = tideLow - tideH;
      const penalty = Math.min(20, below * 20);
      factors.tide = { score: Math.max(0, 20 - penalty), max: 20, detail: `${tideH.toFixed(1)}m low` };

      // Dangerous low tide on shallow reef — cap verdict
      if (spot.type === 'reef' && tideH < 0.4) {
        factors.tide.dangerous = true;
        factors.tide.detail += ' (dangerous)';
      }
    } else {
      const above = tideH - tideHigh;
      const penalty = Math.min(15, above * 15);
      factors.tide = { score: Math.max(5, 20 - penalty), max: 20, detail: `${tideH.toFixed(1)}m high` };
    }
  } else {
    // Tide unavailable — redistribute weight
    tideAvailable = false;
    factors.tide = { score: 0, max: 0, detail: 'unavailable' };
  }

  // Calculate total score
  let totalScore = Object.values(factors).reduce((s, f) => s + f.score, 0);
  let maxScore = Object.values(factors).reduce((s, f) => s + f.max, 0);

  // Normalize to 0-100
  const normalizedScore = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;

  // Apply dangerous tide cap
  let verdict = scoreToVerdict(normalizedScore);
  let cappedByTide = false;
  if (factors.tide?.dangerous) {
    const cappedVerdicts = ['EPIC', 'FIRING', 'GOOD', 'FAIR'];
    if (cappedVerdicts.includes(verdict)) {
      verdict = 'POOR';
      cappedByTide = true;
    }
  }

  return {
    score: normalizedScore,
    verdict,
    factors,
    cappedByTide,
    tideAvailable,
    trend: 'steady', // set by caller
  };
}

export function computeHourlyVerdicts(spot, spotData, dateString) {
  if (!spotData?.hours) return [];

  return spotData.hours.map((hour, i) => {
    const d = new Date(`${dateString}T${String(hour.hour).padStart(2, '0')}:00:00`);
    const tide = predictTide(d);

    const result = computeVerdict(spot, {
      swellHeight: hour.swellHeight,
      swellPeriod: hour.swellPeriod,
      swellDirection: hour.swellDirection,
      windSpeed: hour.windSpeed,
      windDirection: hour.windDirection,
    }, tide);

    // Compute trend from next hour
    const nextHour = spotData.hours[i + 1];
    result.trend = swellTrend(hour.swellHeight, nextHour?.swellHeight);
    result.hour = hour.hour;
    result.conditions = hour;
    result.tide = tide;

    return result;
  });
}

export function computeDayVerdict(spot, avgConditions, dateString) {
  if (!avgConditions) return null;

  // Use midday tide as representative
  const midday = new Date(`${dateString}T12:00:00`);
  const tide = predictTide(midday);

  return computeVerdict(spot, avgConditions, tide);
}

export function getVerdictColor(verdict) {
  const colors = {
    'EPIC':   '#00e676',
    'FIRING': '#00d4aa',
    'GOOD':   '#64b5f6',
    'FAIR':   '#ffd54f',
    'POOR':   '#ff8a65',
    'FLAT':   '#90a4ae',
  };
  return colors[verdict] || colors.FLAT;
}
