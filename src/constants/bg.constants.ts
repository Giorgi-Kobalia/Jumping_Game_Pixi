export const BG_ADDITIONAL_CONSTANTS = {
  deadWoman: { x: 940, y: 516, width: 124, height: 22 },
  zombieSpeech: { x: 910, y: 400, width: 200, height: 70 },
  homelessSpeech: { x: 200, y: 350, width: 200, height: 70 },
};

// minY/maxY are tight non-transparent source row bounds (out of 256px) to cut mobile GPU overdraw >55%
export const BG_CONSTANTS = [
  { img: "ground", speed: 0.52, minY: 0, maxY: 256, dim: 1.0 },
  { img: "stars", speed: 0.014, minY: 8, maxY: 90, dim: 1.0 },
  { img: "moon", speed: 0.032, minY: 14, maxY: 82, dim: 1.0 },
  { img: "clouds1", speed: 0.065, minY: 36, maxY: 74, dim: 0.96 },
  { img: "clouds2", speed: 0.1, minY: 16, maxY: 50, dim: 0.96 },
  { img: "farBuildings", speed: 0.13, minY: 75, maxY: 185, dim: 0.82 },
  { img: "bgBuildings", speed: 0.26, minY: 64, maxY: 220, dim: 0.9 },
  { img: "fgBuildings", speed: 0.4, minY: 2, maxY: 225, dim: 0.96 },
  { img: "wall", speed: 0.52, minY: 124, maxY: 234, dim: 1.0 },
];
