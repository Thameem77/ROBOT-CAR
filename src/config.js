/**
 * Logical dimensions, track geometry, and visual palette
 * for the Robot Car 2D racing environment.
 */

export const SCREEN = {
  width: 1280,
  height: 720,
  aspectRatio: 1280 / 720,
};

export const COLORS = {
  turfBase: "#32643d",
  turfStripe: "#386f44",
  gravel: "#c9bfa8",
  gravelBorder: "#b0a48b",
  asphalt: "#2c3138",
  asphaltEdge: "#e9ecef",
  centerLine: "rgba(255, 255, 255, 0.65)",
  curbRed: "#d62828",
  curbWhite: "#f8f9fa",
  infieldBorder: "#e9ecef",
  carBody: "#f1f5f9",
  carAccent: "#e63946",
  carSensor: "#2ec4b6",
  carWheel: "#15191e",
  carWindow: "#1f2933",
  shadow: "rgba(0, 0, 0, 0.35)",
  grid: "rgba(46, 196, 182, 0.22)",
  hudBg: "rgba(15, 20, 25, 0.78)",
  hudText: "#eef2f5",
  hudMuted: "#9aa6b2",
};

/**
 * Rounded-stadium track centered in the 1280x720 world.
 * Defined by a centerline path with a half-width.
 */
export const TRACK = {
  centerX: 640,
  centerY: 360,
  straightHalfLength: 320,
  curveRadius: 190,
  roadWidth: 150,
  curbWidth: 12,
  gravelWidth: 26,
  dashLength: 26,
  dashGap: 22,
};

export const CAR_CONFIG = {
  length: 54,
  width: 28,
  wheelLength: 12,
  wheelWidth: 5,
  demoSpeed: 0.55, // radians per second equivalent along track parameter
};
