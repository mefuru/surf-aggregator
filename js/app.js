// Main application: init, orchestration, event handlers

import { SPOTS } from './spots.js';
import { fetchAllData, getSpotDataForDate, getDayAverage } from './api.js';
import { computeVerdict, computeHourlyVerdicts, computeDayVerdict, getVerdictColor } from './verdict.js';
import { predictTide } from './tides.js';
import { getDayDates, getDateString, debounce, swellTrend, safeNum } from './utils.js';
import {
  renderSkeleton, showError, hideError,
  renderDatePills, renderHero, renderSpotCards,
  showDetail, updateHeader, updateLastUpdated,
  setRefreshing, generateShareText, shareConditions
} from './ui.js';

let marineData = null;
let weatherData = null;
let selectedDate = null;
let dates = [];
let debugMode = false;
let currentCloseDetail = null;

async function init() {
  debugMode = new URLSearchParams(window.location.search).has('debug');

  if (debugMode) {
    document.body.classList.add('debug-mode');
    console.log('[DEBUG] Debug mode enabled');
  }

  dates = getDayDates(7);
  selectedDate = dates[0];

  renderDatePills(dates, selectedDate, onDateSelect);
  renderSkeleton();

  setupEventHandlers();
  await loadData();
}

async function loadData() {
  setRefreshing(true);
  renderSkeleton();

  const startTime = performance.now();

  try {
    const result = await fetchAllData();
    const elapsed = Math.round(performance.now() - startTime);

    if (debugMode) {
      console.log(`[DEBUG] Data fetched in ${elapsed}ms`);
      console.log('[DEBUG] Marine cache:', result.marine?.fromCache ? 'HIT' : 'MISS');
      console.log('[DEBUG] Weather cache:', result.weather?.fromCache ? 'HIT' : 'MISS');
      if (result.marine?.elapsed) console.log(`[DEBUG] Marine API: ${result.marine.elapsed}ms`);
      if (result.weather?.elapsed) console.log(`[DEBUG] Weather API: ${result.weather.elapsed}ms`);
    }

    if (result.errors.marine && result.errors.weather) {
      showError('Could not load surf data. Tap to retry.', loadData);
      setRefreshing(false);
      return;
    }

    if (result.errors.marine || result.errors.weather) {
      const missing = result.errors.marine ? 'wave' : 'wind';
      console.warn(`Partial data: ${missing} data unavailable`);
    }

    marineData = result.marine?.data || null;
    weatherData = result.weather?.data || null;

    hideError();
    renderDashboard();
    updateLastUpdated(new Date());

  } catch (e) {
    console.error('Load failed:', e);
    showError('Could not load surf data. Tap to retry.', loadData);
  }

  setRefreshing(false);
}

function renderDashboard() {
  if (!marineData && !weatherData) return;

  const results = computeAllSpots(selectedDate);

  // Sort by score descending
  results.sort((a, b) => b.verdict.score - a.verdict.score);

  // Hero = best spot (or null if all flat)
  const best = results[0];
  const heroResult = best?.verdict.verdict !== 'FLAT' ? best : null;

  const heroEl = renderHero(heroResult, debugMode);
  if (heroEl && heroResult) {
    heroEl.onclick = () => openDetail(heroResult);
    heroEl.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(heroResult); } };
  }

  // Remaining cards (exclude hero spot)
  const remaining = heroResult ? results.filter(r => r.spot.id !== heroResult.spot.id) : results;
  renderSpotCards(remaining, debugMode, openDetail);

  // Update sunrise from first spot's weather
  if (weatherData?.[0]?.daily?.sunrise?.length) {
    const dayIndex = weatherData[0].daily.sunrise.findIndex(s => s?.startsWith(selectedDate));
    if (dayIndex >= 0) {
      updateHeader(weatherData[0].daily.sunrise[dayIndex]);
    }
  }

  renderDatePills(dates, selectedDate, onDateSelect);
}

function computeAllSpots(dateString) {
  return SPOTS.map((spot, i) => {
    const avg = getDayAverage(marineData, weatherData, i, dateString);
    if (!avg) {
      return {
        spot,
        verdict: { score: 0, verdict: 'FLAT', factors: {}, trend: 'steady' },
        conditions: { swellHeight: 0, swellPeriod: 0, swellDirection: 0, windSpeed: 0, windDirection: 0 },
        trend: 'steady',
        tide: null,
      };
    }

    const midday = new Date(`${dateString}T12:00:00`);
    const tide = predictTide(midday);
    const verdict = computeVerdict(spot, avg, tide);

    // Compute trend from today vs tomorrow
    const tomorrowIndex = dates.indexOf(dateString) + 1;
    let trend = 'steady';
    if (tomorrowIndex < dates.length) {
      const tomorrowAvg = getDayAverage(marineData, weatherData, i, dates[tomorrowIndex]);
      if (tomorrowAvg) {
        trend = swellTrend(avg.swellHeight, tomorrowAvg.swellHeight);
      }
    }
    verdict.trend = trend;

    return { spot, verdict, conditions: avg, trend, tide };
  });
}

function openDetail(result) {
  if (currentCloseDetail) currentCloseDetail();

  const spotIndex = SPOTS.findIndex(s => s.id === result.spot.id);
  const spotData = getSpotDataForDate(marineData, weatherData, spotIndex, selectedDate);

  // Hourly verdicts for today
  const hourlyVerdicts = spotData
    ? computeHourlyVerdicts(result.spot, spotData, selectedDate)
    : [];

  // 7-day forecast for this spot
  const forecastVerdicts = dates.map(d => {
    const avg = getDayAverage(marineData, weatherData, spotIndex, d);
    const dayVerdict = computeDayVerdict(result.spot, avg, d);
    return {
      date: d,
      verdict: dayVerdict?.verdict || 'FLAT',
      score: dayVerdict?.score || 0,
      swellHeight: avg?.swellHeight,
    };
  });

  currentCloseDetail = showDetail(result, hourlyVerdicts, forecastVerdicts, () => {
    currentCloseDetail = null;
  });
}

function onDateSelect(dateStr) {
  selectedDate = dateStr;
  renderDashboard();
}

function setupEventHandlers() {
  // Refresh button
  const refreshBtn = document.getElementById('refresh-btn');
  refreshBtn.addEventListener('click', debounce(() => {
    // Clear cache to force fresh fetch
    try {
      Object.keys(sessionStorage).forEach(k => {
        if (k.startsWith('surf_')) sessionStorage.removeItem(k);
      });
    } catch {}
    loadData();
  }, 500));

  // Share button
  const shareBtn = document.getElementById('share-btn');
  shareBtn.addEventListener('click', () => {
    const results = computeAllSpots(selectedDate);
    results.sort((a, b) => b.verdict.score - a.verdict.score);
    const text = generateShareText(results, selectedDate);
    shareConditions(text);
  });
}

// Boot
document.addEventListener('DOMContentLoaded', init);
