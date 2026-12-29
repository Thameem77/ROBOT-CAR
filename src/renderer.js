import { COLORS, SCREEN, TRACK, CAR_CONFIG } from "./config.js";

/**
 * Handles DPR-aware canvas sizing and layered 2D rendering
 * for the clean racing-themed Robot Car environment.
 */
export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.dpr = 1;
    this.resize();
  }

  resize() {
    const parent = this.canvas.parentElement;
    const availW = parent ? parent.clientWidth - 32 : window.innerWidth;
    const availH = parent ? parent.clientHeight - 32 : window.innerHeight;

    let cssW = availW;
    let cssH = cssW / SCREEN.aspectRatio;
    if (cssH > availH) {
      cssH = availH;
      cssW = cssH * SCREEN.aspectRatio;
    }

    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.style.width = `${Math.floor(cssW)}px`;
    this.canvas.style.height = `${Math.floor(cssH)}px`;
    this.canvas.width = Math.floor(SCREEN.width * this.dpr);
    this.canvas.height = Math.floor(SCREEN.height * this.dpr);
  }

  render(state) {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    this.levelTheme = state.level === 1
      ? { turfBase: "#9c6644", turfStripe: "#a9714f", gravel: "#e0c3a3", gravelBorder: "#c4a482", asphalt: "#26323d", curbA: "#f59e0b", curbB: "#f8f9fa", title: "APEX RUN • LVL 2" }
      : state.level === 2
      ? { turfBase: "#0f172a", turfStripe: "#131e36", gravel: "#1e293b", gravelBorder: "#334155", asphalt: "#111827", curbA: "#2ec4b6", curbB: "#0f172a", title: "NIGHT CIRCUIT • LVL 3" }
      : { turfBase: COLORS.turfBase, turfStripe: COLORS.turfStripe, gravel: COLORS.gravel, gravelBorder: COLORS.gravelBorder, asphalt: COLORS.asphalt, curbA: COLORS.curbRed, curbB: COLORS.curbWhite, title: "ROBOT CAR" };

    this.drawBackground(ctx);
    this.drawTrack(ctx, state.currentRoadWidth || TRACK.roadWidth);
    this.drawPlatforms(ctx, state.platforms);
    this.drawCheckpoints(ctx, state.checkpoints, state.nextCheckpoint);
    this.drawStartFinishLine(ctx);
    this.drawStartingGrid(ctx);
    this.drawInfieldDetails(ctx);
    this.drawObstacles(ctx, state.obstacles);
    this.drawTrail(ctx, state.trail);
    this.drawRobotCar(ctx, state.car, state.elapsed);
    this.drawCommandFeedback(ctx, state.car, state.feedback);

    if (state.showGrid) {
      this.drawDebugGrid(ctx);
    }

    this.drawCanvasHUD(ctx, state);

    ctx.restore();
  }

  drawBackground(ctx) {
    const theme = this.levelTheme || COLORS;
    ctx.fillStyle = theme.turfBase;
    ctx.fillRect(0, 0, SCREEN.width, SCREEN.height);

    ctx.fillStyle = theme.turfStripe;
    const stripeW = 48;
    for (let x = 0; x < SCREEN.width; x += stripeW * 2) {
      ctx.fillRect(x, 0, stripeW, SCREEN.height);
    }
  }

  traceTrackPath(ctx) {
    const { centerX, centerY, straightHalfLength, curveRadius } = TRACK;
    ctx.beginPath();
    ctx.arc(
      centerX + straightHalfLength,
      centerY,
      curveRadius,
      -Math.PI / 2,
      Math.PI / 2
    );
    ctx.arc(
      centerX - straightHalfLength,
      centerY,
      curveRadius,
      Math.PI / 2,
      (Math.PI * 3) / 2
    );
    ctx.closePath();
  }

  drawTrack(ctx, roadWidth = TRACK.roadWidth) {
    const { curbWidth, gravelWidth } = TRACK;

    const theme = this.levelTheme;
    // 1. Gravel runoff shoulder
    this.traceTrackPath(ctx);
    ctx.lineJoin = "round";
    ctx.lineWidth = roadWidth + (curbWidth + gravelWidth) * 2;
    ctx.strokeStyle = theme ? theme.gravelBorder : COLORS.gravelBorder;
    ctx.stroke();

    ctx.lineWidth = roadWidth + (curbWidth + gravelWidth) * 2 - 4;
    ctx.strokeStyle = theme ? theme.gravel : COLORS.gravel;
    ctx.stroke();

    // 2. Racing curbs
    this.traceTrackPath(ctx);
    ctx.lineWidth = roadWidth + curbWidth * 2;
    ctx.strokeStyle = theme ? theme.curbB : COLORS.curbWhite;
    ctx.stroke();

    ctx.save();
    this.traceTrackPath(ctx);
    ctx.setLineDash([28, 28]);
    ctx.lineWidth = roadWidth + curbWidth * 2;
    ctx.strokeStyle = theme ? theme.curbA : COLORS.curbRed;
    ctx.stroke();
    ctx.restore();

    // 3. Asphalt surface
    this.traceTrackPath(ctx);
    ctx.lineWidth = roadWidth;
    ctx.strokeStyle = theme ? theme.asphalt : COLORS.asphalt;
    ctx.stroke();

    // 4. Crisp white inner and outer track edge lines
    this.traceTrackPath(ctx);
    ctx.lineWidth = roadWidth - 6;
    ctx.strokeStyle = COLORS.asphaltEdge;
    ctx.stroke();

    this.traceTrackPath(ctx);
    ctx.lineWidth = roadWidth - 12;
    ctx.strokeStyle = theme ? theme.asphalt : COLORS.asphalt;
    ctx.stroke();

    // 5. Dashed racing centerline
    ctx.save();
    this.traceTrackPath(ctx);
    ctx.setLineDash([TRACK.dashLength, TRACK.dashGap]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = COLORS.centerLine;
    ctx.stroke();
    ctx.restore();
    // 6. Subtle racing direction arrows on the straights
    ctx.save();
    ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
    const drawArrow = (x, y, dir) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(dir);
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(-8, -9);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-8, 9);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    // Bottom straight (left -> right)
    drawArrow(TRACK.centerX + 180, TRACK.centerY + TRACK.curveRadius - 36, 0);
    drawArrow(TRACK.centerX + 180, TRACK.centerY + TRACK.curveRadius + 36, 0);
    // Top straight (right -> left)
    drawArrow(TRACK.centerX - 180, TRACK.centerY - TRACK.curveRadius - 36, Math.PI);
    drawArrow(TRACK.centerX - 180, TRACK.centerY - TRACK.curveRadius + 36, Math.PI);
    ctx.restore();
  }

  drawCheckpoints(ctx, checkpoints = [], nextIndex = 0) {
    const halfRoad = TRACK.roadWidth / 2 - 6;

    checkpoints.forEach((cp, index) => {
      const isNext = index === nextIndex;
      const color = cp.passed
        ? "rgba(46, 196, 182, 0.85)"
        : isNext
        ? "rgba(244, 162, 97, 0.9)"
        : "rgba(255, 255, 255, 0.35)";

      ctx.save();
      ctx.translate(cp.x, cp.y);

      // Horizontal gate on left/right curves, vertical gate on top straight
      if (cp.id === 1 || cp.id === 3) {
        ctx.strokeStyle = color;
        ctx.lineWidth = isNext ? 6 : 4;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.moveTo(-halfRoad, 0);
        ctx.lineTo(halfRoad, 0);
        ctx.stroke();

        // Label badge on the outer side of the gate
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(15, 20, 25, 0.82)";
        const labelX = cp.id === 1 ? halfRoad + 16 : -halfRoad - 62;
        this.roundRect(ctx, labelX, -12, 46, 24, 5);
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = color;
        ctx.font = "700 11px ui-monospace, Consolas, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(cp.label, labelX + 23, 0);
      } else {
        ctx.strokeStyle = color;
        ctx.lineWidth = isNext ? 6 : 4;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.moveTo(0, -halfRoad);
        ctx.lineTo(0, halfRoad);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(15, 20, 25, 0.82)";
        this.roundRect(ctx, -23, -halfRoad - 34, 46, 24, 5);
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = color;
        ctx.font = "700 11px ui-monospace, Consolas, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(cp.label, 0, -halfRoad - 22);
      }

      ctx.restore();
    });
  }

  drawStartingGrid(ctx) {
    const startX = TRACK.centerX - 75;
    const centerY = TRACK.centerY + TRACK.curveRadius;
    const boxW = 74;
    const boxH = 44;

    ctx.save();
    // Main player starting slot (P1)
    ctx.strokeStyle = "rgba(255, 255, 255, 0.7)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(startX + boxW / 2 - 14, centerY - boxH / 2);
    ctx.lineTo(startX + boxW / 2, centerY - boxH / 2);
    ctx.lineTo(startX + boxW / 2, centerY + boxH / 2);
    ctx.lineTo(startX + boxW / 2 - 14, centerY + boxH / 2);
    ctx.stroke();

    ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
    ctx.font = "700 10px ui-monospace, Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText("START", startX - 8, centerY + boxH / 2 + 16);
    ctx.restore();
  }
  drawStartFinishLine(ctx) {
    const x = TRACK.centerX;
    const y = TRACK.centerY + TRACK.curveRadius;
    const halfRoad = TRACK.roadWidth / 2 - 6;
    const cols = 2;
    const rows = 10;
    const cellW = 12;
    const cellH = (halfRoad * 2) / rows;

    ctx.save();
    ctx.translate(x - cellW, y - halfRoad);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? "#f8f9fa" : "#15191e";
        ctx.fillRect(c * cellW, r * cellH, cellW, cellH);
      }
    }
    ctx.restore();

    // FINISH label badge below the line
    ctx.save();
    ctx.fillStyle = "rgba(15, 20, 25, 0.85)";
    this.roundRect(ctx, x - 34, y + halfRoad + 14, 68, 22, 5);
    ctx.fill();
    ctx.strokeStyle = "#f8f9fa";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#f8f9fa";
    ctx.font = "700 10px ui-monospace, Consolas, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("FINISH", x, y + halfRoad + 25);
    ctx.restore();
  }

  drawInfieldDetails(ctx) {
    // Clean minimal infield emblem
    ctx.save();
    ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
    ctx.font = "700 42px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(this.levelTheme ? this.levelTheme.title : "ROBOT CAR", TRACK.centerX, TRACK.centerY - 12);

    ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
    ctx.font = "600 13px ui-monospace, Consolas, monospace";
    ctx.fillText("CIRCUIT 01  •  1280 × 720", TRACK.centerX, TRACK.centerY + 24);
    ctx.restore();
  }

  drawPlatforms(ctx, platforms = []) {
    if (!platforms || platforms.length === 0) return;
    for (const p of platforms) {
      ctx.save();
      // Dashed guide zone showing full travel path before programming
      ctx.strokeStyle = "rgba(46, 196, 182, 0.35)";
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 2;
      this.roundRect(ctx, p.baseX - p.ampX - p.width / 2, p.y - p.height / 2, p.width + p.ampX * 2, p.height, 8);
      ctx.stroke();
      ctx.setLineDash([]);

      // Moving steel track platform
      ctx.fillStyle = "rgba(46, 196, 182, 0.2)";
      this.roundRect(ctx, p.x - p.width / 2, p.y - p.height / 2, p.width, p.height, 8);
      ctx.fill();
      ctx.strokeStyle = "#2ec4b6";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Subtle chevron stripes & label
      ctx.fillStyle = "rgba(46, 196, 182, 0.85)";
      ctx.font = "700 10px ui-monospace, Consolas, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("⇄ SHIFT", p.x, p.y);
      ctx.restore();
    }
  }

  drawObstacles(ctx, obstacles = []) {
    if (!obstacles || obstacles.length === 0) return;
    for (const obs of obstacles) {
      ctx.save();
      ctx.translate(obs.x, obs.y);

      if (obs.type === "moving_barrier") {
        // Subtle guide rail showing predictable vertical path
        ctx.restore();
        ctx.save();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
        ctx.setLineDash([4, 6]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(obs.baseX, obs.baseY - obs.ampY);
        ctx.lineTo(obs.baseX, obs.baseY + obs.ampY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.translate(obs.x, obs.y);

        // Moving red/amber barrier
        ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
        this.roundRect(ctx, -22, -8, 46, 20, 4);
        ctx.fill();
        ctx.fillStyle = "#f59e0b";
        this.roundRect(ctx, -22, -10, 44, 18, 4);
        ctx.fill();
        ctx.fillStyle = "#111827";
        ctx.fillRect(-14, -10, 8, 18);
        ctx.fillRect(4, -10, 8, 18);
        ctx.strokeStyle = "#f8f9fa";
        ctx.lineWidth = 1.5;
        this.roundRect(ctx, -22, -10, 44, 18, 4);
        ctx.stroke();
      } else if (obs.type === "spinner") {
        // Rotating cross-bar obstacle
        ctx.rotate(obs.angle || 0);
        ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
        ctx.fillRect(-26, -4, 52, 12);
        ctx.fillRect(-4, -26, 12, 52);

        ctx.fillStyle = "#e63946";
        this.roundRect(ctx, -26, -5, 52, 10, 4);
        ctx.fill();
        this.roundRect(ctx, -5, -26, 10, 52, 4);
        ctx.fill();

        ctx.fillStyle = "#f8f9fa";
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#111827";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else if (obs.type === "barrier") {
        // Stationary red-and-white racing barrier
        ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
        this.roundRect(ctx, -20, -8, 44, 20, 4);
        ctx.fill();

        ctx.fillStyle = "#f8f9fa";
        this.roundRect(ctx, -22, -10, 44, 18, 4);
        ctx.fill();

        ctx.fillStyle = "#d62828";
        ctx.fillRect(-18, -10, 10, 18);
        ctx.fillRect(4, -10, 10, 18);

        ctx.strokeStyle = "#1f2933";
        ctx.lineWidth = 1.5;
        this.roundRect(ctx, -22, -10, 44, 18, 4);
        ctx.stroke();
      } else if (obs.type === "roadblock") {
        // Yellow-and-black striped roadblock
        ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
        this.roundRect(ctx, -20, -10, 44, 24, 3);
        ctx.fill();

        ctx.fillStyle = "#facc15";
        this.roundRect(ctx, -22, -12, 44, 22, 3);
        ctx.fill();

        ctx.fillStyle = "#111827";
        ctx.fillRect(-16, -12, 7, 22);
        ctx.fillRect(-2, -12, 7, 22);
        ctx.fillRect(12, -12, 7, 22);

        ctx.strokeStyle = "#111827";
        ctx.lineWidth = 1.5;
        this.roundRect(ctx, -22, -12, 44, 22, 3);
        ctx.stroke();
      } else {
        // Traffic cone / bollard (default)
        ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
        ctx.beginPath();
        ctx.arc(3, 4, obs.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#1f2933";
        ctx.beginPath();
        ctx.arc(0, 0, obs.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#f97316";
        ctx.beginPath();
        ctx.arc(0, 0, obs.radius - 3, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#f8f9fa";
        ctx.beginPath();
        ctx.arc(0, 0, obs.radius - 7, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#ea580c";
        ctx.beginPath();
        ctx.arc(0, 0, obs.radius - 10, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  drawTrail(ctx, trail = []) {
    if (!trail || trail.length === 0) return;
    ctx.save();
    for (const pt of trail) {
      const alpha = Math.max(0, Math.min(1, pt.life / 1.6));
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4 + (1 - alpha) * 3, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(46, 196, 182, ${alpha * 0.45})`;
      ctx.fill();
    }
    ctx.restore();
  }

  drawCommandFeedback(ctx, car, feedback) {
    if (!feedback) return;
    const progress = 1 - feedback.timer / feedback.duration;
    const alpha = Math.max(0, 1 - progress * progress);

    ctx.save();
    // Expanding ground ring around the car
    const ringR = 26 + progress * 34;
    ctx.beginPath();
    ctx.arc(car.x, car.y, ringR, 0, Math.PI * 2);
    ctx.strokeStyle = feedback.color;
    ctx.globalAlpha = alpha * 0.7;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Floating command badge rising smoothly above the car
    const yOffset = -44 - progress * 18;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = "rgba(15, 20, 25, 0.88)";
    this.roundRect(ctx, car.x - 32, car.y + yOffset - 11, 64, 22, 6);
    ctx.fill();
    ctx.strokeStyle = feedback.color;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = feedback.color;
    ctx.font = "700 11px ui-monospace, Consolas, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(feedback.label, car.x, car.y + yOffset);
    ctx.restore();
  }

  drawRobotCar(ctx, car, elapsed) {
    const length = CAR_CONFIG.length + 10; // 64
    const width = CAR_CONFIG.width + 6;    // 34
    const halfL = length / 2;
    const halfW = width / 2;
    const steer = car.steerAngle || 0;

    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);

    // Subtle lidar/sensor pulse ring
    const pulse = (elapsed % 1.8) / 1.8;
    const pulseRadius = 20 + pulse * 38;
    ctx.beginPath();
    ctx.arc(0, 0, pulseRadius, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(46, 196, 182, ${(1 - pulse) * 0.4})`;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Forward headlight beams (clear front-facing indicator)
    const beamGrad = ctx.createLinearGradient(halfL - 2, 0, halfL + 75, 0);
    beamGrad.addColorStop(0, "rgba(255, 243, 176, 0.36)");
    beamGrad.addColorStop(1, "rgba(255, 243, 176, 0)");
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(halfL - 2, -halfW + 6);
    ctx.lineTo(halfL + 75, -halfW - 18);
    ctx.lineTo(halfL + 75, halfW + 18);
    ctx.lineTo(halfL - 2, halfW - 6);
    ctx.closePath();
    ctx.fill();

    // Ground shadow
    ctx.fillStyle = COLORS.shadow;
    this.roundRect(ctx, -halfL + 4, -halfW + 5, length, width, 9);
    ctx.fill();

    // Wheels (front wheels visibly pivot with steering angle)
    const wheelL = 14;
    const wheelW = 7;
    const drawWheel = (wx, wy, angle = 0) => {
      ctx.save();
      ctx.translate(wx, wy);
      ctx.rotate(angle);
      ctx.fillStyle = "#11161b";
      this.roundRect(ctx, -wheelL / 2, -wheelW / 2, wheelL, wheelW, 2);
      ctx.fill();
      // Animated tire tread lines driven by wheelSpin
      const spinOffset = ((car.wheelSpin || 0) % 6 + 6) % 6;
      ctx.strokeStyle = "rgba(255,255,255,0.28)";
      ctx.lineWidth = 1;
      for (let tx = -wheelL / 2 + spinOffset; tx < wheelL / 2; tx += 6) {
        ctx.beginPath();
        ctx.moveTo(tx, -wheelW / 2 + 1);
        ctx.lineTo(tx, wheelW / 2 - 1);
        ctx.stroke();
      }
      ctx.restore();
    };
    drawWheel(halfL - 14, -halfW - 2, steer);
    drawWheel(halfL - 14, halfW + 2, steer);
    drawWheel(-halfL + 14, -halfW - 2, 0);
    drawWheel(-halfL + 14, halfW + 2, 0);

    // Rear twin thruster exhaust glow when accelerating
    if (car.throttle > 0 && Math.abs(car.speed) > 10) {
      const flicker = 0.7 + Math.sin(elapsed * 45) * 0.3;
      ctx.fillStyle = `rgba(46, 196, 182, ${0.65 * flicker})`;
      ctx.fillRect(-halfL - 9 * flicker, -8, 9 * flicker, 4);
      ctx.fillRect(-halfL - 9 * flicker, 4, 9 * flicker, 4);
    }

    // Main tapered robotic chassis body
    ctx.fillStyle = COLORS.carBody;
    ctx.beginPath();
    ctx.moveTo(-halfL + 4, -halfW + 2);
    ctx.lineTo(halfL - 14, -halfW + 2);
    ctx.lineTo(halfL + 3, -halfW + 10);
    ctx.lineTo(halfL + 3, halfW - 10);
    ctx.lineTo(halfL - 14, halfW - 2);
    ctx.lineTo(-halfL + 4, halfW - 2);
    ctx.lineTo(-halfL, halfW - 7);
    ctx.lineTo(-halfL, -halfW + 7);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#2b3440";
    ctx.stroke();

    // Side robotic intake pods
    ctx.fillStyle = "#334155";
    ctx.fillRect(-10, -halfW, 18, 4);
    ctx.fillRect(-10, halfW - 4, 18, 4);

    // Racing stripe + front-facing chevron arrow
    ctx.fillStyle = COLORS.carAccent;
    ctx.fillRect(-halfL + 6, -4, length - 18, 8);
    ctx.beginPath();
    ctx.moveTo(halfL - 12, -7);
    ctx.lineTo(halfL + 1, 0);
    ctx.lineTo(halfL - 12, 7);
    ctx.closePath();
    ctx.fill();

    // Armor panel seam lines
    ctx.strokeStyle = "rgba(15, 20, 25, 0.28)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(8, -halfW + 5);
    ctx.lineTo(8, halfW - 5);
    ctx.moveTo(-14, -halfW + 5);
    ctx.lineTo(-14, halfW - 5);
    ctx.stroke();

    // Dark sensor visor / windshield
    ctx.fillStyle = COLORS.carWindow;
    this.roundRect(ctx, -4, -halfW + 7, 17, width - 14, 4);
    ctx.fill();

    // Rotating Lidar dome with sweeping scan line
    ctx.save();
    ctx.translate(-3, 0);
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = "#0f172a";
    ctx.fill();
    ctx.strokeStyle = COLORS.carSensor;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const scanAngle = elapsed * 4.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(scanAngle) * 14, Math.sin(scanAngle) * 14);
    ctx.strokeStyle = "rgba(46, 196, 182, 0.85)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.carSensor;
    ctx.fill();
    ctx.restore();

    // Rear spoiler wing with endplates
    ctx.fillStyle = COLORS.carWheel;
    ctx.fillRect(-halfL - 3, -halfW - 1, 7, width + 2);
    ctx.fillStyle = COLORS.carAccent;
    ctx.fillRect(-halfL - 3, -halfW - 1, 7, 3);
    ctx.fillRect(-halfL - 3, halfW - 2, 7, 3);

    // Rear brake / tail lights
    ctx.fillStyle = car.braking ? "#ff2a2a" : "#7f1d1d";
    ctx.fillRect(-halfL, -halfW + 5, 3, 6);
    ctx.fillRect(-halfL, halfW - 11, 3, 6);

    // Bright front headlights
    ctx.fillStyle = "#fff3b0";
    ctx.fillRect(halfL - 2, -halfW + 9, 4, 4);
    ctx.fillRect(halfL - 2, halfW - 13, 4, 4);

    // Subtle floating front direction chevron indicator
    ctx.strokeStyle = "rgba(46, 196, 182, 0.8)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(halfL + 10, -5);
    ctx.lineTo(halfL + 16, 0);
    ctx.lineTo(halfL + 10, 5);
    ctx.stroke();

    ctx.restore();
  }

  drawDebugGrid(ctx) {
    ctx.save();
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;

    const step = 40;
    for (let x = step; x < SCREEN.width; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, SCREEN.height);
      ctx.stroke();
    }
    for (let y = step; y < SCREEN.height; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(SCREEN.width, y);
      ctx.stroke();
    }

    // Center crosshair
    ctx.strokeStyle = "rgba(46, 196, 182, 0.5)";
    ctx.beginPath();
    ctx.moveTo(SCREEN.width / 2 - 12, SCREEN.height / 2);
    ctx.lineTo(SCREEN.width / 2 + 12, SCREEN.height / 2);
    ctx.moveTo(SCREEN.width / 2, SCREEN.height / 2 - 12);
    ctx.lineTo(SCREEN.width / 2, SCREEN.height / 2 + 12);
    ctx.stroke();
    ctx.restore();
  }

  drawCanvasHUD(ctx, state) {
    ctx.save();
    const pad = 16;
    const w = 520;
    const h = 58;
    ctx.fillStyle = COLORS.hudBg;
    this.roundRect(ctx, pad, pad, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
    ctx.lineWidth = 1;
    ctx.stroke();

    const status = state.paused ? "PAUSED" : state.raceStatus || "READY";
    const statusColor =
      status === "COLLISION"
        ? "#e63946"
        : status === "PAUSED"
        ? "#f4a261"
        : status === "RUNNING"
        ? "#2ec4b6"
        : "#eef2f5";

    const mins = Math.floor((state.elapsed || 0) / 60);
    const secs = Math.floor((state.elapsed || 0) % 60);
    const tenths = Math.floor(((state.elapsed || 0) * 10) % 10);
    const timeStr = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${tenths}`;

    const totalCp = state.checkpoints ? state.checkpoints.length : 0;
    const clearedCp = state.nextCheckpoint || 0;

    const cols = [
      { label: "STATUS", value: status, color: statusColor, x: pad + 14 },
      { label: "TIME", value: timeStr, color: COLORS.hudText, x: pad + 116 },
      { label: "CMDS LEFT", value: String(state.remainingCommands || 0), color: COLORS.hudText, x: pad + 216 },
      { label: "CHECKPT", value: `${clearedCp}/${totalCp}`, color: COLORS.hudText, x: pad + 318 },
      { label: "SCORE", value: String(state.score || 0), color: "#2ec4b6", x: pad + 412 },
    ];

    cols.forEach((col) => {
      ctx.fillStyle = COLORS.hudMuted;
      ctx.font = "600 10px ui-monospace, Consolas, monospace";
      ctx.fillText(col.label, col.x, pad + 20);

      ctx.fillStyle = col.color;
      ctx.font = "700 14px ui-monospace, Consolas, monospace";
      ctx.fillText(col.value, col.x, pad + 40);
    });

    ctx.restore();
  }

  roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
}
