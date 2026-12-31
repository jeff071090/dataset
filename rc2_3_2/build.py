#!/usr/bin/env python3
"""Monta o HTML único autocontido a partir de src/ (sem dependências externas).
Uso: python3 build.py [saida.html]"""
import hashlib, pathlib, sys
raiz = pathlib.Path(__file__).resolve().parent
src = raiz / 'src'
saida = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else raiz / 'dist' / 'NTW_Escala_CLT_RC2_3_2.html'
partes = [(src / 'head.html').read_text(encoding='utf-8').rstrip('\n')]
for f in sorted((src / 'js').glob('*.js')):
    partes.append(f.read_text(encoding='utf-8').rstrip('\n'))
partes.append((src / 'tail.html').read_text(encoding='utf-8'))
html = '\n'.join(partes)
saida.parent.mkdir(parents=True, exist_ok=True)
saida.write_bytes(html.encode('utf-8'))
sha = hashlib.sha256(html.encode('utf-8')).hexdigest()
(saida.parent / 'SHA256SUMS').write_text(f'{sha}  {saida.name}\n', encoding='utf-8')
print(saida, len(html.encode('utf-8')), 'bytes', sha)
