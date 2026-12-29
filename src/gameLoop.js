import { TRACK, CAR_CONFIG } from "./config.js";
import { sfx } from "./audio.js";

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

const GRID_SIZE = 40;
const MOVE_DURATION = 0.16; // seconds per smooth grid step / turn

/**
 * Returns true if world point (x, y) is within the live drivable track surface.
 */
function isPointOnTrack(x, y, roadWidth = TRACK.roadWidth) {
  const { centerX, centerY, straightHalfLength, curveRadius } = TRACK;
  const clampedX = Math.max(centerX - straightHalfLength, Math.min(centerX + straightHalfLength, x));
  const distFromCenterline = Math.hypot(x - clampedX, y - centerY);
  const halfRoad = roadWidth / 2 - 14; // keep car body inside the white lines
  return Math.abs(distFromCenterline - curveRadius) <= halfRoad;
}

const LEVEL_OBSTACLES = [
  // Level 1: Beginner-friendly challenge — dodge basic cones & reach the finish line
  [
    { type: "cone", x: TRACK.centerX + 120, y: TRACK.centerY + TRACK.curveRadius + 40, radius: 16 },
    { type: "cone", x: TRACK.centerX - 120, y: TRACK.centerY - TRACK.curveRadius + 40, radius: 16 },
  ],
  // Level 2: Tighter chicane, moving barrier, spinner, and staggered cones
  [
    { type: "cone", x: TRACK.centerX + 80, y: TRACK.centerY + TRACK.curveRadius + 40, radius: 16 },
    { type: "cone", x: TRACK.centerX + 160, y: TRACK.centerY + TRACK.curveRadius - 40, radius: 16 },
    {
      type: "moving_barrier",
      baseX: TRACK.centerX + 240,
      baseY: TRACK.centerY + TRACK.curveRadius,
      x: TRACK.centerX + 240,
      y: TRACK.centerY + TRACK.curveRadius,
      ampY: 44,
      speed: 2.0,
      phase: 0,
      radius: 22,
    },
    { type: "barrier", x: TRACK.centerX + 200, y: TRACK.centerY - TRACK.curveRadius + 40, radius: 22 },
    { type: "roadblock", x: TRACK.centerX + 80, y: TRACK.centerY - TRACK.curveRadius - 40, radius: 22 },
    {
      type: "spinner",
      x: TRACK.centerX - 160,
      y: TRACK.centerY - TRACK.curveRadius,
      angle: 0,
      rotSpeed: 1.8,
      radius: 24,
    },
    { type: "cone", x: TRACK.centerX - 280, y: TRACK.centerY - TRACK.curveRadius + 40, radius: 16 },
  ],
  // Level 3: Full challenge layout with multiple moving barriers & spinners
  [
    { type: "cone", x: TRACK.centerX + 160, y: TRACK.centerY + TRACK.curveRadius - 40, radius: 16 },
    {
      type: "moving_barrier",
      baseX: TRACK.centerX + 240,
      baseY: TRACK.centerY + TRACK.curveRadius,
      x: TRACK.centerX + 240,
      y: TRACK.centerY + TRACK.curveRadius,
      ampY: 46,
      speed: 2.2,
      phase: 0,
      radius: 22,
    },
    { type: "roadblock", x: TRACK.centerX + 120, y: TRACK.centerY - TRACK.curveRadius - 40, radius: 22 },
    {
      type: "spinner",
      x: TRACK.centerX - 80,
      y: TRACK.centerY - TRACK.curveRadius,
      angle: 0,
      rotSpeed: 2.0,
      radius: 24,
    },
    {
      type: "moving_barrier",
      baseX: TRACK.centerX - 240,
      baseY: TRACK.centerY - TRACK.curveRadius,
      x: TRACK.centerX - 240,
      y: TRACK.centerY - TRACK.curveRadius,
      ampY: 46,
      speed: 2.0,
      phase: Math.PI,
      radius: 22,
    },
  ],
];

