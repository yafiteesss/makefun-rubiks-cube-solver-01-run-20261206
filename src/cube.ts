// Cube model for the Rubik's Cube solver entry.
//
// The cube as cubies: 8 corners (permutation + twist) and 12 edges
// (permutation + flip). Face turns are the six quarter-turn tables below
// (Kociemba's cubie numbering); a move is face*3 + power, power 0 = 90
// degrees clockwise as seen looking at the face, 1 = 180, 2 = 90 counter.
// Facelets are read in Kociemba order, faces U R F D L B, each row by row
// as in the flat net. Nothing here reads the clock or the network.

export const FACES = 'URFDLB';
export const MOVE_NAMES = [
  'U', 'U2', "U'", 'R', 'R2', "R'", 'F', 'F2', "F'", 'D', 'D2', "D'",
  'L', 'L2', "L'", 'B', 'B2', "B'",
];
// Phase 2 only turns U and D by quarters, the other faces by halves.
export const PHASE2_MOVES = [0, 1, 2, 9, 10, 11, 4, 13, 7, 16];

const CORNER_COLOR = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_COLOR = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

// Facelet index of a cubie position's sticker: slot 0 is the sticker on
// the U or D face (or the F/B face for the four middle edges).
const at = (face: string, n: number): number => 9 * FACES.indexOf(face) + n - 1;
export const CORNER_FACELET: number[][] = [
  [at('U', 9), at('R', 1), at('F', 3)],
  [at('U', 7), at('F', 1), at('L', 3)],
  [at('U', 1), at('L', 1), at('B', 3)],
  [at('U', 3), at('B', 1), at('R', 3)],
  [at('D', 3), at('F', 9), at('R', 7)],
  [at('D', 1), at('L', 9), at('F', 7)],
  [at('D', 7), at('B', 9), at('L', 7)],
  [at('D', 9), at('R', 9), at('B', 7)],
];
const EDGE_FACELET: number[][] = [
  [at('U', 6), at('R', 2)],
  [at('U', 8), at('F', 2)],
  [at('U', 4), at('L', 2)],
  [at('U', 2), at('B', 2)],
  [at('D', 6), at('R', 8)],
  [at('D', 2), at('F', 8)],
  [at('D', 4), at('L', 8)],
  [at('D', 8), at('B', 8)],
  [at('F', 6), at('R', 4)],
  [at('F', 4), at('L', 6)],
  [at('B', 6), at('L', 4)],
  [at('B', 4), at('R', 6)],
];
export { EDGE_FACELET };

