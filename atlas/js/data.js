// Joins the frozen Atlas records (data.json) with the evidence layer (plus.json). Never edits either.
import { project, unproject, decode, inside, snap } from './geo.js';

export const CATS = [
  ['sofa', 'أثاث', 'اثاث كنب كنبه صوفا جلسات سرير اسره كراسي كرسي طاولات طاوله طعام نوم مراتب furniture sofa couch bed chair table 家具 沙发 床 椅'],
  ['door', 'أبواب', 'باب ابواب اباب مدخل door doors entrance 门 木门 铝木门'],
  ['cabinet', 'خزائن', 'خزائن خزانه خزانات كبت كبتات دولاب دواليب نجاره كسوات cabinet wardrobe closet joinery panels 柜 衣柜 护墙板'],
  ['basin', 'مغاسل', 'مغاسل مغسله حمام حمامات صحي صحيه بانيو شاور دش مرحاض vanity basin sink bathroom bath shower sanitary 浴室 卫浴 洗手盆'],
  ['kitchen', 'مطابخ', 'مطبخ مطابخ kitchen kitchens 厨房 橱柜'],
  ['tile', 'سيراميك', 'سيراميك بورسلان بلاط ارضيات ارضيه موزاييك tile tiles ceramic porcelain 瓷砖 陶瓷'],
  ['stone', 'رخام', 'رخام حجر سنترد كوارتز marble stone 石材 大理石 岩板'],
  ['light', 'إنارة', 'اناره اضاءه ثريا ثريات لمبات light lighting lamp 灯 灯饰 照明'],
  ['fabric', 'ستائر', 'ستائر ستاره قماش اقمشه سجاد مفروشات curtain curtains fabric carpet rug textile 窗帘 布 布艺 地毯'],
  ['machine', 'أجهزة', 'اجهزه جهاز ثلاجه غساله فرن تكييف appliance appliances 家电 电器'],
  ['outdoor', 'خارجي', 'خارجي خارجيه حديقه مظلات مظله سواتر حوش سطح outdoor garden pergola 户外 遮阳']
];
export const CAT = Object.fromEntries(CATS.map(c => [c[0], c[1]]));

const AREA_WORDS = {
  'Shiwan/Chancheng': 'شيوان شوان شيوان تشانتشنغ شانشنغ chancheng 禅城', 'Guicheng/Xiaxi': 'قويتشنغ كويتشنغ غويتشنغ نانهاي nanhai 南海 xiaxi 夏西', 'Nanzhuang': 'نانتشوانغ نانزوانغ',
  'Lecong': 'لتسونغ ليكونغ لوكونغ لسونغ شونده shunde 顺德', 'Longjiang': 'لونغجيانغ لونقجيانق لونجيانغ شونده shunde 顺德', 'Jiujiang': 'جيوجيانغ جوجيانغ نانهاي nanhai 南海',
  'Dali': 'داليي دالي نانهاي nanhai 南海', 'Lishui': 'ليشوي نانهاي nanhai 南海', 'Shishan': 'شيشان نانهاي nanhai 南海', 'Leping': 'لبينغ ليبينغ سانشوي sanshui 三水', 'Beijiao': 'بيجياو شونده shunde 顺德',
  'Chencun': 'تشنتسون تشينكون شونده shunde 顺德', 'Xingtan': 'شينغتان شونده shunde 顺德', 'Ronggui': 'رونغقوي رونجوي شونده shunde 顺德', 'Xiqiao': 'شيتشياو سيتشياو نانهاي nanhai 南海', 'Danzao': 'دانزاو دانتساو نانهاي nanhai 南海'
};

export const norm = v => String(v ?? '').normalize('NFKC').toLowerCase()
  .replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
  .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const bare = t => t.length > 4 && t.startsWith('ال') ? t.slice(2) : t;
const han = s => /[\u4e00-\u9fff]/.test(s || '');