/**
 * Core requestAnimationFrame game loop with clamped deltaTime,
 * FPS tracking, pause/resume, and smooth grid-based Robot Car movement.
 */
export class GameLoop {
  constructor(renderer, { onHudUpdate, onLevelComplete, onLevelFail } = {}) {
    this.renderer = renderer;
    this.onHudUpdate = onHudUpdate || (() => {});
    this.onLevelComplete = onLevelComplete || (() => {});
    this.onLevelFail = onLevelFail || (() => {});
    this.rafId = null;
    this.lastTime = 0;
    this.fpsTimer = 0;
    this.frameCount = 0;

    this.keys = new Set();
    this.commandQueue = [];
    this.activeAction = null;
    this.bumpTimer = 0;

    this.state = {
      paused: false,
      showGrid: false,
      elapsed: 0,
      fps: 60,
      level: 0,
      lap: 1,
      score: 0,
      raceStatus: "READY",
      remainingCommands: 0,
      nextCheckpoint: 0,
      gridSize: GRID_SIZE,
      bumpFlash: false,
      activeCommandIndex: -1,
      checkpoints: [
        { id: 1, label: "CP 1", x: TRACK.centerX + TRACK.straightHalfLength + TRACK.curveRadius, y: TRACK.centerY, radius: 85, passed: false },
        { id: 2, label: "CP 2", x: TRACK.centerX, y: TRACK.centerY - TRACK.curveRadius, radius: 85, passed: false },
        { id: 3, label: "CP 3", x: TRACK.centerX - TRACK.straightHalfLength - TRACK.curveRadius, y: TRACK.centerY, radius: 85, passed: false },
      ],
      car: {
        x: TRACK.centerX - 80,
        y: TRACK.centerY + TRACK.curveRadius,
        angle: 0,
        speed: 0,
        steerAngle: 0,
        wheelSpin: 0,
        throttle: 0,
        braking: false,
      },
      obstacles: [...LEVEL_OBSTACLES[0]],
      platforms: [],
      currentRoadWidth: TRACK.roadWidth,
      feedback: null, // { label, color, timer, duration }
      trail: [], // recent path points [{ x, y, life }]
    };

    // Place car on the starting grid cell facing east (0 rad)
    this.resetCar();
  }

  setLevel(levelIndex) {
    const idx = Math.max(0, Math.min(LEVEL_OBSTACLES.length - 1, levelIndex));
    this.state.level = idx;
    this.state.obstacles = [...LEVEL_OBSTACLES[idx]];
    this.state.platforms =
      idx === 1
        ? [{ baseX: TRACK.centerX + 40, y: TRACK.centerY + TRACK.curveRadius, x: TRACK.centerX + 40, width: 110, height: 68, ampX: 55, speed: 1.1, phase: 0 }]
        : idx === 2
        ? [
            { baseX: TRACK.centerX + 40, y: TRACK.centerY + TRACK.curveRadius, x: TRACK.centerX + 40, width: 110, height: 68, ampX: 60, speed: 1.3, phase: 0 },
            { baseX: TRACK.centerX - 40, y: TRACK.centerY - TRACK.curveRadius, x: TRACK.centerX - 40, width: 110, height: 68, ampX: 60, speed: 1.4, phase: Math.PI },
          ]
        : [];
    this.resetCar();
  }

  runProgram(commands) {
    if (!Array.isArray(commands) || commands.length === 0) return;
    if (this.state.paused) {
      this.state.paused = false;
    }
    this.activeAction = null;
    this.commandQueue.length = 0;
    commands.forEach((cmd, idx) => this.commandQueue.push({ cmd, programIndex: idx }));
    this.state.activeCommandIndex = -1;
    this.state.remainingCommands = commands.length;
    this.state.raceStatus = "RUNNING";
    this.onHudUpdate(this.state);
  }

  queueCommand(cmd) {
    if (this.state.paused) return;
    if (this.commandQueue.length < 3) {
      this.commandQueue.push({ cmd, programIndex: -1 });
    }
  }

