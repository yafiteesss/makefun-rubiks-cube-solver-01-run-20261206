// Rubik's Cube solver entry (Node 22, standard library only).
//
// Reads every instance under /input/<id>/cube.txt (MAKEFUN_INPUT_DIR
// outside the grader) and writes /output/<id>/solution.txt
// (MAKEFUN_OUTPUT_DIR outside the grader): one move string per cube, in
// the half-turn metric. The search is budgeted by node counts, never by
// the clock, so two runs answer byte for byte the same.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, MOVE_NAMES } from './src/cube.ts';
import { buildTables } from './src/tables.ts';
import { Solver } from './src/search.ts';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const solver = new Solver(buildTables());
for (const id of readdirSync(I).sort()) {
  const cube = Cube.fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  const moves = solver.solve(cube);
  if (!cube.clone().apply(moves).isSolved()) {
    process.stderr.write(`${id}: solution does not solve the cube\n`);
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), moves.map((m) => MOVE_NAMES[m]).join(' ') + '\n');
}
