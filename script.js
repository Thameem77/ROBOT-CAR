/* G0274: Robot Car — self-contained grid puzzler, renderer, and command interpreter. */
(() => {
  'use strict';

  const TILE = { VOID: 0, ROAD: 1, WALL: 2, START: 3, FINISH: 4, OIL: 5, BOOST: 6, CHECK: 7, LASER: 8 };
  const TILE_NAMES = ['VOID', 'ROAD', 'WALL', 'START', 'FINISH', 'OIL', 'BOOST', 'CHECK', 'LASER'];
  const TILE_SIZE = 64;
  const COLS = 12;
  const ROWS = 10;
  const DIRS = [{ x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }];
  const COMMANDS = {
    FWD1: { label: 'FWD 1', glyph: '↑', hint: 'Move forward one tile', type: 'move', steps: 1 },
    FWD2: { label: 'FWD 2', glyph: '⇈', hint: 'Move forward two tiles', type: 'move', steps: 2 },
    TURN_L: { label: 'TURN LEFT', glyph: '↶', hint: 'Rotate 90° counter-clockwise', type: 'turn', amount: -1 },
    TURN_R: { label: 'TURN RIGHT', glyph: '↷', hint: 'Rotate 90° clockwise', type: 'turn', amount: 1 },
    WAIT: { label: 'WAIT', glyph: 'Ⅱ', hint: 'Wait one beat; laser gates cycle every two beats', type: 'wait' },
    BOOST: { label: 'BOOST', glyph: '»', hint: 'Dash three tiles; jump over one oil slick', type: 'boost' },
    LOOP: { label: 'LOOP ×2', glyph: '⟳', hint: 'Repeat the two inner commands twice', type: 'loop', repeat: 2, commands: ['FWD1', 'TURN_R'] }
  };
  const LEVELS = [
    { name: 'FIRST IGNITION', par: 10, dirs: 'EENNEENNEE', commands: ['FWD1', 'FWD2', 'TURN_L', 'TURN_R'], hint: 'Program the robot one tile at a time. Turns rotate in place; the car always drives in the direction it faces.' },
    { name: 'CORNER THEORY', par: 9, dirs: 'EEENNNNEEEE', commands: ['FWD1', 'FWD2', 'TURN_L', 'TURN_R'], hint: 'FWD 2 saves a memory slot when the road ahead is clear. Use the shortest sequence you can.' },
    // The full campaign array is introduced in phase 22.
    // The full campaign array is introduced in phase 22.
    // The full campaign array is introduced in phase 22.
    // The full campaign array is introduced in phase 22.
    // The full campaign array is introduced in phase 22.
    // The full campaign array is introduced in phase 22.
    // The full campaign array is introduced in phase 22.
    // The full campaign array is introduced in phase 22.
  ];
  const TUTORIAL_LEVELS = new Set([0, 2, 4, 6]);
  const TIPS = {
    0: 'Welcome, driver. Add commands from the toolkit, then run your program. Tip: hover over any command to learn what it does.',
    2: 'New mechanic — oil slicks slide the car forward one extra tile. Preview your path before deployment.',
    4: 'New mechanic — collect checkpoints in the order shown before heading to the finish.',
    6: 'New mechanic — the patrol drone moves once per beat. Try WAIT to alter your timing.'
  };
  const $ = (selector) => document.querySelector(selector);
  const canvas = $('#game-canvas');
  const ctx = canvas.getContext('2d');
  const elements = {
    queue: $('#command-queue'), empty: $('#queue-empty'), palette: $('#command-palette'), queueCount: $('#queue-count'),
    run: $('#run-button'), reset: $('#reset-button'), state: $('#state-pill'), beat: $('#beat-value'), memory: $('#memory-value'),
    checkpoint: $('#checkpoint-value'), boost: $('#boost-value'), levelSelect: $('#level-select'), levelName: $('#level-name'), sector: $('#sector-label'),
    par: $('#par-label'), hint: $('#hint-banner'), hintText: $('#hint-text'), modal: $('#victory-modal'), toast: $('#toast'),
    simulate: $('#simulate-toggle'), editor: $('#editor-tools'), editorPalette: $('#paint-palette'),
    step: $('#step-mode'),
  };

  let levelIndex = 0;
  let level = null;
  let map = [];
  let route = [];
  let queue = [];
  let state = 'EDITING';
  let beats = 0;
  let pc = -1;
  let speed = 1;
  let stepMode = false;
  let stepResolver = null;
  let previewPath = false;
  let editorOpen = false;
  let paintTile = TILE.ROAD;
  let hoverCell = null;
  let shake = 0;
  let particles = [];
  let toastTimer = 0;
  let muted = false;
  let audioContext = null;
  let unlocked = 1;
  let bestScores = {};
  let boostCharges = 0;
  let checkpointsPassed = 0;
  let droneIndex = 0;
  let droneDirection = -1;
  let rivalIndex = 0;
  let animation = null;
  let lastFrame = 0;
  const robot = { gridX: 1, gridY: 8, x: (1.5) * TILE_SIZE, y: (8.5) * TILE_SIZE, orientation: 1, rotation: Math.PI / 2 };

  function loadProgress() {
    try {
      const saved = JSON.parse(localStorage.getItem('g0274-progress') || '{}');
      unlocked = Math.max(1, Math.min(LEVELS.length, Number(saved.unlocked) || 1));
      bestScores = saved.bestScores || {};
    } catch { unlocked = 1; bestScores = {}; }
  }
  function saveProgress() {
    try { localStorage.setItem('g0274-progress', JSON.stringify({ unlocked, bestScores })); } catch { /* Storage may be disabled. */ }
  }
  function buildMap(definition) {
    const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(TILE.VOID));
    const points = [{ x: 1, y: 8 }];
    for (const step of definition.dirs) {
      const direction = step === 'N' ? 0 : step === 'E' ? 1 : step === 'S' ? 2 : 3;
      const last = points[points.length - 1];
      points.push({ x: last.x + DIRS[direction].x, y: last.y + DIRS[direction].y });
    }
    points.forEach((point) => { if (inside(point.x, point.y)) grid[point.y][point.x] = TILE.ROAD; });
    const start = points[0]; const finish = points[points.length - 1];
    grid[start.y][start.x] = TILE.START;
    grid[finish.y][finish.x] = TILE.FINISH;
    const apply = (indices, tile) => (indices || []).forEach((index) => {
      const point = points[Math.min(index, points.length - 2)];
      if (point && (grid[point.y][point.x] === TILE.ROAD)) grid[point.y][point.x] = tile;
    });
    apply(definition.oil, TILE.OIL); apply(definition.boost, TILE.BOOST); apply(definition.lasers, TILE.LASER);
    const checkpointPoints = (definition.checkpoints || []).map((index) => points[Math.min(index, points.length - 2)]).filter(Boolean);
    checkpointPoints.forEach((point) => { if (grid[point.y][point.x] === TILE.ROAD) grid[point.y][point.x] = TILE.CHECK; });
    // Add deterministic bordering walls for a clear, legible road corridor.
    points.forEach((point, index) => {
      const next = points[Math.min(index + 1, points.length - 1)];
      const side = next.x !== point.x ? [{ x: point.x, y: point.y - 1 }, { x: point.x, y: point.y + 1 }] : [{ x: point.x - 1, y: point.y }, { x: point.x + 1, y: point.y }];
      side.forEach(({ x, y }) => { if (inside(x, y) && grid[y][x] === TILE.VOID) grid[y][x] = TILE.WALL; });
    });
    return { grid, points, checkpoints: checkpointPoints };
  }
  function inside(x, y) { return x >= 0 && y >= 0 && x < COLS && y < ROWS; }
  function resetRobot() {
    const start = locateTile(TILE.START) || { x: 1, y: 8 };
    robot.gridX = start.x; robot.gridY = start.y; robot.x = (start.x + .5) * TILE_SIZE; robot.y = (start.y + .5) * TILE_SIZE;
    robot.orientation = level?.startDirection ?? 1; robot.rotation = robot.orientation * Math.PI / 2;
    animation = null;
  }
  function locateTile(tileId) {
    for (let y = 0; y < map.length; y++) for (let x = 0; x < map[y].length; x++) if (map[y][x] === tileId) return { x, y };
    return null;
  }
  function createLevel(index, custom = false) {
    stopExecution();
    levelIndex = index;
    level = custom ? JSON.parse(localStorage.getItem('g0274-sandbox') || 'null') : LEVELS[index];
    if (!level) { showToast('No saved sandbox track yet.'); return; }
    const built = buildMap(level);
    map = built.grid; route = built.points;
    level = { ...level, checkpoints: built.checkpoints };
    if (custom && Array.isArray(level.map)) map = level.map.map((row) => row.slice());
    queue = []; beats = 0; pc = -1; checkpointsPassed = 0; boostCharges = level.charges || 0; droneIndex = Math.max(0, route.length - 1); rivalIndex = 0; particles = []; state = 'EDITING';
    resetRobot();
    $('#level-name').textContent = custom ? 'SANDBOX TRACK' : level.name;
    $('#sector-label').textContent = custom ? 'CUSTOM' : `${String(index + 1).padStart(2, '0')} / ${String(LEVELS.length).padStart(2, '0')}`;
    $('#par-label').textContent = `PAR ${level.par}`;
    renderCommandPalette(); renderQueue(); renderTelemetry(); render();
    const hint = custom ? 'Sandbox loaded. Paint tiles in the editor, then program and run your custom track.' : TIPS[index];
    if (TUTORIAL_LEVELS.has(index) || custom) showHint(hint); else elements.hint.hidden = true;
  }
  function populateLevelSelect() {
    elements.levelSelect.innerHTML = '';
    LEVELS.forEach((item, index) => {
      const option = document.createElement('option'); option.value = String(index); option.textContent = `${String(index + 1).padStart(2, '0')} · ${item.name}`;
      option.disabled = index >= unlocked; elements.levelSelect.append(option);
    });
    const sandbox = document.createElement('option'); sandbox.value = 'sandbox'; sandbox.textContent = '✳ · SANDBOX TRACK'; elements.levelSelect.append(sandbox);
    elements.levelSelect.value = String(levelIndex);
  }
  function showHint(text) { elements.hintText.textContent = text; elements.hint.hidden = false; }
  function renderCommandPalette() {
    elements.palette.innerHTML = '';
    const available = level?.commands || ['FWD1', 'FWD2', 'TURN_L', 'TURN_R'];
    available.forEach((id) => {
      const command = COMMANDS[id]; if (!command) return;
      const button = document.createElement('button'); button.className = 'command-button'; button.type = 'button'; button.title = command.hint;
      button.innerHTML = `<span class="command-glyph">${command.glyph}</span><span>${command.label}</span><small>+</small>`;
      button.disabled = state !== 'EDITING' || queue.length >= 10;
      button.addEventListener('click', () => addCommand(id)); elements.palette.append(button);
    });
  }
  function addCommand(id) {
    if (state !== 'EDITING' || queue.length >= 10) { if (queue.length >= 10) showToast('Memory full — 10 blocks maximum.'); return; }
    queue.push({ id, ...(id === 'LOOP' ? { commands: ['FWD1', 'TURN_R'], repeat: 2 } : {}) });
    renderQueue(); renderTelemetry(); playTone(520, .045, 'triangle');
  }
  function renderQueue() {
    elements.queue.innerHTML = '';
    queue.forEach((item, index) => {
      const command = COMMANDS[item.id]; const row = document.createElement('li'); row.className = 'queue-item'; row.draggable = state === 'EDITING'; row.dataset.index = String(index);
      if (index === pc && state === 'EXECUTING') row.classList.add('current');
      if (index === pc && state === 'CRASHED') row.classList.add('failed');
      const label = item.id === 'LOOP' ? `LOOP ×${item.repeat || 2}` : command.label;
      row.innerHTML = `<span class="queue-index">${String(index + 1).padStart(2, '0')}</span><span class="queue-glyph">${command.glyph}</span><span class="queue-label">${label}</span>${item.id === 'LOOP' ? '<span class="loop-badge">INNER ×2</span>' : ''}<button class="remove-command" type="button" title="Remove command" aria-label="Remove ${label}">×</button>`;
      row.querySelector('.remove-command').addEventListener('click', (event) => { event.stopPropagation(); if (state === 'EDITING') { queue.splice(index, 1); renderQueue(); renderTelemetry(); } });
      row.addEventListener('dragstart', (event) => { if (state !== 'EDITING') return; event.dataTransfer.setData('text/plain', String(index)); row.classList.add('dragging'); });
      row.addEventListener('dragend', () => row.classList.remove('dragging'));
      row.addEventListener('dragover', (event) => { event.preventDefault(); row.classList.add('drop-target'); });
      row.addEventListener('dragleave', () => row.classList.remove('drop-target'));
      row.addEventListener('drop', (event) => {
        event.preventDefault(); row.classList.remove('drop-target'); const from = Number(event.dataTransfer.getData('text/plain')); const to = index;
        if (Number.isInteger(from) && from !== to) { const [moved] = queue.splice(from, 1); queue.splice(to, 0, moved); renderQueue(); }
      });
      elements.queue.append(row);
    });
    elements.queueCount.textContent = String(queue.length).padStart(2, '0');
    elements.empty.hidden = queue.length > 0;
    $('#queue-hint').textContent = queue.length ? 'DRAG TO REORDER' : '10 SLOTS MAX';
    renderCommandPalette();
  }
  function renderTelemetry() {
    elements.state.textContent = state;
    elements.state.className = `status-pill ${state.toLowerCase()}`;
    elements.beat.innerHTML = `${String(beats).padStart(2, '0')} <small>/ ${String(level?.par || 0).padStart(2, '0')}</small>`;
    elements.memory.innerHTML = `${queue.length} <small>/ 10</small>`;
    elements.checkpoint.innerHTML = `${checkpointsPassed} <small>/ ${level?.checkpoints?.length || 0}</small>`;
    elements.boost.innerHTML = `${boostCharges} <small>/ ${level?.charges || 0}</small>`;
    elements.run.disabled = state === 'EXECUTING';
    elements.run.innerHTML = state === 'EXECUTING' ? '<span class="run-icon">◌</span><span>RUNNING</span>' : `<span class="run-icon">▶</span><span>${state === 'FINISHED' ? 'COMPLETED' : 'RUN PROGRAM'}</span><kbd>SPACE</kbd>`;
  }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function angleLerp(from, to, t) { const delta = ((to - from + Math.PI * 3) % (Math.PI * 2)) - Math.PI; return from + delta * t; }
  function update(now) {
    if (!lastFrame) lastFrame = now;
    const dt = Math.min((now - lastFrame) / 1000, .05); lastFrame = now;
    if (animation) {
      animation.elapsed += dt;
      const t = Math.min(1, animation.elapsed / animation.duration);
      robot.x = lerp(animation.fromX, animation.toX, t); robot.y = lerp(animation.fromY, animation.toY, t);
      robot.rotation = angleLerp(animation.fromRotation, animation.toRotation, t);
      if (t >= 1) { robot.gridX = animation.gridX; robot.gridY = animation.gridY; robot.orientation = animation.orientation; robot.rotation = animation.toRotation; animation.resolve(true); animation = null; }
    }
    particles = particles.filter((particle) => { particle.life -= dt; particle.x += particle.vx * dt; particle.y += particle.vy * dt; particle.vy += 20 * dt; return particle.life > 0; });
    shake = Math.max(0, shake - dt * 30);
    render(); requestAnimationFrame(update);
  }
})();
