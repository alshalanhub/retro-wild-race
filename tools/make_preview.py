#!/usr/bin/env python3
"""Build preview/index.html from a branch's index.html (owner-approved preview link).
Usage: git show feature/vX:index.html > /tmp/i.html && python3 tools/make_preview.py /tmp/i.html "1.15"
The preview never registers the service worker and has no install manifest, so it can't replace the live game."""
import sys, re
src, label = sys.argv[1], sys.argv[2]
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
open('preview/index.html', 'w', encoding='utf-8').write(s)
print('ok')
