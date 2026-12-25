// The Atlas map: Foshan's towns as glazed tiles, real roads between them. Canvas, no tiles from the internet.
import { decode, project, inside } from './geo.js';
import { GLAZE, MAP, PIN } from './theme.js';
import { ICON } from './icons.js';


const FONT = "'Plex',-apple-system,'SF Arabic','PingFang SC',sans-serif";
const NEAR = .0145; // px per metre where suppliers replace town counts
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

export class AtlasMap {
  constructor(cv, A, geo, on) {
    this.cv = cv; this.c = cv.getContext('2d'); this.A = A; this.on = on;
    this.v = { x: 0, y: 0, s: .007 }; this.inset = { t: 0, r: 0, b: 0, l: 0 }; this.theme = 'night';
    this.pins = []; this.count = new Map(); this.stops = null; this.route = null; this.sel = null; this.you = null; this.filtered = false; this.spots = []; this.mode = 'areas'; this.glyph = {}; this.moved = false; this.lift = false; this.pinged = -9e9; this.keep = []; // keep: where buttons lie over the map, so no word hides behind them · moved: he slid the map himself, so it stops following him
    for (const t of A.towns) { t.path = new Path2D(); for (const r of t.rings) { for (let i = 0; i < r.length; i += 2) i ? t.path.lineTo(r[i], r[i + 1]) : t.path.moveTo(r[0], r[1]); t.path.closePath(); } const b = [Infinity, Infinity, -Infinity, -Infinity]; for (const r of t.rings) for (let i = 0; i < r.length; i += 2) { b[0] = Math.min(b[0], r[i]); b[1] = Math.min(b[1], r[i + 1]); b[2] = Math.max(b[2], r[i]); b[3] = Math.max(b[3], r[i + 1]); } t.box = b; }
    const line = (P, p) => { for (let i = 0; i < p.length; i += 2) i ? P.lineTo(p[i], p[i + 1]) : P.moveTo(p[0], p[1]); };
    this.roads = Array.from({ length: 5 }, () => new Path2D()); for (const e of on.graph.E) line(this.roads[e.c], e.pts);
    this.metro = new Path2D(); for (const m of geo.metro) line(this.metro, decode(m[1], 4));
    this.stations = geo.stations.map(([n, lng, lat]) => [n, ...project(lng, lat)]);
    this.names = geo.roads.map(([n, lng, lat, ang, c]) => ({ n, xy: project(lng, lat), a: ang * Math.PI / 180, c }));
    this.gestures(); this.resize(true);
    new ResizeObserver(() => this.resize()).observe(cv.parentElement);
  }
  resize(first) {
    const b = this.cv.parentElement.getBoundingClientRect(); if (!b.width || !b.height || b.width === this.w && b.height === this.h) return;
    const turned = b.width !== this.w; this.w = b.width; this.h = b.height; this.dpr = Math.min(devicePixelRatio || 1, 2.5);
    this.cv.width = Math.round(this.w * this.dpr); this.cv.height = Math.round(this.h * this.dpr); this.cv.style.width = this.w + 'px'; this.cv.style.height = this.h + 'px';
    this.draw(true); if (!first) this.on.resize?.(turned);
  }
  set(p) { Object.assign(this, p); this.dirty(); }
  show(on) { const was = this.hidden; this.hidden = !on; if (on && was) this.dirty(); } // behind a page nothing is drawn: no work, no battery
  dirty() { if (this.hidden) return; if (!this.raf) this.raf = requestAnimationFrame(() => { this.raf = 0; this.draw(); }); }
  slide() { if (!this.moved) { this.moved = true; this.on.slid?.(); } }
  ping() { if (!matchMedia('(prefers-reduced-motion:reduce)').matches) this.pinged = performance.now(); this.dirty(); } // rings that say: here you are
  shown(o) { const [x, y] = this.toScreen(o.x, o.y), i = this.inset; return x > i.l + 24 && x < this.w - i.r - 24 && y > i.t + 24 && y < this.h - i.b - 24; }
  tiny() { return this.v.s < .0056; } // a small window: the bed alone marks the hotel
  near() { return this.v.s > NEAR || !!this.focus && this.v.s > .0085; } // a chosen town always shows its suppliers
  toScreen(x, y) { return [(x - this.v.x) * this.v.s + this.w / 2, (y - this.v.y) * this.v.s + this.h / 2]; }
  toWorld(px, py) { return [(px - this.w / 2) / this.v.s + this.v.x, (py - this.h / 2) / this.v.s + this.v.y]; }

