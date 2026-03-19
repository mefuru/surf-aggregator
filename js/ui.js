// All DOM rendering: hero card, dashboard cards, detail overlay, timeline, forecast

import { SPOTS } from './spots.js';
import {
  classifyWind, windClassName, degreeToCompass, formatTime, formatHour,
  formatDate, formatDayShort, trendArrow, swellTrend, safeNum
} from './utils.js';
import { getVerdictColor } from './verdict.js';

// --- Skeleton / Loading ---

export function renderSkeleton() {
  const hero = document.getElementById('hero');
  hero.innerHTML = '';
  hero.appendChild(createSkeletonHero());

  const list = document.getElementById('spot-list');
  list.innerHTML = '';
  for (let i = 0; i < 5; i++) {
    list.appendChild(createSkeletonCard());
  }

  document.getElementById('error-banner').classList.add('hidden');
  setDatePillsDisabled(true);
}

function createSkeletonHero() {
  const el = document.createElement('div');
  el.className = 'hero-card skeleton';
  el.innerHTML = `
    <div class="hero-left">
      <div class="skel-line skel-lg"></div>
      <div class="skel-line skel-md"></div>
      <div class="skel-line skel-sm"></div>
    </div>
    <div class="hero-right">
      <div class="skel-line skel-num"></div>
      <div class="skel-line skel-num"></div>
    </div>`;
  return el;
}

function createSkeletonCard() {
  const el = document.createElement('div');
  el.className = 'spot-card skeleton';
  el.innerHTML = `
    <div class="spot-card-row1">
      <div class="skel-line skel-md"></div>
      <div class="skel-line skel-badge"></div>
    </div>
    <div class="skel-line skel-sm"></div>`;
  return el;
}

// --- Error Banner ---

export function showError(message, onRetry) {
  const banner = document.getElementById('error-banner');
  const msgEl = banner.querySelector('.error-message');
  const btn = banner.querySelector('.error-retry');

  msgEl.textContent = message;
  banner.classList.remove('hidden');

  btn.onclick = () => {
    banner.classList.add('hidden');
    if (onRetry) onRetry();
  };
}

export function hideError() {
  document.getElementById('error-banner').classList.add('hidden');
}

// --- Date Pills ---

export function renderDatePills(dates, selectedDate, onSelect) {
  const container = document.getElementById('date-pills');
  container.innerHTML = '';

  dates.forEach(dateStr => {
    const pill = document.createElement('button');
    pill.className = 'date-pill' + (dateStr === selectedDate ? ' active' : '');
    const d = new Date(dateStr + 'T00:00:00');
    const isToday = dateStr === dates[0];
    pill.textContent = isToday ? 'Today' : formatDayShort(d);
    pill.setAttribute('aria-label', formatDate(d));
    pill.onclick = () => onSelect(dateStr);
    container.appendChild(pill);
  });
}

function setDatePillsDisabled(disabled) {
  document.querySelectorAll('.date-pill').forEach(p => {
    p.disabled = disabled;
    p.classList.toggle('disabled', disabled);
  });
}

// --- Hero Card ---

export function renderHero(spotResult, debug) {
  const hero = document.getElementById('hero');
  hero.innerHTML = '';

  if (!spotResult) {
    const el = document.createElement('div');
    el.className = 'hero-card hero-flat';
    el.innerHTML = `
      <div class="hero-left">
        <div class="hero-verdict" style="color: var(--verdict-flat)">NO WAVES</div>
        <div class="hero-spot-name">Flat day in Lombok</div>
        <div class="hero-description">No spots showing rideable conditions today</div>
      </div>`;
    hero.appendChild(el);
    return;
  }

  const { spot, verdict, conditions, trend } = spotResult;
  const color = getVerdictColor(verdict.verdict);

  const el = document.createElement('div');
  el.className = 'hero-card';
  el.style.background = `linear-gradient(135deg, ${color}18 0%, var(--bg-card) 60%)`;
  el.setAttribute('role', 'button');
  el.setAttribute('tabindex', '0');
  el.setAttribute('aria-label', `${spot.name}: ${verdict.verdict}`);

  const windClass = classifyWind(conditions.windDirection, conditions.windSpeed, spot.facing);
  const trendIcon = trendArrow(trend);

  el.innerHTML = `
    <div class="hero-left">
      <div class="hero-verdict" style="color: ${color}">${verdict.verdict}</div>
      <div class="hero-spot-name">${escapeHtml(spot.name)}</div>
      <div class="hero-description">${escapeHtml(spot.description)}</div>
      <div class="hero-badges">
        <span class="skill-badge skill-${spot.skill.toLowerCase()}">${escapeHtml(spot.skill)}</span>
        <span class="trend-arrow trend-${trend}">${trendIcon}</span>
      </div>
    </div>
    <div class="hero-right">
      <div class="hero-metric">${safeNum(conditions.swellHeight).toFixed(1)}<span class="unit">m</span></div>
      <div class="hero-metric-sub">${safeNum(conditions.swellPeriod).toFixed(0)}s · ${windClassName(windClass)}</div>
    </div>
    ${debug ? `<div class="debug-score">Score: ${verdict.score}</div>` : ''}`;

  hero.appendChild(el);
  return el;
}

