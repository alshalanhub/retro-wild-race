// Shared state, words, links, lists and days. No DOM in here.
import { project, toGcj, fromGcj, fromBd, trace } from './geo.js';
import { CAT, place, townAt, openState, closedOn, dayName, china, readCard, twins } from './data.js';
import { tour as plan, advise, onTheWay, detour } from './plan.js';
import { Store } from './store.js';
import { GLAZE } from './theme.js';
import { pathOf } from './map.js';

export const store = new Store();
export const S = { A: null, G: null, R: null, C: null, map: null, origin: null, look: 'night', now: new Date(), metro: [], gps: 'no', framed: false, code: '' }; // code: only in the hosted copy, once opened · gps: yes, no, or try (inside another page, which may or may not lend it)
// near: suppliers or the evening, on the map around me · tab: which of the five · page and arg: what is open over it · cat: a kind chosen inside an area · at: the area in front · skip: evening ideas passed over
export const ui = { tab: 'home', page: '', arg: '', id: null, cat: null, day: null, eve: 'all', at: null, skip: 0, near: 'sup', draft: null, aim: null, q: '', mode: 'open', over: null, pad: null };

// ---- words
export const esc = v => String(v ?? '').replace(/\u0644\u0627\u064B/g, '\u0644\u0627').replace(/\u0627\u064B/g, '\u064B\u0627').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'); // tanween before the alef: WebKit lifts a word that ends in the mark
export const zh = t => `<bdi lang="zh-CN" dir="ltr">${esc(t)}</bdi>`, ltr = t => `<bdi dir="ltr">${esc(t)}</bdi>`;
export const rich = s => esc(s).replace(/([\u4e00-\u9fff][\u4e00-\u9fff\dA-Za-z·（）()\-]*)/g, '<bdi lang="zh-CN" dir="ltr">$1</bdi>'); // Arabic sentence carrying Chinese runs
export const stop = t => /[.؟!。]$/.test(t.trim()) ? t.trim() : t.trim() + '.';
export const mins = s => { const m = Math.max(1, Math.round(s / 60)); return m < 60 ? `${m} د` : `${Math.floor(m / 60)} س${m % 60 ? ` ${m % 60} د` : ''}`; };
export const kms = m => m < 950 ? `${Math.max(50, Math.round(m / 50) * 50)} م` : `${m < 9950 ? (m / 1000).toFixed(1) : Math.round(m / 1000)} كم`;
const plural = (n, one, two, few, many) => n === 1 ? one : n === 2 ? two : n > 2 && n < 11 ? `${n} ${few}` : `${n} ${many}`;
export const suppliers = n => plural(n, 'مورد واحد', 'موردان', 'موردين', 'موردًا'), stops = n => plural(n, 'وقفة واحدة', 'وقفتان', 'وقفات', 'وقفة'), stations = n => plural(n, 'محطة واحدة', 'محطتان', 'محطات', 'محطة');
export const cats = o => o.cats.map(c => CAT[c]).join('، ');
export const GRADE = { P: ['ثبّتها أنت', 'من زيارتك أو من موقع أرسله المورد.'], A: ['المكان نفسه', 'المبنى أو المجمع على الخريطة.'], B: ['على الشارع', 'الشارع صحيح، ومكان الرقم عليه تقريبي.'], C: ['وسط الحي', 'الحي أو القرية، وليس باب المورد.'], D: ['وسط البلدة', 'نعرف البلدة فقط، والوقت محسوب إلى وسطها.'], U: ['بلا موقع', 'لا بلدة ولا عنوان في السجل.'] };
export const RATE = { 3: ['أعجبنا', 'good'], 2: ['عادي', 'mid'], 1: ['لا يناسب', 'bad'] };