  setKey(code, isDown) {
    if (isDown) {
      const wasDown = this.keys.has(code);
      this.keys.add(code);
      if (!wasDown) {
        if (code === "ArrowUp" || code === "KeyW") this.queueCommand("forward");
        else if (code === "ArrowDown" || code === "KeyS") this.queueCommand("backward");
        else if (code === "ArrowLeft" || code === "KeyA") this.queueCommand("left");
        else if (code === "ArrowRight" || code === "KeyD") this.queueCommand("right");
      }
    } else {
      this.keys.delete(code);
    }
  }

  clearKeys() {
    this.keys.clear();
    this.commandQueue.length = 0;
  }

  resetCar() {
    this.activeAction = null;
    this.commandQueue.length = 0;
    this.bumpTimer = 0;
    this.state.bumpFlash = false;
    this.state.lap = 1;
    this.state.score = 0;
    this.state.elapsed = 0;
    this.state.raceStatus = "READY";
    this.state.remainingCommands = 0;
    this.state.nextCheckpoint = 0;
    if (this.state.checkpoints) {
      this.state.checkpoints.forEach((cp) => (cp.passed = false));
    }
    // Snap starting position to the 40px grid near the START box
    const startX = Math.round((TRACK.centerX - 80) / GRID_SIZE) * GRID_SIZE;
    const startY = Math.round((TRACK.centerY + TRACK.curveRadius) / GRID_SIZE) * GRID_SIZE;
    this.state.car = {
      x: startX,
      y: startY,
      angle: 0,
      speed: 0,
      steerAngle: 0,
      wheelSpin: 0,
      throttle: 0,
      braking: false,
    };
    this.state.feedback = null;
    this.state.trail = [];
  }

