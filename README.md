# 3D Minesweeper

A dependency-free browser prototype of Minesweeper in a rotatable 5×5×5 cube with 10 mines.

## Run locally

Clone this repository and open `index.html` in a modern browser. No build step or server is required.

## Controls

- Drag to rotate the cube, or use the arrow buttons.
- Click an uncleared cube to reveal it; right-click or select Flag mode to flag it.
- Hover over a translucent clue sphere to hide other clues, highlight adjacent uncleared cells, and dim unrelated cubes. On touchscreens, tap a clue to toggle focus.
- Use the layer selector to inspect interior cells.
- Use New game to generate a fresh board.

## Rules

Each clue counts mines in its surrounding neighborhood (up to 26 cells, including diagonals). The first reveal and its neighbors are safe. Zero-count regions flood-clear automatically. Revealed numbered cells become translucent spheres at 40% of the original cube width. Reveal all 115 safe cells to win.

## Hosting

For GitHub Pages, select Settings → Pages → Deploy from a branch, then choose `main` and `/ (root)`.

## Status

Initial prototype using Canvas 2D orthographic projection of a 3D board. Browser playtesting is recommended, particularly for overlapping cells and pointer selection.
