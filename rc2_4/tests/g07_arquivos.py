#!/usr/bin/env python3
"""G07 (parcial) — abre os XLSX reais deste build no LibreOffice (headless, conversão para CSV) e inspeciona os PDFs
reais (pdfinfo/pdftotext). Microsoft Excel NÃO está disponível neste ambiente: não é declarado como testado."""
import glob, json, os, subprocess, tempfile, datetime
B = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); E = os.path.join(B, 'evidencias')
R = []
def ok(i, t, c, o): R.append({'id': i, 'titulo': t, 'ok': bool(c), 'obtido': str(o)[:600]}); print(('PASS ' if c else 'FAIL ') + i + ' — ' + t + ('' if c else '\n      obtido: ' + str(o)[:600]))
tmp = tempfile.mkdtemp()
xs = sorted(glob.glob(os.path.join(E, '*.xlsx'))) + [os.path.join(B, 'dist', 'Modelo_Equipe_Escala_CLT_NTW.xlsx')]
for x in xs:
    out = os.path.join(tmp, os.path.basename(x))
    os.makedirs(out, exist_ok=True)
    subprocess.run(['soffice', '--headless', '--convert-to', 'csv', '--outdir', out, x], capture_output=True, timeout=180)
    cs = glob.glob(os.path.join(out, '*.csv')); txt = open(cs[0], encoding='utf-8', errors='replace').read() if cs else ''
    nome = os.path.basename(x)
    cab = txt.splitlines()[0] if txt else ''
    esperado = 'Nome' if 'odelo' in nome or 'equipe' in nome else 'Funcionário'
    pseudo_ok = ('pseudo' not in nome) or ('Fictícia' not in txt and 'Colaborador 001' in txt and 'PSEUDONIMIZADA' in txt)
    ok('G07-xlsx-' + nome, 'LibreOffice abre ' + nome + ' (1ª aba) com cabeçalho esperado' + (' e sem nomes (pseudonimizado)' if 'pseudo' in nome else ''),
       bool(cs) and len(txt) > 20 and (esperado in cab or esperado in txt[:400]) and pseudo_ok, 'cabeçalho: ' + cab[:160] + (' · nomes encontrados' if not pseudo_ok else ''))
UI = ['Gerar nova revisão', 'Exportar .xlsx', 'Importar planilha', 'Começar do zero', 'btGerar']
for p in sorted(glob.glob(os.path.join(E, 'pdf', '*.pdf'))):
    info = subprocess.run(['pdfinfo', p], capture_output=True, text=True).stdout
    pags = int(next((l.split()[-1] for l in info.splitlines() if l.startswith('Pages')), '0'))
    tam = next((l.split(':', 1)[1].strip() for l in info.splitlines() if l.startswith('Page size')), '')
    txt = subprocess.run(['pdftotext', p, '-'], capture_output=True, text=True).stdout
    ui = [u for u in UI if u in txt]
    marca = any(m in txt for m in ['RASCUNHO', 'REVISADA', 'SIMULAÇÃO', 'DEMONSTRAÇÃO', 'DESATUALIZADA'])
    ok('G07-pdf-' + os.path.basename(p), 'PDF real ' + os.path.basename(p) + ': abre, tem páginas, marca de estado e nenhum botão da tela', pags > 0 and not ui and marca,
       str(pags) + ' pág. · ' + tam + ' · marca de estado: ' + ('sim' if marca else 'NÃO') + ' · texto de tela: ' + (','.join(ui) or 'nenhum'))
json.dump({'quando': datetime.datetime.now().isoformat(), 'ambiente': 'LibreOffice (soffice headless) + poppler pdfinfo/pdftotext em Linux; Microsoft Excel não disponível (não testado)', 'resultados': R},
          open(os.path.join(E, 'resultados_g07.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
print(sum(r['ok'] for r in R), 'de', len(R)); raise SystemExit(0 if all(r['ok'] for r in R) else 1)
