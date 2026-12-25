// Offline geography: projection, road graph, routing. Everything works without a network.
const LNG0 = 113.07, LAT0 = 23.0, KX = 111320 * Math.cos(LAT0 * Math.PI / 180), KY = 110700;

// Local plane in metres, y grows downward so it maps straight onto the screen.
export const project = (lng, lat) => [(lng - LNG0) * KX, (LAT0 - lat) * KY];
export const unproject = (x, y) => ({ lng: LNG0 + x / KX, lat: LAT0 - y / KY });

// Google encoded polyline -> flat [x0,y0,x1,y1,…] in metres
export function decode(s, prec = 5) {
  const f = 10 ** prec, out = [];
  let i = 0, lat = 0, lng = 0;
  while (i < s.length) {
    for (let k = 0; k < 2; k++) {
      let sh = 0, r = 0, b;
      do { b = s.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32);
      const d = r & 1 ? ~(r >> 1) : r >> 1;
      if (k) lng += d; else lat += d;
    }
    const p = project(lng / f, lat / f);
    out.push(p[0], p[1]);
  }
  return out;
}

// ---- China's GCJ-02 offset. Amap expects it; GPS and this map use WGS84.
const A = 6378245, EE = 0.00669342162296594323, P = Math.PI;
const sw = (a, b, c, d) => (a * Math.sin(b * P) + c * Math.sin(d * P)) * 2 / 3;
function shift(lng, lat) {
  const x = lng - 105, y = lat - 35, q = Math.sqrt(Math.abs(x));
  let dy = -100 + 2 * x + 3 * y + .2 * y * y + .1 * x * y + .2 * q + sw(20, 6 * x, 20, 2 * x) + sw(20, y, 40, y / 3) + sw(160, y / 12, 320, y / 30);
  let dx = 300 + x + 2 * y + .1 * x * x + .1 * x * y + .1 * q + sw(20, 6 * x, 20, 2 * x) + sw(20, x, 40, x / 3) + sw(150, x / 12, 300, x / 30);
  const r = lat / 180 * P, m = 1 - EE * Math.sin(r) ** 2, s = Math.sqrt(m);
  return [dx * 180 / (A / s * Math.cos(r) * P), dy * 180 / ((A * (1 - EE)) / (m * s) * P)];
}
export const toGcj = (lng, lat) => { const [a, b] = shift(lng, lat); return { lng: lng + a, lat: lat + b }; };
export function fromGcj(lng, lat) {
  let x = lng, y = lat;
  for (let i = 0; i < 6; i++) { const g = toGcj(x, y); x += lng - g.lng; y += lat - g.lat; }
  return { lng: x, lat: y };
}
export function fromBd(lng, lat) {
  const k = P * 3000 / 180, x = lng - .0065, y = lat - .006;
  const z = Math.hypot(x, y) - .00002 * Math.sin(y * k), t = Math.atan2(y, x) - .000003 * Math.cos(x * k);
  return fromGcj(z * Math.cos(t), z * Math.sin(t));
}

export function buildGraph(geo) {
  const nd = decode(geo.nodes), n = nd.length / 2, m = geo.edges.length;
  const head = new Int32Array(n).fill(-1), next = new Int32Array(m * 2), to = new Int32Array(m * 2);
  const E = geo.edges.map(([a, b, c, len, t, mid], i) => {
    const pts = [nd[2 * a], nd[2 * a + 1], ...(mid ? decode(mid) : []), nd[2 * b], nd[2 * b + 1]];
    to[2 * i] = b; next[2 * i] = head[a]; head[a] = 2 * i;
    to[2 * i + 1] = a; next[2 * i + 1] = head[b]; head[b] = 2 * i + 1;
    return { a, b, c, len, t, pts };
  });
  return { n, E, head, next, to };
}

// Nearest point on any road
export function snap(G, x, y) {
  let best = { d: Infinity };
  for (let e = 0; e < G.E.length; e++) {
    const p = G.E[e].pts; let run = 0;
    for (let i = 0; i < p.length - 2; i += 2) {
      const ax = p[i], ay = p[i + 1], vx = p[i + 2] - ax, vy = p[i + 3] - ay, L2 = vx * vx + vy * vy, L = Math.sqrt(L2);
      let u = L2 ? ((x - ax) * vx + (y - ay) * vy) / L2 : 0; u = u < 0 ? 0 : u > 1 ? 1 : u;
      const qx = ax + u * vx, qy = ay + u * vy, d = Math.hypot(x - qx, y - qy);
      if (d < best.d) best = { d, e, i, x: qx, y: qy, at: run + u * L };
      run += L;
    }
    if (best.e === e) best.total = run;
  }
  best.f = best.total ? best.at / best.total : 0;
  return best;
}

