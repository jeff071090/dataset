// G08 (parcial, Linux) — capturas reais deste build em 1366×768 e 1920×1080 com escala 125% e 150%,
// verificação de corte horizontal (scrollWidth > largura) nas abas principais e foco visível por teclado.
// Chromium headless; não substitui Windows 11 com zoom do sistema. Dados fictícios.
const path = require('path'), fs = require('fs'), os = require('os');
const { chromium } = require('playwright');
const ARQ = path.join(__dirname, '..', 'dist', 'NTW_Escala_CLT_RC2_4_1.html');
const EVID = process.argv[2] || path.join(__dirname, '..', 'evidencias');
const R = [];
function ok(id, titulo, cond, obtido) { R.push({ id, titulo, ok: !!cond, obtido: String(obtido).slice(0, 600) }); console.log((cond ? 'PASS ' : 'FAIL ') + id + ' — ' + titulo + (cond ? '' : '\n      obtido: ' + String(obtido).slice(0, 600))); }
(async () => {
  const b = await chromium.launch();
  const telas = [];
  for (const [w, h, esc] of [[1366, 768, 1.25], [1366, 768, 1.5], [1920, 1080, 1.25], [1920, 1080, 1.5]]) {
    // escala do sistema simulada: viewport CSS = resolução / escala (como o Windows faz com 125%/150%)
    const ctx = await b.newContext({ viewport: { width: Math.round(w / esc), height: Math.round(h / esc) }, deviceScaleFactor: esc });
    await ctx.route('**/*', r => /^(file|data|blob):/.test(r.request().url()) ? r.continue() : r.abort());
    const p = await ctx.newPage(); p.on('dialog', d => d.accept());
    await p.goto('file://' + ARQ);
    await p.evaluate(() => {
      criarEmpresaComDados({ nome: 'Comércio Fictício de Nome Bem Comprido para Testar Corte Ltda', cnpj: '', cidade: '', uf: '', responsavel: '', contato: '' });
      ST.setores.loja = { nome: 'Loja', modelo: 'supermercado', abertos: [1, 2, 3, 4, 5, 6, 0], min: 1 };
      ST.equipe = ['Maria Aparecida dos Santos Fictícia de Oliveira', 'João Fictício', 'Ana Fictícia', 'Pedro Fictício', 'Luiza Fictícia'].map((n, i) => sanitizarFuncionario({ nome: n, setor: 'Loja', sexo: i % 2 ? 'M' : 'F', escala: i === 4 ? '5x2' : '5x2r', hIni: '08:00', hFim: '17:00', intervalo: '60', admissao: '2026-01-01' }));
      salvar(); desenharEmpresas(); el('#ano').value = '2027'; el('#mes').value = '3'; window.Worker = undefined; gerar();
    });
    const nome = w + 'x' + h + '_' + Math.round(esc * 100);
    for (const aba of ['resumo', 'equipe', 'escala', 'auditoria']) {
      await p.evaluate(a => irPara(a), aba); await p.waitForTimeout(150);
      const corte = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      telas.push({ tela: nome, aba, corte });
      if (aba === 'escala' || aba === 'resumo') { const f = 'rc24_' + aba + '_' + nome + '.png'; await p.screenshot({ path: path.join(EVID, f) }); }
    }
    // teclado: Tab chega a um controle com foco visível
    await p.keyboard.press('Tab'); await p.keyboard.press('Tab');
    const foco = await p.evaluate(() => { const e = document.activeElement; const s = e && getComputedStyle(e); return e && e !== document.body ? (s.outlineStyle !== 'none' || s.boxShadow !== 'none') : false; });
    telas.push({ tela: nome, aba: 'foco', foco });
    await ctx.close();
  }
  await b.close();
  const cortes = telas.filter(t => t.corte > 2);
  ok('G08-corte', 'Sem rolagem horizontal da página nas abas Resumo/Equipe/Escala/Pendências em 1366×768 e 1920×1080 a 125% e 150% (tabelas largas rolam dentro do próprio quadro)', cortes.length === 0, JSON.stringify(cortes));
  ok('G08-foco', 'Navegação por teclado: o controle focado tem contorno visível em todas as resoluções', telas.filter(t => t.aba === 'foco').every(t => t.foco), JSON.stringify(telas.filter(t => t.aba === 'foco')));
  fs.writeFileSync(path.join(EVID, 'resultados_g08.json'), JSON.stringify({ quando: new Date().toISOString(), ambiente: 'Chromium headless (Playwright) em Linux; escala do sistema simulada por viewport/deviceScaleFactor — NÃO é Windows 11', telas, resultados: R }, null, 2));
  process.exit(R.every(r => r.ok) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
