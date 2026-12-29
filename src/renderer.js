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

    this.drawBackground(ctx);
    this.drawTrack(ctx);
    this.drawStartFinishLine(ctx);
    this.drawInfieldDetails(ctx);
    this.drawRobotCar(ctx, state.car, state.elapsed);

    if (state.showGrid) {
      this.drawDebugGrid(ctx);
    }

    this.drawCanvasHUD(ctx, state);

    ctx.restore();
  }

  drawBackground(ctx) {
    // Base turf with crisp diagonal mowing stripes
    ctx.fillStyle = COLORS.turfBase;
    ctx.fillRect(0, 0, SCREEN.width, SCREEN.height);

    ctx.fillStyle = COLORS.turfStripe;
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

  drawTrack(ctx) {
    const { roadWidth, curbWidth, gravelWidth } = TRACK;

    // 1. Gravel runoff shoulder
    this.traceTrackPath(ctx);
    ctx.lineJoin = "round";
    ctx.lineWidth = roadWidth + (curbWidth + gravelWidth) * 2;
    ctx.strokeStyle = COLORS.gravelBorder;
    ctx.stroke();

    ctx.lineWidth = roadWidth + (curbWidth + gravelWidth) * 2 - 4;
    ctx.strokeStyle = COLORS.gravel;
    ctx.stroke();

    // 2. Red-and-white racing curbs
    this.traceTrackPath(ctx);
    ctx.lineWidth = roadWidth + curbWidth * 2;
    ctx.strokeStyle = COLORS.curbWhite;
    ctx.stroke();

    ctx.save();
    this.traceTrackPath(ctx);
    ctx.setLineDash([28, 28]);
    ctx.lineWidth = roadWidth + curbWidth * 2;
    ctx.strokeStyle = COLORS.curbRed;
    ctx.stroke();
    ctx.restore();

    // 3. Asphalt surface
    this.traceTrackPath(ctx);
    ctx.lineWidth = roadWidth;
    ctx.strokeStyle = COLORS.asphalt;
    ctx.stroke();

    // 4. Crisp white inner and outer track edge lines
    this.traceTrackPath(ctx);
    ctx.lineWidth = roadWidth - 6;
    ctx.strokeStyle = COLORS.asphaltEdge;
    ctx.stroke();

    this.traceTrackPath(ctx);
    ctx.lineWidth = roadWidth - 12;
    ctx.strokeStyle = COLORS.asphalt;
    ctx.stroke();

    // 5. Dashed racing centerline
    ctx.save();
    this.traceTrackPath(ctx);
    ctx.setLineDash([TRACK.dashLength, TRACK.dashGap]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = COLORS.centerLine;
    ctx.stroke();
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
  }

  drawInfieldDetails(ctx) {
    // Clean minimal infield emblem
    ctx.save();
    ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
    ctx.font = "700 42px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("ROBOT CAR", TRACK.centerX, TRACK.centerY - 12);

    ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
    ctx.font = "600 13px ui-monospace, Consolas, monospace";
    ctx.fillText("CIRCUIT 01  •  1280 × 720", TRACK.centerX, TRACK.centerY + 24);
    ctx.restore();
  }

  drawRobotCar(ctx, car, elapsed) {
    const { length, width, wheelLength, wheelWidth } = CAR_CONFIG;

    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);

    // Subtle lidar/sensor pulse ring
    const pulse = (elapsed % 1.8) / 1.8;
    const pulseRadius = 18 + pulse * 36;
    ctx.beginPath();
    ctx.arc(0, 0, pulseRadius, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(46, 196, 182, ${(1 - pulse) * 0.45})`;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Ground shadow
    ctx.fillStyle = COLORS.shadow;
    this.roundRect(ctx, -length / 2 + 4, -width / 2 + 5, length, width, 8);
    ctx.fill();

    // Four wheels
    ctx.fillStyle = COLORS.carWheel;
    const wx = length / 2 - wheelLength - 6;
    const wy = width / 2 + 1;
    ctx.fillRect(wx, -wy - wheelWidth + 3, wheelLength, wheelWidth);
    ctx.fillRect(wx, wy - 3, wheelLength, wheelWidth);
    ctx.fillRect(-wx - wheelLength, -wy - wheelWidth + 3, wheelLength, wheelWidth);
    ctx.fillRect(-wx - wheelLength, wy - 3, wheelLength, wheelWidth);

    // Main chassis
    ctx.fillStyle = COLORS.carBody;
    this.roundRect(ctx, -length / 2, -width / 2, length, width, 8);
    ctx.fill();

    // Racing stripe accent
    ctx.fillStyle = COLORS.carAccent;
    ctx.fillRect(-length / 2 + 4, -4, length - 8, 8);

    // Rear spoiler
    ctx.fillStyle = COLORS.carWheel;
    ctx.fillRect(-length / 2 - 2, -width / 2 - 2, 7, width + 4);

    // Windshield / cockpit canopy
    ctx.fillStyle = COLORS.carWindow;
    this.roundRect(ctx, -6, -width / 2 + 5, 18, width - 10, 4);
    ctx.fill();

    // Autonomous sensor dome (lidar)
    ctx.beginPath();
    ctx.arc(-2, 0, 5, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.carSensor;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#0f1419";
    ctx.stroke();

    // Headlights
    ctx.fillStyle = "#fff3b0";
    ctx.fillRect(length / 2 - 3, -width / 2 + 4, 3, 5);
    ctx.fillRect(length / 2 - 3, width / 2 - 9, 3, 5);

    ctx.restore();
  }

  drawDebugGrid(ctx) {
    ctx.save();
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;

    const step = 80;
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
    const w = 188;
    const h = 58;
    ctx.fillStyle = COLORS.hudBg;
    this.roundRect(ctx, pad, pad, w, h, 8);
    ctx.fill();

    ctx.fillStyle = COLORS.hudMuted;
    ctx.font = "600 10px ui-monospace, Consolas, monospace";
    ctx.fillText("STATUS", pad + 12, pad + 19);

    ctx.fillStyle = state.paused ? "#f4a261" : "#2ec4b6";
    ctx.font = "700 13px ui-monospace, Consolas, monospace";
    ctx.fillText(state.paused ? "PAUSED" : "RUNNING", pad + 12, pad + 39);

    ctx.fillStyle = COLORS.hudMuted;
    ctx.font = "600 10px ui-monospace, Consolas, monospace";
    ctx.fillText("FPS", pad + 116, pad + 19);

    ctx.fillStyle = COLORS.hudText;
    ctx.font = "700 13px ui-monospace, Consolas, monospace";
    ctx.fillText(String(state.fps), pad + 116, pad + 39);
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
