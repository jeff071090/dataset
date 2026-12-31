// E2E da RC 2.3 (casos V no navegador) — Chromium headless, Linux, rede desligada. Dados fictícios.
// Uso: node tests/e2e_v.js [pasta_de_evidencias]   — Windows 11 Edge/Chrome NÃO é coberto (V18 pendente).
'use strict';
const path = require('path'), fs = require('fs');
const { chromium } = require('playwright');
/* RC 2.3.2: a empresa é cadastrada pelo formulário (antes: caixinha de texto); os botões de exemplo saíram do app,
   então a equipe fictícia de teste é injetada aqui, pelo mesmo addFuncionario que o botão usava. */
async function novaEmpresaUI(page, nome) { await page.click('#btNovaEmp'); await page.fill('#empNome', nome); await page.click('#btSalvarEmp'); await page.waitForTimeout(200); }
const EQUIPE_TESTE = [['Ana Paula Silva','Analista Contábil','M','F','fixa','Administrativo'],['Roberto Carlos','Atendente de Vendas','T','M','fixa','Loja'],['Marcos Souza','Vigilante / Portaria','N','M','fixa','Portaria'],['Juliana Lima','Auxiliar de Escritório','D','F','fixa','Administrativo'],['Lucas Mendes','Op. de Caixa','T','M','variavel','Caixa'],['Fernanda Rocha','Vendedora','D','F','fixa','Loja'],['Paulo Henrique','Op. de Caixa','M','M','fixa','Caixa']];
async function equipeTeste(page) { await page.evaluate(L => { L.forEach(x => addFuncionario(x[0], x[1], x[2], x[3], x[4], x[5])); desenharEquipe(); salvar(); }, EQUIPE_TESTE); }
async function fazendaTeste(page) { await page.evaluate(() => {
  [['João Batista','Ordenhador','M','M','Ordenha','04:30','13:30'],['Maria Aparecida','Ordenhadora','M','F','Ordenha','04:30','13:30'],['Sebastião Ramos','Ordenhador','T','M','Ordenha','09:30','18:30'],['José Carlos','Tratorista','D','M','Lavoura','07:00','16:00'],['Antônio Pereira','Operador de máquinas','D','M','Lavoura','07:00','16:00'],['Cida Souza','Caseira','D','F','Sede','','']]
    .forEach(x => { addFuncionario(x[0], x[1], x[2], x[3], 'fixa', x[4]); const f = ST.equipe[ST.equipe.length - 1]; if (x[5]) f.hIni = x[5]; if (x[6]) f.hFim = x[6]; });
  desenharEquipe(); salvar(); }); }

