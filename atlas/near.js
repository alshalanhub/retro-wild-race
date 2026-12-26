// Opens on his place: what is nearest, what it sells, how far and which way. No area names, no menus.
// His own suppliers come from the locked file; every other market, factory and shop comes from OpenStreetMap, its trade read from its Chinese name.
import { project, unproject, toGcj, inside } from './js/geo.js';
import { openState } from './js/data.js';
import { ICON } from './js/icons.js';
import { unlock } from './js/lock.js';
import { read as meaning, learn, called, SELLER } from './trade.js';

const $ = s => document.querySelector(s), main = $('#main'), sheet = $('#sheet'), esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), enc = encodeURIComponent;
const MORE = { wood: 'M4 5.500h16v4.300H4zM4 9.800h16v4.400H4zM4 14.200h16v4.300H4zM9 5.500v4.300M15 9.800v4.400M8 14.200v4.300', metal: 'M5 4h14v3.300h-5v9.400h5V20H5v-3.300h5V7.300H5z', tool: 'M13 4l6.500 6.500-3 3L10 7zM11 9L4.300 15.700a1.900 1.900 0 0 0 0 2.700l1.300 1.300a1.900 1.900 0 0 0 2.700 0L15 13', build: 'M3.500 5h17v14h-17zM3.500 9.700h17M3.500 14.300h17M9 5v4.700M15 5v4.700M12 9.700v4.600M6.500 9.700v4.600M17.500 9.700v4.600M9 14.300V19M15 14.300V19',
  gem: 'M7 4.500h10l4 5.200-9 10.800L3 9.700zM3 9.700h18M9 9.700l3 10.500 3-10.500M9 9.700l1.500-5M15 9.700l-1.500-5', cloth: 'M8.500 4L3.500 7l2 4 2-1v10h9V10l2 1 2-4-5-3a3.500 3.500 0 0 1-7 0z', leaf: 'M5 19C5 10 10 5 20 5c0 10-5 15-14 14M5 19l8-8', cart: 'M3 5h2.500l2.200 10h10l2.300-7.500H6.300M9 19.500h.01M16.500 19.500h.01' };
const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${MORE[n] || ICON[n] || ICON.shop}"/></svg>`;
// What he can ask for, and the word that finds more of it on the Chinese map
const WANT = { door: ['أبواب', '门窗'], cabinet: ['خزائن', '衣柜'], kitchen: ['مطابخ', '橱柜'], basin: ['حمامات ومغاسل', '卫浴'], tile: ['سيراميك', '瓷砖'], stone: ['رخام', '石材'], sofa: ['أثاث', '家具'], light: ['إنارة', '灯饰'], fabric: ['ستائر وأقمشة', '窗帘布艺'], machine: ['أجهزة', '家电'], build: ['مواد بناء', '建材'], wood: ['أخشاب', '木业'], metal: ['ستانلس وحديد', '不锈钢'], tool: ['عدد ومعدات', '五金'], outdoor: ['أثاث خارجي', '户外家具'], food: ['أكل حلال', '清真'], shop: ['مولات', '购物中心'], cart: ['خضار وبقالة', '超市'], cloth: ['ملابس وأحذية', '服装'], gem: ['مجوهرات وجلود', '珠宝'], leaf: ['زهور', '花卉'], car: ['قطع سيارات', '汽配'] };
const DAILY = /^(سوق عام|خضار|أسماك|مواد غذائية|فواكه)/; // a vegetable market is never "the nearest" unless he stands at its door

let L = [], rest_ = [], hotel = null, wx = '', code = '', fix = null, watch = null, at = null, want = '', shown = 14, open = new Set(), touched = 0, order = [];
const KEEP = 'fa516.at', LOOK = 'fa516.compass', read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage is blocked */ } };
const setting = (k, v) => { const s = read('fa516.v1', {}); if (v === undefined) return s.set?.[k]; s.set = { ...s.set, [k]: v }; save('fa516.v1', s); };
const toast = t => { const e = $('#toast'); e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => e.hidden = true, 3500); };
const status = (on, t) => { const e = $('#top'); e.dataset.on = on; const s = e.querySelector('span'); if (s.textContent !== t) s.textContent = t; };

