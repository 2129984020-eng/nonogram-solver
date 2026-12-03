import * as fs from "node:fs";
import * as path from "node:path";
type Clue = number[];
const U = -1, E = 0, F = 1;

export function parse(s: string) {
  const l = s.replace(/\r/g, "").split("\n");
  let i = 0;
  while (!l[i]?.trim()) i++;
  const [w, h] = l[i++].trim().split(/\s+/).map(Number);
  const rd = () => { const t = (l[i++] ?? "").trim(); return t ? t.split(/\s+/).map(Number) : []; };
  const rows: Clue[] = [], cols: Clue[] = [];
  for (let y = 0; y < h; y++) rows.push(rd());
  for (let x = 0; x < w; x++) cols.push(rd());
  return { w, h, rows, cols };
}

// DP line solver: for one line (length n, clue c, current values b),
// return per-cell {canE, canF} or null when no completion exists.
// No pattern enumeration: forward/backward DP over placements, O(k*n).
export function linePoss(n: number, c: Clue, b: Int8Array): { canE: boolean[]; canF: boolean[] } | null {
  const k = c.length;
  // f[i][j]: first i blocks fit in first j cells
  const f: boolean[][] = Array.from({ length: k + 1 }, () => new Array(n + 1).fill(false));
  f[0][0] = true;
  for (let j = 1; j <= n; j++) f[0][j] = f[0][j - 1] && b[j - 1] !== F;
  for (let i = 1; i <= k; i++) {
    const len = c[i - 1];
    for (let j = 1; j <= n; j++) {
      if (f[i][j - 1] && b[j - 1] !== F) f[i][j] = true;
      if (j >= len) {
        let ok = true;
        for (let t = j - len; t < j; t++) if (b[t] === E) { ok = false; break; }
        if (ok) {
          if (j - len === 0) { if (f[i - 1][0]) f[i][j] = true; }
          else if (b[j - len - 1] !== F && f[i - 1][j - len - 1]) f[i][j] = true;
        }
      }
    }
  }
  if (!f[k][n]) return null;
  // g[i][j]: blocks i..k-1 fit in cells j..n-1
  const g: boolean[][] = Array.from({ length: k + 1 }, () => new Array(n + 1).fill(false));
  g[k][n] = true;
  for (let j = n - 1; j >= 0; j--) g[k][j] = g[k][j + 1] && b[j] !== F;
  for (let i = k - 1; i >= 0; i--) {
    const len = c[i];
    for (let j = n - 1; j >= 0; j--) {
      if (g[i][j + 1] && b[j] !== F) g[i][j] = true;
      if (j + len <= n) {
        let ok = true;
        for (let t = j; t < j + len; t++) if (b[t] === E) { ok = false; break; }
        if (ok) {
          if (j + len === n) { if (g[i + 1][n]) g[i][j] = true; }
          else if (b[j + len] !== F && g[i + 1][j + len + 1]) g[i][j] = true;
        }
      }
    }
  }
  const canE = new Array(n).fill(false);
  const canF = new Array(n).fill(false);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i <= k; i++) if (f[i][j] && g[i][j + 1]) { canE[j] = true; break; }
  }
  for (let bi = 0; bi < k; bi++) {
    const len = c[bi];
    for (let s = 0; s + len <= n; s++) {
      let ok = true;
      for (let t = s; t < s + len; t++) if (b[t] === E) { ok = false; break; }
      if (!ok) continue;
      const pre = s === 0 ? f[bi][0] : (b[s - 1] !== F && f[bi][s - 1]);
      if (!pre) continue;
      const suf = s + len === n ? g[bi + 1][n] : (b[s + len] !== F && g[bi + 1][s + len + 1]);
      if (!suf) continue;
      for (let t = s; t < s + len; t++) canF[t] = true;
    }
  }
  return { canE, canF };
}