// --- Spot Cards ---

export function renderSpotCards(results, debug, onTap) {
  const list = document.getElementById('spot-list');
  list.innerHTML = '';

  results.forEach(result => {
    const card = createSpotCard(result, debug);
    card.onclick = () => onTap(result);
    card.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTap(result); } };
    list.appendChild(card);
  });
}

function createSpotCard({ spot, verdict, conditions, trend }, debug) {
  const color = getVerdictColor(verdict.verdict);
  const windClass = classifyWind(conditions.windDirection, conditions.windSpeed, spot.facing);
  const trendIcon = trendArrow(trend);

  const el = document.createElement('div');
  el.className = 'spot-card';
  el.style.borderLeftColor = color;
  el.setAttribute('role', 'button');
  el.setAttribute('tabindex', '0');
  el.setAttribute('aria-label', `${spot.name}: ${verdict.verdict}`);

  el.innerHTML = `
    <div class="spot-card-row1">
      <span class="spot-name">${escapeHtml(spot.name)}</span>
      <span class="verdict-badge" style="color: ${color}">${verdict.verdict}</span>
    </div>
    <div class="spot-card-metrics">
      ${safeNum(conditions.swellHeight).toFixed(1)}m ${trendIcon} · ${safeNum(conditions.swellPeriod).toFixed(0)}s · ${windClassName(windClass)}
    </div>
    <div class="spot-card-desc">${escapeHtml(spot.description)}</div>
    ${debug ? `<div class="debug-score">Score: ${verdict.score} | H:${verdict.factors.swellHeight?.score} P:${verdict.factors.swellPeriod?.score} D:${verdict.factors.swellDirection?.score} W:${verdict.factors.wind?.score} T:${verdict.factors.tide?.score}</div>` : ''}`;

  return el;
}

// --- Detail Overlay ---

