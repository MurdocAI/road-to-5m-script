#!/usr/bin/env python3
"""Gera scoremer-late-goal-alert.user.js (carregador + versão embutida) a partir de core.js.

Publicar uma versão nova:
  1. editar core.js e subir a versão na 1.ª linha ("// CORE x.y") e no VER
  2. python3 build.py
  3. commit + push (core.js e scoremer-late-goal-alert.user.js)
O servidor apanha a versão nova sozinho (≤ 15 min + recarga num momento calmo).
"""
import re
core = open('core.js', encoding='utf-8').read()
m = re.match(r"// CORE (\d+(?:\.\d+)*)", core)
assert m, "core.js tem de começar por '// CORE x.y'"
ver = m.group(1)
assert f"const VER = 'v{ver} ·" in core, f"VER no core.js tem de ser v{ver}"
body = core.split('\n', 1)[1]
tpl = open('loader.tpl.js', encoding='utf-8').read()
out = tpl.replace('{{VER}}', ver).replace('{{CORE}}', body.rstrip('\n'))
open('scoremer-late-goal-alert.user.js', 'w', encoding='utf-8').write(out)
print('OK', ver, len(out), 'bytes')
