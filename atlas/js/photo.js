// Where a photo was taken, read from the photo itself on this phone. Nothing is uploaded. JPEG and HEIC both carry the same little TIFF block after the word "Exif".
export async function placeOf(file) {
  const u = new Uint8Array(await file.arrayBuffer()), v = new DataView(u.buffer); let i = -1;
  while ((i = u.indexOf(0x45, i + 1)) >= 0) if (u[i + 1] === 0x78 && u[i + 2] === 0x69 && u[i + 3] === 0x66 && !u[i + 4] && !u[i + 5]) { const r = block(v, i + 6); if (r) return r; }
  return null;
}
function block(v, at) { // at: the byte order mark every offset counts from
  try {
    const le = v.getUint16(at) === 0x4949; if (!le && v.getUint16(at) !== 0x4d4d || v.getUint16(at + 2, le) !== 42) return null;
    const dir = off => { const m = new Map(), n = v.getUint16(at + off, le); if (n > 400) return m; for (let k = 0; k < n; k++) { const e = at + off + 2 + k * 12; m.set(v.getUint16(e, le), { n: v.getUint32(e + 4, le), e: e + 8, off: v.getUint32(e + 8, le) }); } return m; };
    const ratio = (t, k = 0) => { const p = at + t.off + k * 8, b = v.getUint32(p + 4, le); return b ? v.getUint32(p, le) / b : 0; }, word = t => { let s = ''; for (let k = 0; k < Math.min(t.n, 40); k++) s += String.fromCharCode(v.getUint8((t.n > 4 ? at + t.off : t.e) + k)); return s.replace(/\0.*$/, ''); };
    const top = dir(v.getUint32(at + 4, le)), g = top.get(0x8825) && dir(top.get(0x8825).off); if (!g?.get(2) || !g.get(4)) return null;
    const deg = t => ratio(t) + ratio(t, 1) / 60 + ratio(t, 2) / 3600, lat = deg(g.get(2)) * (g.get(1) && word(g.get(1)) === 'S' ? -1 : 1), lng = deg(g.get(4)) * (g.get(3) && word(g.get(3)) === 'W' ? -1 : 1); if (!lat && !lng || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
    let t = NaN; if (g.get(0x1d) && g.get(7)) t = Date.parse(`${word(g.get(0x1d)).replace(/:/g, '-')}T00:00:00Z`) + (ratio(g.get(7)) * 3600 + ratio(g.get(7), 1) * 60 + ratio(g.get(7), 2)) * 1000; // satellite time, already UTC
    if (!(t > 0)) { const x = top.get(0x8769) && dir(top.get(0x8769).off).get(0x9003), s = x && word(x), z = top.get(0x8769) && dir(top.get(0x8769).off).get(0x9011), w = z && word(z); if (s) t = Date.parse(s.replace(/^(\d+):(\d+):(\d+) /, '$1-$2-$3T') + (/^[+-]\d\d:\d\d$/.test(w) ? w : '+08:00')); }
    const acc = g.get(0x1f) ? ratio(g.get(0x1f)) : 30; return { lng, lat, acc: acc > 0 && acc < 5000 ? acc : 30, t: t > 0 ? t : 0 };
  } catch { return null; } // cut short or damaged: as if it had none
}
