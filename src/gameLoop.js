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

    this.keys = new Set();

    this.state = {
      paused: false,
      showGrid: false,
      elapsed: 0,
      fps: 60,
      lap: 1,
      nextCheckpoint: 0,
      checkpoints: [
        { id: 1, label: "CP 1", x: TRACK.centerX + TRACK.straightHalfLength + TRACK.curveRadius, y: TRACK.centerY, radius: 85, passed: false },
        { id: 2, label: "CP 2", x: TRACK.centerX, y: TRACK.centerY - TRACK.curveRadius, radius: 85, passed: false },
        { id: 3, label: "CP 3", x: TRACK.centerX - TRACK.straightHalfLength - TRACK.curveRadius, y: TRACK.centerY, radius: 85, passed: false },
      ],
      car: {
        x: TRACK.centerX - 60,
        y: TRACK.centerY + TRACK.curveRadius,
        angle: 0,
        speed: 0,
        steerAngle: 0,
        throttle: 0,
        braking: false,
      },
    };

    // Place car right behind the start/finish line facing forward
    this.resetCar();
  }

  setKey(code, isDown) {
    if (isDown) {
      this.keys.add(code);
    } else {
      this.keys.delete(code);
    }
  }

  clearKeys() {
    this.keys.clear();
  }

  resetCar() {
    this.state.lap = 1;
    this.state.nextCheckpoint = 0;
    if (this.state.checkpoints) {
      this.state.checkpoints.forEach((cp) => (cp.passed = false));
    }
    this.state.car = {
      x: TRACK.centerX - 75,
      y: TRACK.centerY + TRACK.curveRadius,
      angle: 0,
      speed: 0,
      steerAngle: 0,
      throttle: 0,
      braking: false,
    };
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
    this.updateCar(dt);
  }

  updateCar(dt) {
    const car = this.state.car;
    const up = this.keys.has("ArrowUp") || this.keys.has("KeyW");
    const down = this.keys.has("ArrowDown") || this.keys.has("KeyS");
    const left = this.keys.has("ArrowLeft") || this.keys.has("KeyA");
    const right = this.keys.has("ArrowRight") || this.keys.has("KeyD");

    const accel = 420;
    const maxSpeed = 320;
    const maxReverse = -140;
    const friction = 2.6;
    const turnRate = 3.1;

    car.throttle = (up ? 1 : 0) - (down ? 1 : 0);
    car.braking = down && car.speed > 10;

    if (up) {
      car.speed += accel * dt;
    } else if (down) {
      car.speed -= accel * dt;
    } else {
      // Natural rolling friction
      car.speed -= car.speed * Math.min(friction * dt, 1);
      if (Math.abs(car.speed) < 2) car.speed = 0;
    }

    car.speed = Math.max(maxReverse, Math.min(maxSpeed, car.speed));

    const targetSteer = (right ? 1 : 0) - (left ? 1 : 0);
    car.steerAngle += (targetSteer * 0.45 - car.steerAngle) * Math.min(14 * dt, 1);

    // Steering scales smoothly with speed (and flips in reverse)
    if (Math.abs(car.speed) > 1) {
      const speedFactor = Math.min(Math.abs(car.speed) / 90, 1);
      const dir = car.speed >= 0 ? 1 : -1;
      car.angle += targetSteer * turnRate * speedFactor * dir * dt;
    }

    car.x += Math.cos(car.angle) * car.speed * dt;
    car.y += Math.sin(car.angle) * car.speed * dt;

    // Keep car inside the 1280x720 world bounds
    const margin = 36;
    if (car.x < margin) {
      car.x = margin;
      car.speed *= 0.4;
    } else if (car.x > 1280 - margin) {
      car.x = 1280 - margin;
      car.speed *= 0.4;
    }
    if (car.y < margin) {
      car.y = margin;
      car.speed *= 0.4;
    } else if (car.y > 720 - margin) {
      car.y = 720 - margin;
      car.speed *= 0.4;
    }

    // Checkpoint progression
    const nextCp = this.state.checkpoints[this.state.nextCheckpoint];
    if (nextCp) {
      const dx = car.x - nextCp.x;
      const dy = car.y - nextCp.y;
      if (Math.hypot(dx, dy) < nextCp.radius) {
        nextCp.passed = true;
        this.state.nextCheckpoint += 1;
      }
    } else {
      // All checkpoints cleared — check finish line crossing
      const fx = TRACK.centerX;
      const fy = TRACK.centerY + TRACK.curveRadius;
      if (Math.abs(car.x - fx) < 28 && Math.abs(car.y - fy) < TRACK.roadWidth / 2) {
        this.state.lap += 1;
        this.state.nextCheckpoint = 0;
        this.state.checkpoints.forEach((cp) => (cp.passed = false));
      }
    }
  }
}