// ---- Foshan by what you buy there. First the job of the area, then how its name sounds, one icon, one word for the map
export const AREA = {}; // area: [job, sound, icon, map word, advice]. Comes from plus.json, because some areas are known by their only supplier
export const setAreas = x => Object.assign(AREA, x);
export const slug = a => a.replace('/', '-'), unslug = s => Object.keys(AREA).find(a => slug(a) === s);
export const areaName = a => AREA[a]?.[0] || S.A.byArea[a]?.n || a, areaIcon = a => AREA[a]?.[2] || 'pin';
export const solo = a => /^[A-Z]/.test(AREA[a]?.[0]); // an area named after its only supplier: beside a supplier's name its own sound says more
export const where = o => o.area ? solo(o.area) ? AREA[o.area][1] : areaName(o.area) : o.town ? o.town.n : 'منطقته غير معروفة';
export const sound = a => `${AREA[a]?.[1] || ''} ${S.A.byArea[a]?.zh ? zh(S.A.byArea[a].zh) : ''}`.trim();
const heart = a => S.A.anchor[a] || S.A.byArea[a].xy; // where the area is measured to
const SIDE = ['شرق', 'شمال شرق', 'شمال', 'شمال غرب', 'غرب', 'جنوب غرب', 'جنوب', 'جنوب شرق'];
export const side = a => { const [x, y] = heart(a), H = S.A.hotel; return SIDE[(Math.round(Math.atan2(H.y - y, x - H.x) / (Math.PI / 4)) + 8) % 8]; };
export const areaGo = a => once('area ' + a, () => { const [x, y] = heart(a); return S.R.go(S.A.hotel, { x, y }); });
export const areas = () => once('areas', () => S.A.towns.filter(t => t.a && S.A.list.some(o => o.area === t.a)).map(t => t.a).sort((a, b) => areaGo(a).s - areaGo(b).s));
export const inArea = a => S.A.list.filter(o => o.area === a);
export const tally = L => { const m = new Map(); for (const o of L) for (const c of o.cats) m.set(c, (m.get(c) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); };

// ---- suppliers
export const mark = o => store.mark(o.id), at = o => place(o, mark(o)), seen = o => mark(o).v === 'done', starred = o => o.picked || !!mark(o).s;
export const teamOf = a => S.A.list.find(o => o.area === a && o.team !== 'unknown')?.team || 'unknown';
export const glaze = team => GLAZE[S.look][team] || GLAZE[S.look].unknown;
export const byId = id => id === 'hotel' ? hotel() : id?.startsWith('E-') ? spot(id) : id?.startsWith('H-') ? meal(id) : S.A.byId[id];
export const hotel = () => { const h = S.A.hotel, [zhName, ...rest] = h.addr.split(' '); return { id: 'hotel', name: 'الفندق', zh: zhName, addr: rest.join(' ') || h.addr, addrZh: true, state: 'ok', phones: [], cats: [], kw: h.addr, team: 'unknown', x: h.x, y: h.y, p: { g: 'A', lng: h.lng, lat: h.lat, x: h.x, y: h.y } }; };
// Can he simply go? 0 yes · 1 ask them first · 2 no address yet · 3 been there
export const READY = [['جاهز للزيارة', 'ok'], ['أكّد قبل ما تروح', 'ask'], ['اطلب العنوان أولًا', 'chat'], ['زرتهم', 'check']];
export const ready = o => { const m = mark(o); return seen(o) ? 3 : o.state === 'none' && !m.p ? 2 : o.state === 'ok' || m.p ? 0 : 1; };
export const sorted = L => [...L].sort((a, b) => (a.p ? a.p.g === 'D' ? 1 : 0 : 2) - (b.p ? b.p.g === 'D' ? 1 : 0 : 2) || cost(a.go) - cost(b.go) || b.picked - a.picked);
export const ofKind = c => S.A.list.filter(o => o.cats.includes(c)), settled = c => ofKind(c).some(o => mark(o).r === 3);

// ---- where everything is measured from
const go = p => p ? S.R.go(S.origin, p) : null;
const KEEP = ['addr', 'addrZh', 'kw', 'state', 'given', 'warn', 'brief', 'town', 'area', 'team', 'grade', 'loc', 'x', 'y', 'phones'];
function adopt() { // what was added on the phone: new suppliers, and addresses a supplier sent
  const A = S.A, mine = Object.entries(store.s.own).filter(([, v]) => v.n && !v.x);
  if (mine.length || A.list.some(o => o.mine)) { for (const o of A.list) if (o.mine) delete A.byId[o.id]; A.list = A.list.filter(o => !o.mine); for (const [id, v] of mine) if (!A.byId[id]) A.list.push(A.byId[id] = A.own(id, v, store.mark(id).p)); }
  for (const o of all()) { const m = store.mark(o.id); if (o.was) { Object.assign(o, o.was); o.was = null; } if (!m.a && !m.f) continue; o.was = Object.fromEntries(KEEP.map(k => [k, o[k]])); if (m.f) o.phones = [...new Set([...m.f, ...o.phones])]; if (m.a) A.readdress(o, m.a); }
}
export const all = () => [...S.A.list, ...S.A.parts]; // suppliers, and the second places on their cards
export function measure() { adopt(); for (const o of all()) { o.p = at(o); o.go = go(o.p); } memo.clear(); }
export const cost = g => g ? (g.far ? g.m : g.s) : Infinity;
export const hotelOrigin = () => ({ kind: 'hotel', name: 'الفندق', x: S.A.hotel.x, y: S.A.hotel.y });
export const supOrigin = o => { const p = o.p || at(o); return { kind: 'sup', id: o.id, name: o.name, x: p.x, y: p.y }; };
export const mapOrigin = (lng, lat, name) => { const [x, y] = project(lng, lat); return { kind: 'map', name: name || townAt(S.A, x, y)?.n || 'نقطة على الخريطة', lng, lat, x, y }; };
export const gpsOrigin = f => { const [x, y] = project(f.lng, f.lat); return { kind: 'gps', name: 'موقعك', lng: f.lng, lat: f.lat, acc: f.acc || 0, at: f.at || Date.now(), how: f.how, x, y }; }; // how: photo or chat when it did not come live from this page
export function setOrigin(o) {
  S.origin = { ...o, off: S.R.snap(o).d > 4000 }; if (o.kind !== 'gps' || o.how) store.set('from', { kind: o.kind, id: o.id, lng: o.lng, lat: o.lat, name: o.name, how: o.how, acc: o.acc, at: o.at, t: Date.now() }); measure();
}
const HOURS = 36e5;
export function lastOrigin() { // yesterday's last stop is not where this morning starts
  const f = store.get('from'), fresh = f?.t && Date.now() - f.t < 5 * HOURS && china(new Date(f.t)).iso === china().iso;
  if (fresh && f.kind === 'sup' && S.A.byId[f.id] && at(S.A.byId[f.id])) return supOrigin(S.A.byId[f.id]); if (fresh && f.kind === 'map' && f.lng) return mapOrigin(f.lng, f.lat, f.name); if (fresh && f.kind === 'gps' && f.lng && Date.now() - f.at < 1.5 * HOURS) return gpsOrigin(f); return hotelOrigin();
}

// ---- around me: what this place is, and who is close at this moment
const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 2 ? 'الآن' : m < 60 ? `قبل ${m} د` : `قبل ${Math.round(m / 60)} س`; };
export function whereami() {
  const o = S.origin, q = o.kind === 'sup' && S.A.byId[o.id], t = townAt(S.A, o.x, o.y), a = t?.a && AREA[t.a] ? t.a : null, job = a ? AREA[a][0] : '', area = a === 'Guicheng/Xiaxi' ? 'منطقة الفندق' : /^(أسواق|مصانع|معارض|المصانع)/.test(job) ? job : /^ال/.test(job) ? `منطقة ${job}` : a ? AREA[a][1] : t ? ltr(t.n) : '', H = o.kind === 'hotel' || o.off ? null : S.R.go(o, S.A.hotel);
  const how = o.kind === 'gps' ? [o.how === 'photo' ? `مكان الصورة، ${ago(o.at)}` : o.how === 'chat' ? `من جوالك ${ago(o.at)}` : '', o.acc > (o.how ? 100 : 0) ? `±${o.acc < 50 ? Math.max(5, Math.round(o.acc / 5) * 5) + ' م' : kms(o.acc)}` : ''].filter(Boolean).join('، ') : o.kind === 'map' ? 'نقطة حددتها أنت' : '';
  return { t, a, name: o.kind === 'hotel' ? 'أنت في الفندق' : q ? `أنت عند ${ltr(q.name)}` : area ? `أنت في ${area}` : 'أنت خارج خريطة فوشان', sub: [q && area ? area : a && area !== AREA[a][1] ? sound(a) : t ? zh(t.zh) : '', how, H ? `الفندق ${H.s < 60 ? 'جنبك' : mins(H.s)}` : ''].filter(Boolean).join('، ') };
}
// The road map is for cars: a shop across a divided avenue can be 5 km by car and 700 m on foot. So under 1 km the straight line is told, and it comes first
export const WALK = 1000, air = p => Math.hypot(p.x - S.origin.x, p.y - S.origin.y), onfoot = p => !!p && S.origin.kind !== 'hotel' && air(p) < WALK;
const rank = (p, g) => { const d = air(p); return d < WALK ? d : WALK + cost(g); };
export const around = () => once('around', () => { // by minutes on the road. The ones whose place we know only as a town come apart, and only for the town he is in
  const L = S.A.list.filter(o => o.go && o.id !== S.origin.id), a = whereami().a, by = (x, y) => rank(x.p, x.go) - rank(y.p, y.go) || y.picked - x.picked; return { near: L.filter(o => o.p.g !== 'D' && !seen(o)).sort(by), seen: L.filter(o => o.p.g !== 'D' && seen(o)).sort(by), town: L.filter(o => o.p.g === 'D' && o.area === a && a) };
});
export const aroundCity = () => once('around city', () => [...S.C.spots, ...S.C.halal.filter(h => h.x !== undefined)].map(p => ({ p, me: S.R.go(S.origin, p), d: air(p) })).filter(x => x.p.n !== S.origin.name).sort((a, b) => rank(a.p, a.me) - rank(b.p, b.me)));
export const station = () => { const o = S.origin, b = S.metro.map(([n, x, y]) => ({ n, d: Math.hypot(x - o.x, y - o.y) })).sort((p, q) => p.d - q.d)[0]; return b && b.d < 2500 ? b : null; };