// ---- places
function place(p, own) { const [x, y] = project(p.x, p.y), o = { ...p, id: p.i, X: x, Y: y, own }; o.B = (p.b || []).map(r => { const q = []; for (let i = 0; i < r.length; i += 2) q.push(...project(p.x + r[i] / 1e5, p.y + r[i + 1] / 1e5)); return q; }); o.about = !o.B.length && (p.r || 0) > 400; return o; }
const edge = (r, x, y) => { let d = Infinity; for (let i = 0; i < r.length - 2; i += 2) { const ax = r[i], ay = r[i + 1], vx = r[i + 2] - ax, vy = r[i + 3] - ay, n = vx * vx + vy * vy, u = n ? Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / n)) : 0; d = Math.min(d, Math.hypot(x - ax - u * vx, y - ay - u * vy)); } return d; };
function measure(o) { // to the edge of a market, not to its middle
  const d = Math.hypot(o.X - at.x, o.Y - at.y); o.in_ = false; if (o.B.length && d < 4000) { o.in_ = o.B.some(r => inside(r, at.x, at.y)); o.m = o.in_ ? 0 : Math.min(...o.B.map(r => edge(r, at.x, at.y))); } else o.m = o.about ? Math.max(d, o.r) : d; o.worst = o.about ? d + o.r : o.m;
  o.to = (Math.atan2(o.X - at.x, at.y - o.Y) * 180 / Math.PI + 360) % 360;
}
const say = m => m < 25 ? ['', 'جنبك'] : m < 995 ? [String(Math.max(10, Math.round(m / 10) * 10)), 'م'] : [(m / 1000).toFixed(m < 9950 ? 1 : 0), 'كم'];
const far = o => { if (o.in_) return o.k === 'm' ? '<b>أنت فيه</b>' : '<b>هنا</b>'; const [n, u] = say(o.m); return n ? `<b>${o.about ? '≈ ' : ''}${n}</b> ${u}` : `<b>${u}</b>`; }, foot = o => o.in_ || o.about || o.m < 60 || o.m > 1500 ? '' : `مشي ${Math.max(1, Math.round(o.m * 1.3 / 75))} د`;
const spec = o => o.t.length < 2 ? o.t[0] : o.t.slice(0, -1).join('، ') + ' و' + o.t.at(-1);
const kind = o => o.k === 'z' ? `<span class="mine">${icon('pin')}حفظته أنت</span>` : o.own && o.k !== 'h' ? `<span class="mine">${icon('star')}${o.k === 'm' ? 'سوق' : o.k === 'f' ? 'مصنع موردك' : 'موردك'}</span>` : o.k === 'm' ? (o.c[0] === 'shop' ? 'مول' : 'سوق') : o.k === 'f' ? 'مصنع' : o.k === 'h' ? 'مطعم' : /大厦|大楼|集团|总部/.test(o.z) ? 'شركة' : 'محل';