export function showDetail(result, hourlyVerdicts, forecastVerdicts, onClose) {
  const overlay = document.getElementById('detail-overlay');
  const backdrop = document.getElementById('detail-backdrop');
  const content = document.getElementById('detail-content');

  const { spot, verdict, conditions } = result;
  const color = getVerdictColor(verdict.verdict);

  content.innerHTML = '';

  // Header
  const header = document.createElement('div');
  header.className = 'detail-header';
  header.innerHTML = `
    <div>
      <div class="detail-spot-name">${escapeHtml(spot.name)}</div>
      <div class="detail-description">${escapeHtml(spot.description)}</div>
    </div>
    <div class="detail-verdict-pill" style="background: ${color}; color: #0a1628">${verdict.verdict}</div>`;
  content.appendChild(header);

  // Score breakdown
  const breakdown = document.createElement('div');
  breakdown.className = 'detail-breakdown';
  breakdown.innerHTML = `<div class="section-label">Score Breakdown</div>`;

  for (const [key, factor] of Object.entries(verdict.factors)) {
    const label = { swellHeight: 'Swell Height', swellPeriod: 'Swell Period', swellDirection: 'Swell Dir', wind: 'Wind', tide: 'Tide' }[key] || key;
    const pct = factor.max > 0 ? (factor.score / factor.max) * 100 : 0;
    breakdown.innerHTML += `
      <div class="factor-row">
        <span class="factor-label">${label}</span>
        <div class="factor-bar-wrap">
          <div class="factor-bar" style="width: ${pct}%; background: ${color}"></div>
        </div>
        <span class="factor-detail">${escapeHtml(factor.detail)}</span>
      </div>`;
  }

  if (verdict.cappedByTide) {
    breakdown.innerHTML += `<div class="detail-warning">⚠ Capped at POOR — dangerously low tide on reef</div>`;
  }

  content.appendChild(breakdown);

  // Current conditions
  const condSection = document.createElement('div');
  condSection.className = 'detail-conditions';
  const windClass = classifyWind(conditions.windDirection, conditions.windSpeed, spot.facing);
  condSection.innerHTML = `
    <div class="section-label">Current Conditions</div>
    <div class="cond-grid">
      <div class="cond-item"><span class="cond-value">${safeNum(conditions.swellHeight).toFixed(1)}m</span><span class="cond-label">Swell</span></div>
      <div class="cond-item"><span class="cond-value">${safeNum(conditions.swellPeriod).toFixed(0)}s</span><span class="cond-label">Period</span></div>
      <div class="cond-item"><span class="cond-value">${degreeToCompass(conditions.swellDirection)}</span><span class="cond-label">Swell Dir</span></div>
      <div class="cond-item"><span class="cond-value">${safeNum(conditions.windSpeed).toFixed(0)}</span><span class="cond-label">Wind km/h</span></div>
      <div class="cond-item"><span class="cond-value">${windClassName(windClass)}</span><span class="cond-label">Wind Type</span></div>
      <div class="cond-item"><span class="cond-value">${result.tide ? result.tide.height.toFixed(1) + 'm' : '—'}</span><span class="cond-label">Tide</span></div>
    </div>`;
  content.appendChild(condSection);

  // Hourly timeline
  if (hourlyVerdicts?.length) {
    const timeline = document.createElement('div');
    timeline.className = 'detail-timeline';
    timeline.innerHTML = `<div class="section-label">Today's Timeline</div>`;
    timeline.appendChild(createTimeline(hourlyVerdicts, result.sunrise));
    content.appendChild(timeline);
  }

  // 7-day forecast
  if (forecastVerdicts?.length) {
    const forecast = document.createElement('div');
    forecast.className = 'detail-forecast';
    forecast.innerHTML = `<div class="section-label">7-Day Outlook</div>`;
    forecast.appendChild(createForecastRow(forecastVerdicts));
    content.appendChild(forecast);
  }

  // Spot info
  const info = document.createElement('div');
  info.className = 'detail-info';
  info.innerHTML = `
    <div class="section-label">Spot Info</div>
    <div class="info-grid">
      <span class="info-label">Type</span><span class="info-value">${spot.type}</span>
      <span class="info-label">Facing</span><span class="info-value">${degreeToCompass(spot.facing)} (${spot.facing}°)</span>
      <span class="info-label">Swell range</span><span class="info-value">${spot.minSwell}–${spot.maxSwell}m</span>
      <span class="info-label">Best swell dir</span><span class="info-value">${spot.optimalSwellDir[0]}°–${spot.optimalSwellDir[1]}°</span>
      <span class="info-label">Tide range</span><span class="info-value">${spot.optimalTide[0]}–${spot.optimalTide[1]}m</span>
      <span class="info-label">Level</span><span class="info-value">${spot.skill}</span>
    </div>`;
  content.appendChild(info);

  // Show overlay
  overlay.classList.add('open');
  backdrop.classList.add('open');
  document.body.style.overflow = 'hidden';

  // Close handlers
  const close = () => {
    overlay.classList.remove('open');
    backdrop.classList.remove('open');
    document.body.style.overflow = '';
    backdrop.removeEventListener('click', close);
    if (onClose) onClose();
  };

  backdrop.addEventListener('click', close);
  overlay.querySelector('.detail-handle').addEventListener('click', close);

  // Swipe to dismiss
  let startY = 0;
  overlay.addEventListener('touchstart', e => { startY = e.touches[0].clientY; }, { passive: true });
  overlay.addEventListener('touchend', e => {
    const diff = e.changedTouches[0].clientY - startY;
    if (diff > 80) close();
  }, { passive: true });

  return close;
}

