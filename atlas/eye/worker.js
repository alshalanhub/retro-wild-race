// Reads the Chinese on a shop sign, on the phone itself: the photo never leaves it.
// Engine: onnxruntime-web 1.17.3 (MIT). Models: PP-OCRv6 small by PaddleOCR (Apache-2.0), as packed by RapidOCR, weights stored as 8-bit. See NOTICE.txt.
importScripts('ort.js');
const STORE = 'fa516-eye-1', here = f => new URL(f, location.href).href; let ready = null, chars = null, find = null, read = null;
const FILES = { 'engine.gz': 2880396, 'find.gz': 1789136, 'read.gz': 4748207, 'chars.gz': 40000 }, ALL = Object.values(FILES).reduce((a, b) => a + b); let got = 0;
async function load(f) { // from the phone when it is there, otherwise once from the site
  const c = await caches.open(STORE).catch(() => null), hit = await c?.match(here(f)); let buf;
  if (hit) { buf = await hit.arrayBuffer(); got += buf.byteLength; }
  else {
    const r = await fetch(here(f)); if (!r.ok) throw Error(f); const parts = [], rd = r.body?.getReader(); if (rd) for (let s; !(s = await rd.read()).done;) { parts.push(s.value); got += s.value.length; postMessage({ part: Math.min(1, got / ALL) }); } else parts.push(await r.arrayBuffer());
    const b = new Blob(parts); buf = await b.arrayBuffer(); await c?.put(here(f), new Response(buf)).catch(() => { });
  }
  return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
const open = () => ready ||= (async () => {
  got = 0; const [e, f, r, c] = await Promise.all(Object.keys(FILES).map(load)); ort.env.wasm.numThreads = 1; ort.env.wasm.simd = true; ort.env.wasm.proxy = false; ort.env.logLevel = 'error';
  const url = URL.createObjectURL(new Blob([e], { type: 'application/wasm' })); ort.env.wasm.wasmPaths = { 'ort-wasm-simd.wasm': url }; const o = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' };
  find = await ort.InferenceSession.create(f, o); read = await ort.InferenceSession.create(r, o); URL.revokeObjectURL(url); chars = ['', ...new TextDecoder().decode(c).replace(/\n$/, '').split('\n'), ' '];
})().catch(e => { ready = null; throw e; });

// ---- pixels: RGBA in, planar BGR floats out, sampled along any two directions
function warp(I, ox, oy, ux, uy, vx, vy, w, h, out, at, W, H) { // (ox,oy) corner, u per output pixel across, v per output pixel down; w,h real size inside a W by H plane
  const { d, w: iw, h: ih } = I, n = W * H; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let sx = ox + ux * (x + .5) + vx * (y + .5) - .5, sy = oy + uy * (x + .5) + vy * (y + .5) - .5; sx = sx < 0 ? 0 : sx > iw - 1.001 ? iw - 1.001 : sx; sy = sy < 0 ? 0 : sy > ih - 1.001 ? ih - 1.001 : sy;
    const x0 = sx | 0, y0 = sy | 0, fx = sx - x0, fy = sy - y0, p = 4 * (y0 * iw + x0), q = p + 4 * iw, a = (1 - fx) * (1 - fy), b = fx * (1 - fy), c = (1 - fx) * fy, e = fx * fy, o = at + y * W + x;
    for (let k = 0; k < 3; k++) out[o + k * n] = (d[p + 2 - k] * a + d[p + 6 - k] * b + d[q + 2 - k] * c + d[q + 6 - k] * e) / 127.5 - 1;
  }
}
function half(I) { const w = I.w >> 1, h = I.h >> 1, d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = 4 * (2 * y * I.w + 2 * x), q = p + 4 * I.w, o = 4 * (y * w + x); for (let k = 0; k < 3; k++) d[o + k] = (I.d[p + k] + I.d[p + 4 + k] + I.d[q + k] + I.d[q + 4 + k] + 2) >> 2; } return { d, w, h }; }

