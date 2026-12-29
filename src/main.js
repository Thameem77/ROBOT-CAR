import { Renderer } from "./renderer.js";
import { GameLoop } from "./gameLoop.js";
import { SCREEN } from "./config.js";

const canvas = document.getElementById("gameCanvas");
const statRes = document.getElementById("stat-res");
const statFps = document.getElementById("stat-fps");
const btnMenu = document.getElementById("btn-menu");
const btnPause = document.getElementById("btn-pause");
const btnGrid = document.getElementById("btn-grid");
const btnReset = document.getElementById("btn-reset");

const cmdSequenceEl = document.getElementById("cmdSequence");
const cmdCountEl = document.getElementById("cmdCount");
const btnCmdClear = document.getElementById("btn-cmd-clear");
const btnCmdUndo = document.getElementById("btn-cmd-undo");
const btnCmdReset = document.getElementById("btn-cmd-reset");
const btnCmdRun = document.getElementById("btn-cmd-run");
const cmdButtons = Array.from(document.querySelectorAll(".cmd-btn"));

const CMD_LABELS = {
  forward: "↑ Forward",
  backward: "↓ Backward",
  left: "↰ Turn Left",
  right: "↱ Turn Right",
};

let programSequence = [];
let historyStack = [];
let dragSrcIndex = null;

function saveHistory() {
  historyStack.push([...programSequence]);
  if (historyStack.length > 30) {
    historyStack.shift();
  }
}

function moveCommand(fromIdx, toIdx) {
  if (toIdx < 0 || toIdx >= programSequence.length || fromIdx === toIdx) return;
  saveHistory();
  const [moved] = programSequence.splice(fromIdx, 1);
  programSequence.splice(toIdx, 0, moved);
  renderSequence();
}

function renderSequence() {
  cmdCountEl.textContent = String(programSequence.length);
  btnCmdUndo.disabled = historyStack.length === 0;
  cmdSequenceEl.innerHTML = "";
  if (programSequence.length === 0) {
    const empty = document.createElement("li");
    empty.className = "cmd-empty";
    empty.textContent = "Click commands above to build your route.";
    cmdSequenceEl.appendChild(empty);
    return;
  }
  programSequence.forEach((cmd, idx) => {
    const li = document.createElement("li");
    li.className = "cmd-item";
    li.dataset.cmd = cmd;
    li.draggable = true;

    li.addEventListener("dragstart", () => {
      dragSrcIndex = idx;
      li.classList.add("is-dragging");
    });
    li.addEventListener("dragend", () => {
      dragSrcIndex = null;
      li.classList.remove("is-dragging");
      cmdSequenceEl.querySelectorAll(".is-drop-target").forEach((el) => el.classList.remove("is-drop-target"));
    });
    li.addEventListener("dragover", (e) => {
      e.preventDefault();
      if (dragSrcIndex !== null && dragSrcIndex !== idx) {
        li.classList.add("is-drop-target");
      }
    });
    li.addEventListener("dragleave", () => {
      li.classList.remove("is-drop-target");
    });
    li.addEventListener("drop", (e) => {
      e.preventDefault();
      li.classList.remove("is-drop-target");
      if (dragSrcIndex !== null && dragSrcIndex !== idx) {
        moveCommand(dragSrcIndex, idx);
      }
    });

    const label = document.createElement("span");
    label.className = "cmd-item-label";

    const num = document.createElement("span");
    num.className = "cmd-item-idx";
    num.textContent = String(idx + 1).padStart(2, "0");

    const text = document.createElement("span");
    text.textContent = CMD_LABELS[cmd] || cmd;

    label.appendChild(num);
    label.appendChild(text);

    const controls = document.createElement("div");
    controls.className = "cmd-item-controls";

    const upBtn = document.createElement("button");
    upBtn.className = "cmd-move-btn";
    upBtn.type = "button";
    upBtn.textContent = "▲";
    upBtn.disabled = idx === 0;
    upBtn.title = "Move up";
    upBtn.addEventListener("click", () => moveCommand(idx, idx - 1));

    const downBtn = document.createElement("button");
    downBtn.className = "cmd-move-btn";
    downBtn.type = "button";
    downBtn.textContent = "▼";
    downBtn.disabled = idx === programSequence.length - 1;
    downBtn.title = "Move down";
    downBtn.addEventListener("click", () => moveCommand(idx, idx + 1));

    const removeBtn = document.createElement("button");
    removeBtn.className = "cmd-remove";
    removeBtn.type = "button";
    removeBtn.textContent = "×";
    removeBtn.setAttribute("aria-label", "Remove command");
    removeBtn.addEventListener("click", () => {
      saveHistory();
      programSequence.splice(idx, 1);
      renderSequence();
    });

    controls.appendChild(upBtn);
    controls.appendChild(downBtn);
    controls.appendChild(removeBtn);

    li.appendChild(label);
    li.appendChild(controls);
    cmdSequenceEl.appendChild(li);
  });
}

const menuOverlay = document.getElementById("menuOverlay");
const instructionsOverlay = document.getElementById("instructionsOverlay");
const btnPlay = document.getElementById("btn-play");
const btnInstructions = document.getElementById("btn-instructions");
const btnCloseInstructions = document.getElementById("btn-close-instructions");