// ---- the one button that knows the next step: go -> here -> how was it
export const step = id => { const n = store.get('now'); return n && n.id === id && Date.now() - n.t < 5 * HOURS ? n.step : ''; };
export const setStep = (id, s) => { const was = store.get('now', null); store.set('now', s ? { id, step: s, t: Date.now() } : null); return () => store.set('now', was); };

// ---- a new supplier from pasted text: what we read in it, and whether we have it already
export const wgs = r => r.sys === 'gcj' ? fromGcj(r.lng, r.lat) : r.sys === 'bd' ? fromBd(r.lng, r.lat) : r;
export function reading(d) {
  const c = readCard(d.text), w = c.place && wgs(c.place), [x, y] = w ? project(w.lng, w.lat) : [], town = w ? townAt(S.A, x, y) : c.addr && S.A.towns.find(t => t.a && c.addr.includes(t.zh)) || null;
  return { ...c, w, town, same: twins(S.A, { ...c, name: d.name || c.name }, w && { x, y }, S.now).filter(t => t.o.id !== d.id) };
}

// ---- links
const enc = encodeURIComponent, TAIL = '&src=FoshanAtlas516&callnative=1';
export const byName = o => `https://uri.amap.com/search?keyword=${enc(o.kw || (o.addrZh ? o.addr : '') || o.zh || o.name)}&city=${enc('佛山')}&view=map${TAIL}`;
export function amap(o) { const p = o.p || at(o); if (!p || !'AP'.includes(p.g)) return byName(o); const g = toGcj(p.lng, p.lat); return `https://uri.amap.com/navigation?to=${g.lng.toFixed(6)},${g.lat.toFixed(6)},${enc(o.zh || o.name)}&mode=car&policy=1&coordinate=gaode${TAIL}`; }
export const apple = o => `https://maps.apple.com/?daddr=${enc(/^[EH]-/.test(o.id) ? o.zh.replace(/^(?!佛山)/, '佛山 ') : o.addr)}&dirflg=d`; // a mall is found by its name, a supplier by his address
export const way = o => store.get('maps', '') === 'apple' && o.addrZh ? apple(o) : amap(o); // Apple's map speaks his language, Amap speaks the driver's: his choice, asked once
export const baidu = o => `https://map.baidu.com/mobile/webapp/place/detail/qt=ninf&uid=${o.baidu}&industry=enterprise/showall=1`;
export const NEEDS = [['food', 'حلال', '清真餐厅', 'مطعم مطاعم حلال اكل غداء عشاء فطور restaurant halal food'], ['mosque', 'مسجد', '清真寺', 'مسجد مصلى صلاه جمعه mosque prayer'], ['cart', 'بقالة', '超市', 'سوبرماركت بقاله جمعيه ماركت supermarket'], ['pill', 'صيدلية', '药店', 'صيدليه دواء pharmacy'],
  ['shop', 'مقهى', '咖啡', 'قهوه كوفي مقهى coffee cafe'], ['metro', 'مترو', '地铁站', 'مترو محطه metro subway'], ['yen', 'صراف', '中国银行', 'صراف بنك كاش صرافه atm bank'], ['info', 'مستشفى', '医院', 'مستشفى عياده طبيب hospital doctor']];
