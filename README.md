# 3D Minesweeper

A dependency-free browser prototype of Minesweeper in a rotatable 5×5×5 cube with 10 mines.

## Run locally

Clone this repository and open `index.html` in a modern browser. No build step or server is required.

## Controls

- Drag to rotate the cube, or use the arrow buttons.
- Click an uncleared cube to reveal it; right-click or select Flag mode to flag it.
- Hover over an adaptive floating-number sensor to gently fade other clues and connections, highlight adjacent uncleared cells, and dim unrelated cubes. On touchscreens, tap a clue to toggle focus.
- Hover over an uncleared brick for its mine probability; toggle Hints to enable/disable probability tooltips.
- Use the layer selector to inspect interior cells.
- Use New game to generate a fresh board.

## Rules

Each clue counts mines in its surrounding neighborhood (up to 26 cells, including diagonals). The first reveal and its neighbors are safe. Zero-count regions flood-clear automatically. Revealed numbered cells become minimal, camera-facing teal numbers; focused sensors display a thin illuminated ring. Reveal all 115 safe cells to win.

## Sensor plexus

Each revealed numbered sensor connects to its uncleared neighbors with thin cyan lines. Manually flagged endpoints use gold lines. Hover focus gently isolates the selected sensor and brightens its edges over 400 ms (100 ms dwell; respects reduced-motion settings). Connections disappear as endpoints are cleared; newly revealed numbered sensors generate their own edges. Layer view shows only connections within the selected layer.

## Local probability hints

Each connected sensor reports its own mine count divided by its remaining uncleared neighbors. Manual flags remain in the denominator because they are guesses. The tooltip lists each sensor independently; no global constraint solving is used during gameplay. These are local risk estimates, not combined probabilities. No mines are automatically marked during play.

## Tests

Run `node tests/deduction.test.cjs` to compare the solver with brute force and check randomized 3D boards.

## Hosting

For GitHub Pages, select Settings → Pages → Deploy from a branch, then choose `main` and `/ (root)`.

## Status

Initial prototype using Canvas 2D orthographic projection of a 3D board. Browser playtesting is recommended, particularly for overlapping cells and pointer selection.
