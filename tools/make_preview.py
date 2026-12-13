#!/usr/bin/env python3
"""Build preview/index.html from a branch's index.html (owner-approved preview link).
Usage: git show feature/vX:index.html > /tmp/i.html && python3 tools/make_preview.py /tmp/i.html "1.15"
The preview never registers the service worker and has no install manifest, so it can't replace the live game."""
import sys, re
src, label = sys.argv[1], sys.argv[2]
out = sys.argv[3] if len(sys.argv) > 3 else 'preview/index.html'
import os
os.makedirs(os.path.dirname(out), exist_ok=True)
s = open(src, encoding='utf-8').read()
def sub(old, new):
    global s
    if old not in s: sys.exit('missing: ' + old[:60])
    s = s.replace(old, new, 1)
sub("if('serviceWorker' in navigator&&location.protocol==='https:'){try{navigator.serviceWorker.register('sw.js').catch(()=>{})}catch(e){}}", "/* preview: no service worker */")
s = re.sub(r'<link rel="manifest"[^>]*>\n?', '', s)
s = s.replace('href="icon-', 'href="../icon-')
sub('<title>سباق البرية</title>', '<title>تجربة ' + label + ' - سباق البرية</title><meta name="robots" content="noindex">')
sub('<div id="hud" class="hide">', '<div id="pvb" style="position:fixed;bottom:max(6px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);z-index:60;background:#ff3b5c;color:#fff;font-weight:800;font-size:13px;padding:2px 12px;border-radius:999px;pointer-events:none">نسخة تجربة ' + label + '</div>\n<div id="hud" class="hide">')
# test-only perf probe: ?perf=1 shows frame timing; ?bot=1 lets the computer drive your cat. Off unless the URL asks.
PERF = "const PB=(()=>{const q=new URLSearchParams(location.search);return{on:q.has('perf'),bot:q.has('bot'),f:[],r:[],slow:0,raceF:0,done:null}})();"
sub("function frame(ts){", PERF + "\nfunction frame(ts){")
sub("render(G.paused?0:dt);", "{const _t0=performance.now();render(G.paused?0:dt);if(PB.on&&G.mode==='race'&&!G.paused&&G.player&&!G.player.finished){PB.f.push(dt*1000);PB.r.push(performance.now()-_t0);PB.raceF++;if(G.hitstop>0||G.nm>0||G.slow>0)PB.slow++}if(PB.on&&G.player&&G.player.finished&&!PB.done&&PB.f.length){const a=PB.f.slice().sort((x,y)=>x-y),r=PB.r.slice().sort((x,y)=>x-y),av=a.reduce((x,y)=>x+y,0)/a.length;PB.done='fps '+(1000/av).toFixed(0)+' | frame p50 '+a[a.length>>1].toFixed(1)+' p95 '+a[Math.floor(a.length*.95)].toFixed(1)+' max '+a[a.length-1].toFixed(0)+'ms | draw p50 '+r[r.length>>1].toFixed(1)+' p95 '+r[Math.floor(r.length*.95)].toFixed(1)+'ms | >33ms '+a.filter(x=>x>33.4).length+' | slowmo '+(100*PB.slow/PB.raceF).toFixed(1)+'% | race '+(PB.f.reduce((x,y)=>x+y,0)/1000).toFixed(1)+'s | dpr '+DPR+' | '+innerWidth+'x'+innerHeight;let e=document.getElementById('pbo');if(!e){e=document.createElement('div');e.id='pbo';e.style.cssText='position:fixed;top:4px;left:4px;right:4px;z-index:99;background:#000c;color:#7f7;font:12px monospace;padding:4px;pointer-events:none';document.body.appendChild(e)}e.textContent=PB.done}}")
sub("if(!isPlayer||G.auto){", "if(!isPlayer||G.auto||PB.bot){")
open(out, 'w', encoding='utf-8').write(s)
print('ok')