export const nearby = kw => { const w = S.unproject(S.origin.x, S.origin.y), g = toGcj(w.lng, w.lat); return `https://uri.amap.com/search?keyword=${enc(kw)}&center=${g.lng.toFixed(6)},${g.lat.toFixed(6)}&city=${enc('佛山')}&view=list&coordinate=gaode${TAIL}`; };
export const card = o => [o.name + (o.zh ? ` · ${o.zh}` : ''), [cats(o), o.town && `${where(o)} ${o.town.zh}`].filter(Boolean).join(' · '), o.addr, o.part && `${o.part.kind}: ${o.part.addr}`, o.phones[0], o.state === 'ok' ? '' : 'العنوان لم يؤكده المورد بعد.', amap(o)].filter(Boolean).join('\n'); // to pass on in WhatsApp or WeChat

// ---- the city after work: places worth an evening, and halal food, measured from the hotel
export const spots = () => S.C.spots;
export function setCity(C) {
  S.C = C; for (const p of C.spots) { [p.x, p.y] = project(p.lng, p.lat); p.go = S.R.go(S.A.hotel, p); if (p.foot) p.go = { m: p.foot, s: p.foot / 1.2, foot: 1 }; p.air = Math.hypot(p.x - S.A.hotel.x, p.y - S.A.hotel.y); }
  C.spots.sort((a, b) => a.go.m - b.go.m); for (const h of C.halal) { const q = h.at && C.spots.find(p => p.id === h.at); if (q) { h.x = q.x; h.y = q.y; } else if (h.lng) [h.x, h.y] = project(h.lng, h.lat); }
}
const thing = (o, extra) => o && ({ ...o, name: o.n, addr: o.a, addrZh: true, kw: o.zh, state: 'ok', phones: [], cats: [], team: 'unknown', p: o.x === undefined ? null : { g: 'B', r: o.r || 400, lng: o.lng, lat: o.lat, x: o.x, y: o.y }, ...extra });
export const spot = id => thing(S.C?.spots.find(p => p.id === id)), meal = id => thing(S.C?.halal.find(p => p.id === id));
export const far = p => p.foot ? `${p.foot} م` : kms(p.go.m);
export const been = id => store.mark(id).v === 'done';
const hhmm = h => `${Math.floor(h % 24)}:${String(Math.round(h % 1 * 60)).padStart(2, '0')}`;
export const hoursOf = p => p.ht || (p.h ? `${hhmm(p.h[0])} إلى ${hhmm(p.h[1])}` : '');
export const fresh = p => p.new && +p.new > 2024;
export const EVE = { all: ['الكل', 'all', () => true], new: ['جديد', 'fresh', fresh], night: ['ليلي', 'lantern', p => p.k.includes('night')], mall: ['مول', 'mall', p => p.k.includes('mall')], walk: ['مشي', 'walk', p => p.k.includes('walk')] };
export const kindIcon = p => p.k[0] === 'mall' ? 'mall' : p.k[0] === 'night' ? 'lantern' : p.id === 'E-lingnan' ? 'gate' : 'walk';
const ORDER = ['E-west', 'E-mixc', 'E-lingnan', 'E-fsl', 'E-uni', 'E-qdl', 'E-phx', 'E-wfj', 'E-jinbo', 'E-poly', 'E-lake', 'E-park'];
const via = (from, p) => Math.max(0, S.R.go(from, p).s + S.R.go(p, S.A.hotel).s - S.R.go(from, S.A.hotel).s);
export function tonight() { // coming back from a supplier: what lies on the way. From the hotel: the next good idea not done yet
  const out = S.origin.kind !== 'hotel' && !S.origin.off, L = spots().filter(p => !been(p.id) && (!out || p.id !== 'E-park')), pool = L.length ? L : spots();
  const list = out ? [...pool].sort((a, b) => via(S.origin, a) - via(S.origin, b)) : ORDER.map(i => pool.find(p => p.id === i)).filter(Boolean), p = list[ui.skip % list.length]; return { p, way: out ? via(S.origin, p) : null };
}
export function homeward(day) { // after the last stop of a day
  const T = solve(day), id = T.order.at(-1)?.id, o = id && S.A.byId[id]; if (!o?.p) return null; const L = spots().filter(p => p.id !== 'E-park' && !been(p.id)).map(p => ({ p, s: via(o.p, p) })).sort((a, b) => a.s - b.s); return L[0] && L[0].s < 1200 ? { ...L[0], o } : null;
}
export function lunch(day) { // halal food beside the day's road, or in a town the day visits
  const T = solve(day), go = [...T.done, ...T.order.map(s => S.A.byId[s.id])], here = S.C.halal.filter(h => h.x !== undefined).map(h => ({ h, s: detour(S.A, S.R, T, h) })).sort((a, b) => a.s - b.s)[0];
  if (!T.order.length) return null; const town = S.C.halal.find(h => h.area && go.some(o => o.area === h.area)); return town ? { h: town, s: null } : here && here.s < 600 ? here : null;
}