// One clockwise quarter turn of each face: for every destination position
// `to`, which cubie moves in and how much its orientation changes.
const QUARTER: { cp: number[]; co: number[]; ep: number[]; eo: number[] }[] = [
  { cp: [3, 0, 1, 2, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [4, 1, 2, 0, 7, 5, 6, 3], co: [2, 0, 0, 1, 1, 0, 0, 2],
    ep: [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [1, 5, 2, 3, 0, 4, 6, 7], co: [1, 2, 0, 0, 2, 1, 0, 0],
    ep: [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0] },
  { cp: [0, 1, 2, 3, 5, 6, 7, 4], co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [0, 2, 6, 3, 4, 1, 5, 7], co: [0, 1, 2, 0, 0, 2, 1, 0],
    ep: [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [0, 1, 3, 7, 4, 5, 2, 6], co: [0, 0, 1, 2, 0, 0, 2, 1],
    ep: [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1] },
];

export class Cube {
  cp: number[];
  co: number[];
  ep: number[];
  eo: number[];

  constructor(cp?: number[], co?: number[], ep?: number[], eo?: number[]) {
    this.cp = cp ? cp.slice() : [0, 1, 2, 3, 4, 5, 6, 7];
    this.co = co ? co.slice() : [0, 0, 0, 0, 0, 0, 0, 0];
    this.ep = ep ? ep.slice() : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    this.eo = eo ? eo.slice() : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  }

  clone(): Cube {
    return new Cube(this.cp, this.co, this.ep, this.eo);
  }

  isSolved(): boolean {
    for (let i = 0; i < 8; i++) if (this.cp[i] !== i || this.co[i] !== 0) return false;
    for (let i = 0; i < 12; i++) if (this.ep[i] !== i || this.eo[i] !== 0) return false;
    return true;
  }

  /** Apply one move (face*3 + power). */
  turn(m: number): Cube {
    const face = QUARTER[(m / 3) | 0];
    const times = (m % 3) + 1;
    for (let k = 0; k < times; k++) {
      const ncp = new Array<number>(8);
      const nco = new Array<number>(8);
      for (let to = 0; to < 8; to++) {
        const from = face.cp[to];
        ncp[to] = this.cp[from];
        nco[to] = (this.co[from] + face.co[to]) % 3;
      }
      const nep = new Array<number>(12);
      const neo = new Array<number>(12);
      for (let to = 0; to < 12; to++) {
        const from = face.ep[to];
        nep[to] = this.ep[from];
        neo[to] = (this.eo[from] + face.eo[to]) % 2;
      }
      this.cp = ncp;
      this.co = nco;
      this.ep = nep;
      this.eo = neo;
    }
    return this;
  }

  apply(moves: number[]): Cube {
    for (const m of moves) this.turn(m);
    return this;
  }

  toFacelets(): string {
    const out = new Array<string>(54);
    for (let i = 0; i < 6; i++) out[9 * i + 4] = FACES[i];
    for (let i = 0; i < 8; i++) {
      for (let n = 0; n < 3; n++) out[CORNER_FACELET[i][(n + this.co[i]) % 3]] = CORNER_COLOR[this.cp[i]][n];
    }
    for (let i = 0; i < 12; i++) {
      for (let n = 0; n < 2; n++) out[EDGE_FACELET[i][(n + this.eo[i]) % 2]] = EDGE_COLOR[this.ep[i]][n];
    }
    return out.join('');
  }

  /** Parse a 54-letter facelet string (Kociemba order) into cubies. */
  static fromFacelets(s: string): Cube | null {
    if (s.length !== 54) return null;
    const cp = new Array<number>(8);
    const co = new Array<number>(8);
    for (let i = 0; i < 8; i++) {
      const letters = [s[CORNER_FACELET[i][0]], s[CORNER_FACELET[i][1]], s[CORNER_FACELET[i][2]]];
      const sorted = letters.slice().sort().join('');
      let found = -1;
      for (let c = 0; c < 8; c++) {
        if (CORNER_COLOR[c].split('').sort().join('') === sorted) { found = c; break; }
      }
      if (found < 0) return null;
      cp[i] = found;
      co[i] = (3 - CORNER_COLOR[found].indexOf(letters[0])) % 3;
    }
    const ep = new Array<number>(12);
    const eo = new Array<number>(12);
    for (let i = 0; i < 12; i++) {
      const letters = [s[EDGE_FACELET[i][0]], s[EDGE_FACELET[i][1]]];
      const sorted = letters.slice().sort().join('');
      let found = -1;
      for (let e = 0; e < 12; e++) {
        if (EDGE_COLOR[e].split('').sort().join('') === sorted) { found = e; break; }
      }
      if (found < 0) return null;
      ep[i] = found;
      eo[i] = EDGE_COLOR[found].indexOf(letters[0]);
    }
    return new Cube(cp, co, ep, eo);
  }
}

// ---- coordinates: small integers the search tables index by ----

export function twistOf(co: number[]): number {
  let t = 0;
  for (let i = 6; i >= 0; i--) t = t * 3 + co[i];
  return t;
}

export function coFromTwist(t: number): number[] {
  const co = new Array<number>(8).fill(0);
  let sum = 0;
  for (let i = 0; i < 7; i++) { co[i] = t % 3; t = (t / 3) | 0; sum += co[i]; }
  co[7] = (3 - (sum % 3)) % 3;
  return co;
}

export function flipOf(eo: number[]): number {
  let f = 0;
  for (let i = 10; i >= 0; i--) f = f * 2 + eo[i];
  return f;
}

export function eoFromFlip(f: number): number[] {
  const eo = new Array<number>(12).fill(0);
  let sum = 0;
  for (let i = 0; i < 11; i++) { eo[i] = f % 2; f = (f / 2) | 0; sum += eo[i]; }
  eo[11] = sum % 2;
  return eo;
}

export function binom(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1);
  return r;
}

/** Rank (0..494) of the four middle-slice edges' positions among the 12 slots. */
export function sliceOf(ep: number[]): number {
  const pos: number[] = [];
  for (let i = 0; i < 12; i++) if (ep[i] >= 8) pos.push(i);
  let rank = 0;
  for (let j = 0; j < 4; j++) rank += binom(pos[j], j + 1);
  return 494 - rank;
}

/** Edge permutation with the slice edges at the ranked positions, U/D edges in order elsewhere. */
export function epFromSlice(slice: number): number[] {
  const pos: number[] = [];
  let r = 494 - slice;
  for (let j = 3; j >= 0; j--) {
    let p = 11;
    while (binom(p, j + 1) > r) p--;
    pos[j] = p;
    r -= binom(p, j + 1);
  }
  const ep = new Array<number>(12).fill(-1);
  for (let j = 0; j < 4; j++) ep[pos[j]] = 8 + j;
  let next = 0;
  for (let i = 0; i < 12; i++) if (ep[i] < 0) ep[i] = next++;
  return ep;
}

/** Factorial-rank (0..40319) of a permutation of 0..7. */
export function permRank(p: number[]): number {
  let rank = 0;
  for (let i = 0; i < 7; i++) {
    let smaller = 0;
    for (let j = i + 1; j < 8; j++) if (p[j] < p[i]) smaller++;
    rank = rank * (8 - i) + smaller;
  }
  return rank;
}

/** Inverse of permRank. */
export function permFromRank(rank: number): number[] {
  const avail = [0, 1, 2, 3, 4, 5, 6, 7];
  const p = new Array<number>(8);
  let r = rank;
  for (let i = 7; i >= 0; i--) {
    const f = fact(i);
    const idx = (r / f) | 0;
    p[7 - i] = avail.splice(idx, 1)[0];
    r %= f;
  }
  return p;
}

export function fact(n: number): number {
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
}

/** Rank (0..23) of a permutation of 0..3. */
export function perm4Rank(p: number[]): number {
  let rank = 0;
  for (let i = 0; i < 3; i++) {
    let smaller = 0;
    for (let j = i + 1; j < 4; j++) if (p[j] < p[i]) smaller++;
    rank = rank * (4 - i) + smaller;
  }
  return rank;
}

export function perm4FromRank(rank: number): number[] {
  const avail = [0, 1, 2, 3];
  const p = new Array<number>(4);
  let r = rank;
  for (let i = 3; i >= 0; i--) {
    const f = fact(i);
    const idx = (r / f) | 0;
    p[3 - i] = avail.splice(idx, 1)[0];
    r %= f;
  }
  return p;
}
