// Two-phase search (Kociemba's algorithm), solved from three angles.
//
// Phase 1 reaches the subgroup G1 (corners and edges oriented, the four
// middle-slice edges in the slice); phase 2 solves inside G1. Both phases
// are depth-first searches over the pruning tables. The solver runs the
// same search on the cube as given and on the cube rotated so another axis
// is vertical, and keeps the shortest answer: the two-phase split is
// asymmetric, so another axis often needs fewer moves.
//
// Everything is budgeted by node counts, never by the clock, and every
// list is ordered the same way every run, so two runs answer byte for
// byte the same. A solution is only returned after a replay on the
// original cube proves it solves it.

import { Cube, PHASE2_MOVES, flipOf, perm4Rank, permRank, sliceOf, twistOf } from './cube.ts';
import { ORIENTATIONS, rotateCube, unrotateMoves, type Rotation } from './rotate.ts';
import type { Tables } from './tables.ts';

export interface SolveOptions {
  routesPerDepth: number; // phase-1 routes collected per depth
  extraDepths: number; // depths past the first that yields routes
  maxDepth1: number; // deepest phase 1 ever goes
  phase1Nodes: number; // per orientation, shared across its depths
  phase2Nodes: number; // per phase-1 route
  phase2TotalNodes: number; // per orientation, shared across its routes
  stopAt: number; // stop searching once a solution this short is found
}

export const DEFAULT_OPTIONS: SolveOptions = {
  routesPerDepth: 60,
  extraDepths: 4,
  maxDepth1: 14,
  phase1Nodes: 8_000_000,
  phase2Nodes: 2_000_000,
  phase2TotalNodes: 10_000_000,
  stopAt: 17,
};

const FACE_OF = (m: number): number => (m / 3) | 0;

class Counter {
  nodes = 0;
  limit: number;
  constructor(limit: number) {
    this.limit = limit;
  }
  tick(): boolean {
    this.nodes++;
    return this.nodes <= this.limit;
  }
  get spent(): boolean {
    return this.nodes > this.limit;
  }
}

function phase1Bound(t: Tables, twist: number, flip: number, slice: number): number {
  const a = t.sliceTwistPrun[slice * 2187 + twist];
  const b = t.sliceFlipPrun[slice * 2048 + flip];
  return a > b ? a : b;
}

function phase2Bound(t: Tables, cp: number, ep: number, mp: number): number {
  const a = t.cpermMPrun[cp * 24 + mp];
  const b = t.epermMPrun[ep * 24 + mp];
  return a > b ? a : b;
}

/** Merge consecutive moves on one face (U U -> U2, U U' -> gone). */
export function simplify(moves: number[]): number[] {
  let cur = moves.slice();
  for (;;) {
    const out: number[] = [];
    let changed = false;
    for (const m of cur) {
      const last = out[out.length - 1];
      if (last !== undefined && FACE_OF(last) === FACE_OF(m)) {
        const combined = (((last % 3) + 1) + ((m % 3) + 1)) % 4;
        out.pop();
        if (combined !== 0) out.push(FACE_OF(m) * 3 + combined - 1);
        changed = true;
      } else {
        out.push(m);
      }
    }
    cur = out;
    if (!changed) return cur;
  }
}

export class Solver {
  t: Tables;
  opts: SolveOptions;

  constructor(t: Tables, opts: SolveOptions = DEFAULT_OPTIONS) {
    this.t = t;
    this.opts = opts;
  }

  // ---- phase 1: several routes at several depths ----

  findPhase1(twist: number, flip: number, slice: number): number[][] {
    const t = this.t;
    const opts = this.opts;
    const found: number[][] = [];
    const budget = new Counter(opts.phase1Nodes);
    const path: number[] = [];

    const dfs = (tw: number, fl: number, sl: number, depth: number, limit: number, prevFace: number, want: number): boolean => {
      if (!budget.tick()) return false;
      if (tw === 0 && fl === 0 && sl === 0) {
        found.push(path.slice());
        return found.length < want;
      }
      if (depth === limit) return true;
      if (depth + phase1Bound(t, tw, fl, sl) > limit) return true;
      // Cheapest-first order by the bound the move leaves behind.
      const order: number[] = [];
      for (let m = 0; m < 18; m++) if (FACE_OF(m) !== prevFace) order.push(m);
      for (let i = 0; i < order.length; i++) {
        for (let j = i + 1; j < order.length; j++) {
          const a = order[i];
          const b = order[j];
          const ha = phase1Bound(t, t.twistMove[tw * 18 + a], t.flipMove[fl * 18 + a], t.sliceMove[sl * 18 + a]);
          const hb = phase1Bound(t, t.twistMove[tw * 18 + b], t.flipMove[fl * 18 + b], t.sliceMove[sl * 18 + b]);
          if (hb < ha) { order[i] = b; order[j] = a; }
        }
      }
      for (const m of order) {
        path.push(m);
        const ok = dfs(
          t.twistMove[tw * 18 + m], t.flipMove[fl * 18 + m], t.sliceMove[sl * 18 + m],
          depth + 1, limit, FACE_OF(m), want,
        );
        path.pop();
        if (!ok) return false;
        if (found.length >= want) return true;
      }
      return true;
    };

    const h0 = phase1Bound(t, twist, flip, slice);
    if (h0 === 0) return [[]];
    let firstAt = -1;
    for (let limit = h0; limit <= opts.maxDepth1; limit++) {
      const before = found.length;
      dfs(twist, flip, slice, 0, limit, -1, before + opts.routesPerDepth);
      if (budget.spent) break;
      if (found.length > before) {
        if (firstAt < 0) firstAt = limit;
        if (limit >= firstAt + opts.extraDepths) break;
      }
    }
    return found;
  }