// ---- money
export const rate = () => store.get('rate', 0) || S.C.rate.v;
const comma = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const yuan = n => `¥${comma(Math.round(n * 100) / 100)}`, kwd = n => { const v = n / rate(); return `${v < 10 ? v.toFixed(2) : v < 1000 ? v.toFixed(1) : comma(Math.round(v))} د.ك`; };

// ---- the whole day for a hired driver: numbered, in Chinese, in driving order
const zhDate = d => { const x = d === 'mine' ? today() : d; return `${+x.slice(5, 7)}月${+x.slice(8, 10)}日`; };
export function trip(day) {
  const T = solve(day), h = hotel(), L = [...T.order.map(s => S.A.byId[s.id]), ...T.lost];
  return { hi: `师傅您好，这是${zhDate(day.d)}的行程：`, stops: L.map(o => ({ name: (o.zh || o.name).split(/[（(]/)[0] + (o.kindZh ? `（${o.kindZh}）` : ''), addr: o.addrZh ? o.addr : '', tel: o.phones[0] || '' })), end: { name: `最后回酒店：${h.zh}`, addr: h.addr, tel: '' } };
}
export const tripText = t => [t.hi, ...t.stops.map((s, i) => [`${i + 1}. ${s.name}`, s.addr || '地址待确认', s.tel && `电话 ${s.tel}`].filter(Boolean).join('\n')), `${t.end.name}\n${t.end.addr}`].join('\n\n');

// ---- days
const memo = new Map(); export const once = (k, f) => { if (!memo.has(k)) memo.set(k, f()); return memo.get(k); }; export const stale = () => memo.clear();
export const today = () => china(S.now).iso, tomorrow = () => china(new Date(S.now.getTime() + 24 * HOURS)).iso;
export const days = () => once('days', () => [...S.A.plan.map(p => { const own = store.tour(p.d)?.ids; return { d: p.d, ids: (own || p.ids).filter(i => S.A.byId[i]), own: !!own }; }), { d: 'mine', ids: (store.tour('mine')?.ids || []).filter(i => S.A.byId[i]), own: true }]);
export const nextDay = () => { const ds = days().filter(d => d.d !== 'mine'); return ds.find(d => d.d >= today() && d.ids.length) || null; };
export function curDay() { const ds = days(); let d = ds.find(x => x.d === ui.day); if (!d) d = nextDay() || ds.find(x => x.d === 'mine' && x.ids.length) || ds.at(-2); ui.day = d.d; return d; }
export const monthText = d => { const [y, m] = d.split('-'); return m ? `${dayName(d + '-01').m} ${y}` : y; };
export const dayText = (d, short) => { if (d === 'mine') return 'جولة حرة'; const x = dayName(d), near = d === today() ? 'اليوم' : d === tomorrow() ? 'الغد' : ''; return short ? near || `${x.dow} ${x.n}` : `${near ? near + '، ' : ''}${x.dow} ${x.n} ${x.m}`; };
export const dayTitle = d => d === 'mine' ? 'الجولة الحرة' : `جولة ${dayText(d, true)}`;
export function solve(day) {
  return once('solve ' + day.d, () => {
    const st = [], lost = [], done = [];
    for (const id of day.ids) { const o = S.A.byId[id]; seen(o) ? done.push(o) : o.p ? st.push({ id, x: o.p.x, y: o.p.y }) : lost.push(o); }
    done.sort((a, b) => mark(a).t - mark(b).t); const last = done.findLast(o => o.p && china(new Date(mark(o).t)).iso === today()), live = day.d === 'mine' || day.d === today() || day.ids.includes(S.origin.id) || last; // a day counts from where you are once it has begun, even if you begin it early
    const start = !live || S.origin.off ? hotelOrigin() : S.origin.kind === 'hotel' && last ? supOrigin(last) : S.origin, T = plan(S.R, start, st, S.A.hotel), leg = {};
    T.order.forEach((s, i) => leg[s.id] = { ...T.legs[i], from: i ? S.A.byId[T.order[i - 1].id] : start, i }); if (T.order.length || done.length) leg.hotel = { ...T.legs.at(-1), from: T.order.length ? S.A.byId[T.order.at(-1).id] : start, i: T.order.length };
    return { ...T, start, done, lost, leg, left: T.order.length + lost.length };
  });
}
export const tips = () => once('tips', () => advise(S.A, S.R, days().filter(d => d.d !== 'mine' && d.d >= today()), store.s.marks, store.get('hush', [])));
export const extra = (day, o) => !o.p ? null : detour(S.A, S.R, solve(day), o.p); // minutes this supplier adds to a day
export const along = (day, max, n) => onTheWay(S.A, S.R, solve(day), day.ids, store.s.marks, max, n);

// ---- what matters this minute, for the card under the hotel
export function moment() {
  const n = store.get('now'), on = n && n.step && Date.now() - n.t < 5 * HOURS && byId(n.id); if (on && n.id !== 'hotel') return { k: n.step, o: on };
  const h = china(S.now).h, day = days().find(d => d.d === today()), T = day?.ids.length ? solve(day) : null, dusk = h >= 16.5 || h < 4;
  if (T?.left && h >= 4 && h < 18) return { k: 'next', day, T, o: S.A.byId[T.order[0]?.id || T.lost[0].id] }; if (dusk || T && !T.left) return { k: 'eve', ...tonight(), left: T?.left || 0 };
  const d = days().find(d => d.d !== 'mine' && d.d > today() && d.ids.length); return d ? { k: 'soon', day: d, T: solve(d) } : { k: 'eve', ...tonight(), left: 0 };
}

// One line at most on a card: the thing most likely to waste the trip
export function flag(o, day) {
  if (o.id === 'hotel') return null; const m = mark(o), h = openState(o, S.now), d = day && day.d !== 'mine' ? day.d : null;
  if (m.v === 'done') return { i: RATE[m.r]?.[1] || 'check', t: m.r ? `زرناه، ${RATE[m.r][0]}` : 'زرناه', k: 'done' };
  if (d && closedOn(o, d)) return { i: 'clock', t: `مغلق ${dayName(d).dow}`, k: 'warn', hard: 1 };
  if (o.state === 'none' && !m.p) return m.k ? { i: 'clock', t: 'طلبنا العنوان، بانتظار ردهم', k: 'warn', hard: 1 } : { i: 'ask', t: 'بلا عنوان، اطلبه أولًا', k: 'warn', hard: 1 };
  if (h && h.open === false && (!d || d === today())) return { i: 'clock', t: h.text, k: 'warn', hard: 1 };
  if (o.warn) return { i: 'ask', t: o.brief, k: 'warn' };
  if (o.state === 'ask' && !m.p) return { i: 'ask', t: 'العنوان غير مؤكد', k: 'warn' };
  if (o.p?.g === 'D') return { i: 'pin', t: 'النقطة وسط البلدة فقط', k: '' };
  if ((!d || d === today()) && h?.text) return { i: 'clock', t: h.text, k: h.last ? 'warn' : '' };
  return { i: 'ok', t: o.given ? 'العنوان أضفته أنت' : 'العنوان مؤكد', k: '' };
}

// ---- roads as drawable lines
export function road(a, b) { return once(`road ${a.x | 0},${a.y | 0}>${b.x | 0},${b.y | 0}`, () => S.R.go(a, b).m > 80 ? pathOf([[a.x, a.y], ...trace(S.G, S.R.flood(a), S.R.snap(b)), [b.x, b.y]]) : null); }
export { china };
