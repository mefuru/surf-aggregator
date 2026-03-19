// Surf spot configurations for Lombok, Indonesia
// Each spot defines coordinates, wave characteristics, and optimal conditions

export const SPOTS = [
  {
    id: 'desert-point',
    name: 'Desert Point',
    lat: -8.77,
    lon: 115.83,
    type: 'reef',
    facing: 225,
    optimalSwellDir: [190, 220],
    offshoreWindDir: [15, 75],
    optimalTide: [0.8, 1.8],
    minSwell: 0.8,
    maxSwell: 3.5,
    skill: 'Expert',
    description: 'World-class left barrel, long mechanical walls'
  },
  {
    id: 'gerupuk-inside',
    name: 'Gerupuk Inside',
    lat: -8.9055,
    lon: 116.33,
    type: 'reef',
    facing: 190,
    optimalSwellDir: [180, 210],
    offshoreWindDir: [350, 50],
    optimalTide: [0.6, 2.0],
    minSwell: 0.5,
    maxSwell: 2.0,
    skill: 'Intermediate',
    description: 'Protected reef break, fun and forgiving walls'
  },
  {
    id: 'gerupuk-outside',
    name: 'Gerupuk Outside',
    lat: -8.915,
    lon: 116.335,
    type: 'reef',
    facing: 200,
    optimalSwellDir: [185, 220],
    offshoreWindDir: [0, 50],
    optimalTide: [0.8, 2.2],
    minSwell: 0.8,
    maxSwell: 3.0,
    skill: 'Advanced',
    description: 'Powerful right-hander, heavy when big'
  },
  {
    id: 'mawi',
    name: 'Mawi',
    lat: -8.905,
    lon: 116.05,
    type: 'reef',
    facing: 200,
    optimalSwellDir: [190, 230],
    offshoreWindDir: [0, 50],
    optimalTide: [0.6, 1.8],
    minSwell: 0.6,
    maxSwell: 2.5,
    skill: 'Advanced',
    description: 'Secluded left and right peaks, raw and powerful'
  },
  {
    id: 'kuta-lombok',
    name: 'Kuta Lombok',
    lat: -8.895,
    lon: 116.29,
    type: 'beach',
    facing: 190,
    optimalSwellDir: [170, 220],
    offshoreWindDir: [350, 50],
    optimalTide: [0.4, 2.2],
    minSwell: 0.4,
    maxSwell: 2.0,
    skill: 'Intermediate',
    description: 'Shifting beach break peaks, easy paddle out'
  },
  {
    id: 'selong-belanak',
    name: 'Selong Belanak',
    lat: -8.91,
    lon: 116.145,
    type: 'beach',
    facing: 195,
    optimalSwellDir: [180, 220],
    offshoreWindDir: [355, 50],
    optimalTide: [0.3, 2.5],
    minSwell: 0.3,
    maxSwell: 1.5,
    skill: 'Beginner',
    description: 'Gentle crumbling waves on white sand beach'
  },
  {
    id: 'tanjung-aan',
    name: 'Tanjung Aan',
    lat: -8.90,
    lon: 116.31,
    type: 'reef',
    facing: 190,
    optimalSwellDir: [175, 215],
    offshoreWindDir: [350, 40],
    optimalTide: [0.5, 2.0],
    minSwell: 0.4,
    maxSwell: 2.0,
    skill: 'Intermediate',
    description: 'Mellow reef with left and right options'
  },
  {
    id: 'ekas',
    name: 'Ekas',
    lat: -8.845,
    lon: 116.45,
    type: 'reef',
    facing: 170,
    optimalSwellDir: [160, 200],
    offshoreWindDir: [330, 30],
    optimalTide: [0.7, 2.0],
    minSwell: 0.6,
    maxSwell: 2.5,
    skill: 'Advanced',
    description: 'Remote bay with multiple reef setups'
  },
  {
    id: 'are-guling',
    name: 'Are Guling',
    lat: -8.90,
    lon: 116.27,
    type: 'reef',
    facing: 200,
    optimalSwellDir: [190, 230],
    offshoreWindDir: [0, 50],
    optimalTide: [0.6, 1.8],
    minSwell: 0.5,
    maxSwell: 2.5,
    skill: 'Advanced',
    description: 'Fast hollow left, punchy barrel sections'
  }
];

export function validateSpotConfig() {
  for (const spot of SPOTS) {
    if (spot.facing < 0 || spot.facing > 360) {
      throw new Error(`${spot.name}: facing ${spot.facing} out of range 0-360`);
    }
    if (spot.minSwell < 0 || spot.maxSwell < 0) {
      throw new Error(`${spot.name}: swell heights must be positive`);
    }
    if (spot.minSwell >= spot.maxSwell) {
      throw new Error(`${spot.name}: minSwell must be less than maxSwell`);
    }
    if (spot.optimalTide[0] >= spot.optimalTide[1]) {
      throw new Error(`${spot.name}: tide range min must be less than max`);
    }
    if (spot.optimalSwellDir[0] < 0 || spot.optimalSwellDir[1] > 360) {
      throw new Error(`${spot.name}: swell direction out of range`);
    }
    if (!spot.lat || !spot.lon) {
      throw new Error(`${spot.name}: missing coordinates`);
    }
  }
}

// Validate on import
validateSpotConfig();
