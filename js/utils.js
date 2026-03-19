// Utility functions for wind classification, compass conversion, and time formatting

const COMPASS_POINTS = [
  'N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE',
  'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'
];

export function degreeToCompass(deg) {
  if (deg == null || isNaN(deg)) return '—';
  const normalized = ((deg % 360) + 360) % 360;
  const index = Math.round(normalized / 22.5) % 16;
  return COMPASS_POINTS[index];
}

export function angularDiff(a, b) {
  const diff = Math.abs(((a - b + 180) % 360 + 360) % 360 - 180);
  return diff;
}

export function isAngleInRange(angle, rangeStart, rangeEnd) {
  const a = ((angle % 360) + 360) % 360;
  const s = ((rangeStart % 360) + 360) % 360;
  const e = ((rangeEnd % 360) + 360) % 360;
  if (s <= e) {
    return a >= s && a <= e;
  }
  return a >= s || a <= e;
}

export function classifyWind(windDir, windSpeed, spotFacing) {
  if (windSpeed < 5) return 'glassy';

  const offshoreDir = (spotFacing + 180) % 360;
  const diff = angularDiff(windDir, offshoreDir);

  if (diff <= 30) return 'offshore';
  if (diff <= 60) return 'cross-offshore';
  if (diff <= 120) return 'cross';
  if (diff <= 150) return 'cross-onshore';
  return 'onshore';
}

export function windClassName(classification) {
  const labels = {
    'glassy': 'Glassy',
    'offshore': 'Offshore',
    'cross-offshore': 'Cross-off',
    'cross': 'Cross',
    'cross-onshore': 'Cross-on',
    'onshore': 'Onshore'
  };
  return labels[classification] || classification;
}

export function formatTime(date) {
  if (!(date instanceof Date)) date = new Date(date);
  return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
}

export function formatHour(hour) {
  return String(hour).padStart(2, '0') + ':00';
}

export function formatDate(date) {
  if (!(date instanceof Date)) date = new Date(date);
  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

export function formatDayShort(date) {
  if (!(date instanceof Date)) date = new Date(date);
  return date.toLocaleDateString('en-US', { weekday: 'short' });
}

export function safeNum(val, fallback = 0) {
  const n = Number(val);
  if (isNaN(n) || !isFinite(n)) {
    console.warn(`safeNum: got ${val}, defaulting to ${fallback}`);
    return fallback;
  }
  return n;
}

export function swellTrend(current, next) {
  if (current == null || next == null) return 'steady';
  const diff = next - current;
  if (diff > 0.2) return 'building';
  if (diff < -0.2) return 'fading';
  return 'steady';
}

export function trendArrow(trend) {
  if (trend === 'building') return '↑';
  if (trend === 'fading') return '↓';
  return '→';
}

export function debounce(fn, ms) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}

export function getDateString(date) {
  const d = date || new Date();
  return d.toISOString().split('T')[0];
}

export function getDayDates(numDays = 7) {
  const dates = [];
  const now = new Date();
  for (let i = 0; i < numDays; i++) {
    const d = new Date(now);
    d.setDate(d.getDate() + i);
    dates.push(getDateString(d));
  }
  return dates;
}
