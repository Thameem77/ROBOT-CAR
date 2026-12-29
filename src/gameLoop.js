import { TRACK, CAR_CONFIG } from "./config.js";

/**
 * Computes a point and tangent angle along the stadium track centerline
 * for a normalized distance parameter `s` in [0, 1).
 */
export function sampleTrack(s) {
  const { centerX, centerY, straightHalfLength, curveRadius } = TRACK;
  const straightLen = straightHalfLength * 2;
  const curveLen = Math.PI * curveRadius;
  const perimeter = straightLen * 2 + curveLen * 2;

  let d = (((s % 1) + 1) % 1) * perimeter;

  // Bottom straight (going right -> left? Start line faces right, let's go clockwise:
  // Bottom straight going left-to-right from x=-L to x=+L)
  if (d < straightLen) {
    const x = centerX - straightHalfLength + d;
    const y = centerY + curveRadius;
    return { x, y, angle: 0 };
  }
  d -= straightLen;

  // Right semicircle (bottom to top, counter-clockwise)
  if (d < curveLen) {
    const theta = Math.PI / 2 - d / curveRadius;
    const x = centerX + straightHalfLength + Math.cos(theta) * curveRadius;
    const y = centerY + Math.sin(theta) * curveRadius;
    return { x, y, angle: theta - Math.PI / 2 };
  }
  d -= curveLen;

  // Top straight (right to left)
  if (d < straightLen) {
    const x = centerX + straightHalfLength - d;
    const y = centerY - curveRadius;
    return { x, y, angle: Math.PI };
  }
  d -= straightLen;

  // Left semicircle (top to bottom)
  const theta = -Math.PI / 2 - d / curveRadius;
  const x = centerX - straightHalfLength + Math.cos(theta) * curveRadius;
  const y = centerY + Math.sin(theta) * curveRadius;
  return { x, y, angle: theta - Math.PI / 2 };
}

/**
 * Core requestAnimationFrame game loop with clamped deltaTime,
 * FPS tracking, pause/resume, and clean update/render separation.
 */
export class GameLoop {
  constructor(renderer, { onHudUpdate } = {}) {
    this.renderer = renderer;
    this.onHudUpdate = onHudUpdate || (() => {});
    this.rafId = null;
    this.lastTime = 0;
    this.fpsTimer = 0;
    this.frameCount = 0;

    this.state = {
      paused: false,
      showGrid: false,
      elapsed: 0,
      fps: 60,
      trackProgress: 0.5, // starts near the start/finish line on the bottom straight
      car: sampleTrack(0.5),
    };

    // Place car right behind the start/finish line facing forward
    this.resetCar();
  }

  resetCar() {
    this.state.trackProgress = 0.45;
    this.state.car = sampleTrack(this.state.trackProgress);
  }

  togglePause() {
    this.state.paused = !this.state.paused;
    this.onHudUpdate(this.state);
  }

  toggleGrid() {
    this.state.showGrid = !this.state.showGrid;
    this.onHudUpdate(this.state);
  }

  start() {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    const tick = (now) => {
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(rawDt, 0.05); // clamp deltaTime to avoid huge jumps

      this.update(dt, rawDt);
      this.renderer.render(this.state);

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  update(dt, rawDt) {
    // FPS counter updates once every ~0.5s
    this.frameCount += 1;
    this.fpsTimer += rawDt;
    if (this.fpsTimer >= 0.5) {
      this.state.fps = Math.round(this.frameCount / this.fpsTimer);
      this.frameCount = 0;
      this.fpsTimer = 0;
      this.onHudUpdate(this.state);
    }

    if (this.state.paused) return;

    this.state.elapsed += dt;
    // Gentle autonomous cruise along the track centerline
    this.state.trackProgress = (this.state.trackProgress + dt * CAR_CONFIG.demoSpeed * 0.25) % 1;
    this.state.car = sampleTrack(this.state.trackProgress);
  }
}
