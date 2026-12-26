// Hosted copy only: supplier data travels encrypted (AES-256-GCM, key from the code by PBKDF2-SHA256).
// After the first unlock the phone keeps the derived key, so the code is typed once and it opens offline.
// A private link may carry the code after the #, which browsers never send to the server: #k-CODE opens the first page, #k-CODE-me opens the map around him.
const KEY = 'fa516.key', ROUNDS = 600000, b64 = u => btoa(String.fromCharCode(...u)), raw = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const bytes = async (code, salt) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ROUNDS }, await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']), 256));
const read = async (box, k) => JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: box.slice(16, 28) }, await crypto.subtle.importKey('raw', k, 'AES-GCM', false, ['decrypt']), box.slice(28))));
export const tidy = s => s.toUpperCase().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');

const link = () => /^#k-([0-9a-z-]{16,30}?)(-me)?$/i.exec(location.hash);
export async function unlock(url, el, plain) { // plain: the page that opens on his place has no inner addresses
  const l = link(); try { return await open(url, el, l?.[1]); } finally { if (l) history.replaceState(null, '', plain ? location.pathname : l[2] ? '#m-me' : '#home'); } // the code does not stay in the address
}
async function open(url, el, given) {
  const r = await fetch(url); if (!r.ok) throw Error('vault'); const box = new Uint8Array(await r.arrayBuffer());
  const with_ = async code => { const k = await bytes(tidy(code), box.slice(0, 16)), v = await read(box, k); try { localStorage.setItem(KEY, b64(k)); } catch { /* asks again next time */ } return v; };
  try { const k = localStorage.getItem(KEY); if (k) return await read(box, raw(k)); } catch { /* new code or first visit */ }
  if (given) try { return await with_(given); } catch { /* an old link: ask */ }
  el.innerHTML = `<form class="lock"><h1>أطلس فوشان 516</h1><p class="hint">اكتب رمز الفتح مرة واحدة على هذا الجهاز.</p><input id="code" dir="ltr" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX" aria-label="رمز الفتح"><button class="wide">افتح الأطلس</button><p class="state none" role="alert"></p></form>`;
  return new Promise(done => { const f = el.querySelector('form'), msg = f.querySelector('.state'), go = f.querySelector('button');
    f.onsubmit = async e => { e.preventDefault(); go.disabled = true; msg.textContent = 'نفتحه…'; await new Promise(r => setTimeout(r, 30));
      try { done(await with_(f.code.value)); }
      catch { msg.textContent = 'الرمز غير صحيح.'; go.disabled = false; f.code.select(); } }; });
}