// ---- where the writing is
async function boxes(I, side) {
  const s = Math.min(1, side / Math.max(I.w, I.h)), W = Math.max(32, Math.round(I.w * s / 32) * 32), H = Math.max(32, Math.round(I.h * s / 32) * 32); let J = I; while (J.w > 2 * W) J = half(J);
  const x = new Float32Array(3 * W * H).fill(-1); warp(J, 0, 0, J.w / W, 0, 0, J.h / H, W, H, x, 0, W, H); const p = Object.values(await find.run({ x: new ort.Tensor('float32', x, [1, 3, H, W]) }))[0].data, seen = new Uint8Array(W * H), stack = new Int32Array(W * H), out = [];
  for (let i = 0; i < p.length; i++) {
    if (seen[i] || p[i] < .3) continue; let n = 0, top = 0, sum = 0; const pts = []; stack[top++] = i; seen[i] = 1;
    while (top) { const j = stack[--top], jx = j % W, jy = (j - jx) / W; n++; sum += p[j]; let rim = jx === 0 || jy === 0 || jx === W - 1 || jy === H - 1; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = jx + a, ny = jy + b; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const k = ny * W + nx; if (p[k] < .3) rim = true; else if (!seen[k]) { seen[k] = 1; stack[top++] = k; } } if (rim) pts.push([jx, jy]); }
    if (n < 24 || sum / n < .5) continue; const r = tight(pts); if (!r) continue; const grow = 1.6 * r.w * r.h / (2 * (r.w + r.h)); r.w += 2 * grow; r.h += 2 * grow; const kx = J.w / W * I.w / J.w, ky = J.h / H * I.h / J.h;
    out.push({ cx: (r.cx + .5) * kx, cy: (r.cy + .5) * ky, w: r.w * (kx + ky) / 2, h: r.h * (kx + ky) / 2, a: r.a, p: sum / n });
  } return out;
}
function tight(P) { // the smallest turned rectangle around a patch, leaning less than 45 degrees
  P.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), chain = Q => { const h = []; for (const q of Q) { while (h.length > 1 && cross(h.at(-2), h.at(-1), q) <= 0) h.pop(); h.push(q); } h.pop(); return h; }, H = [...chain(P), ...chain([...P].reverse())]; if (H.length < 3) return null; let best = null;
  for (let i = 0; i < H.length; i++) { const [ax, ay] = H[i], [bx, by] = H[(i + 1) % H.length]; let a = Math.atan2(by - ay, bx - ax); a -= Math.round(a / (Math.PI / 2)) * Math.PI / 2; const c = Math.cos(a), s = Math.sin(a); let l = 1e9, r = -1e9, t = 1e9, b = -1e9; for (const [x, y] of H) { const u = x * c + y * s, v = -x * s + y * c; if (u < l) l = u; if (u > r) r = u; if (v < t) t = v; if (v > b) b = v; } const w = r - l + 1, h = b - t + 1; if (!best || w * h < best.w * best.h) { const u = (l + r) / 2, v = (t + b) / 2; best = { w, h, a, cx: u * c - v * s, cy: u * s + v * c }; } } return best;
}

// ---- what it says
async function line(I, b, stacked) { // stacked: characters under each other, laid side by side before reading
  const c = Math.cos(b.a), s = Math.sin(b.a), H = 48; let W, x;
  if (!stacked) { const k = b.h / H; W = Math.min(1600, Math.max(48, Math.round(b.w / k))); const P = Math.ceil(W / 16) * 16; x = new Float32Array(3 * H * P).fill(-1); warp(I, b.cx - b.w / 2 * c + b.h / 2 * s, b.cy - b.w / 2 * s - b.h / 2 * c, c * b.w / W, s * b.w / W, -s * k, c * k, W, H, x, 0, P, H); W = P; }
  else { const n = Math.max(2, Math.min(14, Math.round(b.h / b.w))), part = b.h / n, P = n * H, k = Math.max(b.w, part) / H; x = new Float32Array(3 * H * P).fill(-1); for (let i = 0; i < n; i++) { const v = -b.h / 2 + (i + .5) * part; warp(I, b.cx - v * s - k * 24 * c + k * 24 * s, b.cy + v * c - k * 24 * s - k * 24 * c, c * k, s * k, -s * k, c * k, H, H, x, i * H, P, H); } W = P; }
  const o = Object.values(await read.run({ x: new ort.Tensor('float32', x, [1, 3, H, W]) }))[0], [, T, C] = o.dims, d = o.data; let t = '', sum = 0, n = 0, last = 0;
  for (let i = 0; i < T; i++) { let m = 0, v = -1; for (let k = i * C, j = 0; j < C; j++, k++) if (d[k] > v) { v = d[k]; m = j; } if (m && m !== last) { t += chars[m] ?? ''; sum += v; n++; } last = m; }
  return { t: t.trim(), p: n ? sum / n : 0 };
}
async function sign(I) {
  const t0 = performance.now(), B = (await boxes(I, 960)).filter(b => Math.min(b.w, b.h) > 9).sort((a, b) => Math.min(b.w, b.h) * Math.sqrt(b.w * b.h) - Math.min(a.w, a.h) * Math.sqrt(a.w * a.h)).slice(0, 14), t1 = performance.now(), out = [];
  for (const b of B) {
    let r; if (b.h > 1.5 * b.w) { const a = await line(I, b, true), z = await line(I, { ...b, w: b.h, h: b.w, a: b.a + Math.PI / 2 }); r = a.p * Math.min(a.t.length, 6) >= z.p * Math.min(z.t.length, 6) ? a : z; } else r = await line(I, b);
    if (r.t && r.p > .5) { out.push({ ...r, x: b.cx / I.w, y: b.cy / I.h, s: Math.min(b.w, b.h) / I.h, w: b.w / I.w, h: b.h / I.h }); postMessage({ line: out.at(-1) }); }
  } return { lines: out, ms: [Math.round(t1 - t0), Math.round(performance.now() - t1)], boxes: B.length };
}
const keep = async () => { const c = await caches.open(STORE); for (const f of Object.keys(FILES)) if (!await c.match(here(f))) { const r = await fetch(here(f)); if (r.ok) await c.put(here(f), r); } }; // brings the files to the phone without waking the engine
onmessage = async e => { try { if (e.data.keep) return await keep().catch(() => { }); await open(); if (e.data.d) postMessage({ done: await sign({ d: new Uint8ClampedArray(e.data.d), w: e.data.w, h: e.data.h }) }); else postMessage({ open: true }); } catch (x) { postMessage({ fail: String(x?.message || x) }); } };