export function join(data, plus, geo, G) {
  const towns = geo.towns.map(t => ({ ...t, rings: t.p.map(p => decode(p, 4)), xy: project(...t.c) }));
  const byArea = Object.fromEntries(towns.filter(t => t.a).map(t => [t.a, t]));
  const anchor = Object.fromEntries(data.regions.map(r => [r.area, project(r.lng, r.lat)]));
  const teamOf = Object.fromEntries(data.regions.map(r => [r.area, r.team]));
  const make = (r, i, e = {}) => {
    const v = e.v || {}, l = e.l;
    const area = (l && l.area) || (r.area === 'غير محدد' ? null : r.area);
    const zhSrc = r.sourceAddr.find(han), text = e.d || v.a || r.address || zhSrc || r.sourceAddr[0] || '';
    const state = !text ? 'none' : (v.s === 'ok' || r.verified) ? 'ok' : 'ask';
    const o = {
      id: r.id, i, name: e.n || r.name, full: r.name.replace(/\(([^)]*)$/, '($1)'), zh: r.zh && r.zh !== r.name ? r.zh : (v.zh && han(v.zh) ? v.zh : ''), cats: e.c, tags: r.tags,
      area, town: byArea[area] || null, team: area ? (teamOf[area] || 'other') : 'unknown', market: r.type !== 'مورد',
      picked: r.chosen.some(c => c !== 'غيرهم'), by: r.chosen.filter(c => c !== 'غيرهم'),
      addr: text, addrZh: han(text), tr: !!e.tr, state, kw: v.k || '', why: v.w || '', warn: v.t || '', brief: v.q || v.t || '', say: v.m || '', phones: v.p || [], wx: v.c || '', baidu: v.b || '',
      hours: e.h || null, loc: l || null, raw: r
    };
    if (l) { [o.x, o.y] = project(l.lng, l.lat); o.grade = l.g; } else o.grade = 'U';
    const cw = CATS.filter(c => e.c.includes(c[0])).map(c => c[2] + ' ' + c[1]).join(' ');
    o.key = norm([o.name, r.name, r.zh, v.zh, ...r.aliases].join(' '));
    o.nameKey = norm([o.name, r.zh].join(' '));
    o.hay = norm([o.key, cw, ...r.tags, area, o.town?.zh, o.town?.n, AREA_WORDS[area], text, r.address, ...r.sourceAddr, v.k].join(' '));
    o.words = [...new Set(o.key.split(' ').map(bare))];
    const sks = t => norm(t).split(' ').filter(w => /^[a-z]{3,}$/.test(w)).map(w => [skeleton(w), w.length]).filter(w => w[0].length > 1);
    o.skName = sks(o.name); o.skel = sks(r.aliases.join(' '));
    return o;
  };
  const list = data.records.map((r, i) => make(r, i, plus.rec[r.id])), parts = [];
  for (const o of list) { // a second place of the same supplier (a factory beside the showroom): part of his card, never a supplier of its own
    const e = plus.rec[o.id]?.alt; if (!e) continue; const q = make({ ...o.raw, id: `${o.id}-${e.k}`, area: e.area, address: '', sourceAddr: [], verified: true, status: e.v.w, note: '' }, o.i, { c: o.cats, v: { ...e.v, zh: o.zh }, l: e.l });
    q.of = o.id; q.kind = e.name; q.kindZh = e.zh; q.name = `${o.name} · ${e.name}`; o.part = q; o.hay += ' ' + norm(`${e.name} مصنع factory ${e.zh} ${q.addr} ${e.area} ${q.town?.zh}`); parts.push(q);
  }
  const { unknown, ...groups } = data.teams, teams = { ...groups, other: { color: unknown.color, ...plus.other }, unknown };
  const hotel = { id: 'hotel', name: 'الفندق', lng: data.hotel.lng, lat: data.hotel.lat, addr: data.hotel.address, title: data.hotel.title };
  [hotel.x, hotel.y] = project(hotel.lng, hotel.lat);
  return { list, parts, people: [...new Set(list.flatMap(o => o.by))], byId: Object.fromEntries([...list, ...parts].map(o => [o.id, o])), towns, byArea, anchor, teams, hotel, plan: plus.plan, sources: plus.sources, baseline: data.source, me: plus.me || {},
    readdress(o, a) { // an address the supplier sent and the owner pasted: it replaces ours, and stands in its town until someone pins the door
      const t = townIn(this, a), w = t && unproject(...(anchor[t.a] || t.xy)), blank = o.state === 'none'; o.addr = a; o.addrZh = han(a); o.kw = a; o.state = 'ok'; o.given = true; if (blank) o.warn = o.brief = '';
      if (!t) return; o.town = t; o.area = t.a; o.team = teamOf[t.a] || 'other'; o.grade = 'D'; o.loc = { g: 'D', lng: w.lng, lat: w.lat, r: 5000, how: 'البلدة من العنوان الذي أضفته', src: 'العنوان نفسه', area: t.a }; [o.x, o.y] = project(w.lng, w.lat);
    },
    own(id, v, pin) { // a supplier added on the phone, joined exactly like the others
      const t = pin ? townAt(this, ...project(pin.lng, pin.lat)) : townIn(this, v.a), a = t?.a || null, c = !pin && a && anchor[a], w = c && unproject(...c);
      const o = make({ id, name: v.n, zh: v.z || '', area: a, address: '', type: 'مورد', chosen: [], aliases: [], tags: [], sourceAddr: v.q ? [v.q] : [], status: 'أضفته أنت', note: '' }, 1000 + (v.t || 0), { c: v.c?.length ? v.c : ['sofa'], v: { a: v.a || '', p: v.f || [], k: v.z || '' },
        l: w ? { lng: w.lng, lat: w.lat, g: 'D', r: 2500, how: 'البلدة من العنوان الذي أضفته', src: 'العنوان نفسه', area: a } : null }); if (t && !o.town) o.town = t; o.mine = true; o.added = v.t; return o;
    } };
}
const townIn = (A, s) => s ? A.towns.find(t => t.a && t.zh && s.includes(t.zh)) || null : null;

