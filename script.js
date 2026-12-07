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
    { name: 'SLICK SIGNAL', par: 11, dirs: 'EEEENNNNEEEE', commands: ['FWD1', 'FWD2', 'TURN_L', 'TURN_R'], oil: [4, 7], hint: 'Oil slicks slide the car one extra tile forward after it lands. Check the tile ahead before driving onto one.' },
    { name: 'BOOST CIRCUIT', par: 9, dirs: 'EEENNEEEENNN', commands: ['FWD1', 'FWD2', 'TURN_L', 'TURN_R', 'BOOST'], oil: [7], boost: [3], charges: 2, hint: 'Boost pads dash two extra tiles. The BOOST command covers three tiles and hops over a single oil tile.' },
    { name: 'CHECKPOINT RUN', par: 12, dirs: 'EEENNNNEEEENNN', commands: ['FWD1', 'FWD2', 'TURN_L', 'TURN_R', 'WAIT'], checkpoints: [3, 8], hint: 'Drive over every checkpoint in order to unlock the finish. Track your progress in the telemetry panel.' },
    { name: 'RED LIGHT DISTRICT', par: 13, dirs: 'EEEENNNNEEEENNN', commands: ['FWD1', 'FWD2', 'TURN_L', 'TURN_R', 'WAIT'], checkpoints: [4], lasers: [8], hint: 'Laser gates pulse on for two beats and off for two. WAIT can shift your timing to pass safely.' },
    { name: 'PATROL ROUTE', par: 14, dirs: 'EEENNNNEEEENNNN', commands: ['FWD1', 'FWD2', 'TURN_L', 'TURN_R', 'WAIT', 'BOOST', 'LOOP'], checkpoints: [3, 9], lasers: [7], drone: true, charges: 1, hint: 'A patrol drone advances along the track each beat. Time your moves to avoid its position.' },
    { name: 'RIVAL PROTOCOL', par: 13, dirs: 'EEENNNNEEEENNN', commands: ['FWD1', 'FWD2', 'TURN_L', 'TURN_R', 'WAIT', 'BOOST', 'LOOP'], checkpoints: [3], drone: true, rival: true, charges: 2, hint: 'A rival car is racing your program. Cut down your beats with FWD 2, loops, and boost pads.' },
    { name: 'FULL THROTTLE', par: 14, dirs: 'EEEENNNNEEEENNNN', commands: ['FWD1', 'FWD2', 'TURN_L', 'TURN_R', 'WAIT', 'BOOST', 'LOOP'], oil: [3, 11], boost: [7], checkpoints: [4, 10], lasers: [8], drone: true, rival: true, charges: 2, hint: 'Combine every mechanic: checkpoints, laser timing, oil slides, and boost. One tile at a time.' },
    { name: 'GAUNTLET', par: 15, dirs: 'EEENNNNEEEENNNN', commands: ['FWD1', 'FWD2', 'TURN_L', 'TURN_R', 'WAIT', 'BOOST', 'LOOP'], oil: [2, 10], boost: [6], checkpoints: [3, 9], lasers: [7, 12], drone: true, rival: true, charges: 2, hint: 'Final test. Plan the whole route, conserve your boost charges, and beat the rival to the finish.' }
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
  function drawTile(x, y, id, now) {
    const px = x * TILE_SIZE; const py = y * TILE_SIZE;
    ctx.fillStyle = id === TILE.VOID ? '#09131f' : id === TILE.WALL ? '#253440' : '#182b3a';
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
    if (id !== TILE.VOID && id !== TILE.WALL) {
      ctx.fillStyle = id === TILE.START ? '#1e4b46' : id === TILE.FINISH ? '#4a3b28' : '#1a2e3d';
      ctx.fillRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
    }
    if (id === TILE.WALL) {
      ctx.fillStyle = '#435261'; ctx.fillRect(px + 5, py + 7, TILE_SIZE - 10, TILE_SIZE - 14);
      ctx.fillStyle = '#71808d'; ctx.fillRect(px + 9, py + 11, TILE_SIZE - 18, 3);
      ctx.fillStyle = '#1b2935'; ctx.fillRect(px + 9, py + 18, TILE_SIZE - 18, TILE_SIZE - 29);
      ctx.fillStyle = '#8b98a3'; ctx.fillRect(px + 12, py + 12, 4, 4); ctx.fillRect(px + TILE_SIZE - 16, py + 12, 4, 4);
    } else if (id === TILE.START) {
      ctx.strokeStyle = '#63d8b8'; ctx.lineWidth = 2; ctx.strokeRect(px + 8, py + 8, 48, 48);
      ctx.fillStyle = '#84ecc7'; ctx.font = 'bold 9px "DM Mono"'; ctx.textAlign = 'center'; ctx.fillText('START', px + 32, py + 17);
      ctx.fillStyle = '#2c6858'; ctx.fillRect(px + 15, py + 26, 34, 20);
    } else if (id === TILE.FINISH) {
      const locked = checkpointsPassed < (level?.checkpoints?.length || 0);
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
        ctx.fillStyle = (i + j) % 2 ? '#0d1923' : locked ? '#a6484e' : '#e5e9e9';
        ctx.fillRect(px + 9 + i * 6, py + 19 + j * 4, 6, 4);
      }
      ctx.fillStyle = locked ? '#ff737b' : '#d4e4ec'; ctx.font = 'bold 8px "DM Mono"'; ctx.textAlign = 'center'; ctx.fillText(locked ? 'LOCKED' : 'GOAL', px + 32, py + 14);
    } else if (id === TILE.OIL) {
      ctx.fillStyle = '#281f48'; ctx.beginPath(); ctx.ellipse(px + 32, py + 34, 23 + Math.sin(now / 400) * 1.5, 15, -.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#a27bd2'; ctx.globalAlpha = .45; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(px + 32, py + 33, 14, 7, -.2, 0, Math.PI); ctx.stroke(); ctx.globalAlpha = 1;
      ctx.fillStyle = '#c1a8e8'; ctx.font = '8px "DM Mono"'; ctx.textAlign = 'center'; ctx.fillText('OIL', px + 32, py + 57);
    } else if (id === TILE.BOOST) {
      const pulse = .65 + Math.sin(now / 180) * .2; ctx.fillStyle = `rgba(65,226,235,${pulse})`;
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(px + 13 + i * 13, py + 22); ctx.lineTo(px + 20 + i * 13, py + 32); ctx.lineTo(px + 13 + i * 13, py + 42); ctx.lineTo(px + 17 + i * 13, py + 32); ctx.closePath(); ctx.fill(); }
    } else if (id === TILE.CHECK) {
      const index = (level?.checkpoints || []).findIndex((point) => point.x === x && point.y === y);
      const passed = index >= 0 && index < checkpointsPassed;
      ctx.strokeStyle = passed ? '#9dedb4' : '#f2bd6d'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(px + 32, py + 32, 13, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = passed ? '#9dedb4' : '#f2bd6d'; ctx.font = 'bold 11px "DM Mono"'; ctx.textAlign = 'center'; ctx.fillText(String(index + 1), px + 32, py + 36);
    } else if (id === TILE.LASER) {
      const active = Math.floor(beats / 2) % 2 === 0;
      ctx.fillStyle = '#394451'; ctx.fillRect(px + 8, py + 9, 7, 46); ctx.fillRect(px + 49, py + 9, 7, 46);
      ctx.fillStyle = active ? '#ff5c69' : '#6e4a55'; ctx.shadowColor = '#ff4659'; ctx.shadowBlur = active ? 16 + Math.sin(now / 75) * 5 : 0; ctx.fillRect(px + 15, py + 30, 34, active ? 4 : 2); ctx.shadowBlur = 0;
    }
    ctx.strokeStyle = '#324558'; ctx.lineWidth = 1; ctx.strokeRect(px + .5, py + .5, TILE_SIZE - 1, TILE_SIZE - 1);
    if (id === TILE.ROAD || id === TILE.OIL || id === TILE.BOOST || id === TILE.CHECK || id === TILE.LASER) {
      ctx.fillStyle = '#718396'; ctx.globalAlpha = .62; ctx.font = '8px "DM Mono"'; ctx.textAlign = 'left'; ctx.fillText(`${String.fromCharCode(65 + x)}${y + 1}`, px + 4, py + 11); ctx.globalAlpha = 1;
    }
  }
  function drawRobot() {
    ctx.save(); ctx.translate(robot.x, robot.y); ctx.rotate(robot.rotation);
    ctx.shadowColor = '#58e1dc'; ctx.shadowBlur = 16; ctx.fillStyle = '#0a1219'; roundRect(-19, -25, 38, 50, 9); ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = '#171e26'; roundRect(-22, -19, 7, 15, 2); ctx.fill(); roundRect(15, -19, 7, 15, 2); ctx.fill(); roundRect(-22, 5, 7, 15, 2); ctx.fill(); roundRect(15, 5, 7, 15, 2); ctx.fill();
    const body = ctx.createLinearGradient(-18, -22, 18, 22); body.addColorStop(0, '#9df2e0'); body.addColorStop(.45, '#4ec4c1'); body.addColorStop(1, '#247c8b');
    ctx.fillStyle = body; roundRect(-16, -24, 32, 48, 8); ctx.fill();
    ctx.fillStyle = '#173947'; roundRect(-10, -5, 20, 17, 4); ctx.fill();
    ctx.fillStyle = '#b7ffff'; ctx.beginPath(); ctx.arc(0, 2, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f9e6a3'; ctx.shadowColor = '#ffe39b'; ctx.shadowBlur = 9; ctx.fillRect(-12, -21, 7, 4); ctx.fillRect(5, -21, 7, 4); ctx.shadowBlur = 0;
    ctx.fillStyle = '#10434b'; ctx.beginPath(); ctx.moveTo(-6, -12); ctx.lineTo(0, -19); ctx.lineTo(6, -12); ctx.fill();
    ctx.restore();
  }
  function roundRect(x, y, width, height, radius) { ctx.beginPath(); ctx.roundRect(x, y, width, height, radius); }
  function drawDrone() {
    if (!level?.drone || !route.length) return;
    const point = route[Math.min(droneIndex, route.length - 1)]; const x = (point.x + .5) * TILE_SIZE; const y = (point.y + .5) * TILE_SIZE;
    ctx.save(); ctx.translate(x, y); ctx.shadowColor = '#fb6578'; ctx.shadowBlur = 13; ctx.fillStyle = '#e76d78'; ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffc1c4'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillRect(-2, -2, 4, 4); ctx.restore();
  }
  function drawRival() {
    if (!level?.rival || !route.length) return;
    const point = route[Math.min(rivalIndex, route.length - 1)]; const x = (point.x + .5) * TILE_SIZE; const y = (point.y + .5) * TILE_SIZE;
    ctx.save(); ctx.translate(x + 13, y + 13); ctx.fillStyle = '#d28aef'; ctx.shadowColor = '#d28aef'; ctx.shadowBlur = 12; ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  function getPreview() {
    const points = [{ x: robot.gridX, y: robot.gridY }]; let x = robot.gridX, y = robot.gridY, direction = robot.orientation;
    const simulate = (commands) => {
      for (const item of commands) {
        if (item.id === 'LOOP') { for (let n = 0; n < (item.repeat || 2); n++) simulate((item.commands || []).map((id) => ({ id }))); continue; }
        const command = COMMANDS[item.id]; if (!command) continue;
        if (command.type === 'turn') { direction = (direction + command.amount + 4) % 4; continue; }
        const moves = command.type === 'boost' ? 3 : command.type === 'move' ? command.steps : 0;
        for (let n = 0; n < moves; n++) {
          const nx = x + DIRS[direction].x, ny = y + DIRS[direction].y;
          if (!inside(nx, ny) || map[ny][nx] === TILE.WALL || map[ny][nx] === TILE.VOID) return false;
          x = nx; y = ny; points.push({ x, y });
          if (map[y][x] === TILE.OIL && command.type !== 'boost') {
            const sx = x + DIRS[direction].x, sy = y + DIRS[direction].y;
            if (!inside(sx, sy) || map[sy][sx] === TILE.WALL || map[sy][sx] === TILE.VOID) return false;
            x = sx; y = sy; points.push({ x, y });
          }
        }
      }
      return true;
    };
    simulate(queue); return points;
  }
  function renderPreview() {
    const points = getPreview(); if (points.length < 2) return;
    ctx.save(); ctx.strokeStyle = '#65eced'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]); ctx.globalAlpha = .6; ctx.beginPath();
    points.forEach((point, index) => { const x = (point.x + .5) * TILE_SIZE, y = (point.y + .5) * TILE_SIZE; if (!index) ctx.moveTo(x, y); else ctx.lineTo(x, y); }); ctx.stroke(); ctx.setLineDash([]);
    for (let i = 1; i < points.length; i++) { const from = points[i - 1], to = points[i]; const x = (from.x + to.x + 1) * TILE_SIZE / 2, y = (from.y + to.y + 1) * TILE_SIZE / 2; ctx.fillStyle = '#8cffff'; ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  function renderHud() {
    ctx.fillStyle = '#07111ddb'; ctx.fillRect(0, 0, canvas.width, 32); ctx.strokeStyle = '#284254'; ctx.beginPath(); ctx.moveTo(0, 32); ctx.lineTo(canvas.width, 32); ctx.stroke();
    ctx.fillStyle = '#85a0b3'; ctx.font = '10px "DM Mono"'; ctx.textAlign = 'left'; ctx.fillText(`LEVEL ${String(levelIndex + 1).padStart(2, '0')}  /  ${level?.name || 'SANDBOX'}`, 13, 20);
    ctx.textAlign = 'center'; ctx.fillStyle = state === 'CRASHED' ? '#ff7a81' : state === 'FINISHED' ? '#ffd07d' : state === 'EXECUTING' ? '#74e7ea' : '#9dedb4'; ctx.fillText(state, canvas.width / 2, 20);
    ctx.textAlign = 'right'; ctx.fillStyle = '#93a8b8'; ctx.fillText(`BEAT ${String(beats).padStart(2, '0')}  ·  MEM ${queue.length}/10`, canvas.width - 13, 20);
  }
  function render() {
    const now = performance.now(); ctx.save();
    if (shake > 0) ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
    ctx.clearRect(-12, -12, canvas.width + 24, canvas.height + 24);
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(x, y, map[y]?.[x] ?? TILE.VOID, now);
    if (previewPath && state === 'EDITING') renderPreview();
    if (editorOpen && hoverCell && state === 'EDITING') { ctx.fillStyle = '#67e7eb30'; ctx.strokeStyle = '#67e7eb'; ctx.lineWidth = 2; ctx.fillRect(hoverCell.x * TILE_SIZE, hoverCell.y * TILE_SIZE, TILE_SIZE, TILE_SIZE); ctx.strokeRect(hoverCell.x * TILE_SIZE + 1, hoverCell.y * TILE_SIZE + 1, TILE_SIZE - 2, TILE_SIZE - 2); }
    drawRival(); drawDrone(); drawRobot();
    particles.forEach((particle) => { ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife); ctx.fillStyle = particle.color; ctx.fillRect(particle.x, particle.y, particle.size, particle.size); }); ctx.globalAlpha = 1;
    renderHud(); ctx.restore();
  }
  function spawnParticles(x, y, color, count = 14) {
    for (let i = 0; i < count; i++) { const angle = Math.random() * Math.PI * 2, velocity = 25 + Math.random() * 110, life = .3 + Math.random() * .65; particles.push({ x, y, vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity, life, maxLife: life, color, size: 2 + Math.random() * 4 }); }
  }
  function setState(next) { state = next; renderTelemetry(); renderQueue(); renderCommandPalette(); }
  function wait(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }
  function moveTo(gridX, gridY, orientation, duration) {
    return new Promise((resolve) => {
      animation = { fromX: robot.x, fromY: robot.y, toX: (gridX + .5) * TILE_SIZE, toY: (gridY + .5) * TILE_SIZE, fromRotation: robot.rotation, toRotation: orientation * Math.PI / 2, gridX, gridY, orientation, elapsed: 0, duration, resolve };
    });
  }
  function isBlocked(x, y) { return !inside(x, y) || map[y][x] === TILE.WALL || map[y][x] === TILE.VOID; }
  function crash(reason = 'The robot hit an obstacle.') {
    shake = 13; spawnParticles(robot.x, robot.y, '#ff6b72', 22); playNoise(); setState('CRASHED'); showToast(`${reason} Reset to try again.`); return false;
  }
  function collisionWithDrone() {
    if (!level?.drone || !route.length) return false;
    const drone = route[Math.min(droneIndex, route.length - 1)]; return drone.x === robot.gridX && drone.y === robot.gridY;
  }
  function advanceDrone() {
    if (!level?.drone || route.length < 2) return;
    droneIndex += droneDirection;
    if (droneIndex <= 0 || droneIndex >= route.length - 1) { droneIndex = Math.max(0, Math.min(route.length - 1, droneIndex)); droneDirection *= -1; }
  }
  async function advanceOne(skipOil = false) {
    const delta = DIRS[robot.orientation]; const nx = robot.gridX + delta.x, ny = robot.gridY + delta.y;
    if (isBlocked(nx, ny)) return crash('Wall or boundary collision.');
    beats++; advanceDrone(); if (level?.rival) rivalIndex = Math.min(rivalIndex + 1, route.length - 1);
    if (map[ny][nx] === TILE.LASER && Math.floor(beats / 2) % 2 === 0) return crash('Laser gate active.');
    await moveTo(nx, ny, robot.orientation, .26 / speed);
    if (collisionWithDrone()) return crash('Patrol drone collision.');
    if (level?.rival && rivalIndex >= route.length - 1 && map[robot.gridY][robot.gridX] !== TILE.FINISH) return crash('RACE LOST — the rival reached the finish first.');
    if (map[ny][nx] === TILE.CHECK) {
      const next = level.checkpoints?.[checkpointsPassed];
      if (next && next.x === nx && next.y === ny) { checkpointsPassed++; playTone(820, .12, 'sine'); spawnParticles(robot.x, robot.y, '#f2bd6d', 8); }
    }
    if (map[ny][nx] === TILE.OIL && !skipOil) {
      const sx = robot.gridX + DIRS[robot.orientation].x, sy = robot.gridY + DIRS[robot.orientation].y;
      if (isBlocked(sx, sy)) return crash('Oil slick slide ended at an obstacle.');
      beats++; await moveTo(sx, sy, robot.orientation, .19 / speed);
      if (collisionWithDrone()) return crash('Patrol drone collision during oil slide.');
    }
    if (map[robot.gridY][robot.gridX] === TILE.BOOST && !skipOil) {
      spawnParticles(robot.x, robot.y, '#60e7f2', 10);
      for (let i = 0; i < 2; i++) { const ok = await advanceOne(true); if (!ok) return false; }
    }
    renderTelemetry();
    if (map[robot.gridY][robot.gridX] === TILE.FINISH) {
      if (checkpointsPassed < (level.checkpoints?.length || 0)) { showToast('Finish gate locked — collect every checkpoint.'); return true; }
      finishLevel(); return false;
    }
    return true;
  }
  async function runInstruction(item, ownerIndex) {
    if (state !== 'EXECUTING') return false;
    if (stepMode) { showToast('STEP MODE — click STEP to advance one command.'); await new Promise((resolve) => { stepResolver = resolve; }); if (state !== 'EXECUTING') return false; }
    const command = COMMANDS[item.id]; if (!command) return true;
    if (item.id === 'LOOP') {
      const inner = item.commands || ['FWD1', 'TURN_R'];
      for (let repeat = 0; repeat < (item.repeat || 2); repeat++) {
        const row = elements.queue.children[ownerIndex]; const badge = row?.querySelector('.loop-badge'); if (badge) badge.textContent = `${repeat + 1}/${item.repeat || 2}`;
        for (const innerId of inner) { const ok = await runInstruction({ id: innerId }, ownerIndex); if (!ok || state !== 'EXECUTING') return false; }
      }
      return true;
    }
    if (command.type === 'turn') {
      const next = (robot.orientation + command.amount + 4) % 4; beats++; playTone(260, .15, 'sawtooth'); spawnParticles(robot.x, robot.y + 18, '#7bb7c8', 5);
      await moveTo(robot.gridX, robot.gridY, next, .22 / speed); robot.orientation = next; renderTelemetry(); return true;
    }
    if (command.type === 'wait') { beats++; advanceDrone(); if (level?.rival) rivalIndex = Math.min(rivalIndex + 1, route.length - 1); renderTelemetry(); await wait(500 / speed); return true; }
    if (command.type === 'boost') {
      if (!boostCharges) { showToast('No BOOST charge left.'); return false; }
      boostCharges--; renderTelemetry();
      for (let step = 0; step < 3; step++) { const ok = await advanceOne(true); if (!ok) return false; spawnParticles(robot.x, robot.y, '#6ae8ee', 5); }
      playTone(620, .2, 'sawtooth'); return true;
    }
    if (command.type === 'move') {
      for (let step = 0; step < command.steps; step++) { const ok = await advanceOne(); if (!ok) return false; }
    }
    return true;
  }
  async function runProgram() {
    if (state === 'EXECUTING') return;
    if (state === 'FINISHED' || state === 'CRASHED') resetGame();
    if (!queue.length) { showToast('Add a command to your program first.'); return; }
    if (stepMode) { /* Step mode is retained for manual execution. */ }
    beats = 0; pc = -1; checkpointsPassed = 0; droneIndex = Math.max(0, route.length - 1); droneDirection = -1; rivalIndex = 0; setState('EXECUTING');
    for (let index = 0; index < queue.length; index++) {
      if (state !== 'EXECUTING') return;
      pc = index; renderQueue();
      const ok = await runInstruction(queue[index], index);
      if (!ok || state !== 'EXECUTING') return;
      if (map[robot.gridY][robot.gridX] === TILE.FINISH && checkpointsPassed >= (level.checkpoints?.length || 0)) { finishLevel(); return; }
      renderQueue();
    }
    if (state === 'EXECUTING') { setState('EDITING'); pc = -1; showToast('Program complete. The finish is still ahead.'); }
  }
  function stopExecution() { if (stepResolver) { stepResolver(); stepResolver = null; } if (state === 'EXECUTING') setState('EDITING'); }
  function resetGame() {
    stopExecution(); beats = 0; pc = -1; checkpointsPassed = 0; droneIndex = Math.max(0, route.length - 1); droneDirection = -1; rivalIndex = 0; particles = []; boostCharges = level?.charges || 0; resetRobot(); setState('EDITING'); render();
    $('#victory-modal').hidden = true;
  }
  function finishLevel() {
    if (state !== 'EXECUTING') return;
    setState('FINISHED'); playVictory(); spawnParticles(robot.x, robot.y, '#ffd27f', 54);
    const stars = queue.length <= level.par ? 3 : beats <= level.par * 1.5 ? 2 : 1;
    const old = bestScores[levelIndex] || 0; bestScores[levelIndex] = Math.max(old, stars);
    unlocked = Math.max(unlocked, Math.min(LEVELS.length, levelIndex + 2)); saveProgress(); populateLevelSelect();
    $('#victory-beats').textContent = String(beats); $('#victory-blocks').textContent = String(queue.length);
    $('#victory-copy').textContent = `${stars} star${stars === 1 ? '' : 's'} earned · ${beats <= level.par ? 'Par beaten!' : `Par: ${level.par} beats`}`;
    $('#star-rating').innerHTML = [0, 1, 2].map((number) => `<span class="${number < stars ? 'earned' : ''}">${number < stars ? '★' : '☆'}</span>`).join('');
    $('#next-level-button').disabled = levelIndex >= LEVELS.length - 1; $('#next-level-button').style.opacity = levelIndex >= LEVELS.length - 1 ? '.45' : '1';
    $('#victory-modal').hidden = false;
  }
  function showToast(message) { elements.toast.textContent = message; elements.toast.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => elements.toast.classList.remove('show'), 2600); }
  function playTone(frequency, duration = .1, type = 'sine') {
    if (muted) return;
    try { audioContext ||= new (window.AudioContext || window.webkitAudioContext)(); const oscillator = audioContext.createOscillator(); const gain = audioContext.createGain(); oscillator.type = type; oscillator.frequency.value = frequency; gain.gain.setValueAtTime(.035, audioContext.currentTime); gain.gain.exponentialRampToValueAtTime(.001, audioContext.currentTime + duration); oscillator.connect(gain); gain.connect(audioContext.destination); oscillator.start(); oscillator.stop(audioContext.currentTime + duration); } catch { /* Audio is optional. */ }
  }
  function playNoise() { playTone(90, .32, 'sawtooth'); playTone(55, .4, 'triangle'); }
  function playVictory() { [523, 659, 784, 1047].forEach((note, index) => setTimeout(() => playTone(note, .2, 'sine'), index * 120)); }
  function toggleEditor(force) {
    editorOpen = typeof force === 'boolean' ? force : !editorOpen; elements.editor.hidden = !editorOpen; $('#editor-tab').innerHTML = editorOpen ? '▦ <span>CLOSE EDITOR</span>' : '▦ <span>TRACK EDITOR</span>'; render();
  }
  function renderPaintPalette() {
    const tiles = [TILE.ROAD, TILE.WALL, TILE.OIL, TILE.BOOST, TILE.CHECK, TILE.LASER, TILE.START, TILE.FINISH, TILE.VOID];
    elements.editorPalette.innerHTML = '';
    tiles.forEach((tile) => { const button = document.createElement('button'); button.className = `paint-button${paintTile === tile ? ' active' : ''}`; button.type = 'button'; button.textContent = TILE_NAMES[tile]; button.title = `Paint ${TILE_NAMES[tile]} tiles`; button.addEventListener('click', () => { paintTile = tile; renderPaintPalette(); }); elements.editorPalette.append(button); });
  }
  function paintAt(x, y) {
    if (!editorOpen || state !== 'EDITING' || !inside(x, y)) return;
    if (paintTile === TILE.START || paintTile === TILE.FINISH) { const previous = locateTile(paintTile); if (previous) map[previous.y][previous.x] = TILE.ROAD; }
    map[y][x] = paintTile;
    if (paintTile === TILE.START) resetRobot();
    render();
  }
  function saveSandbox() {
    const start = locateTile(TILE.START), finish = locateTile(TILE.FINISH);
    if (!start || !finish) { showToast('Track needs one START and one FINISH tile.'); return; }
    const saved = { name: 'SANDBOX TRACK', par: Math.max(1, Number($('#par-input').value) || 12), dirs: 'E', commands: Object.keys(COMMANDS).filter((key) => key !== 'LOOP'), charges: 2, checkpoints: [], map };
    try { localStorage.setItem('g0274-sandbox', JSON.stringify(saved)); } catch { showToast('Could not save this track in local storage.'); return; }
    showToast('Sandbox track saved.'); populateLevelSelect(); elements.levelSelect.value = 'sandbox';
  }
  function clearSandbox() {
    map = Array.from({ length: ROWS }, () => Array(COLS).fill(TILE.VOID));
    for (let x = 1; x < 11; x++) map[8][x] = TILE.ROAD;
    map[8][1] = TILE.START; map[8][10] = TILE.FINISH; resetRobot(); render();
  }
  function canvasCell(event) {
    const bounds = canvas.getBoundingClientRect(); return { x: Math.floor((event.clientX - bounds.left) * COLS / bounds.width), y: Math.floor((event.clientY - bounds.top) * ROWS / bounds.height) };
  }
  canvas.addEventListener('pointermove', (event) => { const cell = canvasCell(event); hoverCell = inside(cell.x, cell.y) ? cell : null; });
  canvas.addEventListener('pointerleave', () => { hoverCell = null; });
  canvas.addEventListener('click', (event) => { if (editorOpen) { const cell = canvasCell(event); paintAt(cell.x, cell.y); } });

  $('#clear-queue').addEventListener('click', () => { if (state === 'EDITING') { queue = []; pc = -1; renderQueue(); renderTelemetry(); } });
  elements.run.addEventListener('click', runProgram);
  elements.reset.addEventListener('click', resetGame);
  $('#retry-button').addEventListener('click', () => { resetGame(); $('#victory-modal').hidden = true; });
  $('#next-level-button').addEventListener('click', () => { if (levelIndex < LEVELS.length - 1) { createLevel(levelIndex + 1); $('#victory-modal').hidden = true; } });
  $('#dismiss-hint').addEventListener('click', () => { elements.hint.hidden = true; });
  elements.simulate.addEventListener('click', () => { previewPath = !previewPath; elements.simulate.setAttribute('aria-pressed', String(previewPath)); elements.simulate.style.color = previewPath ? 'var(--cyan)' : ''; render(); });
  $('#editor-tab').addEventListener('click', () => { toggleEditor(); renderPaintPalette(); });
  $('#editor-tab-close').addEventListener('click', () => toggleEditor(false));
  $('#save-track').addEventListener('click', saveSandbox);
  $('#clear-track').addEventListener('click', clearSandbox);
  elements.levelSelect.addEventListener('change', () => { if (elements.levelSelect.value === 'sandbox') { createLevel(levelIndex, true); toggleEditor(true); renderPaintPalette(); } else { toggleEditor(false); createLevel(Number(elements.levelSelect.value)); } });
  document.querySelectorAll('.speed-button[data-speed]').forEach((button) => button.addEventListener('click', () => { speed = Number(button.dataset.speed); document.querySelectorAll('.speed-button[data-speed]').forEach((item) => item.classList.toggle('active', item === button)); }));
  elements.step.addEventListener('click', () => {
    if (stepResolver) { const resume = stepResolver; stepResolver = null; resume(); return; }
    stepMode = !stepMode; elements.step.classList.toggle('active', stepMode); elements.step.title = stepMode ? 'Step mode is on — click again during a run to advance' : 'Advance one instruction at a time';
    showToast(stepMode ? 'STEP mode enabled — run, then click STEP for each command.' : 'STEP mode disabled.');
  });
  $('#sound-toggle').addEventListener('click', (event) => { muted = !muted; event.currentTarget.textContent = muted ? '♫̸' : '♫'; event.currentTarget.setAttribute('aria-label', muted ? 'Enable sound' : 'Mute sound'); if (!muted) playTone(660); });
  document.addEventListener('keydown', (event) => {
    if (event.target.matches('input, select, textarea, button')) return;
    if (event.code === 'Space') { event.preventDefault(); if (state === 'EDITING') runProgram(); else if (state === 'CRASHED' || state === 'FINISHED') resetGame(); }
    if (event.code === 'Backspace' && state === 'EDITING' && queue.length) { event.preventDefault(); queue.pop(); renderQueue(); renderTelemetry(); }
    if (event.code === 'Escape' && editorOpen) toggleEditor(false);
  });

  loadProgress(); populateLevelSelect(); renderPaintPalette(); createLevel(0); requestAnimationFrame(update);
})();
