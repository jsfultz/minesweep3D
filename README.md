# 3D Minesweeper

A dependency-free browser prototype of Minesweeper in a rotatable 5×5×5 cube with 10 mines.

## Run locally

Clone this repository and open `index.html` in a modern browser. No build step or server is required.

## Controls

- Drag to rotate the cube, or use the arrow buttons.
- Click an uncleared cube to reveal it; right-click or select Flag mode to flag it.
- Hover over an adaptive floating-number sensor to gently fade other clues and connections, highlight adjacent uncleared cells, and dim unrelated cubes. On touchscreens, tap a clue to toggle focus.
- Hover over an uncleared brick for its mine probability; toggle Hints to enable/disable probabilities and automatic confirmations.
- Use the layer selector to inspect interior cells.
- Use New game to generate a fresh board.

## Rules

Each clue counts mines in its surrounding neighborhood (up to 26 cells, including diagonals). The first reveal and its neighbors are safe. Zero-count regions flood-clear automatically. Revealed numbered cells become minimal, camera-facing teal numbers; focused sensors display a thin illuminated ring. Reveal all 115 safe cells to win.

## Sensor plexus

Each revealed numbered sensor connects to its uncleared neighbors with thin cyan lines. Manually flagged endpoints use gold lines; proven mines use green lines and checkmarks. Hover focus gently isolates the selected sensor and brightens its edges over 400 ms (100 ms dwell; respects reduced-motion settings). Connections disappear as endpoints are cleared; newly revealed numbered sensors generate their own edges. Layer view shows only connections within the selected layer.

## Deduction assistance

When hints are on, the solver uses only visible clue counts, the 26-neighbor adjacency and the public total of 10 mines. It ignores manual flags as evidence. It first applies sound constraint deductions, then counts consistent mine configurations using grouped variables and combinatorial weights. If the search budget is exhausted, tooltips show explicitly labeled estimates; these never cause automatic confirmation. Green checkmarks identify proven mines and prevent accidental reveals. Manual flags remain independent; turning hints off restores traditional unassisted play. Probabilities may rise or fall as new clues appear.

## Tests

Run `node tests/deduction.test.cjs` to compare the solver with brute force and check randomized 3D boards.

## Hosting

For GitHub Pages, select Settings → Pages → Deploy from a branch, then choose `main` and `/ (root)`.

## Status

Initial prototype using Canvas 2D orthographic projection of a 3D board. Browser playtesting is recommended, particularly for overlapping cells and pointer selection.