// Where a supplier counts from: the owner's own pin beats every map source
export function place(o, mark) {
  if (mark?.p) { const [x, y] = project(mark.p.lng, mark.p.lat); return { x, y, g: 'P', r: Math.max(30, mark.p.acc || 60), lng: mark.p.lng, lat: mark.p.lat }; }
  return o.loc ? { x: o.x, y: o.y, g: o.grade, r: o.loc.r, lng: o.loc.lng, lat: o.loc.lat } : null;
}
export const townAt = (A, x, y) => A.towns.find(t => t.rings.some(r => inside(r, x, y))) || null;

// ---- search -------------------------------------------------------------
const FLAGS = { 'مؤكد': 'ok', 'موكد': 'ok', 'مؤكده': 'ok', 'موكده': 'ok', confirmed: 'ok', 'مفتوح': 'open', 'فاتح': 'open', open: 'open', 'اختيارنا': 'pick', 'اختياراتنا': 'pick', 'اختياري': 'pick', 'نجمه': 'pick', 'قريب': 'near', 'الاقرب': 'near', 'اقرب': 'near', 'قريبه': 'near', near: 'near', 'سوق': 'market', 'اسواق': 'market', 'مجمع': 'market', market: 'market', mall: 'market' };
const lev = (a, b, max) => {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let p = Array.from({ length: b.length + 1 }, (_, i) => i), pp;
  for (let i = 1; i <= a.length; i++) {
    const c = [i]; let lo = i;
    for (let j = 1; j <= b.length; j++) {
      c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], pp[j - 2] + 1);
      lo = Math.min(lo, c[j]);
    }
    if (lo > max) return max + 1; pp = p; p = c;
  }
  return p[b.length];
};
// Arabic spelling of a Latin name (باك -> PAK, لوفر -> Louvre): compare consonant skeletons
const SK = { b: 'b', p: 'b', t: 't', d: 'd', f: 'f', v: 'f', g: 'k', j: 'k', k: 'k', q: 'k', c: 'k', l: 'l', m: 'm', n: 'n', r: 'r', s: 's', z: 'z', x: 'ks', S: 'S', C: 'S',
  'ب': 'b', 'پ': 'b', 'ت': 't', 'ط': 't', 'ث': 's', 'د': 'd', 'ض': 'd', 'ذ': 'z', 'ف': 'f', 'ڤ': 'f', 'ج': 'k', 'ق': 'k', 'ك': 'k', 'غ': 'k', 'خ': 'k', 'چ': 'S', 'گ': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ر': 'r', 'س': 's', 'ص': 's', 'ز': 'z', 'ظ': 'z', 'ش': 'S' };
export const skeleton = w => [...w.replace(/sh/g, 'S').replace(/ch/g, 'C').replace(/zh/g, 'z').replace(/ph/g, 'f').replace(/c(?=[eiy])/g, 's').replace(/(.)\1+/g, '$1')].map(c => SK[c] || '').join('');
const arabic = w => /[\u0600-\u06ff]/.test(w);
const catWords = CATS.map(c => [c[0], new Set(norm(c[1] + ' ' + c[2]).split(' ').map(bare))]);

const sk = (t, o) => {
  const k = skeleton(t); if (k.length < 2) return 0; let best = 0;
  for (const [l, v] of [[o.skName, 58], [o.skel, 46]]) for (const [w, n] of l) if (w === k) best = Math.max(best, v - Math.min(14, 2 * Math.abs(n - t.length)));
  return best || (k.length > 2 && [...o.skName, ...o.skel].some(([w]) => w.startsWith(k) || w.length > 2 && k.startsWith(w)) ? 32 : 0);
};

export function parse(q, people = []) { // people: who picked, read from the records and never written here
  const out = { cats: [], flags: [], rest: [], by: null };
  for (const w0 of norm(q).split(' ').filter(Boolean)) {
    const w = bare(w0), who = people.find(n => norm(n) === w0); if (who) { out.by = who; continue; }
    if (FLAGS[w0] || FLAGS[w]) { out.flags.push(FLAGS[w0] || FLAGS[w]); continue; }
    const c = catWords.find(([, s]) => s.has(w));
    if (c) out.cats.push(c[0]); else out.rest.push(w);
  }
  return out;
}

export function search(A, q, now) {
  const p = parse(q, A.people), res = [];
  for (const o of A.list) {
    if (p.cats.length && !p.cats.every(c => o.cats.includes(c) || p.rest.length === 0 && o.key.includes(norm(q)))) continue;
    if (p.flags.includes('ok') && o.state !== 'ok') continue;
    if (p.flags.includes('pick') && !o.picked) continue;
    if (p.by && !o.by.includes(p.by)) continue;
    if (p.flags.includes('market') && !o.market) continue;
    if (p.flags.includes('open') && openState(o, now)?.open === false) continue;
    let score = p.cats.length ? 20 : 0, ok = true, kwS;
    for (const t of p.rest) {
      const kw = o.nameKey;
      if (kw.startsWith(t)) score += 100;
      else if (o.words.includes(t)) score += 90;
      else if ((' ' + kw).includes(' ' + t)) score += 80;
      else if (kw.replace(/ /g, '').includes(t)) score += 60;
      else if (o.key.includes(t)) score += 50;
      else if (o.hay.includes(t)) score += 15;
      else if (arabic(t) && (kwS = sk(t, o))) score += kwS;
      else if (arabic(t) && p.rest.length > 1 && skeleton(t).length < 2) score += 5; // يي, او: vowels carry nothing to compare
      else if (t.length > 3 && !han(t) && o.words.some(w => w.length > 3 && lev(t, w.slice(0, Math.max(t.length, w.length > t.length + 2 ? t.length : w.length)), t.length > 6 ? 2 : 1) <= (t.length > 6 ? 2 : 1))) score += 30;
      else { ok = false; break; }
    }
    if (ok) res.push({ o, score });
  }
  return { parsed: p, hits: res };
}

// ---- opening hours: only hours somebody published ------------------------
export function china(now = new Date()) { // wall clock in China, whatever the phone is set to
  const c = new Date(now.getTime() + 8 * 36e5);
  return { iso: c.toISOString().slice(0, 10), dow: c.getUTCDay(), h: c.getUTCHours() + c.getUTCMinutes() / 60 };
}
const DOW = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const hh = h => `${Math.floor(h)}:${String(Math.round(h % 1 * 60)).padStart(2, '0')}`;
export function openState(o, now) {
  const h = o.hours; if (!h) return null; const c = china(now), on = d => !h.d || h.d.includes(d % 7), at = h.o == null ? '' : ' ' + hh(h.o);
  let n = 1; while (n < 7 && !on(c.dow + n)) n++; const next = n === 1 ? 'غدًا' : DOW[(c.dow + n) % 7]; // the next day it really opens, Sundays skipped
  if (!on(c.dow)) return { open: false, shut: true, text: `مغلق اليوم، يفتح ${next}${at}` };
  if (h.o == null) return { text: '' };
  if (c.h < h.o) return { open: false, text: `يفتح اليوم${at}` };
  if (c.h >= h.c) return { open: false, text: `مغلق الآن، يفتح ${next}${at}` };
  return { open: true, text: `مفتوح حتى ${hh(h.c)}`, last: h.c - c.h < 1 };
}
export const closedOn = (o, iso) => { const d = new Date(iso + 'T00:00:00Z').getUTCDay(); return !!o.hours?.d && !o.hours.d.includes(d); };
export const hoursText = o => { const h = o.hours; if (!h) return ''; return [h.d ? (h.d.length === 7 ? 'كل يوم' : 'الاثنين إلى السبت') : '', h.o != null ? `${hh(h.o)} إلى ${hh(h.c)}` : ''].filter(Boolean).join('، '); };
export const dayName = iso => { const d = new Date(iso + 'T00:00:00Z'); return { dow: DOW[d.getUTCDay()], n: d.getUTCDate(), m: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'][d.getUTCMonth()] }; };

// ---- ready Chinese message ------------------------------------------------
export function message(o) {
  if (o.say) return o.say;
  const hi = '您好！我们是从科威特来的客户，正在佛山看货，想去贵公司展厅参观。';
  if (o.state === 'none') return `${hi}\n我们还没有您的准确地址，麻烦您回复：\n1. 请发微信定位（展厅入口位置）\n2. 完整地址：几栋、几楼、几号\n3. 接待人姓名和手机号\n4. 几点方便接待？\n谢谢！`;
  const a = o.addrZh ? `\n我们的地址记录：${o.addr}` : '';
  if (o.state === 'ok') return `${hi}${a}\n请帮忙确认：\n1. 几点方便接待？\n2. 接待人姓名和手机号\n3. 请发微信定位，方便司机导航\n谢谢！`;
  return `${hi}${a}\n请问展厅在这里吗？麻烦您回复：\n1. 请发微信定位（展厅入口位置）\n2. 完整地址：几栋、几楼、几号\n3. 接待人姓名和手机号\n4. 几点方便接待？\n谢谢！`;
}

// ---- a new supplier from whatever the owner has: a card's text, a WeChat message, an Amap share
const WHO = '联系人|联系电话|电话|手机|微信号|微信|邮编|营业时间|tel|mob(?:ile)?|phone|fax|wechat|whatsapp|e-?mail|هاتف|الهاتف|جوال|الجوال|واتساب', WHAT = '公司地址|展厅地址|展厅|工厂地址|工厂|门店地址|店铺地址|地址|公司名称|公司|品牌|add(?:ress)?|company|factory|showroom|name|العنوان|عنوان|الاسم|اسم|المصنع|المعرض';
const SKIP = new RegExp(`^(?:${WHO})(?:\\s*[:.].*)?$`, 'i'), LABEL = new RegExp(`^(?:${WHAT})\\s*[:.]\\s*`, 'i'), BREAK = new RegExp(`(?=(?:${WHO}|${WHAT})\\s*:)`, 'gi'), TAIL = new RegExp(`(?:^|[\\s,،])(?:${WHO})\\s*[:.]?\\s*$`, 'i');
const PLACE = '广东省|佛山市|佛山(?!市)|禅城区|南海区|顺德区|三水区|高明区|[\\u4e00-\\u9fff]{2}(?:镇|街道)', ADDR = new RegExp(`(?:省|市|区|县|镇|街道|大道|路|街|村|工业园|建材城|家具城|陶瓷城|广场|中心).*(?:\\d|号|栋|座|楼|层|铺|室)|(?:${PLACE}).*(?:村|工业区|工业园|路|道|街|城|园|区|中心|广场|对面|旁|线)`);
const FIRM = /[\u4e00-\u9fff()A-Za-z0-9·]{2,30}?(?:有限公司|分公司|公司|集团|厂(?![房区]))/;
export function readCard(text) {
  const out = { name: '', zh: '', addr: '', phones: [], place: readPlace(text), cats: [] }, tel = p => { if (!out.phones.includes(p)) out.phones.push(p); return '\n'; }; let firm = false;
  const t = String(text).normalize('NFKC').replace(/https?:\/\/\S+|\S+@\S+\.\w+|www\.\S+|【[^】]*】/g, '\n').replace(/-?\d{1,3}\.\d{3,}\s*[,،;\s]\s*-?\d{1,3}\.\d{3,}/g, '\n')
    .replace(/(?:\+?86[\s-]*)?(1[3-9]\d)[\s-]?(\d{4})[\s-]?(\d{4})(?!\d)/g, (_, a, b, c) => tel(`+86 ${a} ${b} ${c}`)).replace(/(?:\+?86[\s-]*)?\(?0?757\)?[\s-]?(\d{4})[\s-]?(\d{4})(?!\d)/g, (_, a, b) => tel(`+86 757 ${a} ${b}`)).replace(/(?<!\d)400[\s-]?(\d{3})[\s-]?(\d{4})(?!\d)/g, (_, a, b) => tel(`400-${a}-${b}`)).replace(BREAK, '\n');
  for (let s of t.split(/[\n\r|;]+/)) {
    s = s.trim().replace(/^[\s,،:.-]+|[\s,،:.-]+$/g, ''); if (SKIP.test(s)) continue; s = s.replace(LABEL, '').replace(/^位于/, '').replace(TAIL, '').trim(); if (s.length < 2) continue;
    if (!han(s)) { if (!out.name && /[A-Za-z\u0600-\u06ff]{2}/.test(s) && s.length < 60) out.name = s; continue; }
    const la = s.match(/^[A-Za-z][\w&.' -]{1,40}?(?=\s*[\u4e00-\u9fff])/); if (la) { out.name ||= la[0].trim(); s = s.slice(la[0].length).trim(); }
    const co = s.match(FIRM); if (co && !firm) { firm = true; out.zh = co[0]; s = `${s.slice(0, co.index)} ${s.slice(co.index + co[0].length)}`.trim(); } if (!s) continue;
    if (!ADDR.test(s)) { out.zh ||= s.slice(0, 40); continue; }
    const cut = s.search(new RegExp(PLACE)); if (cut > 1) { out.zh ||= s.slice(0, cut).trim(); s = s.slice(cut); } out.addr ||= s.slice(0, 200);
  }
  const words = new Set(norm(text).split(' ').flatMap(w => [w, bare(w), w.startsWith('و') ? bare(w.slice(1)) : w, w.startsWith('لل') ? w.slice(2) : w])); out.cats = CATS.filter(c => c[2].split(' ').some(w => han(w) ? (w.length > 1 ? text : out.zh).includes(w) : words.has(norm(w)))).map(c => c[0]); return out;
}
// Is it here already? Phone, name, address or spot, strongest reason first
const digits = s => String(s).replace(/\D/g, '').replace(/^86/, '').replace(/^0/, ''), core = s => String(s || '').normalize('NFKC').replace(/[\s()·,.-]/g, '').replace(/^(?:广东省?)?(?:佛山市?)?(?:南海区?|禅城区?|顺德区?|三水区?)?/, '').replace(/(?:有限责任公司|股份有限公司|有限公司|分公司|公司|集团|厂)$/, '').replace(/(?:建筑|装饰|材料|建材|家具|家居|门窗|门业|木门|木业|铝业|五金|科技|定制|全屋|实业|制造|品牌)+$/, '');
const road = s => String(s || '').normalize('NFKC').replace(/[\s()·,.-]/g, '').replace(/^(?:广东省?)?(?:佛山市?)?(?:南海区?|禅城区?|顺德区?|三水区?)?/, '');
const shared = (a, b) => { let best = 0, p = new Uint8Array(b.length + 1); for (let i = 1; i <= a.length; i++) { const c = new Uint8Array(b.length + 1); for (let j = 1; j <= b.length; j++) if (a[i - 1] === b[j - 1]) best = Math.max(best, c[j] = p[j - 1] + 1); p = c; } return best; };
export function twins(A, c, spot, now) {
  const tel = c.phones.map(digits), z = core(c.zh), a = road(c.addr), hit = c.name ? new Map(search(A, c.name, now).hits.map(h => [h.o.id, h.score])) : new Map(), n = norm(c.name), out = [];
  for (const o of A.list) {
    if (o.part && a.length > 3 && road(o.part.addr) === a) { out.push({ o, s: 92, why: `عنوان ${o.part.kind} نفسه` }); continue; }
    const oz = core(o.zh), oa = road(o.addrZh ? o.addr : ''), L = a.length > 5 && oa.length > 5 ? shared(a, oa) : 0, near = spot && o.p && 'AP'.includes(o.p.g) ? Math.hypot(o.p.x - spot.x, o.p.y - spot.y) : 1e9; let s = 0, why = ''; const say = (v, w) => { if (v > s) { s = v; why = w; } };
    if (tel.some(x => x.length > 7 && o.phones.some(y => digits(y) === x))) say(100, 'الهاتف نفسه'); if (z.length > 1 && oz.length > 1 && (z === oz || z.length > 2 && oz.includes(z) || oz.length > 2 && z.includes(oz))) say(z === oz ? 95 : 80, 'الاسم الصيني نفسه');
    if (n.length > 2 && o.nameKey.split(' ').length && (norm(o.name) === n || norm(o.name).replace(/ /g, '') === n.replace(/ /g, ''))) say(95, 'الاسم نفسه'); else if ((hit.get(o.id) || 0) >= 50 * n.split(' ').length && n.length > 2) say(70, 'الاسم قريب');
    if (a.length > 3 && oa.length > 3 && /\d/.test(a) && (a === oa || L > 6 && (a.includes(oa) || oa.includes(a)) && /\d/.test(oa))) say(90, 'العنوان نفسه'); else if (L > 5 && L >= .6 * Math.min(a.length, oa.length)) say(55, 'المجمع أو الشارع نفسه'); if (near < 45) say(60, 'المكان نفسه'); if (s) out.push({ o, s, why });
  }
  return out.sort((x, y) => y.s - x.s).slice(0, 3);
}

// Read a location out of whatever got pasted: coordinates, Apple/Google/Amap/Baidu long links
export function readPlace(s) {
  s = decodeURIComponent(String(s).replace(/%(?![0-9a-f]{2})/gi, '%25'));
  const ok = (lat, lng) => lat > 18 && lat < 54 && lng > 73 && lng < 136;
  const m = s.match(/!3d(-?\d{1,3}\.\d{3,})!4d(-?\d{1,3}\.\d{3,})/) || s.match(/(-?\d{1,3}\.\d{3,})\s*[,،，;\s]\s*(-?\d{1,3}\.\d{3,})/); if (!m) return null;
  let a = +m[1], b = +m[2]; if (!ok(a, b)) [a, b] = [b, a]; if (!ok(a, b)) return null;
  const sys = /baidu|bd09/i.test(s) ? 'bd' : /amap|autonavi|gaode|qq\.com|weixin|apple/i.test(s) ? 'gcj' : 'wgs';
  return { lat: a, lng: b, sys };
}
export { unproject, snap };