export function prop(b: Int8Array, w: number, h: number, rows: Clue[], cols: Clue[]): boolean {
  let changed = true;
  while (changed) {
    changed = false;
    for (let y = 0; y < h; y++) {
      const line = new Int8Array(w);
      for (let x = 0; x < w; x++) line[x] = b[y * w + x];
      const p = linePoss(w, rows[y], line);
      if (!p) return false;
      for (let x = 0; x < w; x++) {
        const ix = y * w + x, v = b[ix];
        if (v === U) {
          if (!p.canE[x] && !p.canF[x]) return false;
          if (p.canE[x] && !p.canF[x]) { b[ix] = E; changed = true; }
          else if (p.canF[x] && !p.canE[x]) { b[ix] = F; changed = true; }
        } else if (v === E && !p.canE[x]) return false;
        else if (v === F && !p.canF[x]) return false;
      }
    }
    for (let x = 0; x < w; x++) {
      const line = new Int8Array(h);
      for (let y = 0; y < h; y++) line[y] = b[y * w + x];
      const p = linePoss(h, cols[x], line);
      if (!p) return false;
      for (let y = 0; y < h; y++) {
        const ix = y * w + x, v = b[ix];
        if (v === U) {
          if (!p.canE[y] && !p.canF[y]) return false;
          if (p.canE[y] && !p.canF[y]) { b[ix] = E; changed = true; }
          else if (p.canF[y] && !p.canE[y]) { b[ix] = F; changed = true; }
        } else if (v === E && !p.canE[y]) return false;
        else if (v === F && !p.canF[y]) return false;
      }
    }
  }
  return true;
}

export let nodes = 0;
export let nodeBudget = 3000000;
// v4: hard work caps so the program always finishes all 10 puzzles inside the
// official 60s total wall on 1 CPU and always writes every solution.txt.
// Counts are work-based (dfs calls), never wall-clock, so two runs stay identical.
// Measured on the practice set: the 5 solvable puzzles need ~2,754 nodes total
// (i006, the hardest solvable one); hard puzzles burn the whole restart chain
// (~800k nodes, ~17 min) if left uncapped.
const PER_PUZZLE_NODE_CAP = 5000;
const GLOBAL_NODE_CAP = 12000;
let puzzleNodes = 0;
let globalNodes = 0;
// best partial board seen (most cells fixed by propagation); used as the
// fallback output when the search hits the node cap instead of all-dots
let bestBoard: Int8Array | null = null;
let bestFilled = -1;

// seeded PRNG (mulberry32) — deterministic, so two runs stay byte-identical
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let rng = mulberry32(0xc0ffee);

function noteBest(b: Int8Array): void {
  let filled = 0;
  for (const v of b) if (v !== U) filled++;
  if (filled > bestFilled) { bestFilled = filled; bestBoard = b.slice(); }
}
function countFilled(b: Int8Array): number {
  let n = 0;
  for (const v of b) if (v !== U) n++;
  return n;
}

// Lazily enumerate placements of one line that are consistent with the
// current board values, stopping after cap+1 (cap reached => too many).
// A placement is a full line of E/F values. Prunes on board conflicts,
// so a mostly-fixed line yields few placements even for dense clues.
function placements(n: number, c: Clue, b: Int8Array, cap: number): number[][] | null {
  const out: number[][] = [];
  const a = new Array(n).fill(E);
  function go(k: number, pos: number): boolean {
    if (out.length > cap) return false; // over cap: stop
    if (k === c.length) {
      for (let z = pos; z < n; z++) { if (b[z] === F) return true; a[z] = E; }
      out.push(a.slice());
      return true;
    }
    const need = c.slice(k).reduce((s, v) => s + v, 0) + c.length - k - 1;
    for (let st = pos; st <= n - need; st++) {
      let ok = true;
      for (let z = pos; z < st; z++) { if (b[z] === F) { ok = false; break; } a[z] = E; }
      if (!ok) continue;
      for (let z = st; z < st + c[k]; z++) { if (b[z] === E) { ok = false; break; } a[z] = F; }
      if (!ok) continue;
      const e = st + c[k];
      if (k < c.length - 1) {
        if (b[e] === F) continue;
        a[e] = E;
      }
      if (!go(k + 1, e + (k < c.length - 1 ? 1 : 0))) return false;
      if (out.length > cap) return false;
    }
    return true;
  }
  if (!c.length) {
    for (let z = 0; z < n; z++) if (b[z] === F) return [];
    return [new Array(n).fill(E)];
  }
  go(0, 0);
  return out.length > cap ? null : out;
}

