// Batched Open-Meteo API fetches for marine and weather data
// Uses sessionStorage cache with 30-minute TTL

import { SPOTS } from './spots.js';
import { safeNum, getDateString, getDayDates } from './utils.js';

const MARINE_API = 'https://marine-api.open-meteo.com/v1/marine';
const WEATHER_API = 'https://api.open-meteo.com/v1/forecast';
const CACHE_TTL = 30 * 60 * 1000; // 30 minutes
const TIMEOUT = 10000;
const MAX_RETRIES = 3;

function getCacheKey(type) {
  return `surf_${type}_${getDateString()}`;
}

function getCache(type) {
  try {
    const raw = sessionStorage.getItem(getCacheKey(type));
    if (!raw) return null;
    const cached = JSON.parse(raw);
    if (Date.now() - cached.ts > CACHE_TTL) {
      sessionStorage.removeItem(getCacheKey(type));
      return null;
    }
    return cached.data;
  } catch {
    return null;
  }
}

function setCache(type, data) {
  try {
    sessionStorage.setItem(getCacheKey(type), JSON.stringify({ ts: Date.now(), data }));
  } catch {
    // sessionStorage full — silently skip
  }
}

async function fetchWithRetry(url, retries = MAX_RETRIES) {
  let lastError;
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), TIMEOUT);

      const response = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (response.status === 429) {
        const delay = Math.pow(2, attempt) * 1000;
        await new Promise(r => setTimeout(r, delay));
        continue;
      }

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      return data;
    } catch (e) {
      lastError = e;
      if (e.name === 'AbortError') {
        throw new Error('Request timed out');
      }
      if (attempt < retries - 1) {
        const delay = Math.pow(2, attempt) * 1000;
        await new Promise(r => setTimeout(r, delay));
      }
    }
  }
  throw lastError;
}

export async function fetchMarineData() {
  const cached = getCache('marine');
  if (cached) return { data: cached, fromCache: true };

  const lats = SPOTS.map(s => s.lat).join(',');
  const lons = SPOTS.map(s => s.lon).join(',');
  const dates = getDayDates(7);
  const startDate = dates[0];
  const endDate = dates[dates.length - 1];

  const url = `${MARINE_API}?latitude=${lats}&longitude=${lons}` +
    `&hourly=wave_height,swell_wave_height,swell_wave_period,swell_wave_direction` +
    `&start_date=${startDate}&end_date=${endDate}&timezone=Asia%2FMakassar`;

  const startTime = performance.now();
  const data = await fetchWithRetry(url);
  const elapsed = Math.round(performance.now() - startTime);

  // Open-Meteo returns array for multi-location, single object for one
  const results = Array.isArray(data) ? data : [data];

  if (!results.length || !results[0]?.hourly) {
    throw new Error('Invalid marine API response');
  }

  const parsed = parseMarineData(results);
  setCache('marine', parsed);

  return { data: parsed, fromCache: false, elapsed };
}

export async function fetchWeatherData() {
  const cached = getCache('weather');
  if (cached) return { data: cached, fromCache: true };

  const lats = SPOTS.map(s => s.lat).join(',');
  const lons = SPOTS.map(s => s.lon).join(',');
  const dates = getDayDates(7);
  const startDate = dates[0];
  const endDate = dates[dates.length - 1];

  const url = `${WEATHER_API}?latitude=${lats}&longitude=${lons}` +
    `&hourly=wind_speed_10m,wind_direction_10m,wind_gusts_10m` +
    `&daily=sunrise,sunset` +
    `&start_date=${startDate}&end_date=${endDate}&timezone=Asia%2FMakassar`;

  const startTime = performance.now();
  const data = await fetchWithRetry(url);
  const elapsed = Math.round(performance.now() - startTime);

  const results = Array.isArray(data) ? data : [data];

  if (!results.length || !results[0]?.hourly) {
    throw new Error('Invalid weather API response');
  }

  const parsed = parseWeatherData(results);
  setCache('weather', parsed);

  return { data: parsed, fromCache: false, elapsed };
}

