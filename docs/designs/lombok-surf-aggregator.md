# Surf Report Aggregator for Lombok, Indonesia

## Overview

Static SPA that answers "Where and when should I surf today?" by fetching wave, wind, and tide data, running a per-spot scoring algorithm, and displaying a simplified verdict (EPIC/FIRING/GOOD/FAIR/POOR/FLAT) with raw metrics.

## Tech Stack

- Vanilla HTML/CSS/JS (ES modules, no framework, no build step)
- Open-Meteo Marine + Weather APIs (free, keyless, CORS-enabled)
- Client-side astronomical tide calculation (harmonic constants for Lembar port)
- 2 batched API calls for all 9 spots
- Zero infrastructure cost

## Surf Spots (9 breaks)

| Spot | Type | Facing | Skill |
|------|------|--------|-------|
| Desert Point | reef | 225° SW | Expert |
| Gerupuk Inside | reef | 190° S | Intermediate |
| Gerupuk Outside | reef | 200° SSW | Advanced |
| Mawi | reef | 200° SSW | Advanced |
| Kuta Lombok | beach | 190° S | Intermediate |
| Selong Belanak | beach | 195° SSW | Beginner |
| Tanjung Aan | reef | 190° S | Intermediate |
| Ekas | reef | 170° S | Advanced |
| Are Guling | reef | 200° SSW | Advanced |

## Verdict Algorithm

5-factor weighted scoring (0-100): Swell Height (25), Swell Period (20), Swell Direction (15), Wind (20), Tide (20).

Score thresholds: 90+ EPIC, 80+ FIRING, 65+ GOOD, 45+ FAIR, 25+ POOR, <25 FLAT.

Special rules: flat swell override, dangerous reef tide cap at POOR.

## UI

Mobile-first dark theme (navy #0a1628). Hero card for best spot, sorted dashboard cards, slide-up detail overlay with score breakdown, hourly timeline, and 7-day forecast. Share via Web Share API with clipboard fallback.