// Dijkstra by driving time from one point to every road junction
export function flood(G, s) {
  const T = new Float64Array(G.n).fill(Infinity), D = new Float64Array(G.n), via = new Int32Array(G.n).fill(-1);
  const done = new Uint8Array(G.n), hk = [], hv = [];
  const push = (k, v) => { let i = hk.length; hk.push(k); hv.push(v); while (i) { const p = (i - 1) >> 1; if (hk[p] <= k) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; } hk[i] = k; hv[i] = v; };
  const pop = () => {
    const v = hv[0], k = hk.pop(), w = hv.pop(), n = hk.length;
    if (n) { let i = 0; for (; ;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && hk[c + 1] < hk[c]) c++; if (hk[c] >= k) break; hk[i] = hk[c]; hv[i] = hv[c]; i = c; } hk[i] = k; hv[i] = w; }
    return v;
  };
  const e = G.E[s.e];
  T[e.a] = e.t * s.f; D[e.a] = e.len * s.f; push(T[e.a], e.a);
  if (e.t * (1 - s.f) < T[e.b]) { T[e.b] = e.t * (1 - s.f); D[e.b] = e.len * (1 - s.f); push(T[e.b], e.b); }
  while (hk.length) {
    const u = pop(); if (done[u]) continue; done[u] = 1;
    for (let k = G.head[u]; k >= 0; k = G.next[k]) {
      const w = G.to[k], g = G.E[k >> 1], t = T[u] + g.t;
      if (t < T[w]) { T[w] = t; D[w] = D[u] + g.len; via[w] = k; push(t, w); }
    }
  }
  return { s, T, D, via };
}

const LOCAL = 6; // m/s off the mapped roads
export function reach(G, F, q) {
  const e = G.E[q.e], off = F.s.d + q.d;
  let t = F.T[e.a] + e.t * q.f, d = F.D[e.a] + e.len * q.f, end = e.a;
  const t2 = F.T[e.b] + e.t * (1 - q.f);
  if (t2 < t) { t = t2; d = F.D[e.b] + e.len * (1 - q.f); end = e.b; }
  if (F.s.e === q.e) { const f = Math.abs(F.s.f - q.f); if (e.t * f <= t) { t = e.t * f; d = e.len * f; end = -1; } }
  return { s: t + off / LOCAL, m: d + off, end };
}

// Polyline of the actual road path, for drawing
export function trace(G, F, q) {
  const r = reach(G, F, q), out = [];
  const cut = (e, f0, f1) => { // points of edge e between two fractions, in travel order
    const p = G.E[e].pts, seg = []; let tot = 0; const L = [];
    for (let i = 0; i < p.length - 2; i += 2) { const l = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]); L.push(l); tot += l; }
    const lo = Math.min(f0, f1) * tot, hi = Math.max(f0, f1) * tot; let run = 0;
    const at = s => { let a = 0; for (let i = 0; i < L.length; i++) { if (s <= a + L[i] || i === L.length - 1) { const u = L[i] ? (s - a) / L[i] : 0; return [p[2 * i] + u * (p[2 * i + 2] - p[2 * i]), p[2 * i + 1] + u * (p[2 * i + 3] - p[2 * i + 1])]; } a += L[i]; } };
    seg.push(at(lo)); for (let i = 0; i < L.length; i++) { run += L[i]; if (run > lo && run < hi) seg.push([p[2 * i + 2], p[2 * i + 3]]); } seg.push(at(hi));
    return f1 < f0 ? seg.reverse() : seg;
  };
  if (r.end < 0) out.push(...cut(q.e, F.s.f, q.f));
  else {
    const chain = []; let u = r.end;
    while (F.via[u] >= 0) { const k = F.via[u]; chain.push(k); u = G.to[k ^ 1]; }
    const s = G.E[F.s.e]; out.push(...cut(F.s.e, F.s.f, u === s.a && !(s.a === s.b && F.s.f > .5) ? 0 : 1));
    for (let i = chain.length - 1; i >= 0; i--) { const k = chain[i]; out.push(...cut(k >> 1, k & 1 ? 1 : 0, k & 1 ? 0 : 1)); }
    out.push(...cut(q.e, r.end === G.E[q.e].a ? 0 : 1, q.f));
  }
  return out;
}

export function inside(ring, x, y) {
  let c = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const yi = ring[i + 1], yj = ring[j + 1];
    if ((yi > y) !== (yj > y) && x < (ring[j] - ring[i]) * (y - yi) / (yj - yi) + ring[i]) c = !c;
  }
  return c;
}