  triggerFeedback(label, color = "#2ec4b6", duration = 0.55) {
    this.state.feedback = { label, color, timer: duration, duration };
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

    if (this.bumpTimer > 0) {
      this.bumpTimer -= dt;
      this.state.bumpFlash = this.bumpTimer > 0;
    }

    if (this.state.feedback) {
      this.state.feedback.timer -= dt;
      if (this.state.feedback.timer <= 0) {
        this.state.feedback = null;
      }
    }

    // Enforce level race time limit (Level 1: 60s, Level 2: 70s, Level 3: 115s)
    const timeLimit = this.state.level === 0 ? 60 : this.state.level === 1 ? 70 : 115;
    if (this.state.raceStatus === "RUNNING" && this.state.elapsed >= timeLimit) {
      this.activeAction = null;
      this.commandQueue.length = 0;
      this.state.activeCommandIndex = -1;
      this.state.raceStatus = "TIMEOUT";
      this.onHudUpdate(this.state);
      this.triggerFeedback("! TIME", "#e63946", 0.9);
      this.onLevelFail({
        reason: "Race Timer Expired!",
        message: `You ran out of time (${timeLimit}s limit). Optimize your command sequence and try again.`,
      });
      return;
    }

    // Update track geometry at predefined 6-second intervals on Level 2 & 3
    if (this.state.level >= 1) {
      const phase = Math.floor(this.state.elapsed / 6) % 2;
      const targetWidth = phase === 0 ? TRACK.roadWidth : 124;
      this.state.currentRoadWidth += (targetWidth - this.state.currentRoadWidth) * Math.min(dt * 3, 1);
    } else {
      this.state.currentRoadWidth = TRACK.roadWidth;
    }

    // Update predictable moving barriers, rotating obstacles, and shifting platforms
    for (const obs of this.state.obstacles) {
      if (obs.type === "moving_barrier") {
        obs.y = obs.baseY + Math.sin(this.state.elapsed * obs.speed + obs.phase) * obs.ampY;
      } else if (obs.type === "spinner") {
        obs.angle = this.state.elapsed * obs.rotSpeed;
      }
    }
    for (const plat of this.state.platforms || []) {
      plat.x = plat.baseX + Math.sin(this.state.elapsed * plat.speed + plat.phase) * plat.ampX;
    }

    // Fade trail dots smoothly
    if (this.state.trail.length > 0) {
      for (let i = this.state.trail.length - 1; i >= 0; i--) {
        this.state.trail[i].life -= dt;
        if (this.state.trail[i].life <= 0) {
          this.state.trail.splice(i, 1);
        }
      }
    }

    // If holding a movement key and idle, queue the next grid step smoothly
    if (!this.activeAction && this.commandQueue.length === 0) {
      if (this.keys.has("ArrowUp") || this.keys.has("KeyW")) {
        this.commandQueue.push("forward");
      } else if (this.keys.has("ArrowDown") || this.keys.has("KeyS")) {
        this.commandQueue.push("backward");
      } else if (this.keys.has("ArrowLeft") || this.keys.has("KeyA")) {
        this.commandQueue.push("left");
      } else if (this.keys.has("ArrowRight") || this.keys.has("KeyD")) {
        this.commandQueue.push("right");
      }
    }

    // Start next queued command when idle
    if (!this.activeAction && this.commandQueue.length > 0) {
      const entry = this.commandQueue.shift();
      const cmd = typeof entry === "string" ? entry : entry.cmd;
      const programIndex = typeof entry === "string" ? -1 : entry.programIndex;
      if (this.state.activeCommandIndex !== programIndex) {
        this.state.activeCommandIndex = programIndex;
        this.onHudUpdate(this.state);
      }
      const heading = Math.round(car.angle / (Math.PI / 2)) * (Math.PI / 2);

      if (cmd === "forward" || cmd === "backward") {
        const dir = cmd === "forward" ? 1 : -1;
        const targetX = Math.round((car.x + Math.cos(heading) * GRID_SIZE * dir) / GRID_SIZE) * GRID_SIZE;
        const targetY = Math.round((car.y + Math.sin(heading) * GRID_SIZE * dir) / GRID_SIZE) * GRID_SIZE;

        const hitObstacle = this.state.obstacles.some((obs) => {
          const dist = Math.hypot(targetX - obs.x, targetY - obs.y);
          return dist < obs.radius + 20; // sprite collision radius
        });

        if (isPointOnTrack(targetX, targetY, this.state.currentRoadWidth) && !hitObstacle) {
          this.activeAction = {
            type: "move",
            dir,
            startX: car.x,
            startY: car.y,
            targetX,
            targetY,
            elapsed: 0,
          };
          car.throttle = dir;
          car.braking = dir < 0;
          car.speed = dir * 180;
          this.state.trail.push({ x: car.x, y: car.y, life: 1.6 });
          this.triggerFeedback(dir > 0 ? "↑ FWD" : "↓ REV", dir > 0 ? "#2ec4b6" : "#f4a261");
          sfx.playMove();
        } else {
          // Invalid collision — stop movement, clear queue, and trigger failure
          this.activeAction = null;
          this.commandQueue.length = 0;
          this.state.activeCommandIndex = -1;
          this.state.raceStatus = "COLLISION";
          this.onHudUpdate(this.state);
          this.bumpTimer = 0.25;
          this.state.bumpFlash = true;
          car.throttle = 0;
          car.braking = true;
          car.speed = 0;
          this.triggerFeedback(hitObstacle ? "! HIT" : "! WALL", "#e63946", 0.7);
          sfx.playCollision();
          this.onLevelFail({
            reason: hitObstacle ? "Obstacle Collision!" : "Track Boundary Hit!",
            message: hitObstacle
              ? "Your Robot Car collided with an obstacle on the track. Modify your sequence to steer around it."
              : "Your Robot Car tried to move outside the track boundaries. Adjust your turns and try again.",
          });
        }
      } else if (cmd === "left" || cmd === "right") {
        const deltaAngle = cmd === "left" ? -Math.PI / 2 : Math.PI / 2;
        this.activeAction = {
          type: "turn",
          startAngle: car.angle,
          targetAngle: heading + deltaAngle,
          elapsed: 0,
        };
        car.steerAngle = cmd === "left" ? -0.45 : 0.45;
        this.triggerFeedback(cmd === "left" ? "↰ LEFT" : "↱ RIGHT", cmd === "left" ? "#a78bfa" : "#e63946");
        sfx.playTurn();
      }
    }

    // Smoothly interpolate active grid step or 90-degree turn
    if (this.activeAction) {
      this.activeAction.elapsed += dt;
      const t = Math.min(this.activeAction.elapsed / MOVE_DURATION, 1);
      // Ease in-out quad
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

      if (this.activeAction.type === "move") {
        const prevX = car.x;
        const prevY = car.y;
        car.x = this.activeAction.startX + (this.activeAction.targetX - this.activeAction.startX) * ease;
        car.y = this.activeAction.startY + (this.activeAction.targetY - this.activeAction.startY) * ease;
        car.wheelSpin += Math.hypot(car.x - prevX, car.y - prevY) * this.activeAction.dir * 0.45;
      } else {
        car.angle = this.activeAction.startAngle + (this.activeAction.targetAngle - this.activeAction.startAngle) * ease;
        car.wheelSpin += dt * 4;
      }

      if (t >= 1) {
        if (this.activeAction.type === "move") {
          car.x = this.activeAction.targetX;
          car.y = this.activeAction.targetY;
        } else {
          car.angle = this.activeAction.targetAngle;
          car.steerAngle = 0;
        }
        car.throttle = 0;
        car.braking = false;
        car.speed = 0;
        this.activeAction = null;
        if (this.commandQueue.length === 0 && this.state.activeCommandIndex !== -1) {
          this.state.activeCommandIndex = -1;
          this.onHudUpdate(this.state);
        }
      }
    } else {
      car.steerAngle *= Math.max(0, 1 - 12 * dt);
    }

    // Keep remainingCommands & raceStatus in sync for the HUD
    this.state.remainingCommands = this.commandQueue.length + (this.activeAction ? 1 : 0);
    if (this.state.paused) {
      this.state.raceStatus = "PAUSED";
    } else if (this.bumpTimer > 0) {
      this.state.raceStatus = "COLLISION";
    } else if (this.activeAction || this.commandQueue.length > 0) {
      this.state.raceStatus = "RUNNING";
    } else if (this.state.raceStatus === "RUNNING") {
      this.state.raceStatus = "IDLE";
    }

    // Checkpoint progression (must be cleared in exact order)
    const nextCp = this.state.checkpoints[this.state.nextCheckpoint];
    if (nextCp) {
      const dx = car.x - nextCp.x;
      const dy = car.y - nextCp.y;
      if (Math.hypot(dx, dy) < nextCp.radius) {
        nextCp.passed = true;
        this.state.nextCheckpoint += 1;
        this.state.score += 100;
        this.triggerFeedback(`✓ ${nextCp.label}`, "#2ec4b6", 0.85);
        sfx.playCheckpoint();
      } else {
        // Warn if crossing finish line before clearing all checkpoints
        const fx = TRACK.centerX;
        const fy = TRACK.centerY + TRACK.curveRadius;
        if (
          Math.abs(car.x - fx) < 30 &&
          Math.abs(car.y - fy) < TRACK.roadWidth / 2 &&
          !this.state.feedback
        ) {
          this.triggerFeedback(`! ${nextCp.label}`, "#f4a261", 0.75);
        }
      }
    } else {
      // All checkpoints cleared — check finish line crossing
      const fx = TRACK.centerX;
      const fy = TRACK.centerY + TRACK.curveRadius;
      if (Math.abs(car.x - fx) < 42 && Math.abs(car.y - fy) < TRACK.roadWidth / 2) {
        this.state.lap += 1;
        this.state.score += 500;
        this.state.raceStatus = "COMPLETE";
        this.activeAction = null;
        this.commandQueue.length = 0;
        this.state.nextCheckpoint = 0;
        this.state.checkpoints.forEach((cp) => (cp.passed = false));
        this.triggerFeedback(`FINISH!`, "#2ec4b6", 1.2);
        sfx.playVictory();
        this.onLevelComplete(this.state);
      }
    }
  }
}
