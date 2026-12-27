// Personal layer: visited, notes, pins, tours. Saved on the phone first, then synced when the page offers a database.
const KEY = 'fa516.v1';
const SETS = ['marks', 'tours', 'own'], blank = () => ({ marks: {}, tours: {}, own: {}, set: {} });
// Only known fields, only sane values: a damaged backup or a stray document must never break the map
const num = (v, a, b) => typeof v === 'number' && v >= a && v <= b;
export function clean(c, v) {
  if (!v || typeof v !== 'object') return null; const o = { t: num(v.t, 0, 4e12) ? v.t : 0 };
  if (c === 'tours') { o.ids = Array.isArray(v.ids) ? [...new Set(v.ids.filter(i => typeof i === 'string'))].slice(0, 40) : null; return o; }
  if (c === 'own') { const s = (x, n) => typeof x === 'string' ? x.slice(0, n) : ''; if (v.x) return { t: o.t, x: 1 }; if (!s(v.n, 80)) return null; return { ...o, n: s(v.n, 80), z: s(v.z, 60), a: s(v.a, 200), q: s(v.q, 600), c: Array.isArray(v.c) ? v.c.filter(i => /^[a-z]{2,10}$/.test(i)).slice(0, 11) : [], f: Array.isArray(v.f) ? v.f.map(i => s(i, 30)).filter(Boolean).slice(0, 3) : [] }; }
  if (v.v === 'done') { o.v = 'done'; if (num(v.d, 1e12, 4e12)) o.d = v.d; } if ([1, 2, 3].includes(v.r)) o.r = v.r; if (v.s) o.s = 1; if (typeof v.n === 'string' && v.n) o.n = v.n.slice(0, 2000); if (typeof v.a === 'string' && v.a) o.a = v.a.slice(0, 200); if (v.k) o.k = 1; if (Array.isArray(v.b)) { const b = v.b.filter(x => x && num(x.p, .01, 1e8)).map(x => ({ p: x.p, q: num(x.q, .01, 1e6) ? x.q : 1 })).slice(0, 12); if (b.length) o.b = b; } if (Array.isArray(v.f)) { const f = v.f.filter(x => typeof x === 'string').map(x => x.slice(0, 30)).slice(0, 3); if (f.length) o.f = f; }
  if (v.p && num(v.p.lng, 73, 136) && num(v.p.lat, 18, 54)) o.p = { lng: v.p.lng, lat: v.p.lat, acc: num(v.p.acc, 0, 1e5) ? v.p.acc : 60, src: String(v.p.src || '').slice(0, 20) };
  return o;
}

// Settings of this phone: a value that makes no sense is dropped, never trusted
const WANT = { from: v => num(v?.t, 0, 4e12), fixed: v => num(v, 0, 4e12), now: v => num(v?.t, 0, 4e12) && typeof v.id === 'string' && ['go', 'here'].includes(v.step), rate: v => num(v, 1, 100), maps: v => ['apple', 'amap'].includes(v), look: v => ['auto', 'night', 'day'].includes(v), hush: v => Array.isArray(v) && v.every(x => typeof x === 'string') };
const tidy = s => Object.fromEntries(Object.entries(s && typeof s === 'object' ? s : {}).filter(([k, v]) => WANT[k]?.(v)));