  // ---- camera
  view(b, pad = 26, max = .085) { // camera that shows box b inside the part of the map nothing covers
    const i = this.inset, w = Math.max(60, this.w - i.l - i.r - 2 * pad), h = Math.max(60, this.h - i.t - i.b - 2 * pad);
    const s = clamp(Math.min(w / Math.max(1, b[2] - b[0]), h / Math.max(1, b[3] - b[1])), .0035, max);
    return { s, x: (b[0] + b[2]) / 2 - (i.l - i.r) / 2 / s, y: (b[1] + b[3]) / 2 - (i.t - i.b) / 2 / s };
  }
  fit(b, o = {}) { this.fly(this.view(b, o.pad, o.max), o.now); }
  home(now) { // frame the labels of every tile that holds something; outer tiles may run off the edge
    let on = this.A.towns.filter(t => t.a && this.count.get(t.a)); if (!on.length) on = this.A.towns.filter(t => t.a); const i = this.inset, tall = (this.w - i.l - i.r) / Math.max(1, this.h - i.t - i.b) < .95, k = on.length > 3 ? (tall ? .85 : .16) : .95, b = [1e9, 1e9, -1e9, -1e9];
    for (const t of on) { const [x, y] = t.xy; b[0] = Math.min(b[0], x + (t.box[0] - x) * k); b[1] = Math.min(b[1], y + (t.box[1] - y) * k); b[2] = Math.max(b[2], x + (t.box[2] - x) * k); b[3] = Math.max(b[3], y + (t.box[3] - y) * k); }
    this.fit(b, { pad: on.length > 3 ? 20 : 10, max: .0142, now });
  }
  fly(to, now) {
    cancelAnimationFrame(this.anim); this.goal = to; const a = { ...this.v }, t0 = performance.now(), D = 380;
    if (now || this.hidden || matchMedia('(prefers-reduced-motion:reduce)').matches || !this.w) { this.v = to; this.flying = false; this.dirty(); return; } this.flying = true;
    const step = t => { const k = Math.min(1, (t - t0) / D), e = 1 - (1 - k) ** 3, s = Math.exp(Math.log(a.s) + (Math.log(to.s) - Math.log(a.s)) * e);
      const f = Math.abs(a.s - to.s) < 1e-6 * to.s ? e : /* a hair apart: the line below would divide by nothing */ (1 / a.s - 1 / s) / (1 / a.s - 1 / to.s); // keep the target steady while zooming
      this.v = { s, x: a.x + (to.x - a.x) * f, y: a.y + (to.y - a.y) * f }; if (k === 1) { this.v = { ...to }; this.flying = false; } this.draw(); if (k < 1) this.anim = requestAnimationFrame(step); };
    this.anim = requestAnimationFrame(step);
  }
  zoomAt(px, py, k) { const [x, y] = this.toWorld(px, py), s = clamp(this.v.s * k, .0035, .35); this.v = { s, x: x - (px - this.w / 2) / s, y: y - (py - this.h / 2) / s }; this.dirty(); }
  zoom(k) { const i = this.inset, px = (this.w + i.l - i.r) / 2, py = (this.h + i.t - i.b) / 2, [x, y] = this.toWorld(px, py), s = clamp(this.v.s * k, .0035, .35); this.fly({ s, x: x - (px - this.w / 2) / s, y: y - (py - this.h / 2) / s }); }

