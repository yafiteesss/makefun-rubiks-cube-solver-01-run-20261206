// Move and pruning tables for the two-phase search.
//
// Built once per run from the cube model alone: move tables come from a
// coordinate round-trip (a cube holding only that coordinate, turned, read
// back), pruning tables are breadth-first depths from the solved
// coordinate. All tables are plain typed arrays; building them reads no
// clock, so two runs of the entry build identical tables.

import {
  Cube, PHASE2_MOVES, coFromTwist, eoFromFlip, epFromSlice, flipOf, perm4FromRank,
  perm4Rank, permFromRank, permRank, sliceOf, twistOf,
} from './cube.ts';

export const N_TWIST = 2187;
export const N_FLIP = 2048;
export const N_SLICE = 495;
export const N_CPERM = 40320;
export const N_EPERM = 40320;
export const N_MPERM = 24;

export interface Tables {
  twistMove: Uint16Array; // [2187 * 18]
  flipMove: Uint16Array; // [2048 * 18]
  sliceMove: Uint16Array; // [495 * 18]
  sliceTwistPrun: Uint8Array; // [495 * 2187]
  sliceFlipPrun: Uint8Array; // [495 * 2048]
  cpermMove: Uint16Array; // [40320 * 10] over PHASE2_MOVES
  epermMove: Uint16Array; // [40320 * 10]
  mpermMove: Uint8Array; // [24 * 10]
  cpermMPrun: Uint8Array; // [40320 * 24]
  epermMPrun: Uint8Array; // [40320 * 24]
}

function twistCube(t: number): Cube {
  return new Cube(undefined, coFromTwist(t));
}

function flipCube(f: number): Cube {
  return new Cube(undefined, undefined, undefined, eoFromFlip(f));
}

function sliceCube(s: number): Cube {
  return new Cube(undefined, undefined, epFromSlice(s));
}

function cpermCube(c: number): Cube {
  return new Cube(permFromRank(c));
}

function epermCube(e: number): Cube {
  const ep = new Array<number>(12);
  const p = permFromRank(e);
  for (let i = 0; i < 8; i++) ep[i] = p[i];
  for (let i = 8; i < 12; i++) ep[i] = i;
  return new Cube(undefined, undefined, ep);
}

function mpermCube(m: number): Cube {
  const ep = new Array<number>(12);
  for (let i = 0; i < 8; i++) ep[i] = i;
  const p = perm4FromRank(m);
  for (let i = 0; i < 4; i++) ep[8 + i] = 8 + p[i];
  return new Cube(undefined, undefined, ep);
}

// Breadth-first depths over a product of two coordinates. `moveA` and
// `moveB` are the two coordinates' move tables; `moves` the move list,
// each entry an index into those tables' per-state stride.
function bfsDepths(
  nA: number, nB: number,
  moveA: Uint16Array | Uint8Array, moveB: Uint16Array | Uint8Array,
  moves: number[], stride: number,
): Uint8Array {
  const total = nA * nB;
  const depth = new Uint8Array(total).fill(255);
  depth[0] = 0;
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 1;
  queue[0] = 0;
  let d = 0;
  while (head < tail) {
    const levelEnd = tail;
    d++;
    for (; head < levelEnd; head++) {
      const state = queue[head];
      const a = (state / nB) | 0;
      const b = state % nB;
      for (let mi = 0; mi < moves.length; mi++) {
        const m = moves[mi];
        const ns = moveA[a * stride + m] * nB + moveB[b * stride + m];
        if (depth[ns] === 255) {
          depth[ns] = d;
          queue[tail++] = ns;
        }
      }
    }
    if (d > 30) break; // unreachable in practice; guards a bad table
  }
  return depth;
}

const ALL18 = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17];
const TEN = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

export function buildTables(): Tables {
  // Phase-1 move tables: 18 moves each.
  const twistMove = new Uint16Array(N_TWIST * 18);
  for (let t = 0; t < N_TWIST; t++) {
    for (let m = 0; m < 18; m++) twistMove[t * 18 + m] = twistOf(twistCube(t).turn(m).co);
  }
  const flipMove = new Uint16Array(N_FLIP * 18);
  for (let f = 0; f < N_FLIP; f++) {
    for (let m = 0; m < 18; m++) flipMove[f * 18 + m] = flipOf(flipCube(f).turn(m).eo);
  }
  const sliceMove = new Uint16Array(N_SLICE * 18);
  for (let s = 0; s < N_SLICE; s++) {
    for (let m = 0; m < 18; m++) sliceMove[s * 18 + m] = sliceOf(sliceCube(s).turn(m).ep);
  }
  const sliceTwistPrun = bfsDepths(N_SLICE, N_TWIST, sliceMove, twistMove, ALL18, 18);
  const sliceFlipPrun = bfsDepths(N_SLICE, N_FLIP, sliceMove, flipMove, ALL18, 18);

  // Phase-2 move tables: 10 moves each, over PHASE2_MOVES.
  const cpermMove = new Uint16Array(N_CPERM * 10);
  for (let c = 0; c < N_CPERM; c++) {
    for (let mi = 0; mi < 10; mi++) cpermMove[c * 10 + mi] = permRank(cpermCube(c).turn(PHASE2_MOVES[mi]).cp);
  }
  const epermMove = new Uint16Array(N_EPERM * 10);
  for (let e = 0; e < N_EPERM; e++) {
    for (let mi = 0; mi < 10; mi++) {
      epermMove[e * 10 + mi] = permRank(epermCube(e).turn(PHASE2_MOVES[mi]).ep.slice(0, 8));
    }
  }
  const mpermMove = new Uint8Array(N_MPERM * 10);
  for (let m = 0; m < N_MPERM; m++) {
    for (let mi = 0; mi < 10; mi++) {
      const ep = mpermCube(m).turn(PHASE2_MOVES[mi]).ep;
      mpermMove[m * 10 + mi] = perm4Rank([ep[8] - 8, ep[9] - 8, ep[10] - 8, ep[11] - 8]);
    }
  }
  const cpermMPrun = bfsDepths(N_CPERM, N_MPERM, cpermMove, mpermMove, TEN, 10);
  const epermMPrun = bfsDepths(N_EPERM, N_MPERM, epermMove, mpermMove, TEN, 10);

  return {
    twistMove, flipMove, sliceMove, sliceTwistPrun, sliceFlipPrun,
    cpermMove, epermMove, mpermMove, cpermMPrun, epermMPrun,
  };
}
