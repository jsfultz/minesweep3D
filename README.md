# 3D Minesweeper

A dependency-free browser game in a rotatable 10×10×10 cube with 80 mines.

## Run locally

Open index.html in a modern browser. For the background solver, serve the directory over HTTP (for example, python -m http.server); opening directly from disk also works with a smaller main-thread solver budget if workers are unavailable.

## Controls

- Drag to rotate, or use the arrow buttons. Scroll or use +/− to zoom; Reset view restores the original camera.
- Click to reveal; right-click or use Flag mode to manually mark suspected mines.
- Hover over a floating teal sensor to gently fade other clues and connections, outline adjacent blocks, and dim unrelated cubes. Tap a sensor on touchscreens.
- Toggle Heat map to show or hide combined clue risks. The neutral-blue blocks have no connected revealed clues; connected blocks range from muted cool blue through teal, yellow and orange to red. Colors show relative risk, not numeric percentages.
- Inspect any of the ten horizontal layers with the layer selector.
- New game starts a fresh board.

## Rules

Each clue counts mines in its surrounding neighborhood (up to 26 cells, including diagonals). The first reveal and all its neighbors are safe. Zero-count regions flood-clear automatically. Reveal all 920 safe cells to win. No mines are automatically marked during play.

## Sensor plexus

Revealed numbered clues use adaptive camera-facing teal numbers with a thin ring when focused. Thin cyan connections link each sensor to its uncleared neighbors; manually flagged endpoints use gold lines. Focus eases in and out over 400 ms with 100 ms dwell, respecting reduced-motion preferences. Connections disappear as endpoints clear. Layer view shows connections within the selected layer.

## Heat map

A global solver combines revealed clues and the total mine count using unit/subset deductions and weighted enumeration of equivalent groups. A worker uses a 75,000-node search budget and a 180 ms search deadline; bounded constraint fitting supplies approximate estimates if enumeration cannot complete. If workers are unavailable, a smaller budget is used on the main thread. The legend indicates approximate results. Flags are guesses, never assumed to be correct. The solver sees only revealed clues, adjacency and total mine count; it never sees hidden mine locations. Cells unconnected to clues stay neutral blue even when global information exists.

Geometry, depth sorting and four-segment plexus connections are cached until the board, layer or camera changes. Rendering is coalesced into animation frames; changing focus, flags or risk colors does not rebuild geometry.

## Tests

Run node tests/deduction.test.cjs and node tests/game.test.cjs to exercise the solver and game mechanics.

## Hosting

GitHub Pages: Settings → Pages → Deploy from a branch, then choose main and / (root). Version query strings on all scripts and the stylesheet prevent stale assets from mixing.