  gestures() {
    const el = this.cv, P = new Map(); let mode = null, start, moved, vel = [0, 0], last, lastTap = 0, tapT, wh;
    const at = e => { const b = el.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    el.addEventListener('pointerdown', e => {
      cancelAnimationFrame(this.anim); this.flying = false; try { el.setPointerCapture(e.pointerId); } catch { /* synthetic */ } P.set(e.pointerId, at(e));
      if (P.size === 1) { mode = 'pan'; start = last = at(e); moved = false; vel = [0, 0]; this.t0 = e.timeStamp; if (this.mode === 'me' && this.you) { const [x, y] = this.toScreen(this.you.x, this.you.y); if (Math.hypot(start[0] - x, start[1] - y) < 28) { mode = 'lift'; this.up = e.pointerType === 'mouse' ? 0 : 36; } } } // the blue dot can be picked up; under a finger it rides a little above it
      if (P.size === 2) { if (this.lift) { this.lift = false; this.on.drag(this.you.x, this.you.y, true); } mode = 'pinch'; moved = true; this.slide(); const [a, b] = [...P.values()]; this.pz = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; }
    });
    el.addEventListener('pointermove', e => {
      if (!P.has(e.pointerId)) return; const p = at(e); P.set(e.pointerId, p);
      if (mode === 'pinch' && P.size >= 2) {
        const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        this.v.x -= (m[0] - this.pz.m[0]) / this.v.s; this.v.y -= (m[1] - this.pz.m[1]) / this.v.s; this.busy = true; this.zoomAt(m[0], m[1], d / this.pz.d); this.pz = { d, m };
      } else if (mode === 'lift') {
        if (!moved && Math.hypot(p[0] - start[0], p[1] - start[1]) < 7) return; moved = this.lift = true; const [x, y] = this.toWorld(p[0], p[1] - this.up); this.you = { ...this.you, x, y, acc: 0 }; this.dirty(); if (e.timeStamp - (this.sent || 0) > 140) { this.sent = e.timeStamp; this.on.drag(x, y); }
      } else if (mode === 'pan') {
        if (!moved && Math.hypot(p[0] - start[0], p[1] - start[1]) < 7) return; moved = true; this.slide(); this.busy = true;
        const dx = p[0] - last[0], dy = p[1] - last[1]; this.v.x -= dx / this.v.s; this.v.y -= dy / this.v.s; vel = [vel[0] * .6 + dx * .4, vel[1] * .6 + dy * .4]; last = p; this.dirty();
      }
    });
    const end = e => {
      if (!P.has(e.pointerId)) return; const p = at(e); P.delete(e.pointerId);
      if (P.size === 1) { mode = 'pan'; last = [...P.values()][0]; return; } if (P.size) return;
      this.busy = false; this.dirty(); if (mode === 'lift') { mode = null; if (moved) { this.lift = false; this.on.drag(this.you.x, this.you.y, true); } return; }
      if (mode === 'pan' && !moved && e.type === 'pointerup') {
        if (e.timeStamp - lastTap < 280) { clearTimeout(tapT); lastTap = 0; const [x, y] = this.toWorld(...p); this.fly({ s: clamp(this.v.s * 2, .0035, .35), x: x - (p[0] - this.w / 2) / (this.v.s * 2), y: y - (p[1] - this.h / 2) / (this.v.s * 2) }); }
        else if (this.hit(p)) { lastTap = 0; this.tap(p); } else { lastTap = e.timeStamp; tapT = setTimeout(() => this.tap(p), 210); }
      } else if (mode === 'pan' && Math.hypot(...vel) > 3) {
        const go = () => { vel = [vel[0] * .93, vel[1] * .93]; this.v.x -= vel[0] / this.v.s; this.v.y -= vel[1] / this.v.s; const on = Math.hypot(...vel) > .4; this.flying = on; this.draw(); if (on) this.anim = requestAnimationFrame(go); }; this.anim = requestAnimationFrame(go);
      }
      mode = null;
    };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    el.addEventListener('wheel', e => { e.preventDefault(); cancelAnimationFrame(this.anim); this.flying = true; this.slide(); clearTimeout(wh); wh = setTimeout(() => { this.flying = false; this.dirty(); }, 140); const p = at(e); this.zoomAt(p[0], p[1], Math.exp(-e.deltaY * (e.ctrlKey ? .012 : .0022))); }, { passive: false });
    el.addEventListener('keydown', e => { const k = { '+': 1.5, '=': 1.5, '-': 1 / 1.5 }[e.key]; if (k) this.zoom(k); const d = { ArrowLeft: [-60, 0], ArrowRight: [60, 0], ArrowUp: [0, -60], ArrowDown: [0, 60] }[e.key]; if (d) { e.preventDefault(); this.fly({ ...this.v, x: this.v.x + d[0] / this.v.s, y: this.v.y + d[1] / this.v.s }); } });
  }
  hit([px, py]) { let best = null; for (const h of this.hits || []) { const d = Math.hypot(h.x - px, h.y - py); if (d < h.r + 14 && (!best || d < best.d)) best = { d, h }; } return best?.h; }
  tap(p) {
    const [x, y] = this.toWorld(...p); if (this.on.aim?.(x, y)) return; const h = this.hit(p); if (h) return h.hotel ? this.on.hotel() : h.spot ? this.on.spots(h.ids) : this.on.pins(h.ids);
    const t = this.A.towns.find(t => t.rings.some(r => inside(r, x, y))); this.on.town(t && t.a ? t : null);
  }

  // ---- drawing
  // Towns and roads are painted once into a larger buffer; moving the map only slides that picture, then it is redrawn sharp at rest.
  ground(T) {
    const { v, w, h, dpr } = this, hw = w / 2 / v.s, hh = h / 2 / v.s, moving = this.busy || this.flying; let B = this.buf;
    const key = this.theme + this.filtered + [...this.count].join() + w + 'x' + h, fits = B && B.key === key && v.x - hw >= B.x - B.hw - .5 && v.x + hw <= B.x + B.hw + .5 && v.y - hh >= B.y - B.hh - .5 && v.y + hh <= B.y + B.hh + .5, r = B ? v.s / B.s : 0;
    if (!(fits && (Math.abs(r - 1) < 1e-6 || moving && r > .5 && r < 2.6))) {
      B ||= this.buf = { cv: document.createElement('canvas') }; const m = 1.5, W = Math.round(w * m), H = Math.round(h * m);
      if (B.W !== W || B.H !== H || B.dpr !== dpr) { B.cv.width = Math.round(W * dpr); B.cv.height = Math.round(H * dpr); B.c = B.cv.getContext('2d'); Object.assign(B, { W, H, dpr }); }
      Object.assign(B, { key, x: v.x, y: v.y, s: v.s, hw: W / 2 / v.s, hh: H / 2 / v.s }); this.paint(B, T);
    }
    const c = this.c, k = v.s / B.s * dpr / B.dpr, one = Math.abs(k - 1) < 1e-6; let x = ((B.x - B.hw - v.x) * v.s + w / 2) * dpr, y = ((B.y - B.hh - v.y) * v.s + h / 2) * dpr; if (one) { x = Math.round(x); y = Math.round(y); }
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = T.out; c.fillRect(0, 0, this.cv.width, this.cv.height); c.drawImage(B.cv, x, y, B.cv.width * k, B.cv.height * k);
  }
  paint(B, T) {
    const { c, dpr, s } = B, u = 1 / s, L = B.x - B.hw, R = B.x + B.hw, U = B.y - B.hh, D = B.y + B.hh, vis = this.A.towns.filter(t => t.box[0] < R && t.box[2] > L && t.box[1] < D && t.box[3] > U);
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = T.out; c.fillRect(0, 0, B.cv.width, B.cv.height); c.setTransform(dpr * s, 0, 0, dpr * s, -L * s * dpr, -U * s * dpr); c.lineJoin = 'round'; c.lineCap = 'round';
    for (const t of vis) {
      const n = this.count.get(t.a) || 0, own = t.a && (n || !this.filtered); c.fillStyle = own && n ? GLAZE[this.theme][this.on.team(t.a)] : T.none; c.fill(t.path);
      if (own && !n) { c.globalAlpha = .35; c.fillStyle = GLAZE[this.theme][this.on.team(t.a)]; c.fill(t.path); c.globalAlpha = 1; }
      if (own) { c.save(); c.clip(t.path); c.strokeStyle = T.rim; c.lineWidth = 9 * u; c.stroke(t.path); c.restore(); }
    }
    c.strokeStyle = T.edge; c.lineWidth = 2.4 * u; for (const t of vis) c.stroke(t.path);
    const need = [0, 0, .011, .02, .034], wide = [2.2, 1.7, 1.3, 1, .8], grow = clamp(s / .02, .55, 2.6);
    for (let k = 4; k >= 0; k--) if (s > need[k]) { c.strokeStyle = T.road[k]; c.lineWidth = wide[k] * grow * u; c.stroke(this.roads[k]); }
    if (s > .016) { c.setLineDash([5 * u, 5 * u]); c.strokeStyle = T.metro; c.lineWidth = 1.4 * u; c.stroke(this.metro); c.setLineDash([]); }
  }
  draw(sync) {
    if (sync) { cancelAnimationFrame(this.raf); this.raf = 0; } if (!this.w) return;
    const { c, dpr, w, h, v } = this, T = MAP[this.theme], s = v.s, u = 1 / s; this.hits = []; this.ground(T);
    c.setTransform(dpr * s, 0, 0, dpr * s, dpr * (w / 2 - v.x * s), dpr * (h / 2 - v.y * s)); c.lineJoin = 'round'; c.lineCap = 'round';
    const L = v.x - w / 2 * u, R = v.x + w / 2 * u, U = v.y - h / 2 * u, B = v.y + h / 2 * u, vis = this.A.towns.filter(t => t.box[0] < R && t.box[2] > L && t.box[1] < B && t.box[3] > U);
    if (this.focus) { c.strokeStyle = T.ink; c.lineWidth = 2 * u; c.stroke(this.focus.path); }
    if (this.sel && this.sel.r * s > 9) { c.beginPath(); c.arc(this.sel.x, this.sel.y, this.sel.r, 0, 7); c.fillStyle = T.soft; c.globalAlpha = .16; c.fill(); c.globalAlpha = 1; c.strokeStyle = T.ink; c.setLineDash([6 * u, 6 * u]); c.lineWidth = 1.6 * u; c.stroke(); c.setLineDash([]); }
    if (this.route) { c.strokeStyle = T.casing; c.lineWidth = 6 * u; c.stroke(this.route); c.globalAlpha = .6; c.strokeStyle = T.route; c.lineWidth = 2.6 * u; c.stroke(this.route); c.globalAlpha = 1; }
    if (this.leg) { c.strokeStyle = T.casing; c.lineWidth = 9.5 * u; c.stroke(this.leg); c.strokeStyle = T.route; c.lineWidth = 5.5 * u; c.stroke(this.leg); }
    c.setTransform(dpr, 0, 0, dpr, 0, 0); this.boxes = [...this.keep];
    this.marks(c, T, s); this.words(c, T, s, vis);
  }
  text(c, T, str, x, y, font, o = {}) {
    c.font = font; const W = c.measureText(str).width, H = o.h || 16, al = o.align || 'center', x0 = al === 'center' ? x - W / 2 : al === 'left' ? x : x - W, b = [x0 - 3, y - H / 2 - 1, x0 + W + 3, y + H / 2 + 1];
    if (o.whole && (b[0] < 4 || b[2] > this.w - 4) || !o.force && (b[2] < 0 || b[0] > this.w || b[3] < 0 || b[1] > this.h || this.boxes.some(q => q[0] < b[2] && q[2] > b[0] && q[1] < b[3] && q[3] > b[1]))) return false;
    this.boxes.push(b); c.textAlign = al; c.textBaseline = 'middle'; c.direction = /[\u0600-\u06ff]/.test(str) ? 'rtl' : 'ltr';
    if (o.halo !== 0) { c.strokeStyle = T.halo; c.lineWidth = o.halo || 3.5; c.lineJoin = 'round'; c.strokeText(str, x, y); } c.fillStyle = o.color || T.ink; c.fillText(str, x, y); return true;
  }
  disc(c, x, y, r, fill, edge, lw = 2) { c.beginPath(); c.arc(x, y, r, 0, 7); if (fill) { c.fillStyle = fill; c.fill(); } if (edge) { c.strokeStyle = edge; c.lineWidth = lw; c.stroke(); } }
  marks(c, T, s) {
    const big = this.near(), G = [], me = this.mode === 'me';
    if (this.stops) { // numbered: the stops of a day, or the nearest around me
      if (me) for (const p of this.pins) { const [x, y] = this.toScreen(p.x, p.y); if (x < -30 || y < -30 || x > this.w + 30 || y > this.h + 30) continue; this.disc(c, x, y, big ? 6 : 3.4, p.seen ? T.none : PIN[this.theme][p.team], T.edgePin, big ? 2 : 1.4); if (big) this.hits.push({ x, y, r: 6, ids: [p.id] }); }
      for (const p of this.stops) { const [x, y] = this.toScreen(p.x, p.y), on = this.sel?.id === p.id, g = G.find(g => Math.hypot(g.x - x, g.y - y) < 24); if (g) { g.n.push(p.n); g.ids.push(p.id); g.done &&= p.done; g.on ||= on; } else G.push({ x, y, n: [p.n], ids: [p.id], done: p.done, on, name: p.name, team: p.team }); }
      for (const g of G.sort((a, b) => a.on - b.on)) {
        const t = me && g.n.length > 1 ? g.n.at(-1) - g.n[0] === g.n.length - 1 ? `${g.n[0]}–${g.n.at(-1)}` : g.n.length > 3 ? `${g.n[0]} +${g.n.length - 1}` : g.n.join('·') : g.n.join('·'), h = g.on ? 34 : 27; c.font = `700 ${g.on ? 18 : 15}px ${FONT}`; const wd = Math.max(h, c.measureText(t).width + (g.on ? 20 : 15)); c.beginPath(); c.roundRect(g.x - wd / 2, g.y - h / 2, wd, h, h / 2); c.fillStyle = me ? PIN[this.theme][g.team] : g.on ? T.ink : T.casing; c.fill(); c.strokeStyle = g.on || me ? T.casing : T.ink; c.lineWidth = g.on ? 3 : 2; c.globalAlpha = g.done && !g.on ? .55 : 1; c.stroke();
        c.fillStyle = me ? this.theme === 'day' ? '#FFF6E2' : '#141110' : g.on ? T.inv : T.ink; c.strokeStyle = c.fillStyle; if (g.done) { c.lineWidth = 2.6; c.beginPath(); c.moveTo(g.x - 5, g.y); c.lineTo(g.x - 1.5, g.y + 4); c.lineTo(g.x + 5.5, g.y - 4); c.stroke(); } else { c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'ltr'; c.fillText(t, g.x, g.y + 1); }
        c.globalAlpha = 1; this.boxes.push([g.x - wd / 2, g.y - h / 2, g.x + wd / 2, g.y + h / 2]); this.hits.push({ x: g.x, y: g.y, r: h / 2, ids: g.ids });
      }
      if (me && this.you) { const [x, y] = this.toScreen(this.you.x, this.you.y); this.boxes.push([x - 19, y - 36, x + 19, y + 19]); }
      if (me) for (const g of G) { const t = g.ids.length > 1 ? `${g.name} +${g.ids.length - 1}` : g.name, half = 15 + (g.ids.length > 1 ? 15 : 0); [[g.x, g.y + 25, 'center'], [g.x, g.y - 25, 'center'], [g.x + half, g.y, 'left'], [g.x - half, g.y, 'right']].some(([x, y, align]) => this.text(c, T, t, x, y, `700 14.5px ${FONT}`, { halo: 4, align, whole: 1 })); }
      const on = G.find(g => g.on), f = `700 15px ${FONT}`; if (on) { // its name goes wherever it hides no other stop
        c.font = `700 18px ${FONT}`; const half = Math.max(34, c.measureText(on.n.join('·')).width + 20) / 2 + 7; [[on.x, on.y + 28, 'center'], [on.x, on.y - 28, 'center'], [on.x + half, on.y, 'left'], [on.x - half, on.y, 'right']].some(([x, y, align]) => this.text(c, T, this.sel.name, x, y, f, { halo: 4, align })) || this.text(c, T, this.sel.name, on.x, on.y - 28, f, { force: true, halo: 4 });
      }
    } else {
      for (const p of this.pins) { // same building, one pin
        const [x, y] = this.toScreen(p.x, p.y); if (x < -30 || y < -30 || x > this.w + 30 || y > this.h + 30) continue;
        const g = G.find(g => Math.hypot(g.x - x, g.y - y) < (big ? 20 : 5)); if (g) { g.p.push(p); if (p.star) g.star = true; if (p.id === this.sel?.id) g.sel = true; } else G.push({ x, y, p: [p], star: p.star, sel: p.id === this.sel?.id });
      }
      for (const g of G) {
        const p = g.p[0], many = g.p.length > 1, seen = g.p.every(q => q.seen);
        if (!big) { if (!g.sel && s > .0112 && !this.sel) this.disc(c, g.x, g.y, g.star ? 3.6 : 2.4, seen ? T.none : g.star ? T.ink : T.soft, T.edgePin, 1.4); continue; }
        const r = many ? 13 : g.star ? 10 : 8; if (g.sel) this.disc(c, g.x, g.y, r + 6, null, T.ink, 3);
        this.disc(c, g.x, g.y, r, seen ? T.none : many || p.g === 'A' || p.g === 'P' ? PIN[this.theme][p.team] : T.hole, p.g === 'A' || p.g === 'P' || many ? T.edgePin : PIN[this.theme][p.team], p.g === 'A' || p.g === 'P' || many ? 2.5 : 3.5);
        if (many) { c.font = `700 14px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = seen ? T.ink : (this.theme === 'day' ? '#FFF6E2' : '#141110'); c.fillText(g.p.length, g.x, g.y + 1); }
        else if (g.star) { c.fillStyle = !seen && (p.g === 'A' || p.g === 'P') ? (this.theme === 'day' ? '#FFF6E2' : '#141110') : PIN[this.theme][p.team]; star(c, g.x, g.y, 5); }
        this.boxes.push([g.x - r, g.y - r, g.x + r, g.y + r]); this.hits.push({ x: g.x, y: g.y, r, ids: g.p.map(q => q.id) });
      }
      if (big) for (const g of G.sort((a, b) => (b.sel - a.sel) || (b.star ? 1 : 0) - (a.star ? 1 : 0))) if (s > .036 || g.sel || (g.star && s > .0185)) { const nm = g.sel && this.sel.name ? this.sel.name : g.p.length > 1 ? this.on.label(g.p) : g.p[0].name; this.text(c, T, nm, g.x, g.y + (g.p.length > 1 ? 24 : 20), `${g.star || g.sel ? 700 : 500} 14px ${FONT}`); }
      if (!big && this.sel) { const [x, y] = this.toScreen(this.sel.x, this.sel.y); this.disc(c, x, y, 9, PIN[this.theme][this.sel.team], T.ink, 3); this.text(c, T, this.sel.name, x, y + 22, `700 15px ${FONT}`, { force: true, halo: 4 }); }
    }
    for (const g of this.gather(this.spots)) { // evening places: a lantern each, neighbours in one
      const p = g.p[0], many = g.p.length > 1, r = 14; this.disc(c, g.x, g.y, r, T.lamp, T.edgePin, 2.5); if (many) { c.font = `700 15px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'ltr'; c.fillStyle = T.onlamp; c.fillText(g.p.length, g.x, g.y + 1); } else this.sign(c, p.i, g.x, g.y, 17, T.onlamp);
      this.boxes.push([g.x - r, g.y - r, g.x + r, g.y + r]); this.hits.push({ x: g.x, y: g.y, r, ids: g.p.map(q => q.id), spot: true });
    }
    if (this.hotel) { const [x, y] = this.toScreen(this.hotel.x, this.hotel.y); this.disc(c, x, y, 14, T.ink, T.edgePin, 2.5); this.sign(c, 'hotel', x, y, 18, T.inv); this.boxes.push([x - 14, y - 14, x + 14, y + 14]); this.hits.push({ x, y, r: 13, hotel: true }); if (!this.tiny()) this.text(c, T, this.hotel.name, x, y - 24, `700 15px ${FONT}`, { force: !this.stops, halo: 4 }); }
    if (this.you) { // where he is: a blue dot, a wide pale ring for how sure the phone is, and rings that spread when it has just been found
      const o = this.you, [x, y] = this.toScreen(o.x, o.y), inn = me && !this.lift && this.hotel && Math.hypot(o.x - this.hotel.x, o.y - this.hotel.y) < 40, r = this.lift ? 16 : me ? 11 : 9, k = (performance.now() - this.pinged) / 1700;
      if (o.acc * s > 20) { c.globalAlpha = .14; this.disc(c, x, y, o.acc * s, T.you); c.globalAlpha = 1; }
      if (k < 1) { for (const d of [0, .3]) { const q = (k - d) / .7; if (q > 0 && q < 1) { c.globalAlpha = (1 - q) * .9; this.disc(c, x, y, 16 + q * 54, null, T.you, 4); } } c.globalAlpha = 1; this.dirty(); }
      if (inn) this.disc(c, x, y, 21, null, T.you, 4.5); else { this.disc(c, x, y, r + 7, null, T.you, 2.5); this.disc(c, x, y, r, T.you, T.edgePin, 2.5); }
      this.boxes.push([x - 12, y - 12, x + 12, y + 12]); if (o.name && !inn && (big || me)) this.text(c, T, o.name, x, y - r - 17, `700 15px ${FONT}`, { halo: 4, force: me });
    }
    for (const g of this.gather(this.spots)) { const t = g.p.length > 1 ? `${g.p[0].name} +${g.p.length - 1}` : g.p[0].name; [[g.x, g.y + 25], [g.x, g.y - 25], [g.x + 20, g.y, 'left'], [g.x - 20, g.y, 'right']].some(([x, y, align]) => this.text(c, T, t, x, y, `700 15px ${FONT}`, { halo: 4, whole: 1, align: align || 'center' })); }
  }
  gather(L) { const G = []; for (const p of L) { const [x, y] = this.toScreen(p.x, p.y), g = G.find(g => Math.hypot(g.x - x, g.y - y) < 26); g ? g.p.push(p) : G.push({ x, y, p: [p] }); } return G; }
  sign(c, i, x, y, w, col) { const g = this.glyph[i] ||= new Path2D((ICON[i] || ICON.pin).replace(/"\/>.*$/, '')); c.save(); c.translate(x - w / 2, y - w / 2); c.scale(w / 24, w / 24); c.strokeStyle = col; c.lineWidth = 2.3; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(g); c.restore(); }
  // On each tile: one word for what you buy there, and under it the minutes from the hotel (or how many suppliers). In a tight place only the word, or only the number
  spread(c, own, s) {
    const key = this.mode + [...this.count].join() + this.filtered + (this.you ? this.you.x : ''), k2 = key + s.toFixed(5); if (this.lay && (this.lay.k2 === k2 || (this.busy || this.flying) && this.lay.key === key)) return this.lay.at;
    const hot = [[this.hotel, this.tiny() ? 17 : 32, this.tiny() ? 17 : 37, 17], [this.you, 13, 13, 13]].filter(h => h[0]).map(([o, w, up, dn]) => [o.x * s - w, o.y * s - up, o.x * s + w, o.y * s + dn]); // the hotel and its name
    const L = own.map(t => {
      const g = this.on.tag(t.a, this.count.get(t.a) || 0), x = t.xy[0] * s, y = t.xy[1] * s; c.font = `700 14.5px ${FONT}`; const w1 = c.measureText(g.w).width; c.font = `700 14px ${FONT}`; const w2 = c.measureText(g.s).width + 19, on = (X, Y) => t.rings.some(r => inside(r, X / s, Y / s)), q = [];
      const forms = [[Math.max(w1, w2) / 2 + 6, 20, 19, 0], [w1 / 2 + 6, 10, 10, 60], [w2 / 2 + 6, 10, 10, 95]];
      for (let i = -5; i < 6; i++) for (let j = -5; j < 6; j++) forms.forEach(([hw, up, dn, fee], k) => { const X = x + i * 9, Y = y + j * 7, b = [X - hw, Y - up, X + hw, Y + dn]; q.push({ dx: i * 9, dy: j * 7, k, w2, b, g, v: fee + Math.hypot(i * 9, j * 7) * 1.2 + (on(X, Y) ? 0 : 230) + (hot.some(h => b[0] < h[2] && b[2] > h[0] && b[1] < h[3] && b[3] > h[1]) ? 260 : 0) }); });
      return { a: t.a, q, at: q.find(c => !c.dx && !c.dy) };
    });
    const crowd = (me, b) => { let h = 0; for (const o of L) if (o !== me) { const c = o.at.b, ox = Math.min(b[2], c[2]) - Math.max(b[0], c[0]), oy = Math.min(b[3], c[3]) - Math.max(b[1], c[1]); if (ox > 0 && oy > 0) h += 60 + ox * oy; } return h; };
    for (let r = 0; r < 14; r++) { let moved = false; for (const me of L) { let best = me.at, v0 = me.at.v + crowd(me, me.at.b); for (const q of me.q) if (q.v < v0) { const v = q.v + crowd(me, q.b); if (v < v0 - .01) { v0 = v; best = q; } } if (best !== me.at) { me.at = best; moved = true; } } if (!moved) break; }
    const at = new Map(L.map(o => [o.a, o.at])); this.lay = { key, k2, at }; return at;
  }
  words(c, T, s, vis) {
    if (this.mode === 'eve') return; const far = !this.near(), calm = this.stops || far && this.sel, own = vis.filter(t => t.a && !calm && this.on.tag(t.a, this.count.get(t.a) || 0)).sort((a, b) => (this.count.get(b.a) || 0) - (this.count.get(a.a) || 0)); let at;
    for (const t of own) {
      const n = this.count.get(t.a) || 0; if (!n && far) continue; const [x, y] = this.toScreen(...t.xy);
      if (!far) { this.text(c, T, this.on.name(t), x, y - 11, `700 ${s > .04 ? 17 : 15}px ${FONT}`, { h: 18 }); continue; }
      const q = (at ||= this.spread(c, own.filter(t => this.count.get(t.a)), s)).get(t.a); if (!q) continue;
      const X = x + q.dx, Y = y + q.dy, o = { h: 18, halo: 3, force: true }; if (q.k < 2) this.text(c, T, q.g.w, X, Y - (q.k ? 0 : 9), `700 14.5px ${FONT}`, o);
      if (q.k !== 1) { const yy = Y + (q.k ? 0 : 9); this.text(c, T, q.g.s, X - q.w2 / 2, yy, `700 14px ${FONT}`, { ...o, align: 'left' }); this.sign(c, q.g.i, X + q.w2 / 2 - 7, yy - .5, 15, T.ink); }
    }
    if (calm) for (const t of vis) if (t.a && (this.count.get(t.a) || s > .012)) { const [x, y] = this.toScreen(...t.xy); this.text(c, T, this.on.name(t), x, y, `500 14px ${FONT}`, { h: 15, color: T.soft, halo: 3 }); }
    if (this.busy || this.flying) return;
    if (s > .03) for (const [n, x, y] of this.stations) { const [a, b] = this.toScreen(x, y); if (a < 0 || b < 0 || a > this.w || b > this.h) continue; c.fillStyle = T.metro; c.fillRect(a - 2.5, b - 2.5, 5, 5); if (s > .055) this.text(c, T, 'Ⓜ ' + n, a, b - 12, `500 13px ${FONT}`, { color: T.soft }); }
    if (s > .018) for (const r of this.names) { if (r.c > (s > .035 ? 2 : 1)) continue; const [x, y] = this.toScreen(...r.xy); if (x < 10 || y < 10 || x > this.w - 10 || y > this.h - 10) continue; if (this.boxes.some(q => q[0] - 26 < x && q[2] + 26 > x && q[1] - 12 < y && q[3] + 12 > y)) continue; this.boxes.push([x - 26, y - 10, x + 26, y + 10]); c.save(); c.translate(x, y); c.rotate(r.a); c.font = `500 13px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeStyle = T.halo; c.lineWidth = 3; c.strokeText(r.n, 0, 0); c.fillStyle = T.soft; c.fillText(r.n, 0, 0); c.restore(); }
  }
}
function star(c, x, y, r) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); }
export const pathOf = pts => { const P = new Path2D(); pts.forEach((p, i) => i ? P.lineTo(p[0], p[1]) : P.moveTo(p[0], p[1])); return P; };