  // ---- phase 2: first solution at the lowest cap that yields one ----
  // `shared` counts every phase-2 node of this orientation, so one hard
  // route cannot eat the whole orientation's budget on its own.

  solvePhase2(cp: number, ep: number, mp: number, maxCap: number, shared: Counter): number[] | null {
    const t = this.t;
    const budget = new Counter(this.opts.phase2Nodes);
    const path: number[] = [];
    let answer: number[] | null = null;

    const dfs = (c: number, e: number, m: number, depth: number, cap: number, prevFace: number): boolean => {
      if (!budget.tick() || !shared.tick()) return false;
      if (c === 0 && e === 0 && m === 0) {
        answer = path.slice();
        return false;
      }
      if (depth === cap) return true;
      if (depth + phase2Bound(t, c, e, m) > cap) return true;
      const order: number[] = [];
      for (let mi = 0; mi < 10; mi++) if (FACE_OF(PHASE2_MOVES[mi]) !== prevFace) order.push(mi);
      for (let i = 0; i < order.length; i++) {
        for (let j = i + 1; j < order.length; j++) {
          const a = order[i];
          const b = order[j];
          const ha = phase2Bound(t, t.cpermMove[c * 10 + a], t.epermMove[e * 10 + a], t.mpermMove[m * 10 + a]);
          const hb = phase2Bound(t, t.cpermMove[c * 10 + b], t.epermMove[e * 10 + b], t.mpermMove[m * 10 + b]);
          if (hb < ha) { order[i] = b; order[j] = a; }
        }
      }
      for (const mi of order) {
        const move = PHASE2_MOVES[mi];
        path.push(move);
        const ok = dfs(
          t.cpermMove[c * 10 + mi], t.epermMove[e * 10 + mi], t.mpermMove[m * 10 + mi],
          depth + 1, cap, FACE_OF(move),
        );
        path.pop();
        if (!ok) return false;
        if (answer) return false;
      }
      return true;
    };

    const h0 = phase2Bound(t, cp, ep, mp);
    if (h0 > maxCap) return null;
    for (let cap = h0; cap <= maxCap; cap++) {
      dfs(cp, ep, mp, 0, cap, -1);
      if (answer) return answer;
      if (budget.spent || shared.spent) return null;
    }
    return null;
  }

  // ---- one orientation: phase 1 routes, phase 2 on the promising ones ----

  solveOriented(cube: Cube, bestLen: number): number[] | null {
    const t = this.t;
    const routes = this.findPhase1(twistOf(cube.co), flipOf(cube.eo), sliceOf(cube.ep));
    const scored = routes.map((route) => {
      const mid = cube.clone().apply(route);
      const cp = permRank(mid.cp);
      const ep = permRank(mid.ep.slice(0, 8));
      const mp = perm4Rank([mid.ep[8] - 8, mid.ep[9] - 8, mid.ep[10] - 8, mid.ep[11] - 8]);
      return { route, cp, ep, mp, h2: phase2Bound(t, cp, ep, mp) };
    }).sort((a, b) => (a.route.length + a.h2) - (b.route.length + b.h2));
    let best: number[] | null = null;
    const sharedPhase2 = new Counter(this.opts.phase2TotalNodes);
    for (const s of scored) {
      const floor = s.route.length + s.h2;
      if (best !== null && floor >= best.length) continue;
      if (floor >= bestLen) continue;
      const cap = best === null ? 18 : best.length - 1 - s.route.length;
      const tail = this.solvePhase2(s.cp, s.ep, s.mp, cap, sharedPhase2);
      if (tail === null) continue;
      const total = simplify(s.route.concat(tail));
      if (best === null || total.length < best.length) best = total;
      if (best.length <= this.opts.stopAt) break;
      if (sharedPhase2.spent) break;
    }
    return best;
  }

  // ---- whole cube: the shortest answer over the three axes ----

  solve(cube: Cube): number[] {
    let best: number[] | null = null;
    for (const rot of ORIENTATIONS) {
      const turned = rotateCube(cube, rot);
      const found = this.solveOriented(turned, best === null ? 99 : best.length);
      if (found !== null) {
        const mapped = simplify(unrotateMoves(found, rot));
        // A mapped answer only counts if it solves the cube as given.
        if (cube.clone().apply(mapped).isSolved()) {
          if (best === null || mapped.length < best.length) best = mapped;
        }
      }
      if (best !== null && best.length <= this.opts.stopAt) break;
    }
    if (best === null) throw new Error('no solution found within budget');
    return best;
  }
}