function parseMarineData(results) {
  return results.map((result, i) => {
    const spotId = SPOTS[i]?.id;
    const hourly = result.hourly || {};
    const times = hourly.time || [];

    return {
      spotId,
      spotIndex: i,
      hours: times.map((time, h) => ({
        time,
        waveHeight: safeNum(hourly.wave_height?.[h]),
        swellHeight: safeNum(hourly.swell_wave_height?.[h]),
        swellPeriod: safeNum(hourly.swell_wave_period?.[h]),
        swellDirection: safeNum(hourly.swell_wave_direction?.[h]),
      }))
    };
  });
}

function parseWeatherData(results) {
  return results.map((result, i) => {
    const spotId = SPOTS[i]?.id;
    const hourly = result.hourly || {};
    const daily = result.daily || {};
    const times = hourly.time || [];

    return {
      spotId,
      spotIndex: i,
      hours: times.map((time, h) => ({
        time,
        windSpeed: safeNum(hourly.wind_speed_10m?.[h]),
        windDirection: safeNum(hourly.wind_direction_10m?.[h]),
        windGusts: safeNum(hourly.wind_gusts_10m?.[h]),
      })),
      daily: {
        sunrise: daily.sunrise || [],
        sunset: daily.sunset || [],
      }
    };
  });
}

export async function fetchAllData() {
  const [marine, weather] = await Promise.allSettled([
    fetchMarineData(),
    fetchWeatherData()
  ]);

  return {
    marine: marine.status === 'fulfilled' ? marine.value : null,
    weather: weather.status === 'fulfilled' ? weather.value : null,
    errors: {
      marine: marine.status === 'rejected' ? marine.reason.message : null,
      weather: weather.status === 'rejected' ? weather.reason.message : null,
    }
  };
}

export function getSpotDataForDate(marineData, weatherData, spotIndex, dateString) {
  const marine = marineData?.[spotIndex];
  const weather = weatherData?.[spotIndex];

  if (!marine || !weather) return null;

  const hours = [];
  for (let h = 0; h < 24; h++) {
    const timeStr = `${dateString}T${String(h).padStart(2, '0')}:00`;
    const mHour = marine.hours.find(x => x.time === timeStr);
    const wHour = weather.hours.find(x => x.time === timeStr);

    hours.push({
      hour: h,
      time: timeStr,
      swellHeight: mHour?.swellHeight ?? 0,
      swellPeriod: mHour?.swellPeriod ?? 0,
      swellDirection: mHour?.swellDirection ?? 0,
      waveHeight: mHour?.waveHeight ?? 0,
      windSpeed: wHour?.windSpeed ?? 0,
      windDirection: wHour?.windDirection ?? 0,
      windGusts: wHour?.windGusts ?? 0,
    });
  }

  // Find the sunrise/sunset for this specific date
  const dayIndex = weather.daily.sunrise.findIndex(s => s?.startsWith(dateString));
  const sunrise = dayIndex >= 0 ? weather.daily.sunrise[dayIndex] : null;
  const sunset = dayIndex >= 0 ? weather.daily.sunset[dayIndex] : null;

  return { hours, sunrise, sunset };
}

export function getDayAverage(marineData, weatherData, spotIndex, dateString) {
  const spotData = getSpotDataForDate(marineData, weatherData, spotIndex, dateString);
  if (!spotData) return null;

  // Average over daylight hours (6am - 6pm)
  const dayHours = spotData.hours.filter(h => h.hour >= 6 && h.hour <= 18);
  if (!dayHours.length) return null;

  const avg = (arr, key) => arr.reduce((s, h) => s + h[key], 0) / arr.length;

  return {
    swellHeight: avg(dayHours, 'swellHeight'),
    swellPeriod: avg(dayHours, 'swellPeriod'),
    swellDirection: avg(dayHours, 'swellDirection'),
    waveHeight: avg(dayHours, 'waveHeight'),
    windSpeed: avg(dayHours, 'windSpeed'),
    windDirection: avg(dayHours, 'windDirection'),
    windGusts: avg(dayHours, 'windGusts'),
    sunrise: spotData.sunrise,
    sunset: spotData.sunset,
  };
}