// ---- drawing
const dial = o => o.in_ || o.about || o.m < 15 ? '' : `<span class="dial"><span class="arrow" style="--b:${Math.round(o.to)}">${icon('go')}</span></span>`;
function card(o, over) {
  const s = o.h && openState({ hours: o.h }, new Date()), z = o.z, lines = [];
  if (s?.text) lines.push(s.text); if (o.ht) lines.push(`الدوام ${o.ht}`); if (o.d) lines.push(o.d); if (o.about) lines.push('مكانه تقريبي.' + (o.p ? ' اتصل قبل ما تروح.' : '')); else if (o.q && o.own && o.k === 's') lines.push('العنوان ينتظر تأكيد المورد.' + (o.p ? ' اتصل قبل ما تروح.' : '')); if (o.in_ && o.k !== 'm') lines.push('في نفس السوق اللي أنت فيه.');
  return `<section class="c" data-id="${esc(o.id)}">${over ? `<p class="over">${over}</p>` : ''}<div class="head"><span class="tile">${icon(o.c[0])}</span><h1 class="spec">${spec(o)}</h1></div>
<p class="nm">${esc(o.l)}${z ? ` <bdi lang="zh"${o.l ? '' : ' style="margin:0"'}>${esc(z)}</bdi>` : ''}<small>${kind(o)}</small></p>${o.n || o.at ? `<p class="unit">${icon('pin')}<span>${esc([o.n, o.at && `داخل ${o.at}`].filter(Boolean).join('، '))}</span></p>` : ''}
<div class="far">${dial(o)}<span><span data-far>${far(o)}</span><br><small data-foot>${foot(o)}</small></span>${o.in_ || o.about || !COMPASS ? '' : `<button class="ask" data-do="compass">${icon('near')}وين اتجاهه؟</button>`}</div>
${lines.map(t => `<p class="info">${esc(t)}</p>`).join('')}
<div class="do">${o.in_ && o.k !== 'm' ? `<button class="key" data-do="sign:${esc(o.id)}">${icon('chat')}اسأل عن مكانه</button>` : o.in_ ? `<a class="key" target="_blank" rel="noopener" href="${esc(around(WANT[o.c[0]]?.[1] || '建材'))}">${icon('map')}محلات السوق</a>` : `<a class="key" data-go="${esc(o.id)}" href="${esc(route(o))}" target="_blank" rel="noopener">${icon('go')}ودّني</a>`}${o.in_ && o.k !== 'm' ? '' : `<button class="alt" data-do="sign:${esc(o.id)}">${icon('car')}للسائق</button>`}${o.p ? `<a class="alt" href="tel:${esc(o.p[0].replace(/[^+\d]/g, ''))}">${icon('phone')}اتصل</a>` : ''}</div>${o.k === 'z' ? `<button class="ask" style="margin:0;justify-content:center" data-do="drop:${esc(o.id)}">${icon('close')}احذفه من قائمتك</button>` : ''}</section>`;
}
const row = o => open.has(o.id) ? card(o) : `<button class="row" data-do="open:${esc(o.id)}" data-id="${esc(o.id)}"><span class="tile">${icon(o.c[0])}</span><span class="who"><b>${spec(o)}</b>${o.n ? `<small class="un">${esc(o.n)}</small>` : ''}<small>${o.l || o.z ? `${esc(o.l || o.z)} · ` : ''}${kind(o)}</small></span>${dial(o)}<span class="tm"><span data-far>${far(o)}</span><small data-foot>${foot(o)}</small></span></button>`;
function draw() {
  if (!at) return; L.forEach(measure); const fits = o => !want || (want === 'mine' ? o.own && o.k !== 'h' : o.c.includes(want)), all = L.filter(fits).sort((a, b) => a.m - b.m || (b.k === 'm') - (a.k === 'm') || (b.own ? 1 : 0) - (a.own ? 1 : 0));
  const main_ = all.filter(o => want || !DAILY.test(o.t[0]) || o.m < 60), here = main_.filter(o => o.in_).sort((a, b) => (b.own ? 1 : 0) - (a.own ? 1 : 0) || size(a) - size(b))[0], top = here && here.k === 'm' ? here : main_.find(o => !o.about || !main_.some(e => !e.about && e.m < o.worst)) || main_[0];
  if (!top) { main.innerHTML = '<p class="hint">ما عندنا مكان دقيق من هذا النوع.</p>' + foots(); return; }
  const mates = here ? main_.filter(o => o !== top && o.in_ && (o.own || o.k !== 'm')) : [], rest = main_.filter(o => o !== top && !mates.includes(o)); order = [top, ...mates, ...rest];
  const word = want === 'mine' ? 'من موردينك' : want ? WANT[want][0] : '';
  main.innerHTML = (want ? `<button class="wide" data-do="want:">${icon('close')}<span>${word}. ارجع لكل شي حولي</span></button><br>` : '') + card(top, top.in_ ? 'أنت داخل' : want ? 'الأقرب لك' : 'الأقرب لك')
    + (mates.length ? `<h2>${mates.some(o => o.k === 'z') ? 'موردينك ومحلاتك هنا' : 'من موردينك هنا'}</h2>${mates.map(row).join('')}` : '') + `<h2>${mates.length || top.in_ ? 'حولك' : 'وبعده'}</h2>${rest.slice(0, shown).map(row).join('')}`
    + (rest.length > shown ? `<button class="wide" data-do="more">${icon('down')}أبعد من كذا</button>` : '') + (want && WANT[want] ? `<a class="wide" target="_blank" rel="noopener" href="${esc(around(WANT[want][1]))}">${icon('map')}محلات أكثر على خريطة الصين</a>` : '') + foots();
  drawn = { ...at };
}
const size = o => { let a = 0; for (const r of o.B) for (let i = 0; i < r.length - 2; i += 2) a += r[i] * r[i + 3] - r[i + 2] * r[i + 1]; return Math.abs(a); };
const foots = () => `<div class="foot"><button data-do="icon">${icon('plus')}ضعه على شاشة جوالك</button><a href="full.html">${icon('map')}كل الأطلس</a><p>مكانك يبقى في جوالك ولا يُرسل لأحد. ${LEFT} من موردينك بلا مكان دقيق، تلقاهم في كل الأطلس. الأسواق والمصانع الأخرى من الخريطة المفتوحة <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener" style="display:inline;font-size:inherit;text-decoration:underline">© OpenStreetMap</a>، وتخصصها من اسمها الصيني، وليست كل المحلات مسجلة فيها.</p></div>`;
let drawn = null, LEFT = 0;
function numbers() { L.forEach(measure); for (const e of main.querySelectorAll('[data-id]')) { const o = L.find(p => p.id === e.dataset.id); if (!o) continue; const f = e.querySelector('[data-far]'), g = e.querySelector('[data-foot]'), a = e.querySelector('.arrow'); if (f) f.innerHTML = far(o); if (g) g.textContent = foot(o); if (a) a.style.setProperty('--b', Math.round(o.to)); } }

