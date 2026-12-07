# G0274: Robot Car — Circuit Lab

A zero-dependency browser puzzle game where you program a small robot to navigate grid-based circuits. The campaign combines command-block programming, hazards, timing, rival races, and a custom track editor.

## Run locally

Open `index.html` in a current desktop or mobile browser. No build step or package installation is required. The Google Fonts link is optional; the game falls back to system fonts if offline.

## Deploy

The GitHub Actions workflow in `.github/workflows/pages.yml` publishes the static site to GitHub Pages whenever changes are pushed to `main`. Enable **Settings → Pages → Build and deployment → GitHub Actions** for the repository if Pages has not been enabled yet. The workflow run reports the published URL after deployment.

## How to play

1. Choose an unlocked campaign level.
2. Add command blocks from the toolkit (up to 10 memory slots), or drag existing blocks to reorder them.
3. Use **Simulate Path** to inspect the planned route, then choose 1×, 2×, or STEP playback.
4. Press **Run Program** or Space to deploy. Use **Reset** to return to the start pad without losing your program.
5. Reach the finish and collect any required checkpoints. Stars, best ratings, and unlocked levels are saved in local storage.

### Commands and mechanics

- **FWD 1 / FWD 2** move ahead one or two tiles; **TURN LEFT / TURN RIGHT** rotate in place.
- **WAIT** spends one beat. Laser gates cycle every two beats.
- **BOOST** dashes three tiles and jumps over an oil slick; boost charges are limited per level.
- **LOOP ×2** repeats its two displayed inner commands twice.
- Oil slides one additional tile, boost pads dash two additional tiles, checkpoints unlock the finish, drones patrol the route, and rival cars race on later stages.
- The sandbox editor lets you paint roads, walls, oil, boost pads, checkpoints, lasers, and start/finish tiles. Set a par value and save a custom track in local storage.

## Controls

- **Space** — Run while editing; reset after a crash or completion.
- **Backspace** — Remove the last command while editing.
- **STEP** — Toggle one-command-at-a-time playback; click STEP to advance each command.
- **♫** — Toggle sound effects.

## Campaign

There are ten progressively challenging levels. Levels introduce turns, oil and boost pads, checkpoints and lasers, then loops, patrol drones, rivals, and a final gauntlet. Campaign progress is stored under `g0274-progress`; the custom track is stored under `g0274-sandbox`.

## Project files

- `index.html` — Page structure, controls, telemetry, and completion modal.
- `style.css` — Responsive dark blueprint interface.
- `script.js` — Canvas tile renderer, level data, robot entity, animation loop, interpreter, hazards, particles, audio, save data, and editor.

## Development phase map

The supplied 30-phase brief is implemented as one browser game. For review, the feature sequence is organized as follows:

1. **Phases 1–6:** single-screen layout, 12×10 tilemap, procedural robot, animation loop, telemetry/state machine, coordinate labels and canvas polish.
2. **Phases 7–12:** command queue, program counter, collision handling, reset/replay, finish/victory flow, ghost route preview.
3. **Phases 13–18:** oil, boost pads, checkpoints and locked finish, timed lasers, patrol drones, charged BOOST command.
4. **Phases 19–24:** repeat blocks, drag reordering, structured level definitions, ten-level campaign, rival cars, stars and local progress.
5. **Phases 25–30:** particles, synthesized Web Audio SFX, playback speed and STEP mode, contextual hints/tooltips, sandbox editor, responsive layout and keyboard shortcuts.

## Suggested commit sequence

To keep phase development reviewable, use one focused commit per phase (30 commits total), with messages such as `feat(phase-01): add single-screen game shell` through `feat(phase-30): polish responsive controls and docs`. Each commit should introduce only that phase's changes; later phases may refine files created earlier. The repository history on GitHub contains the original starter files, while this workspace snapshot is the completed implementation.

## Notes

This implementation uses plain HTML, CSS, and JavaScript and does not require third-party runtime libraries. Browser audio starts after a user gesture. Level unlocks and sandbox data are local to the current browser profile.
