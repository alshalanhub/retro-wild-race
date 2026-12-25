// Tour planning on the offline road graph: best order, detour cost, and moves worth suggesting.
import { snap, flood, reach } from './geo.js';
import { place, closedOn } from './data.js';

export class Router {
  constructor(G) { this.G = G; this.snaps = new Map(); this.floods = new Map(); }
  key(p) { return Math.round(p.x) + ',' + Math.round(p.y); }
  snap(p) { const k = this.key(p); let s = this.snaps.get(k); if (!s) this.snaps.set(k, s = snap(this.G, p.x, p.y)); return s; }
  flood(p) { const k = this.key(p); let f = this.floods.get(k); if (!f) { if (this.floods.size > 160) this.floods.clear(); this.floods.set(k, f = flood(this.G, this.snap(p))); } return f; }
  // {s: seconds, m: metres}; far:true when the origin is off this map and only a straight line is honest
  go(a, b) {
    const near = Math.hypot(a.x - b.x, a.y - b.y); if (near < 45) return { m: near, s: 0 }; // the same building: no detour by the road and back
    const sa = this.snap(a);
    if (sa.d > 4000) return { far: true, m: Math.hypot(a.x - b.x, a.y - b.y), s: NaN };
    return reach(this.G, this.flood(a), this.snap(b));
  }
}

// Exact order for up to 12 stops (Held–Karp), start fixed, optional return
export function order(cost, back) { // cost[0] = start row; back[i] = getting home from stop i
  const n = cost.length - 1; if (n < 1) return { path: [], s: 0 };
  const N = 1 << n, dp = Array.from({ length: N }, () => new Float64Array(n).fill(Infinity)), pr = Array.from({ length: N }, () => new Int8Array(n).fill(-1));
  for (let i = 0; i < n; i++) dp[1 << i][i] = cost[0][i + 1];
  for (let m = 1; m < N; m++) for (let i = 0; i < n; i++) {
    const v = dp[m][i]; if (v === Infinity) continue;
    for (let j = 0; j < n; j++) if (!(m & (1 << j))) { const t = v + cost[i + 1][j + 1], k = m | (1 << j); if (t < dp[k][j]) { dp[k][j] = t; pr[k][j] = i; } }
  }
  let best = Infinity, e = 0;
  for (let i = 0; i < n; i++) { const t = dp[N - 1][i] + (back ? back[i] : 0); if (t < best) { best = t; e = i; } }
  const path = []; let m = N - 1;
  while (e >= 0) { path.unshift(e); const q = pr[m][e]; m ^= 1 << e; e = q; }
  return { path, s: best };
}

export function tour(R, start, stops, end = start) { // stops: [{id,x,y}]
  const pts = [start, ...stops];
  const c = pts.map(a => pts.map(b => a === b ? 0 : R.go(a, b).s || 0));
  const o = stops.length > 12 ? greedy(c) : order(c, stops.map(p => R.go(p, end).s || 0));
  const legs = []; let cur = 0, s = 0, m = 0;
  for (const i of [...o.path, -1]) { const g = R.go(pts[cur], i < 0 ? end : pts[i + 1]); legs.push(g); s += g.s || 0; m += g.m; cur = i + 1; }
  return { order: o.path.map(i => stops[i]), legs, s, m };
}
function greedy(c) { const n = c.length - 1, left = new Set(Array.from({ length: n }, (_, i) => i)), path = []; let cur = 0; while (left.size) { let b = -1; for (const i of left) if (b < 0 || c[cur][i + 1] < c[cur][b + 1]) b = i; left.delete(b); path.push(b); cur = b + 1; } return { path }; }

const loop = (R, h, st) => st.length ? tour(R, h, st).s : 0;

// One move at a time: a stop shut on its day, or one that sits far better in another day
export function advise(A, R, days, marks, hush) {
  const at = id => { const p = place(A.byId[id], marks[id]); return p && { id, x: p.x, y: p.y }; };
  const D = days.map(d => ({ ...d, st: d.ids.filter(i => !marks[i]?.v).map(at).filter(Boolean) })), base = D.map(d => loop(R, A.hotel, d.st)), out = [];
  for (let a = 0; a < D.length; a++) for (const s of D[a].st) {
    const o = A.byId[s.id], shut = closedOn(o, D[a].d);
    const save = base[a] - loop(R, A.hotel, D[a].st.filter(q => q !== s));
    let best = null;
    for (let b = 0; b < D.length; b++) {
      if (a === b || !D[b].st.length || D[b].st.length > 9 || closedOn(o, D[b].d)) continue;
      const add = loop(R, A.hotel, [...D[b].st, s]) - base[b], gain = save - add;
      if (!best || gain > best.gain) best = { id: s.id, from: D[a].d, to: D[b].d, gain, shut };
    }
    if (best && (shut || best.gain > 900) && !hush.includes(s.id + D[a].d)) out.push(best);
  }
  return out.sort((x, y) => (y.shut - x.shut) || y.gain - x.gain);
}

// Extra driving if a place joins the day at its best spot
export function detour(A, R, t, p) {
  const pts = [t.start || A.hotel, ...t.order, A.hotel]; let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) best = Math.min(best, R.go(pts[i], p).s + R.go(p, pts[i + 1]).s - (pts[i].x === pts[i + 1].x && pts[i].y === pts[i + 1].y ? 0 : R.go(pts[i], pts[i + 1]).s));
  return Math.max(0, best);
}
// Unvisited picks that could join, cheapest first
export function onTheWay(A, R, t, ids, marks, max = 600, n = 4) {
  const out = [];
  for (const o of A.list) {
    if (!(o.picked || marks[o.id]?.s) || ids.includes(o.id) || marks[o.id]?.v) continue;
    const p = place(o, marks[o.id]); if (!p || p.g === 'D' && max <= 600) continue;
    const s = detour(A, R, t, p); if (s < max) out.push({ o, s });
  }
  return out.sort((a, b) => a.s - b.s).slice(0, n);
}