// ---- maps and the driver
const TAIL = '&src=FoshanAtlas516&callnative=1', gcj = (x, y) => { const w = unproject(x, y); return toGcj(w.lng, w.lat); };
function route(o) { // Apple finds a place by its Chinese name or address: which of China's two grids it reads a bare point in is not settled, so it is never given one. Amap takes the exact point
  const g = gcj(o.X, o.Y), walk = o.m < 1200, words = o.a || (o.z && o.k !== 'z' ? `佛山市 ${o.z}` : ''), apple = setting('maps') === 'apple' && words;
  if (apple) return o.about ? `https://maps.apple.com/?q=${enc(words)}` : `https://maps.apple.com/?daddr=${enc(words)}&dirflg=${walk ? 'w' : 'd'}`;
  if (o.about) return `https://uri.amap.com/search?keyword=${enc(words || o.l)}&city=${enc('佛山')}&view=map${TAIL}`;
  return `https://uri.amap.com/navigation?to=${g.lng.toFixed(6)},${g.lat.toFixed(6)},${enc(o.z || o.l)}&mode=${walk ? 'walk' : 'car'}&policy=1&coordinate=gaode${TAIL}`;
}
const around = kw => { const g = gcj(at.x, at.y); return `https://uri.amap.com/search?keyword=${enc(kw)}&center=${g.lng.toFixed(6)},${g.lat.toFixed(6)}&city=${enc('佛山')}&view=list&coordinate=gaode${TAIL}`; };
const byId = id => id === 'hotel' ? hotel : L.find(o => o.id === id);