const ARQ = path.join(__dirname, '..', 'dist', 'NTW_Escala_CLT_RC2_3_2.html');
const EVID = process.argv[2] || path.join(__dirname, '..', 'evidencias');
const PDFS = path.join(EVID, 'pdf'); fs.mkdirSync(PDFS, { recursive: true });
const R = [];
function ok(id, titulo, cond, obtido) { R.push({ id, titulo, ok: !!cond, obtido: String(obtido).slice(0, 700) }); console.log((cond ? 'PASS ' : 'FAIL ') + id + ' — ' + titulo + (cond ? '' : '\n      obtido: ' + String(obtido).slice(0, 700))); }
const contarPaginasPDF = buf => (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1366, height: 768 } });
  const externas = [];
  await ctx.route('**/*', r => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue(); externas.push(u); return r.abort(); });
  await ctx.setOffline(true);
  const page = await ctx.newPage();
  const erros = [];
  page.on('pageerror', e => erros.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
  let respostas = [];
  page.on('dialog', async d => { const r = respostas.length ? respostas.shift() : 'DP Teste'; if (d.type() === 'prompt') await d.accept(r); else await d.accept(); });
  await page.goto('file://' + ARQ);
  await page.evaluate(() => { window.print = () => { window.__imprimiu = (window.__imprimiu || 0) + 1; }; });

  /* ---------------- V19 roteiro de gerente fictício (automatizado) */
  const passos = [];
  await novaEmpresaUI(page, 'Comércio Fictício V19'); passos.push('empresa');
  await page.click('nav button[data-aba="setores"]');
  for (const s of ['Caixa', 'Padaria']) { await page.fill('#novoSetorNome', s); await page.click('#btAddSetor'); }
  passos.push('setores');
  await page.click('nav button[data-aba="equipe"]');
  await page.click('#btColar');
  await page.fill('#txColar', ['Ana Caixa Um; Operadora; M; F; Caixa', 'Bia Caixa Dois; Operadora; T; F; Caixa', 'Caio Caixa Três; Operador; M; M; Caixa',
    'Davi Padaria Um; Padeiro; M; M; Padaria', 'Eva Padaria Dois; Padeira; M; F; Padaria', 'Fábio Padaria Três; Padeiro; T; M; Padaria'].join('\n'));
  await page.click('#btImportar'); passos.push('equipe');
  await page.fill('#buscaEquipe', 'padaria');
  const visiveis = await page.locator('#tbEquipe tbody tr:visible').count();
  await page.fill('#buscaEquipe', '');
  // competência pela barra superior
  await page.selectOption('#barMes', '2'); await page.fill('#barAno', '2027'); await page.locator('#barAno').dispatchEvent('change');
  const compOk = await page.evaluate(() => el('#mes').value === '2' && el('#ano').value === '2027');
  await page.click('[data-gerar]'); await page.waitForFunction(() => ST.atual && ST.atual.linhas.length === 6); passos.push('gerar');
  await page.waitForTimeout(150);
  const barra = await page.locator('#barraComp').innerText();
  const faixa = await page.locator('#statusEscala').innerText();
  const motivosVisiveis = await page.locator('#barraRev .motivos-bloq li').count();
  await page.screenshot({ path: path.join(EVID, 'v19_escala_desktop.png') });
  ok('V19', 'roteiro do gerente (empresa → setores → equipe → competência na barra → gerar): busca, selo de estado e motivos visíveis — automatizado; teste com gerente real PENDENTE',
     visiveis === 3 && compOk && /RASCUNHO/.test(barra) && motivosVisiveis > 0 && /fevereiro\/2027|Fevereiro/i.test(await page.locator('#tituloEscala').innerText()),
     'busca=' + visiveis + ' comp=' + compOk + ' barra=' + barra.replace(/\s+/g, ' ').slice(0, 160) + ' motivos=' + motivosVisiveis + ' faixa=' + faixa.slice(0, 80));
  const zeroNoResumo = await page.evaluate(() => !!document.querySelector('#painelResumo [data-zerar]'));
  ok('V19b', '"Começar do zero" fora da tela principal (só em Parâmetros, como ação secundária)', !zeroNoResumo && await page.locator('#btZerar').count() === 1, 'noResumo=' + zeroNoResumo);

  /* ---------------- V15 escopo: individual de 1 pessoa e XLSX de 1 setor */
  await page.click('nav button[data-aba="relatorios"]');
  await page.locator('input[name="impModelo"][value="individual"]').check();
  await page.selectOption('#impPessoa', 'Eva Padaria Dois');
  const ind = await page.evaluate(() => { imprimirModelo('imprimir'); const pgs = document.querySelectorAll('#areaImpressao .pg'); const t = document.querySelector('#areaImpressao').textContent; limparImpressao(); return { n: pgs.length, eva: /Eva Padaria Dois/.test(t), outros: /Ana Caixa Um|Davi Padaria Um/.test(t) }; });
  await page.click('nav button[data-aba="escala"]');
  await page.selectOption('#xlsxEscopo', 'Padaria');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btXlsx')]);
  const arq = path.join(EVID, dl.suggestedFilename()); await dl.saveAs(arq);
  const cru = fs.readFileSync(arq).toString('utf8');
  ok('V15', 'individual de uma pessoa imprime só ela; XLSX com escopo de setor só traz o setor', ind.n === 1 && ind.eva && !ind.outros && /Davi Padaria Um/.test(cru) && !/Ana Caixa Um/.test(cru) && /Padaria/.test(dl.suggestedFilename()),
     JSON.stringify(ind) + ' arquivo=' + dl.suggestedFilename());
  await page.selectOption('#xlsxEscopo', '');

  /* ---------------- V13 / V14 mural com 150 pessoas, 3 setores, 4 horários, plantões e feriado trabalhado; A3 e P&B */
  await page.evaluate(() => {
    ST.equipe = []; ST.setores = {};
    var setores = ['Atendimento', 'Logística e Expedição de Mercadorias', 'Portaria'];
    ST.setores[chaveSetor(setores[0])] = { nome: setores[0], modelo: 'supermercado', abertos: [1, 2, 3, 4, 5, 6, 0], min: 0 };
    ST.setores[chaveSetor(setores[1])] = { nome: setores[1], modelo: 'supermercado', abertos: [1, 2, 3, 4, 5, 6, 0], min: 0 };
    ST.setores[chaveSetor(setores[2])] = { nome: setores[2], modelo: 'portaria', abertos: [1, 2, 3, 4, 5, 6, 0], min: 0 };
    var hs = [['07:00', '15:20'], ['08:00', '16:20'], ['13:00', '21:20'], ['14:00', '22:20']];
    for (var i = 0; i < 150; i++) {
      var s = setores[i % 3], h = hs[i % 4];
      ST.equipe.push({ id: novoId(), nome: (i % 10 === 0 ? 'Maria Aparecida dos Santos Albuquerque de Oliveira Fictícia ' : 'Pessoa Fictícia ') + (i + 1), cargo: 'Cargo', setor: s, sexo: i % 2 ? 'M' : 'F',
        turno: 'M', escala: s === 'Portaria' ? '12x36' : '5x2r', tipoFolga: 'fixa', hIni: s === 'Portaria' ? (i % 2 ? '19:00' : '07:00') : h[0], hFim: s === 'Portaria' ? (i % 2 ? '07:00' : '19:00') : h[1], intervalo: s === 'Portaria' ? 60 : 60 });
    }
    CONFIG.politicaFeriado = 'dobro';
    salvar(); desenharEquipe();
  });
  await page.selectOption('#barMes', '1'); await page.locator('#barMes').dispatchEvent('change');
  await page.click('[data-gerar]'); await page.waitForFunction(() => ST.atual && ST.atual.linhas.length === 150 && ST.atual.mes === 1, null, { timeout: 120000 });
  await page.click('nav button[data-aba="relatorios"]');
  const casos = [['a3l', false], ['a4l', true], ['a4p', true]];
  const res = [];
  for (const [p, pb] of casos) {
    const info = await page.evaluate(({ p, pb }) => {
      IMP.modelo = 'mural_empresa'; IMP.papel = p; IMP.pb = pb; IMP.setor = ''; IMP.periodo = 'mes'; IMP.pessoa = '';
      imprimirModelo('imprimir');
      var pgs = Array.prototype.slice.call(document.querySelectorAll('#areaImpressao .pg'));
      var cels = Array.prototype.slice.call(document.querySelectorAll('#areaImpressao .pg-tab tbody td:not(.pg-nome)')).filter(function (td) { return !td.closest('tr.pg-sep'); });
      var fontes = Array.prototype.slice.call(document.querySelectorAll('#areaImpressao .pg-tab td, #areaImpressao .pg-tab th, #areaImpressao .pg-leg span')).map(function (e) { return parseFloat(getComputedStyle(e).fontSize); });
      var nomes = {}; document.querySelectorAll('#areaImpressao td.pg-nome').forEach(function (td) { nomes[td.textContent] = (nomes[td.textContent] || 0) + 1; });
      return {
        n: pgs.length,
        letraSolta: cels.filter(function (td) { return /^[A-Z]$/.test(td.textContent.trim()); }).length,
        hCodes: cels.filter(function (td) { return /^H\d\d$/.test(td.textContent.trim()); }).length,
        ft: document.querySelectorAll('#areaImpressao .pg-ft').length,
        estrela: /★1/.test(document.querySelector('#areaImpressao').textContent),
        sepPorPg: pgs.every(function (g) { return !!g.querySelector('tr.pg-sep'); }),
        estado: pgs.every(function (g) { return /RASCUNHO/.test(g.querySelector('.pg-cab').textContent) && !!g.querySelector('.pg-marca-agua'); }),
        overflow: pgs.filter(function (g) { var c = g.querySelector('.pg-corpo'), t = c.querySelector('table'); return c.scrollHeight > c.clientHeight + 1 || (t && t.scrollWidth > c.clientWidth + 1); }).length,
        cortados: Array.prototype.slice.call(document.querySelectorAll('#areaImpressao td.pg-nome')).filter(function (td) { return td.scrollWidth > td.clientWidth + 1 || td.scrollHeight > td.clientHeight + 1; }).length,
        fonteMin: Math.min.apply(null, fontes),
        todosNomes: Object.keys(nomes).length === 150,
        porPg: pgs.map(function (g) { return g.querySelectorAll('td.pg-nome').length; })
      };
    }, { p, pb });
    await page.emulateMedia({ media: 'print' });
    const buf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    await page.emulateMedia({ media: 'screen' });
    const nome = 'v14_mural_150_' + p + (pb ? '_pb' : '') + '.pdf';
    fs.writeFileSync(path.join(PDFS, nome), buf);
    info.pdf = contarPaginasPDF(buf); info.p = p; info.pb = pb;
    await page.evaluate(() => limparImpressao());
    res.push(info);
  }
  ok('V13', '4 horários + plantões diurno/noturno + feriado trabalhado: códigos H01.. sem letra solta, FT com horário, ★ no feriado (P&B incluso)',
     res.every(x => !x.letraSolta && x.hCodes > 0 && x.ft > 0 && x.estrela), JSON.stringify(res.map(x => ({ p: x.p, pb: x.pb, letra: x.letraSolta, H: x.hCodes, ft: x.ft, est: x.estrela }))));
  ok('V14', '150 pessoas, A3/A4, nomes longos: separador de setor em toda página, estado no cabeçalho, nada cortado, fonte ≥ 10pt, PDF = páginas montadas, todos presentes',
     res.every(x => x.sepPorPg && x.estado && !x.overflow && !x.cortados && x.fonteMin >= 13.3 && x.pdf === x.n && x.todosNomes),
     JSON.stringify(res.map(x => ({ p: x.p, pb: x.pb, n: x.n, pdf: x.pdf, sep: x.sepPorPg, est: x.estado, of: x.overflow, cort: x.cortados, f: x.fonteMin, todos: x.todosNomes, porPg: x.porPg.slice(0, 6) }))));

  /* ---------------- V12 no navegador: revisada × divulgada nos cabeçalhos e nos nomes de arquivo */
  const v12 = await page.evaluate(() => {
    var a = ST.atual, bk = JSON.stringify({ rs: a.revStatus });
    a.revStatus = 'revisada';
    IMP.modelo = 'mural_empresa'; IMP.papel = 'a4l'; IMP.pb = false;
    var h1 = montarPaginas().html;
    var r = revisaoAberta(a); var div0 = r ? r.divulgadaEm : ''; if (r) r.divulgadaEm = '2027-01-05';
    var h2 = montarPaginas().html, x2 = montarXlsx(a, {});
    if (r) r.divulgadaEm = div0; a.revStatus = JSON.parse(bk).rs;
    return { naoDiv: /REVISADA — ainda não divulgada/.test(h1) && !/pg-marca-agua/.test(h1), div: /DIVULGADA em 05\/01\/2027/.test(h2), xlsx: /DIVULGADA em 05\/01\/2027/.test(x2.abas[2].xml) && /REVISADA/.test(x2.nome) };
  });
  ok('V12', 'revisada sem marca-d\'água e "ainda não divulgada"; após registrar a divulgação, cabeçalho e XLSX mostram a data', v12.naoDiv && v12.div && v12.xlsx, JSON.stringify(v12));

  /* ---------------- V17 no navegador: cota cheia não deixa "revisado" falso */
  const v17 = await page.evaluate(() => {
    var orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function () { var e = new Error('cheio'); e.name = 'QuotaExceededError'; throw e; };
    // isola o caminho da gravação: os bloqueios legais são testados em V01; aqui só a falha de armazenamento
    var mb = window.motivosBloqueio; window.motivosBloqueio = function () { return []; };
    var a = ST.atual, antes = a.revStatus, msg;
    try { msg = marcarRevisada(a, 'DP Teste'); } finally { Storage.prototype.setItem = orig; window.motivosBloqueio = mb; }
    return { msg: String(msg).slice(0, 120), status: a.revStatus, antes: antes };
  });
  ok('V17b', 'navegador com armazenamento cheio: marcar revisada falha com mensagem e a escala continua rascunho', /guardar|armazen/i.test(v17.msg) && v17.status === v17.antes && v17.status !== 'revisada', JSON.stringify(v17));

  /* ---------------- capturas desktop / mobile */
  await page.click('nav button[data-aba="escala"]');
  await page.screenshot({ path: path.join(EVID, 'v_escala_150_desktop.png') });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.click('nav button[data-aba="equipe"]').catch(() => {});
  await page.screenshot({ path: path.join(EVID, 'v_equipe_mobile.png') });
  await page.setViewportSize({ width: 1366, height: 768 });

  ok('V-net', 'nenhuma requisição externa durante o teste', externas.length === 0, JSON.stringify(externas.slice(0, 5)));
  ok('V-js', 'nenhum erro de script durante o teste', erros.length === 0, JSON.stringify(erros.slice(0, 5)));
  const nOk = R.filter(x => x.ok).length;
  console.log('\n' + nOk + ' de ' + R.length + ' verificações E2E V passaram (Chromium headless, Linux, rede desligada).');
  fs.writeFileSync(path.join(EVID, 'resultado_e2e_v.json'), JSON.stringify({ ambiente: 'Chromium headless (Playwright), Linux, offline', data: new Date().toISOString(), resultados: R }, null, 2));
  await browser.close();
  process.exit(nOk === R.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
