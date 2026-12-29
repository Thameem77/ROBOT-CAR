import { Renderer } from "./renderer.js";
import { GameLoop } from "./gameLoop.js";
import { SCREEN } from "./config.js";

const canvas = document.getElementById("gameCanvas");
const statRes = document.getElementById("stat-res");
const statFps = document.getElementById("stat-fps");
const btnPause = document.getElementById("btn-pause");
const btnGrid = document.getElementById("btn-grid");
const btnReset = document.getElementById("btn-reset");

statRes.textContent = `${SCREEN.width} × ${SCREEN.height}`;

const renderer = new Renderer(canvas);
const loop = new GameLoop(renderer, {
  onHudUpdate(state) {
    statFps.textContent = `${state.fps} FPS`;
    btnPause.textContent = state.paused ? "Resume" : "Pause";
    btnPause.classList.toggle("is-active", state.paused);
    btnGrid.classList.toggle("is-active", state.showGrid);
  },
});

btnPause.addEventListener("click", () => loop.togglePause());
btnGrid.addEventListener("click", () => loop.toggleGrid());
btnReset.addEventListener("click", () => loop.resetCar());

window.addEventListener("resize", () => renderer.resize());

window.addEventListener("keydown", (event) => {
  if (event.code === "Space" || event.code === "KeyP") {
    event.preventDefault();
    loop.togglePause();
  } else if (event.code === "KeyG") {
    loop.toggleGrid();
  } else if (event.code === "KeyR") {
    loop.resetCar();
  }
});

loop.start();