// ---- sheets
let back = null; const show = (html, cls = '') => { sheet.className = cls; sheet.innerHTML = `<div>${html}</div>`; if (sheet.hidden) { sheet.hidden = false; back = document.activeElement; history.pushState({ s: 1 }, ''); } sheet.scrollTop = 0; sheet.focus({ preventScroll: true }); document.body.style.overflow = 'hidden'; };
const shut = () => { if (sheet.hidden) return; sheet.hidden = true; document.body.style.overflow = ''; carry(false); back?.focus?.({ preventScroll: true }); }, close = () => { if (!sheet.hidden) history.back(); };
addEventListener('popstate', shut);
const head = t => `<div class="sh"><h1>${t}</h1><button data-do="close" aria-label="إغلاق">${icon('close')}</button></div>`;
const manifest = $('link[rel=manifest]'), carry = on => { if (!code) return; if (on) { manifest.remove(); history.replaceState(history.state, '', '#k-' + code); } else if (!manifest.isConnected) { document.head.append(manifest); history.replaceState(history.state, '', location.pathname); } }; // the icon has a store of its own: the link it keeps opens it
// ---- "what is this shop?": the phone reads the sign, or the shopkeeper taps what he sells
let W = null, eye = null, last = null; const TALK = [['كم سعره؟', '这个多少钱？'], ['ممكن أرخص؟', '可以便宜一点吗？'], ['تفصّلون على المقاس؟', '可以按尺寸定制吗？'], ['توصّلون لمستودع الشحن؟', '可以送到我们的货代仓库吗？'], ['أعطني كرتك.', '请给我一张名片。'], ['هذا حسابي على WeChat.', 'wx']];
function reader() { if (!W) { W = new Worker('eye/worker.js'); W.onmessage = e => eye?.(e.data); W.onerror = e => eye?.({ fail: e.message || 'worker' }); } return W; }
async function pixels(file) { // upright, at most 1600 across: plenty for a sign
  const u = URL.createObjectURL(file), im = new Image(); im.src = u; await im.decode(); const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height); return { u, w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data.buffer };
}
async function look(file) {
  show(head('شنو هذا المحل؟') + '<div class="shot"><img alt=""></div><div id="ans"><h2 id="now" style="font-size:21px">نقرأ اللوحة…</h2><div class="meter"><i></i></div></div>'); const now = t => { const e = $('#now'); if (e) e.textContent = t; }, bar = v => { const e = sheet.querySelector('.meter i'); if (e) e.style.width = Math.round(v * 100) + '%'; };
  let I; try { I = await pixels(file); } catch { return answer({ lines: [] }, 'الصورة ما انفتحت. صوّر مرة ثانية.'); } const im = sheet.querySelector('.shot img'); if (im) im.src = I.u; let n = 0; bar(.12); if (!look.sound) { look.sound = true; fetch('pinyin.txt').then(r => r.text()).then(learn).catch(() => { look.sound = false; }); }
  const r = await new Promise(done => { eye = m => { if (m.part != null) { now(`أول مرة فقط: ننزّل القارئ ${Math.round(m.part * 100)}%`); bar(.05 + m.part * .6); } else if (m.line) { now('نقرأ اللوحة…'); bar(Math.min(.95, .7 + ++n * .06)); } else if (m.done || m.fail) done(m); }; reader().postMessage({ d: I.d, w: I.w, h: I.h }, [I.d]); }); eye = null; if (sheet.hidden || !$('#ans')) return;
  if (r.fail) { W?.terminate(); W = null; return answer({ lines: [] }, navigator.onLine ? 'القارئ ما اشتغل. جرّب مرة ثانية، أو خلّ البائع يختار.' : 'القارئ يحتاج إنترنت أول مرة فقط. خلّ البائع يختار.'); } answer(r.done, '', I);
}
const again = t => `<label class="wide" style="position:relative">${icon('camera')}${t}<input type="file" accept="image/*" capture="environment" style="position:absolute;inset:0;opacity:0;width:100%;height:100%"></label><button class="wide" data-do="seller">${icon('chat')}خلّ البائع يختار تخصصه</button>`, talk = () => `<h2>قل له بالصيني</h2>${TALK.filter(t => t[1] !== 'wx' || wx).map(([a, z]) => `<button class="say" data-do="say:${esc(z === 'wx' ? `这是我的微信号：${wx}` : z)}"><span>${icon('chat')}</span><b>${a}</b></button>`).join('')}`;
let seen = null; const words = q => spec({ t: q.tr.map(t => t.ar) });
function answer(d, why, I) { seen = { ...meaning(d.lines, [...L.filter(o => o.own && o.k !== 'z'), ...rest_]), why, I }; tell(0); }
function tell(k) { // the shop he aimed at first; every other sign in the photo wears its own label
  const m = seen, box = $('#ans'), q = m.spots[k], I = m.I; if (!box) return; const shot = sheet.querySelector('.shot');
  if (I && shot && m.spots.length) { const r = I.h / I.w, y0 = Math.max(0, Math.min(...m.spots.map(q => q.y)) - .17), y1 = Math.min(1, Math.max(...m.spots.map(q => q.y)) + .2), h = Math.min(1, Math.max(y1 - y0, Math.min(1, .5 / r))), t = Math.max(0, Math.min(1 - h, y0)); shot.style.aspectRatio = `1 / ${(h * r).toFixed(4)}`; shot.dataset.cut = '1'; const put = [], hits = r => put.some(p => Math.abs(p.x - r.x) < (p.w + r.w) / 2 && Math.abs(p.y - r.y) < (p.h + r.h) / 2); shot.innerHTML = `<img alt="" src="${I.u}" style="top:${(-t / h * 100).toFixed(2)}%">` + m.spots.slice(0, 7).map((q, i) => { // each label under its own sign, never over another label
      const T = q.tr[0]?.ar || q.sup?.l || '', w = Math.min(.46, .06 + .024 * T.length), H = (T.length > 15 ? .15 : .09) / (h * r), at_ = y => ({ x: Math.max(w / 2 + .01, Math.min(.99 - w / 2, q.x)), y: Math.max(H / 2 + .01, Math.min(.99 - H / 2, y)), w, h: H }), a = (q.y + q.big * .5 - t) / h + H * .62, b = (q.y - q.big * .5 - t) / h - H * .62, p = [a, b, a + H * 1.08, b - H * 1.08, a + H * 2.2].map(at_).find(p => !hits(p)) || at_(a); put.push(p);
      return `<button class="tag" data-do="spot:${i}" aria-pressed="${i === k}" style="left:${(p.x * 100).toFixed(1)}%;top:${(p.y * 100).toFixed(1)}%">${esc(T)}</button>`; }).join(''); }
  if (!q) { const read = m.lines.length; last = null; box.innerHTML = `<section class="c"><div class="head"><span class="tile">${icon('ask')}</span><h1 class="spec" style="font-size:25px">${read ? 'قرأنا الاسم، وما فيه وش يبيع' : m.why || 'ما لقينا كتابة واضحة'}</h1></div>${read ? `<p class="nm">${esc(called(m.name) || '')} <bdi lang="zh">${esc(m.name)}</bdi></p>` : m.why ? '' : '<p class="info">قرّب من اللوحة وصوّرها من قدام.</p>'}<div class="do"><button class="key" data-do="seller">${icon('chat')}خلّ البائع يختار</button>${m.phones?.[0] ? tel(m.phones[0]) : ''}</div></section>${written(m)}${again('صوّر من جديد')}`; return; }
  const s = q.sup, name = s?.l || called(q.z) || ''; last = { l: name, z: q.z, t: q.tr.map(t => t.ar), c: q.tr.map(t => t.w), p: q.p.length ? q.p : s?.p };
  box.innerHTML = result(q, name) + (m.spots.length > 1 ? `<h2>محلات ثانية في الصورة</h2>${m.spots.map((o, i) => i === k ? '' : `<button class="row" data-do="spot:${i}"><span class="tile">${icon(o.tr[0]?.i || 'shop')}</span><span class="who"><b>${words(o)}</b><small>${esc(o.sup?.l || called(o.z))} <bdi lang="zh">${esc(o.z)}</bdi></small></span></button>`).join('')}` : '') + written(m) + again('صوّر لوحة ثانية') + talk();
}
const tel = p => `<a class="alt" href="tel:${esc(p.replace(/[^+\d]/g, ''))}">${icon('phone')}اتصل</a>`, written = m => m.lines.length ? `<h2>المكتوب</h2>${m.lines.slice(0, 9).map(l => `<p class="said"><bdi lang="zh">${esc(l.z)}</bdi>${l.ar ? `<span>${esc(l.ar)}</span>` : ''}</p>`).join('')}` : '';
const result = (q, name) => `<section class="c"><div class="head"><span class="tile">${icon(q.tr[0]?.i || 'shop')}</span><h1 class="spec">${words(q)}</h1></div>${q.z ? `<p class="nm">${esc(name)} <bdi lang="zh"${name ? '' : ' style="margin:0"'}>${name === q.z ? '' : esc(q.z)}</bdi></p>` : ''}${q.sup ? `<p class="unit">${icon('star')}<span>هذا موردك ${esc(q.sup.l)}</span></p>` : ''}<div class="do">${at && !at.hotel ? `<button class="key" data-do="keep">${icon('pin')}احفظ مكانه</button>` : ''}${q.p?.[0] || q.sup?.p ? tel(q.p?.[0] || q.sup.p[0]) : ''}</div></section>`;
document.addEventListener('change', e => { const f = e.target.type === 'file' && e.target.files?.[0]; if (f) { e.target.value = ''; look(f); } });
const mineNow = () => read(MINE, []).filter(o => o && o.x && o.t?.length).map(o => place({ ...o, k: 'z' }, true));
const MINE = 'fa516.mine';

