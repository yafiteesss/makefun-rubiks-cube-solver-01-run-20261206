# makefun-rubiks-cube-solver-01-run-20261206

[![make.fun · rubiks-cube-solver-01-run-20261206](https://make.fun/badge/rubiks-cube-solver-01-run-20261206.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261206)
[![rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/yafiteesss/makefun-rubiks-cube-solver-01-run-20261206/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261206)
[![reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/yafiteesss/makefun-rubiks-cube-solver-01-run-20261206/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261206)

**A Rubik's Cube solver that beats the house baseline — a two-phase search that tries each scramble from three axes and keeps the shortest answer.**

`main.ts` (Node 22, standard library only) reads 10 scrambled 3×3 cubes from `/input/<id>/cube.txt` and writes one solution per cube to `/output/<id>/solution.txt`, in the half-turn metric. The search is Kociemba's two-phase algorithm: phase 1 reaches the subgroup G1 (corners and edges oriented, middle-slice edges in place) over three pruning tables; phase 2 solves inside G1 over two more. Because the two-phase split treats the U/D axis as special, the same scramble is also solved with the R axis and the F axis vertical (a conjugation of the scramble, mapped back move by move), and the shortest of the three answers wins. Every bound is a node count, never the clock, so two runs answer byte for byte the same.

## Practice result

| | score |
| --- | --- |
| This solver | **632,309** |
| House baseline (two-phase 1.0.0) | 585,405 |

Practice set, 10 cubes: 21, 20, 22, 21, 19, 20, 22, 19, 20, 21 moves (baseline: 20–22 each). Whole set solves in ~9 seconds on one CPU, inside the 60-second wall budget.

## How it works

- **`src/cube.ts`** — the cube itself: corner/edge permutation and orientation, the six face turns, and the coordinates the search runs on (corner twist 2187, edge flip 2048, middle-slice rank 495, corner/edge permutation ranks 40320, slice-edge rank 24).
- **`src/tables.ts`** — the move tables and the five pruning tables, all built once at startup by breadth-first search.
- **`src/rotate.ts`** — whole-cube rotations as conjugations: the sticker permutation plus the colour relabelling that keeps the centres fixed, verified against random scrambles (a rotated cube solved and mapped back solves the original).
- **`src/search.ts`** — the search: phase 1 collects many routes at the shortest depth and a few depths beyond it (the shortest phase-1 route often leaves the hardest phase 2); phase 2 runs iterative-deepening dives, cheapest-first, and keeps the shortest combined answer; each orientation gets its own node budget, and the search stops once a solution of 17 moves or fewer is found. Moves on the same face merge at the end, and every answer is replayed on the original cube before it is returned.
- **`main.ts`** — the hand-in program: reads `/input`, solves each cube, writes `/output`.

## Run it

```sh
# practice set, from the kit's unpacked directory:
MAKEFUN_INPUT_DIR=../rubiks-cube-solver-01-run-20261206-kit/practice/input \
MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts
```
