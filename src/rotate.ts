// Whole-cube rotations, for solving one scramble from several angles.
//
// Kociemba's two-phase search treats the U/D axis as special, so the same
// scramble can need a shorter solution when a different axis plays that
// role. The rotation used here is the conjugation R S R^-1: the scramble
// seen with another axis vertical. On a facelet string it is two steps:
// the stickers move as the whole cube turns (perm), and each colour is
// relabelled by the face its face turns to (colourMap) — the relabelling
// is what keeps the centres fixed, so the result names a real cube. A
// solution of the rotated cube maps back move by move: a turn of face g
// there is a turn of faceMap[g] here, same power.
//
// Coordinates: x to the right (R), y up (U), z out of the front (F).
// A sticker is located by its face, row and column in Kociemba order.

import { Cube } from './cube.ts';

export interface Rotation {
  /** perm[i]: the facelet the sticker at facelet i turns to. */
  perm: number[];
  /** permInv[j]: the facelet the sticker at facelet j turned from. */
  permInv: number[];
  /** colourMap: the colour a sticker's colour becomes under the turn. */
  colourMap: Record<string, string>;
  /** faceMap[g]: the original face a turn of face g (rotated frame) is. */
  faceMap: number[];
}

type Vec = [number, number, number];

// (position, normal) of the sticker at face `f`, row `r`, column `c`.
function sticker(f: number, r: number, c: number): { p: Vec; n: Vec } {
  switch (f) {
    case 0: return { p: [c - 1, 1, r - 1], n: [0, 1, 0] }; // U
    case 1: return { p: [1, 1 - r, 1 - c], n: [1, 0, 0] }; // R
    case 2: return { p: [c - 1, 1 - r, 1], n: [0, 0, 1] }; // F
    case 3: return { p: [c - 1, -1, 1 - r], n: [0, -1, 0] }; // D
    case 4: return { p: [-1, 1 - r, c - 1], n: [-1, 0, 0] }; // L
    default: return { p: [1 - c, 1 - r, -1], n: [0, 0, -1] }; // B
  }
}

const keyOf = (p: Vec, n: Vec): string => `${p[0]},${p[1]},${p[2]}|${n[0]},${n[1]},${n[2]}`;

// Where each facelet's sticker sits, keyed by (position, normal).
const INDEX_BY_STICKER = new Map<string, number>();
for (let f = 0; f < 6; f++) {
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const s = sticker(f, r, c);
      INDEX_BY_STICKER.set(keyOf(s.p, s.n), 9 * f + 3 * r + c);
    }
  }
}

const FACES = 'URFDLB';

function makeRotation(turn: (v: Vec) => Vec, rface: number[]): Rotation {
  const perm = new Array<number>(54);
  for (let i = 0; i < 54; i++) {
    const f = (i / 9) | 0;
    const r = ((i % 9) / 3) | 0;
    const c = i % 3;
    const s = sticker(f, r, c);
    const to = INDEX_BY_STICKER.get(keyOf(turn(s.p), turn(s.n)));
    if (to === undefined) throw new Error('rotation maps a sticker nowhere');
    perm[i] = to;
  }
  const permInv = new Array<number>(54);
  for (let i = 0; i < 54; i++) permInv[perm[i]] = i;
  // faceMap is the inverse of rface: faceMap[g] is the face R sends to g.
  const faceMap = new Array<number>(6);
  for (let f = 0; f < 6; f++) faceMap[rface[f]] = f;
  const colourMap: Record<string, string> = {};
  for (let f = 0; f < 6; f++) colourMap[FACES[f]] = FACES[rface[f]];
  return { perm, permInv, colourMap, faceMap };
}

/** Identity: no rotation, the solver's own view of the cube. */
export const ROT_IDENTITY: Rotation = {
  perm: Array.from({ length: 54 }, (_, i) => i),
  permInv: Array.from({ length: 54 }, (_, i) => i),
  colourMap: { U: 'U', R: 'R', F: 'F', D: 'D', L: 'L', B: 'B' },
  faceMap: [0, 1, 2, 3, 4, 5],
};

/**
 * R face up: a quarter turn of the whole cube about the F axis.
 * Faces turn to: U->L, R->U, F->F, D->R, L->D, B->B.
 */
export const ROT_R_UP: Rotation = makeRotation(
  ([x, y, z]): Vec => [-y, x, z],
  [4, 0, 2, 1, 3, 5],
);

/**
 * F face up: a quarter turn of the whole cube about the R axis, the other way.
 * Faces turn to: U->B, R->R, F->U, D->F, L->L, B->D.
 */
export const ROT_F_UP: Rotation = makeRotation(
  ([x, y, z]): Vec => [x, z, -y],
  [5, 1, 0, 2, 4, 3],
);

/** The three axes the two-phase search can treat as vertical. */
export const ORIENTATIONS: Rotation[] = [ROT_IDENTITY, ROT_R_UP, ROT_F_UP];

/** The facelet string of the cube seen with another axis vertical. */
export function rotateFacelets(facelets: string, rot: Rotation): string {
  const out = new Array<string>(54);
  for (let j = 0; j < 54; j++) out[j] = rot.colourMap[facelets[rot.permInv[j]]];
  return out.join('');
}

/** The cube seen with another axis vertical: the conjugate R S R^-1. */
export function rotateCube(cube: Cube, rot: Rotation): Cube {
  const turned = Cube.fromFacelets(rotateFacelets(cube.toFacelets(), rot));
  if (turned === null) throw new Error('rotation names no cube');
  return turned;
}

/** Map one move from the rotated frame back to the original frame. */
export function unrotateMove(m: number, rot: Rotation): number {
  return rot.faceMap[(m / 3) | 0] * 3 + (m % 3);
}

/** Map a whole move list back. */
export function unrotateMoves(moves: number[], rot: Rotation): number[] {
  return moves.map((m) => unrotateMove(m, rot));
}