const act = {
  seller: () => show(head('') + `<p class="lead" lang="zh">您主要卖什么？请点一下。<small>خلّ البائع يضغط على تخصصه</small></p><div class="grid" lang="zh" style="margin-top:16px">${SELLER.map((s, i) => `<button data-do="sold:${i}">${s[0]}</button>`).join('')}</div>`, 'sign'),
  sold: i => { const s = SELLER[i], tr = [{ i: s[1], ar: s[2], w: s[3] }]; last = { l: '', z: '', t: [s[2]], c: [s[3]] }; show(head('هذا المحل يبيع') + result({ tr }, '') + talk()); }, say: z => show(head('') + `<p class="huge" lang="zh">${esc(z)}</p><p class="ar">اعرض الشاشة للبائع.</p>`, 'sign'),
  spot: i => { tell(+i); sheet.scrollTop = 0; },
  keep: () => { if (!last || !at || at.hotel) return; const w = unproject(at.x, at.y), o = { i: 'Z' + Date.now(), ...last, x: +w.lng.toFixed(5), y: +w.lat.toFixed(5), r: Math.max(20, at.acc || 20), at: '', when: Date.now() }; delete o.at; save(MINE, [...read(MINE, []), o]); L.push(place({ ...o, k: 'z' }, true)); close(); setTimeout(() => { draw(); toast('حفظناه. تلقاه في قائمتك.'); }, 60); }, drop: id => { save(MINE, read(MINE, []).filter(o => o.i !== id)); L = L.filter(o => o.id !== id); open.delete(id); draw(); toast('حذفناه.'); },
  again: () => { fix = null; status('wait', 'أحدد مكانك…'); start(); }, open: id => { open.add(id); const y = main.querySelector(`[data-id="${CSS.escape(id)}"]`)?.getBoundingClientRect().top; draw(); const e = main.querySelector(`[data-id="${CSS.escape(id)}"]`); if (e && y != null) scrollBy(0, e.getBoundingClientRect().top - y); }, more: () => { shown += 25; draw(); },
  want: k => { if (k === undefined) return show(head('وش تبي؟') + `<div class="grid"><button data-do="want:mine">${icon('star')}موردينك</button>${Object.entries(WANT).map(([c, [t]]) => `<button data-do="want:${c}">${icon(c)}${t}</button>`).join('')}</div>`); want = k; shown = 14; open.clear(); if (!sheet.hidden) close(); draw(); scrollTo(0, 0); },
  hotel: () => { if (at) measure(hotel); show(head('الفندق') + `<section class="c"><div class="head"><span class="tile">${icon('hotel')}</span><div><p class="nm">${esc(hotel.full)}</p><bdi lang="zh">${esc(hotel.z)}</bdi></div></div>${at ? `<div class="far"><span>${far(hotel)}</span></div>` : ''}<div class="do"><a class="key" data-go="hotel" href="${esc(route(hotel))}" target="_blank" rel="noopener">${icon('go')}ودّني</a><button class="alt" data-do="sign:hotel">${icon('car')}للسائق</button></div></section>`); },
  sign: id => { const o = byId(id); show(head('') + `<div class="zh" lang="zh"><p>${o.in_ && o.k !== 'm' ? '请问，这家店怎么走？' : o.about ? '请帮我找这个地方：' : '请送我到这里：'}</p><b>${esc(o.z || o.a || o.l)}</b>${o.a ? `<span>${esc(o.a)}</span>` : '<span>佛山市</span>'}${o.p ? `<span>电话 ${esc(o.p[0])}</span>` : ''}</div><p class="ar">${o.in_ && o.k !== 'm' ? 'اعرض الشاشة لأي موظف: تسأله وين هذا المحل.' : 'اعرض الشاشة للسائق.'}</p>`, 'sign'); },
  icon: () => { carry(true); show(head('ضعه على شاشة جوالك') + `<div class="pick">${icon('share')}<span><b>1. اضغط زر المشاركة</b><small>أسفل المتصفح أو أعلاه</small></span></div><div class="pick">${icon('plus')}<span><b>2. إضافة إلى الشاشة الرئيسية</b><small>ثم «إضافة»</small></span></div><p class="hint" style="padding:14px 4px">بعدها يفتح كتطبيق على مكانك مباشرة. لا ترسل الأيقونة أو رابطها لأحد.</p>`); },
  maps: k => { const [app, id] = k.split('~'); setting('maps', app); close(); draw(); window.open(route(byId(id)), '_blank', 'noopener'); }, close, compass: () => compass(true), try: () => { waiting(); act.again(); },
  inn: () => { if (!hotel) { at = { hotel: true }; return; } at = { x: hotel.X, y: hotel.Y, acc: 0, hotel: true }; status('off', 'المسافات من الفندق، وليست من مكانك'); draw(); }
};
document.addEventListener('click', e => {
  touched = Date.now(); if (read(LOOK, 0)) compass(); const g = e.target.closest('a[data-go]');
  if (g) { const id = g.dataset.go; if (!setting('maps')) { e.preventDefault(); show(head('وين تفتح الطريق؟') + `<button class="pick" data-do="maps:apple~${esc(id)}">${icon('map')}<span><b>خرائط Apple</b><small>بلغة جوالك، وتبحث بالاسم</small></span></button><button class="pick" data-do="maps:amap~${esc(id)}">${icon('car')}<span><b>Amap</b><small>بالصيني، والأدق داخل الصين</small></span></button><p class="hint" style="padding:12px 4px">نسألك مرة واحدة.</p>`); } else g.href = route(byId(id)); return; }
  const b = e.target.closest('[data-do]'); if (!b) return; const [k, ...v] = b.dataset.do.split(':'); act[k]?.(v.length ? v.join(':') : undefined);
});
addEventListener('scroll', () => { touched = Date.now(); }, { passive: true }); addEventListener('keydown', e => e.key === 'Escape' && close());