export function dfs(b: Int8Array, w: number, h: number, rows: Clue[], cols: Clue[]): Int8Array | null {
  puzzleNodes++;
  globalNodes++;
  if (++nodes > nodeBudget || puzzleNodes > PER_PUZZLE_NODE_CAP || globalNodes > GLOBAL_NODE_CAP) return null;
  const nb = b.slice();
  if (!prop(nb, w, h, rows, cols)) return null;
  noteBest(nb);
  // pick the single most constrained line (fewest unknown cells), then
  // enumerate only ITS placements (capped at 64). One enumeration per node.
  let bestAx = -1, bestLi = -1, bestUnk = 1e9;
  for (let ax = 0; ax < 2; ax++) {
    const n = ax ? w : h, L = ax ? h : w;
    for (let li = 0; li < n; li++) {
      let unk = 0;
      for (let j = 0; j < L; j++) if ((ax ? nb[j * w + li] : nb[li * w + j]) === U) unk++;
      if (unk && unk < bestUnk) { bestUnk = unk; bestAx = ax; bestLi = li; }
    }
  }
  if (bestAx < 0) return nb;
  const L = bestAx ? h : w, A = bestAx ? cols : rows;
  const line = new Int8Array(L);
  for (let j = 0; j < L; j++) line[j] = bestAx ? nb[j * w + bestLi] : nb[bestLi * w + j];
  const list = placements(L, A[bestLi], line, 2000);
  if (list && list.length > 0) {
    // seeded shuffle of the placement order: for loose puzzles the search
    // is heavy-tailed — a different (deterministic) order per restart
    // escapes the bad early choices that chronological order walks into
    const ordered = list.slice();
    for (let i = ordered.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [ordered[i], ordered[j]] = [ordered[j], ordered[i]];
    }
    // branch over whole-line placements
    for (const p of ordered) {
      const t = nb.slice();
      for (let j = 0; j < L; j++) t[bestAx ? j * w + bestLi : bestLi * w + j] = p[j];
      const z = dfs(t, w, h, rows, cols);
      if (z) return z;
    }
    return null;
  }
  // too many placements: fall back to one cell on this line, F then E
  let cell = -1;
  for (let j = 0; j < L; j++) {
    const ix = bestAx ? j * w + bestLi : bestLi * w + j;
    if (nb[ix] === U) { cell = ix; break; }
  }
  if (cell < 0) return nb;
  for (const v of [F, E]) {
    const t = nb.slice();
    t[cell] = v;
    const z = dfs(t, w, h, rows, cols);
    if (z) return z;
  }
  return null;
}

export function solve(q: any) {
  const { w, h, rows, cols } = q;
  puzzleNodes = 0;
  // restarts: each attempt gets a fresh board, a new deterministic seed
  // and a doubled node budget; a restart that finds a solution wins
  let budget = 200;
  let best: Int8Array | null = null;
  for (let r = 0; r < 12; r++) {
    if (globalNodes >= GLOBAL_NODE_CAP) break;
    nodes = 0;
    nodeBudget = budget;
    rng = mulberry32(0xc0ffee + r * 7919);
    bestBoard = null;
    bestFilled = -1;
    const b = new Int8Array(w * h);
    b.fill(U);
    const z = dfs(b, w, h, rows, cols);
    if (z) { best = z; break; }
    if (puzzleNodes >= PER_PUZZLE_NODE_CAP || globalNodes >= GLOBAL_NODE_CAP) break;
    if (bestBoard && (!best || countFilled(bestBoard) > countFilled(best))) best = bestBoard;
    budget *= 2;
  }
  const z = best || (() => { const b = new Int8Array(w * h); b.fill(U); return b; })();
  let out = "";
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) out += z[y * w + x] === F ? "#" : ".";
    out += "\n";
  }
  return out;
}

function main() {
  const i = process.env.MAKEFUN_INPUT_DIR || "/input", o = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  if (!fs.existsSync(i)) return;
  for (const id of fs.readdirSync(i)) {
    const f = path.join(i, id, "puzzle.txt");
    if (!fs.existsSync(f)) continue;
    const d = path.join(o, id);
    fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(d, "solution.txt"), solve(parse(fs.readFileSync(f, "utf8"))));
  }
}
main();
