#!/usr/bin/env python3
"""Packs the museum into one file that opens without a server: python3 tools/standalone.py  ->  light-museum.html"""
import re, os, gzip, base64, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); mods = {}
def load(name):
    if name in mods: return
    mods[name] = ''; s = open(f'{ROOT}/src/{name}').read(); names = []
    for d in re.findall(r"from '\./([\w-]+\.js)'", s): load(d)
    pick = lambda t: t.replace(' as ', ': ')
    if name == 'museum-main.js':
        for a, b in [("new Worker(new URL('./museum-worker.js', import.meta.url), { type: 'module' })", 'new Worker(workerURL())'), ("fetch(new URL('../museum/light.bin', import.meta.url))", 'packedLight()')]:
            assert s.count(a) == 1, a; s = s.replace(a, b)
    s = s.replace("import('./mesh.js')", "Promise.resolve(need('mesh.js'))")
    def again(m): names.extend(x.strip() for x in m[1].split(',')); return f"const {{{m[1]}}} = need('{m[2]}');"
    s = re.sub(r"export \{([^}]*)\} from '\./([\w-]+\.js)';", again, s)
    s = re.sub(r"import \* as (\w+) from '\./([\w-]+\.js)';", r"const \1 = need('\2');", s)
    s = re.sub(r"import \{([^}]*)\} from '\./([\w-]+\.js)';", lambda m: f"const {{{pick(m[1])}}} = need('{m[2]}');", s)
    s = re.sub(r'^export (?=(?:async )?(?:const|function|class) (\w+))', lambda m: (names.append(m[1]), '')[1], s, flags=re.M)
    left = re.findall(r'^\s*(?:import|export)\b.*|import\.meta', s, flags=re.M); assert not left, (name, left[:2])
    mods[name] = f"'{name}'(need) {{\n{s}\nreturn {{ {', '.join(names)} }};\n}}"
load('museum-main.js')
body = ',\n'.join(mods.values()); assert '</script' not in body.lower()
code = """'use strict';
const parts = {
%s
}, made = {}, need = n => made[n] ??= parts[n](need);
function workerURL() { return workerURL.u ??= URL.createObjectURL(new Blob([document.getElementById('code').textContent], { type: 'text/javascript' })); }
async function packedLight() { const b = Uint8Array.from(atob(document.getElementById('light').textContent.trim()), c => c.charCodeAt(0)); return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))); }
need(typeof document === 'undefined' ? 'museum-worker.js' : 'museum-main.js');
""" % body
light = base64.b64encode(gzip.compress(open(ROOT+'/museum/light.bin', 'rb').read(), 9, mtime=0)).decode()
h = open(ROOT+'/museum.html').read(); tag = '<script type="module" src="src/museum-main.js"></script>'; assert tag in h
h = h.replace(tag, f'<script type="text/plain" id="light">{light}</script>\n<script id="code">{code}</script>')
out = sys.argv[1] if len(sys.argv) > 1 else ROOT+'/light-museum.html'; open(out, 'w').write(h); print(out, round(len(h)/1e6, 1), 'MB')