// ---- which way: the phone's compass, asked for once
const COMPASS = 'DeviceOrientationEvent' in window && matchMedia('(pointer:coarse)').matches; let turning = 0, listening = false;
async function compass(asked) {
  if (listening || !COMPASS) return; const P = DeviceOrientationEvent.requestPermission; listening = true;
  try { if (P && await P.call(DeviceOrientationEvent) !== 'granted') { listening = false; if (asked) toast('اسمح بالحركة والاتجاه ليظهر السهم.'); save(LOOK, 0); return; } } catch { listening = false; return; }
  save(LOOK, 1); const turn = e => { const h = e.webkitCompassHeading ?? (e.absolute && e.alpha != null ? 360 - e.alpha : null); if (h == null || turning) return; turning = requestAnimationFrame(() => { turning = 0; main.dataset.compass = '1'; main.style.setProperty('--h', Math.round(h + (screen.orientation?.angle || 0))); }); };
  addEventListener('ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation', turn); if (asked) setTimeout(() => main.dataset.compass || toast('البوصلة لا تعمل على هذا الجهاز.'), 1500);
}

// ---- where he is
function start() {
  const g = navigator.geolocation; if (!g) return lost(0); if (watch != null) g.clearWatch(watch);
  g.getCurrentPosition(took, () => { }, { enableHighAccuracy: false, maximumAge: 60000, timeout: 6000 }); watch = g.watchPosition(took, e => lost(e.code), { enableHighAccuracy: true, maximumAge: 1000, timeout: 27000 });
}
function took(p) {
  const c = p.coords, f = { lng: c.longitude, lat: c.latitude, acc: Math.round(c.accuracy), t: Date.now() }; if (fix && !fix.old && f.acc > 2.5 * fix.acc && f.t - fix.t < 20000) return; // a rough reading never replaces a fresh sharp one
  fix = f; save(KEEP, f); settle();
}
function settle() {
  if (!fix || !L.length) return; const [x, y] = project(fix.lng, fix.lat); at = { x, y, acc: fix.acc }; const min = Math.round((Date.now() - fix.t) / 6e4), a = fix.acc < 995 ? `${fix.acc} م` : `${(fix.acc / 1000).toFixed(1)} كم`;
  if (Math.hypot(x, y) > 9e4) status('off', 'أنت خارج فوشان الآن'); else if (fix.old) status('wait', min < 1 ? 'مكانك قبل لحظات، أحدّثه…' : `مكانك قبل ${min} د، أحدّثه…`); else if (fix.acc > 900) status('off', `موقعك تقريبي ± ${a}. شغّل «الموقع الدقيق» لـ Safari من الإعدادات.`); else status('ok', `مكانك محدد ± ${a}`);
  const moved = drawn && !drawn.hotel ? Math.hypot(x - drawn.x, y - drawn.y) : Infinity, busy = Date.now() - touched < 12000 && (open.size || scrollY > 120); if (moved > (busy ? 90 : Math.max(10, Math.min(35, fix.acc / 2)))) draw(); else numbers();
}
let no = null; const waiting = () => { main.innerHTML = `<section class="big wait"><span class="ring">${icon('here')}</span><h1>أحدد مكانك…</h1></section>`; };
function lost(codeNo) {
  no = codeNo;
  if (fix && !fix.old && codeNo !== 1) return status('off', 'الإشارة ضعيفة. هذا آخر مكان لك.'); if (codeNo !== 1 && at) return status('off', 'ما وصلت الإشارة. هذا آخر مكان لك.'); if (watch != null && codeNo === 1) { navigator.geolocation.clearWatch(watch); watch = null; }
  status('off', codeNo === 1 ? 'الموقع مقفل' : 'ما وصلت إشارة الموقع'); if (at && codeNo !== 1 || main.querySelector('.lock')) return; // the code box is never wiped
  main.innerHTML = `<section class="big"><span class="ring">${icon('here')}</span><h1>${codeNo === 1 ? 'افتح الموقع لهذه الصفحة' : 'ما قدرنا نحدد مكانك'}</h1><p>${codeNo === 1 ? 'الإعدادات، ثم الخصوصية والأمن، ثم خدمات الموقع، ثم مواقع Safari: «أثناء الاستخدام» مع «الموقع الدقيق». وبعدها ارجع واضغط الزر.' : 'قرّب من باب أو شباك واضغط الزر.'}</p><button class="key" data-do="try">${icon('here')}حدد مكاني</button><button class="wide" data-do="inn">${icon('hotel')}اعرض الأقرب للفندق</button></section>`;
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && L.length && watch != null && Date.now() - (fix?.t || 0) > 15000) start(); });