export class Store {
  constructor() {
    this.s = blank(); this.subs = new Set(); this.sync = 'local';
    try { const j = JSON.parse(localStorage.getItem(KEY) || '{}'); this.s = { ...blank(), set: tidy(j.set) }; for (const c of SETS) for (const id in j[c]) { const v = clean(c, j[c][id]); if (v) this.s[c][id] = v; } } catch { /* first visit or blocked storage */ }
  }
  on(f) { this.subs.add(f); }
  emit(why) { for (const f of this.subs) f(why); }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.s)); this.kept = true; } catch { this.kept = false; } }
  mark(id) { return this.s.marks[id] || {}; }
  setMark(id, patch) {
    const old = this.s.marks[id], m = { ...old, ...patch, t: Date.now() };
    for (const k in m) if (m[k] === null || m[k] === '' || m[k] === undefined) delete m[k];
    this.s.marks[id] = m; this.save(); this.push('marks', id, m); this.emit('mark');
    return () => { const back = { ...(old || {}), t: Date.now() }; this.s.marks[id] = back; this.save(); this.push('marks', id, back); this.emit('mark'); };
  }
  tour(d) { return this.s.tours[d]; }
  setTour(d, v) {
    const old = this.s.tours[d], n = { ...v, t: Date.now() }; this.s.tours[d] = n; this.save(); this.push('tours', d, n); this.emit('tour');
    return () => { const back = old ? { ...old, t: Date.now() } : { ids: null, t: Date.now() }; this.s.tours[d] = back; this.save(); this.push('tours', d, back); this.emit('tour'); };
  }
  setOwn(id, v) { // v null: gone, kept as a stone so another phone does not bring it back
    const old = this.s.own[id], put = n => { this.s.own[id] = n; this.save(); this.push('own', id, n); this.emit('own'); }; put(v ? { ...v, t: Date.now() } : { x: 1, t: Date.now() }); return () => put(old ? { ...old, t: Date.now() } : { x: 1, t: Date.now() });
  }
  get(k, d) { return this.s.set[k] ?? d; }
  set(k, v) { if (v === null) delete this.s.set[k]; else this.s.set[k] = v; this.save(); }

  // ---- optional shared copy (iPhone <-> iPad)
  async connect() {
    if (!globalThis.claude?.use) return;
    let db; try { db = await claude.use('db'); } catch { return; }
    if (!db) return;
    this.db = db; this.q = {}; this.sync = 'wait'; this.emit('sync');
    db.collection('here').onSnapshot(s => { // his place, sent by Claude from the chat, where the phone's GPS can be asked
      const v = s.docs.find(d => d.id === 'me')?.data(); if (v && num(v.lng, 73, 136) && num(v.lat, 18, 54) && num(v.t, 1e12, 4e12)) { this.here = { lng: v.lng, lat: v.lat, acc: num(v.acc, 0, 1e5) ? v.acc : 50, at: v.t }; this.emit('here'); }
    }, () => { });
    for (const c of SETS) {
      db.collection(c).onSnapshot(snap => {
        const seen = new Set(); let hit = false;
        for (const d of snap.docs) {
          const v = clean(c, d.data()), mine = this.s[c][d.id]; seen.add(d.id);
          if (v && (!mine || (v.t || 0) > (mine.t || 0))) { this.s[c][d.id] = v; hit = true; }
          else if (mine && (mine.t || 0) > (v?.t || 0)) this.push(c, d.id, mine);
        }
        if (!snap.metadata.fromCache) {
          for (const id in this.s[c]) if (!seen.has(id)) this.push(c, id, this.s[c][id]); // made offline, never uploaded
          this.sync = 'on';
        }
        if (hit) this.save(); this.emit(hit ? 'remote' : 'sync');
      }, () => { this.sync = 'local'; this.emit('sync'); });
    }
  }
  push(c, id, v) { // one write at a time per document, newest wins
    if (!this.db) return; const k = c + '/' + id, q = this.q;
    if (q[k]) { q[k].next = v; return; }
    q[k] = {};
    this.db.doc(k).set(JSON.parse(JSON.stringify(v))).catch(() => { }).then(() => { const n = q[k].next; delete q[k]; if (n) this.push(c, id, n); });
  }
  backup() { return JSON.stringify({ app: 'foshan-atlas-516', v: 1, at: new Date().toISOString(), marks: this.s.marks, tours: this.s.tours, own: this.s.own }); }
  restore(txt) {
    const j = JSON.parse(txt); if (j?.app !== 'foshan-atlas-516' || !j.marks || typeof j.marks !== 'object') throw Error('format');
    let n = 0;
    for (const c of SETS) for (const [id, v] of Object.entries(j[c] || {})) { const w = clean(c, v); if (w && /^[\w-]{1,80}$/.test(id) && w.t > (this.s[c][id]?.t || 0)) { this.s[c][id] = w; this.push(c, id, w); n++; } }
    this.save(); this.emit('remote'); return n;
  }
}
