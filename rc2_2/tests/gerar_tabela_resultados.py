#!/usr/bin/env python3
"""Gera docs/RESULTADOS_TUV.md (esperado × obtido) a partir dos JSON das suítes. Não inventa resultado: só lê os logs."""
import json, os
B = os.path.join(os.path.dirname(__file__), '..')
def ler(n):
    d = json.load(open(os.path.join(B, 'evidencias', n), encoding='utf-8'))
    return d['resultados'] if isinstance(d, dict) else d
def cel(x): return str(x or '').replace('|', '/').replace('\n', ' ')[:260]
S = [('T — regressão do parecer RC 2.0 (unidade, Node)', 'resultado_T.json'), ('U — ordem complementar UX/CCT/2027 (unidade, Node)', 'resultado_U.json'),
     ('V — ordem RC 2.2 (unidade, Node)', 'resultado_V.json'), ('E2E — navegador (T20/T21/T22)', 'resultado_e2e.json'),
     ('E2E — navegador complementar (U)', 'e2e_ux_resultados.json'), ('E2E — navegador RC 2.2 (V)', 'resultado_e2e_v.json')]
L = ['# Resultados T/U/V — esperado × obtido (RC 2.2)', '', '> Gerado por `python3 tests/gerar_tabela_resultados.py` a partir dos logs JSON em `evidencias/`. Ambiente: Node (VM) e Chromium headless (Playwright) em Linux, rede desligada. **Windows 11 Edge/Chrome não foi testado (U15/V18 PENDENTES).**', '']
tot = ok = 0
for t, f in S:
    r = ler(f); n = sum(1 for x in r if x['ok']); tot += len(r); ok += n
    L += ['## ' + t + ' — ' + str(n) + '/' + str(len(r)), '', '| ID | Caso | Esperado | Obtido | Resultado |', '|---|---|---|---|---|']
    for x in r: L.append('| ' + x['id'] + ' | ' + cel(x['titulo']) + ' | ' + cel(x.get('esperado', '(ver título)')) + ' | ' + cel(x['obtido']) + ' | ' + ('PASS' if x['ok'] else '**FAIL**') + ' |')
    L.append('')
L += ['## Pendentes (não executados — não declarados como PASS)', '', '| ID | Motivo |', '|---|---|',
      '| U15 / V18 | Edge e Chrome no Windows 11 (file://, offline, geração, cancelamento, recarga, PDF, XLSX, backup): exige máquina Windows. Executar pela equipe. |',
      '| U19 / V19 (parte humana) | Teste com gerente real e comparação com casos reais do DP: o roteiro foi automatizado (V19), a validação humana não. |', '',
      'Total automatizado: **' + str(ok) + ' de ' + str(tot) + '** verificações passaram.']
open(os.path.join(B, 'docs', 'RESULTADOS_TUV.md'), 'w', encoding='utf-8').write('\n'.join(L) + '\n')
print(ok, 'de', tot)
