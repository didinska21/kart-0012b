// SLIPHEAT KARTS — static configuration: racers, items, track themes, tuning.
export const RACERS = [
  { name: "YOU", color: "#ffcf3f", dark: "#b8860b", skill: 1.0 },
  { name: "VEX", color: "#ff4d6d", dark: "#9e1b3a", skill: 1.02 },
  { name: "MIRA", color: "#38e1c6", dark: "#0e7c6b", skill: 1.0 },
  { name: "ORO", color: "#ff8a3d", dark: "#a34d12", skill: 0.99 },
  { name: "JUNO", color: "#7c6cff", dark: "#3d2fa3", skill: 1.01 },
  { name: "PIP", color: "#59d95e", dark: "#237a28", skill: 0.98 },
  { name: "SABLE", color: "#e8e8f2", dark: "#55556e", skill: 1.0 },
  { name: "KODA", color: "#3da9fc", dark: "#155a94", skill: 0.99 },
];

export const ITEMS = [
  { id: "rocket", icon: "🚀", label: "Seeker Rocket", blurb: "homes to the kart ahead, spins it once" },
  { id: "banana", icon: "🍌", label: "Peel Trap", blurb: "dropped behind you, spins whoever touches it" },
  { id: "shield", icon: "🛡️", label: "Bubble Shield", blurb: "blocks one hit" },
  { id: "star", icon: "⭐", label: "Star Surge", blurb: "invincible boost, bumps rivals aside" },
  { id: "bolt", icon: "⚡", label: "Grid Bolt", blurb: "every kart ahead of you slows and smokes" },
  { id: "triple", icon: "🔥", label: "Triple Boost", blurb: "three instant boosts, tap E three times" },
];

// Position-weighted item odds: leaders get defence, trailers get comebacks.
export function itemWeights(position) {
  // position 1..8 -> weights for [rocket, banana, shield, star, bolt, triple]
  const table = [
    [1, 6, 5, 0, 0, 2],
    [3, 4, 4, 0, 0, 3],
    [5, 3, 3, 1, 0, 3],
    [6, 2, 2, 2, 1, 3],
    [6, 1, 2, 3, 2, 3],
    [5, 1, 1, 4, 3, 3],
    [4, 1, 1, 5, 4, 3],
    [3, 1, 1, 6, 5, 3],
  ];
  return table[Math.max(0, Math.min(7, position - 1))];
}

export const TRACK_THEMES = [
  {
    id: "ember",
    name: "Ember Foundry",
    tag: "lava works · cooling strips save cooked tires",
    ground: "#3a2a33", groundAlt: "#43303b", road: "#4b4b58", roadEdge: "#ffb03a",
    accent: "#ff7a2f", deco: "ember", sky: "#2a1e2e",
  },
  {
    id: "reef",
    name: "Coral Reef Run",
    tag: "sunken causeway · blue strips are everywhere",
    ground: "#0e4d64", groundAlt: "#11607c", road: "#8a7a5c", roadEdge: "#ffe9a8",
    accent: "#38e1c6", deco: "coral", sky: "#0a3a52",
  },
  {
    id: "neon",
    name: "Neon Rooftops",
    tag: "midnight skyline · tight shortcut over the vents",
    ground: "#171733", groundAlt: "#1e1e42", road: "#33334d", roadEdge: "#ff4dd2",
    accent: "#4dd8ff", deco: "neon", sky: "#101024",
  },
];

export const TUNE = {
  laps: 3,
  kartCount: 8,
  roadHalf: 150,          // half the road width in world units
  kartLength: 48,
  kartWidth: 30,
  topSpeed: 430,          // world units / second
  boostSpeed: 610,
  accel: 300,
  brake: 520,
  turnRate: 2.55,         // radians / second at full grip
  draftRange: 175,        // slipstream reach behind a kart
  draftWidth: 52,         // lateral tolerance of the slipstream cone
  chargeRate: 34,         // draft charge per second in the slipstream
  heatRate: 26,           // tire heat per second in dirty air
  coolRate: 16,           // heat shed per second in clean air
  stripCoolRate: 65,      // heat shed per second on a blue cooling strip
  cookedAt: 78,           // heat where grip starts to die
  itemBoxesPerLap: 60,
  coinsPerLap: 80,
};
