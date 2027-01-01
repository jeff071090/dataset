#!/usr/bin/env python3
"""Gera docs/RESULTADOS_TUV.md (esperado × obtido) a partir dos JSON das suítes. Não inventa resultado: só lê os logs."""
import json, os
B = os.path.join(os.path.dirname(__file__), '..')
def ler(n):
    d = json.load(open(os.path.join(B, 'evidencias', n), encoding='utf-8'))
    return d['resultados'] if isinstance(d, dict) else d
def cel(x): return str(x or '').replace('|', '/').replace('\n', ' ')[:260]
S = [('T — regressão do parecer RC 2.0 (unidade, Node)', 'resultado_T.json'), ('U — ordem complementar UX/CCT/2027 (unidade, Node)', 'resultado_U.json'),
     ('V — ordem RC 2.2 (unidade, Node)', 'resultado_V.json'), ('X — matriz da ordem RC 2.3 (unidade, Node)', 'resultado_X.json'), ('E2E — navegador (T20/T21/T22)', 'resultado_e2e.json'),
     ('E2E — navegador complementar (U)', 'e2e_ux_resultados.json'), ('E2E — navegador RC 2.2 (V)', 'resultado_e2e_v.json'), ('E2E — navegador RC 2.3 (X, recarga real file://)', 'e2e_x_resultados.json'), ('H — hotfix RC 2.3.1 (unidade, Node; inclui Apêndice A do parecer)', 'resultados_h.json'), ('E2E — navegador RC 2.3.1 (H: perfil real, cota, PDFs reais)', 'resultados_e2e_h.json'), ('E2E — navegador RC 2.3.2 (EMP, ex-Z: app/planilha em branco, cadastrar e excluir empresa)', 'resultados_e2e_emp.json'),
     ('W/Z — sprint RC 2.4 (unidade, Node; Apêndice A do CTO como asserções — 0/15 na RC 2.3.1)', 'resultados_w.json'), ('F — aceitação RC 2.4.1: identidade na importação (F01–F03), espaço/backup (F04), CCT no meio do mês (F05) — unidade, Node', 'resultados_f.json'), ('G06 — migração RC 2.3/2.3.1/2.3.2/2.4 → RC 2.4.1 e rollback (HTML congelado com hash conferido) (unidade, Node)', 'resultados_g06.json'),
     ('E2E — navegador RC 2.4.1 (F: importação pela interface, decisões, reabrir, verificar backup, toast/abas a 150%)', 'resultados_e2e_f.json'), ('E2E — navegador RC 2.4 (W: Worker real, cancelamento, callback atrasado, duas abas, modo memória, reabrir)', 'resultados_e2e_w.json'), ('G08 — capturas 1366×768/1920×1080 a 125%/150% (Chromium, Linux)', 'resultados_g08.json'),
     ('Caderno DP — 23 casos fictícios no motor real (conferência automática; aceite humano pendente)', 'resultados_caderno_dp.json'), ('G09 — capacidade medida 20/40/150 pessoas e 2 empresas (Node VM)', 'resultados_g09.json'),
     ('G07 — arquivos reais: XLSX no LibreOffice e PDFs (Excel não testado)', 'resultados_g07.json')]
L = ['# Resultados T/U/V/X/H/EMP/W/Z/G — esperado × obtido (RC 2.4)', '', '> Gerado por `python3 tests/gerar_tabela_resultados.py` a partir dos logs JSON em `evidencias/`. Ambiente: Node (VM) e Chromium headless (Playwright) em Linux, rede desligada. **Windows 11 Edge/Chrome não foi testado (U15/V18/X17/H10 e gate G03 PENDENTES).** Semântica dos testes antigos mantida, exceto U05 (N03) e os ajustes da RC 2.3.1 descritos no relatório (releitura por id após cópia transacional; rótulos do assistente compacto; pacotes de teste sem chave privada).', '']
tot = ok = 0
for t, f in S:
    r = ler(f); n = sum(1 for x in r if x['ok']); tot += len(r); ok += n
    L += ['## ' + t + ' — ' + str(n) + '/' + str(len(r)), '', '| ID | Caso | Esperado | Obtido | Resultado |', '|---|---|---|---|---|']
    for x in r: L.append('| ' + x['id'] + ' | ' + cel(x['titulo']) + ' | ' + cel(x.get('esperado', '(ver título)')) + ' | ' + cel(x['obtido']) + ' | ' + ('PASS' if x['ok'] else '**FAIL**') + ' |')
    L.append('')
L += ['## Pendentes (não executados — não declarados como PASS)', '', '| ID | Motivo |', '|---|---|',
      '| U15 / V18 / X17 / H10 / G03 | Edge e Chrome no Windows 11 (file://, offline, geração, cancelamento, recarga, PDF, XLSX, backup): exige máquina Windows. Executar pela equipe. |',
      '| U19 / V19 / X18 / H11 / G05 / G10 (parte humana) | Teste com gerente real e caso real do DP: o roteiro foi automatizado (V19, X-ONB, caderno DP fictício), a validação humana não. |', '| G07 (Excel) | XLSX aberto e convertido no LibreOffice 7 (Linux); Microsoft Excel não disponível neste ambiente. |', '',
      'Total automatizado: **' + str(ok) + ' de ' + str(tot) + '** verificações passaram.']
open(os.path.join(B, 'docs', 'RESULTADOS_TUV.md'), 'w', encoding='utf-8').write('\n'.join(L) + '\n')
print(ok, 'de', tot)
