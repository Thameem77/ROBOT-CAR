/* G0274: Robot Car — self-contained grid puzzler, renderer, and command interpreter. */
(() => {
  'use strict';

  const TILE = { VOID: 0, ROAD: 1, WALL: 2, START: 3, FINISH: 4, OIL: 5, BOOST: 6, CHECK: 7, LASER: 8 };
  const TILE_NAMES = ['VOID', 'ROAD', 'WALL', 'START', 'FINISH', 'OIL', 'BOOST', 'CHECK', 'LASER'];
  const TILE_SIZE = 64;
  const COLS = 12;
  const ROWS = 10;
})();