const levelBadge = document.getElementById("levelBadge");
const levelDiff = document.getElementById("levelDiff");
const levelName = document.getElementById("levelName");
const levelLaps = document.getElementById("levelLaps");
const levelLength = document.getElementById("levelLength");
const levelTarget = document.getElementById("levelTarget");
const levelChips = Array.from(document.querySelectorAll(".level-chip"));

const LEVELS = [
  {
    badge: "LEVEL 1",
    difficulty: "ROOKIE",
    name: "Circuit 01 — Oval Speedway",
    laps: "3",
    length: "1.2 km",
    target: "0:45",
  },
  {
    badge: "LEVEL 2",
    difficulty: "PRO",
    name: "Circuit 02 — Apex Run",
    laps: "5",
    length: "1.8 km",
    target: "1:10",
  },
  {
    badge: "LEVEL 3",
    difficulty: "EXPERT",
    name: "Circuit 03 — Night Endurance",
    laps: "8",
    length: "2.4 km",
    target: "1:55",
  },
];

let selectedLevel = 0;

function selectLevel(index) {
  selectedLevel = index;
  const lvl = LEVELS[index];
  levelBadge.textContent = lvl.badge;
  levelDiff.textContent = lvl.difficulty;
  levelName.textContent = lvl.name;
  levelLaps.textContent = lvl.laps;
  levelLength.textContent = lvl.length;
  levelTarget.textContent = lvl.target;
  levelChips.forEach((chip, i) => {
    chip.classList.toggle("is-selected", i === index);
  });
  if (typeof loop !== "undefined") {
    loop.setLevel(index);
  }
}

function showMenu() {
  loop.clearKeys();
  instructionsOverlay.classList.add("is-hidden");
  menuOverlay.classList.remove("is-hidden");
}

function startRace() {
  instructionsOverlay.classList.add("is-hidden");
  menuOverlay.classList.add("is-hidden");
  loop.resetCar();
  if (loop.state.paused) {
    loop.togglePause();
  }
  if (programSequence.length > 0) {
    loop.runProgram(programSequence);
  }
}

function openInstructions() {
  instructionsOverlay.classList.remove("is-hidden");
}

function closeInstructions() {
  instructionsOverlay.classList.add("is-hidden");
}

selectLevel(0);

statRes.textContent = `${SCREEN.width} × ${SCREEN.height}`;

const renderer = new Renderer(canvas);
const loop = new GameLoop(renderer, {
  onHudUpdate(state) {
    statFps.textContent = `${state.fps} FPS`;
    btnPause.textContent = state.paused ? "Resume" : "Pause";
    btnPause.classList.toggle("is-active", state.paused);
    btnGrid.classList.toggle("is-active", state.showGrid);
    const items = cmdSequenceEl.querySelectorAll(".cmd-item");
    items.forEach((el, idx) => {
      el.classList.toggle("is-active", idx === state.activeCommandIndex);
    });
  },
});

btnMenu.addEventListener("click", showMenu);
btnPlay.addEventListener("click", startRace);
btnInstructions.addEventListener("click", openInstructions);
btnCloseInstructions.addEventListener("click", closeInstructions);
levelChips.forEach((chip) => {
  chip.addEventListener("click", () => {
    selectLevel(Number(chip.dataset.level));
  });
});

btnPause.addEventListener("click", () => loop.togglePause());
btnGrid.addEventListener("click", () => loop.toggleGrid());
btnReset.addEventListener("click", () => loop.resetCar());

cmdButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    if (programSequence.length >= 24) return;
    saveHistory();
    programSequence.push(btn.dataset.cmd);
    renderSequence();
  });
});

btnCmdClear.addEventListener("click", () => {
  if (programSequence.length === 0) return;
  saveHistory();
  programSequence = [];
  renderSequence();
});

btnCmdUndo.addEventListener("click", () => {
  if (historyStack.length === 0) return;
  programSequence = historyStack.pop();
  renderSequence();
});

btnCmdReset.addEventListener("click", () => {
  loop.resetCar();
});

btnCmdRun.addEventListener("click", () => {
  if (programSequence.length === 0) return;
  if (!menuOverlay.classList.contains("is-hidden")) {
    menuOverlay.classList.add("is-hidden");
    instructionsOverlay.classList.add("is-hidden");
  }
  loop.resetCar();
  loop.runProgram(programSequence);
});

renderSequence();

window.addEventListener("resize", () => renderer.resize());

window.addEventListener("keydown", (event) => {
  if (event.code === "Escape") {
    if (!instructionsOverlay.classList.contains("is-hidden")) {
      closeInstructions();
    } else if (menuOverlay.classList.contains("is-hidden")) {
      showMenu();
    }
    return;
  }

  if (!menuOverlay.classList.contains("is-hidden")) {
    return;
  }

  if (event.code === "Space" || event.code === "KeyP") {
    event.preventDefault();
    loop.togglePause();
  } else if (event.code === "KeyG") {
    loop.toggleGrid();
  } else if (event.code === "KeyR") {
    loop.resetCar();
  } else {
    if (
      event.code.startsWith("Arrow") ||
      event.code === "KeyW" ||
      event.code === "KeyA" ||
      event.code === "KeyS" ||
      event.code === "KeyD"
    ) {
      event.preventDefault();
    }
    loop.setKey(event.code, true);
  }
});

window.addEventListener("keyup", (event) => {
  loop.setKey(event.code, false);
});

window.addEventListener("blur", () => {
  loop.clearKeys();
});

loop.start();