// ---- opening
if (location.search) history.replaceState(null, '', location.pathname + location.hash);
if ('serviceWorker' in navigator && window.top === window) { navigator.serviceWorker.register('sw.js').then(r => r.update()).catch(() => { }); navigator.serviceWorker.ready.then(r => setTimeout(() => r.active.postMessage('fill'), 4000)); navigator.storage?.persist?.().catch(() => { }); }
const old = read(KEEP, null); if (old && Date.now() - old.t < 30 * 6e4) fix = { ...old, old: true };
const osm = fetch('places.json').then(r => r.json()); if (localStorage.getItem('fa516.key') || /^#k-/.test(location.hash)) start(); // the phone looks for him while the list opens
const v = await unlock('near.bin', main, true), hide = new Set(v.hide); code = v.code; LEFT = v.left; if (watch == null) start();
wx = v.wx; rest_ = v.rest; hotel = { ...place({ i: 'hotel', t: ['الفندق'], c: ['hotel'], ...v.hotel, k: 's' }, true), full: v.hotel.t }; L = v.list.map(p => place(p, true)).concat(mineNow()); const place_ = () => { if (at?.hotel) act.inn(); else if (fix) settle(); else { if (main.querySelector('.lock')) waiting(); if (no != null) lost(no); } }; place_();
try { L = L.concat((await osm).list.filter(p => !hide.has(p.i)).map(p => place(p, false))); } catch { /* his own suppliers are enough to start */ } drawn = null; if (at) place_();
document.documentElement.dataset.ready = '1';
if (window.top === window && !navigator.connection?.saveData) setTimeout(() => { if (!W) reader().postMessage({ keep: true }); }, 7000); // the sign reader comes down quietly, once
$('#cam').addEventListener('click', () => reader().postMessage({})); // and wakes while he frames the sign