function createTimeline(hourlyVerdicts, sunrise) {
  const container = document.createElement('div');
  container.className = 'timeline-bar';

  const sunriseHour = sunrise ? new Date(sunrise).getHours() : 6;

  hourlyVerdicts.forEach((hv, i) => {
    const seg = document.createElement('div');
    seg.className = 'timeline-segment';
    const color = getVerdictColor(hv.verdict);
    seg.style.background = color + '99'; // 60% opacity
    if (i < sunriseHour) {
      seg.classList.add('pre-dawn');
    }
    seg.setAttribute('title', `${formatHour(i)}: ${hv.verdict} (${hv.score})`);
    container.appendChild(seg);
  });

  // Time labels
  const labels = document.createElement('div');
  labels.className = 'timeline-labels';
  for (let h = 6; h <= 21; h += 3) {
    const lbl = document.createElement('span');
    lbl.className = 'timeline-label';
    lbl.textContent = String(h).padStart(2, '0');
    lbl.style.left = `${(h / 24) * 100}%`;
    labels.appendChild(lbl);
  }

  const wrap = document.createElement('div');
  wrap.className = 'timeline-wrap';
  wrap.appendChild(container);
  wrap.appendChild(labels);
  return wrap;
}

function createForecastRow(forecastVerdicts) {
  const container = document.createElement('div');
  container.className = 'forecast-row';

  forecastVerdicts.forEach(fv => {
    const card = document.createElement('div');
    card.className = 'forecast-day';
    const color = getVerdictColor(fv.verdict);
    const d = new Date(fv.date + 'T00:00:00');

    card.innerHTML = `
      <div class="forecast-day-label">${formatDayShort(d)}</div>
      <div class="forecast-dot" style="background: ${color}"></div>
      <div class="forecast-verdict" style="color: ${color}">${fv.verdict}</div>
      <div class="forecast-swell">${fv.swellHeight?.toFixed(1) || '—'}m</div>`;
    container.appendChild(card);
  });

  return container;
}

// --- Header ---

export function updateHeader(sunrise) {
  const sunriseEl = document.getElementById('sunrise-time');
  if (sunrise) {
    const t = new Date(sunrise);
    sunriseEl.textContent = formatTime(t);
  }
}

export function updateLastUpdated(time) {
  const el = document.getElementById('last-updated');
  if (el) {
    el.textContent = `Updated ${formatTime(time || new Date())}`;
  }
}

export function setRefreshing(isRefreshing) {
  const btn = document.getElementById('refresh-btn');
  btn.classList.toggle('spinning', isRefreshing);
  btn.disabled = isRefreshing;
}

// --- Share ---

export function generateShareText(results, date) {
  const dateStr = formatDate(new Date(date + 'T00:00:00'));
  let text = `🏄 Lombok Surf Report — ${dateStr}\n\n`;

  results.slice(0, 5).forEach(r => {
    text += `${r.verdict.verdict} ${r.spot.name} — ${safeNum(r.conditions.swellHeight).toFixed(1)}m ${safeNum(r.conditions.swellPeriod).toFixed(0)}s\n`;
  });

  text += `\nPowered by Lombok Surf Aggregator`;
  return text;
}

export async function shareConditions(text) {
  try {
    if (navigator.share) {
      await navigator.share({ title: 'Lombok Surf Report', text });
      showToast('Shared!');
      return;
    }
  } catch (e) {
    if (e.name !== 'AbortError') console.warn('Share failed:', e);
  }

  try {
    await navigator.clipboard.writeText(text);
    showToast('Copied!');
    return;
  } catch {
    // fallback
  }

  showShareModal(text);
}

function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2000);
}

function showShareModal(text) {
  const modal = document.createElement('div');
  modal.className = 'share-modal-overlay';
  modal.innerHTML = `
    <div class="share-modal">
      <div class="share-modal-title">Copy surf report</div>
      <textarea class="share-modal-text" readonly>${escapeHtml(text)}</textarea>
      <button class="share-modal-close">Close</button>
    </div>`;

  document.body.appendChild(modal);

  const textarea = modal.querySelector('textarea');
  textarea.select();

  modal.querySelector('.share-modal-close').onclick = () => modal.remove();
  modal.addEventListener('click', e => { if (e.target === modal) modal.remove(); });
}

// --- Utilities ---

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
