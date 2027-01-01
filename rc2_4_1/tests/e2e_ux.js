// E2E complementar (UX/impressão/viewport/acessibilidade/carga) — Chromium headless, Linux, rede desligada.
// Uso: node tests/e2e_ux.js [pasta_de_evidencias]
// Dados fictícios. Windows 11 Edge/Chrome NÃO é coberto aqui (U15 fica pendente).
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

const ARQ = path.join(__dirname, '..', 'dist', 'NTW_Escala_CLT_RC2_4_1.html');
const EVID = process.argv[2] || path.join(__dirname, '..', 'evidencias');
const PDFS = path.join(EVID, 'pdf'); fs.mkdirSync(PDFS, { recursive: true });
const R = [];
function ok(id, titulo, cond, obtido) { R.push({ id, titulo, ok: !!cond, obtido: String(obtido).slice(0, 600) }); console.log((cond ? 'PASS ' : 'FAIL ') + id + ' — ' + titulo + (cond ? '' : '\n      obtido: ' + String(obtido).slice(0, 600))); }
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

  /* ------------------------------------------------------------ U01 primeiro uso */
  const t0 = Date.now(); let cliques = 0;
  const clicar = async s => { cliques++; if (process.env.DBG) console.log('click', s); await page.click(s, { timeout: 15000 }); };
  const primeiro = await page.locator('#painelResumo').innerText();
  cliques += 2; await novaEmpresaUI(page, 'Mercado Fictício U01');
  await clicar('nav button[data-aba="setores"]');
  await page.fill('#novoSetorNome', 'Caixa'); await clicar('#btAddSetor');
  await page.selectOption('#tbSetores select[data-campo="modelo"]', 'supermercado'); cliques++;
  await clicar('nav button[data-aba="equipe"]');
  await clicar('#btColar');
  await page.fill('#txColar', 'Ana Primeira; Operadora de caixa; M; F; Caixa\nBeto Segundo; Operador de caixa; T; M; Caixa\nCíntia Terceira; Operadora de caixa; M; F; Caixa');
  await clicar('#btImportar');
  await page.selectOption('#mes', '1'); await page.fill('#ano', '2027');
  await clicar('[data-gerar]');
  await page.waitForSelector('#grade table');
  const tU01 = Date.now() - t0, nLinhas = await page.locator('#grade tbody tr').count();
  ok('U01', 'primeiro uso: empresa → setor → 3 pessoas → proposta, sem ler manual (' + cliques + ' cliques, ' + (tU01 / 1000).toFixed(1) + ' s automatizado)',
     /Primeiro acesso/.test(primeiro) && nLinhas === 3, 'linhas=' + nLinhas + ' primeiro=' + primeiro.slice(0, 120));
  await page.screenshot({ path: path.join(EVID, 'ux_escala_desktop.png') });

  /* ------------------------------------------------------------ dados maiores para filtros e impressão */
  await page.evaluate(() => {
    var setores = ['Caixa', 'Reposição e Recebimento de Mercadorias Perecíveis', 'Portaria'];
    ST.setores[chaveSetor(setores[1])] = { nome: setores[1], modelo: 'supermercado', abertos: [1, 2, 3, 4, 5, 6, 0], min: 1 };
    ST.setores[chaveSetor('Portaria')] = { nome: 'Portaria', modelo: 'portaria', abertos: [1, 2, 3, 4, 5, 6, 0], min: 1 };
    for (var i = 0; i < 26; i++) {
      var s = setores[i % 3];
      ST.equipe.push({ id: novoId(), matricula: 5000 + i, nome: (i === 0 ? 'Maria Aparecida dos Santos Albuquerque de Oliveira Fictícia' : 'Pessoa Fictícia ' + (i + 1)), cargo: 'Cargo ' + i,
        turno: i % 4 === 0 ? 'N' : 'M', sexo: i % 2 ? 'M' : 'F', setor: s, escala: s === 'Portaria' ? '12x36' : '5x2r', tipoFolga: 'fixa',
        admissao: i === 5 ? '2027-01-23' : '' });
    }
    salvar(); desenharEquipe();
  });
  await page.click('[data-gerar]');
  await page.waitForFunction(() => ST.atual && ST.atual.linhas.length === 29);
  await page.waitForTimeout(200);

  /* ------------------------------------------------------------ U03 filtros */
  await page.click('nav button[data-aba="escala"]');
  await page.selectOption('#fSetor', 'Portaria');
  const nPort = await page.locator('#grade tbody tr').count();
  const esperadoPort = await page.evaluate(() => ST.atual.linhas.filter(l => l.setor === 'Portaria').length);
  await page.selectOption('#fPeriodo', 's1');
  const colsSem = await page.locator('#grade thead th .lnk-dia').count();
  await page.fill('#fBusca', 'Fictícia 4');
  const nBusca = await page.locator('#grade tbody tr').count();
  const semSexoOp = !(await page.locator('#grade thead').innerText()).includes('Sexo');
  await page.selectOption('#fVisao', 'dp');
  const comSexoDP = (await page.locator('#grade thead').innerText()).includes('Sexo');
  ok('U03', 'filtros por setor, semana, nome e visão; operacional esconde sexo, DP mostra', nPort === esperadoPort && colsSem === 7 && nBusca === 1 && semSexoOp && comSexoDP,
     'port=' + nPort + '/' + esperadoPort + ' colsSem=' + colsSem + ' busca=' + nBusca + ' semSexoOp=' + semSexoOp + ' dp=' + comSexoDP);
  await page.fill('#fBusca', ''); await page.selectOption('#fSetor', ''); await page.selectOption('#fPeriodo', 'mes'); await page.selectOption('#fVisao', 'op');

  /* visão diária por setor */
  await page.locator('#grade thead [data-dia-setor="4"]').click();
  const painelDia = await page.locator('#painelDia').innerText();
  await page.screenshot({ path: path.join(EVID, 'ux_dia_por_setor.png') });
  ok('U03b', 'clicar no dia mostra quem trabalha/descansa por setor e mínimo exigido', /Quem trabalha/.test(painelDia) && /Portaria/.test(painelDia) && /exigido/.test(painelDia), painelDia.slice(0, 200));
  await page.keyboard.press('Escape');

  /* ------------------------------------------------------------ U04 na tela: grade x ficha x DP */
  const u4 = await page.evaluate(() => {
    var a = ST.atual, i = a.linhas.findIndex(l => l.codigos[0] === COD.FORA && l.codigos[25] !== COD.FORA);
    var escala = a.linhas[i].escala;
    var l = a.linhas[i], RS = resumoLinha(l, a);
    var ficha = htmlFicha(i, false);
    IMP.modelo = 'dp'; IMP.setor = ''; IMP.papel = 'a4p'; var dp = montarPaginas().html;
    var ini = dp.indexOf('<b>' + l.nome.replace(/&/g, '&amp;') + '</b>');
    var bloco = dp.slice(ini); bloco = bloco.slice(0, bloco.indexOf('</div>'));
    return { escala: escala, RS: RS, fichaTemFora: /fora do contrato/i.test(ficha), dpDSR: (/DSR (\d+)/.exec(bloco) || [])[1], dpFolgas: (/folgas (\d+)/.exec(bloco) || [])[1] };
  });
  ok('U04', 'admitido em 23/01: descansos ≤ 4 e DP/ficha usam a mesma contagem', u4.RS.descansos <= 4 && +u4.dpDSR === u4.RS.dsr && +u4.dpFolgas === u4.RS.folga && u4.fichaTemFora, JSON.stringify(u4));

  /* ------------------------------------------------------------ U10/U11 impressão */
  await page.click('nav button[data-aba="relatorios"]');
  const modelos = ['mural_empresa', 'mural_setor', 'semanal', 'individual', 'diaria', 'dp'];
  const papeis = { mural_empresa: ['a4p', 'a4l', 'a3l'], mural_setor: ['a4p'], semanal: ['a4l'], individual: ['a4p'], diaria: ['a4p'], dp: ['a4p'] };
  const resImp = [];
  for (const m of modelos) for (const p of papeis[m]) for (const pb of (m === 'mural_empresa' && p === 'a4p' ? [false, true] : [false])) {
    const info = await page.evaluate(({ m, p, pb }) => {
      IMP.modelo = m; IMP.papel = p; IMP.pb = pb; IMP.setor = ''; IMP.periodo = m === 'diaria' ? 's1' : 'mes';
      imprimirModelo('imprimir');
      var pgs = Array.prototype.slice.call(document.querySelectorAll('#areaImpressao .pg'));
      return { n: pgs.length, overflow: pgs.filter(function (g) { var c = g.querySelector('.pg-corpo'); var t = c.querySelector('table'); return c.scrollHeight > c.clientHeight + 1 || (t && t.scrollWidth > c.clientWidth + 1); }).length,
               cab: pgs.every(function (g) { return /Competência janeiro\/2027/.test(g.querySelector('.pg-cab').textContent) && /Página \d+\/\d+/.test(g.querySelector('.pg-rod').textContent); }),
               leg: pgs.every(function (g) { return !/mural/.test(m) || /Legenda/.test(g.textContent); }),
               sens: pgs.some(function (g) { return /sexo|Masculino|Feminino|mat\. \d|Violação|\[R\d/.test(g.textContent); }),
               rasc: pgs.every(function (g) { return !!g.querySelector('.pg-marca-agua'); }),
               fonteMin: Math.min.apply(null, Array.prototype.slice.call(document.querySelectorAll('#areaImpressao .pg *')).filter(function (e) { return e.childNodes.length && Array.prototype.some.call(e.childNodes, function (n) { return n.nodeType === 3 && n.textContent.trim(); }) && !e.classList.contains('pg-marca-agua'); }).map(function (e) { return parseFloat(getComputedStyle(e).fontSize); })),
               cortados: (function () { var x = 0; document.querySelectorAll('#areaImpressao .pg-nome').forEach(function (td) { if (td.tagName === 'TD' && (td.scrollWidth > td.clientWidth + 1 || td.scrollHeight > td.clientHeight + 1)) x++; }); return x; })() };
    }, { m, p, pb });
    await page.emulateMedia({ media: 'print' });
    const buf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    await page.emulateMedia({ media: 'screen' });
    const nome = m + '_' + p + (pb ? '_pb' : '') + '.pdf';
    fs.writeFileSync(path.join(PDFS, nome), buf);
    info.pdf = contarPaginasPDF(buf); info.arquivo = nome; info.m = m; info.p = p; info.pb = pb;
    await page.evaluate(() => limparImpressao());
    resImp.push(info);
  }
  const falhasImp = resImp.filter(x => x.pdf !== x.n || x.overflow || x.cortados || !x.cab || !x.leg || (x.m !== 'dp' && x.sens) || (x.m === 'dp' && !x.sens) || !x.rasc || x.fonteMin < 13.3);
  ok('U10', 'A4 retrato/paisagem e A3: páginas do PDF = páginas montadas; cabeçalho, competência, paginação e legenda em todas; nada estoura; fonte ≥ 10pt',
     !falhasImp.filter(x => x.pdf !== x.n || x.overflow || x.cortados || !x.cab || !x.leg || x.fonteMin < 13.3).length,
     JSON.stringify(resImp.map(x => ({ a: x.arquivo, n: x.n, pdf: x.pdf, of: x.overflow, cab: x.cab, leg: x.leg, f: x.fonteMin, cort: x.cortados }))));
  ok('U11', 'murais/semanal/individual/diária sem sexo, matrícula e achados; DP com achados; RASCUNHO em todas as páginas',
     !resImp.filter(x => (x.m !== 'dp' && x.sens) || (x.m === 'dp' && !x.sens) || !x.rasc).length, JSON.stringify(resImp.map(x => x.arquivo + ':sens=' + x.sens + ':rasc=' + x.rasc)));
  // horário 12x36 e noturno corretos no mural
  const u11h = await page.evaluate(() => {
    IMP.modelo = 'mural_empresa'; IMP.papel = 'a4l'; IMP.pb = false; IMP.periodo = 'mes';
    var r = montarPaginas().html; return { plantao: /Plantão/.test(r), turnoNoite: /Turno noite|22:00|N/.test(r) };
  });
  ok('U11b', 'legenda do mural traz plantão 12x36 e turno noturno', u11h.plantao && u11h.turnoNoite, JSON.stringify(u11h));
  // prévia na tela + captura
  await page.evaluate(() => { IMP.modelo = 'mural_setor'; IMP.papel = 'a4p'; desenharCentralImpressao(); imprimirModelo('previa'); });
  await page.screenshot({ path: path.join(EVID, 'ux_central_impressao.png'), fullPage: false });

  /* ------------------------------------------------------------ U12 conciliação DP x grade x XLSX */
  const u12 = await page.evaluate(() => {
    var a = ST.atual, tot = 0; a.linhas.forEach(l => { tot += resumoLinha(l, a).descansos; });
    IMP.modelo = 'dp'; var h = montarPaginas().html, soma = 0;
    a.linhas.forEach(l => { var i = h.indexOf('<b>' + l.nome.replace(/&/g, '&amp;') + '</b>'); var b = h.slice(i, h.indexOf('</div>', i)); soma += (+(/DSR (\d+)/.exec(b) || [0, 0])[1]) + (+(/folgas (\d+)/.exec(b) || [0, 0])[1]) + (+(/compensatórias (\d+)/.exec(b) || [0, 0])[1]); });
    return { tot: tot, soma: soma, rev: /rev\. \d+ · Rascunho/.test(h) };
  });
  const dl = page.waitForEvent('download');
  await page.click('nav button[data-aba="escala"]');
  await page.click('#btXlsx');
  const arq = await dl;
  ok('U12', 'relatório DP concilia descansos com a grade; revisão identificada; XLSX marcado como rascunho', u12.tot === u12.soma && u12.rev && /RASCUNHO|rascunho/i.test(arq.suggestedFilename()), JSON.stringify(u12) + ' xlsx=' + arq.suggestedFilename());

  /* ------------------------------------------------------------ U17 histórico e revisão pela interface */
  const u17 = await page.evaluate(() => {
    var a = ST.atual, b = bloqueioRevisao(a);
    return { bloqueio: b, botaoDesab: !!document.querySelector('#barraRev [data-rev="revisar"][disabled]') };
  });
  await page.click('nav button[data-aba="relatorios"]');
  const hist = await page.locator('#listaRevisoes').innerText();
  ok('U17', 'histórico lista as revisões do mês; "Marcar como revisada" bloqueado com motivo enquanto houver pendência', /Rascunho/.test(hist) && (u17.bloqueio ? u17.botaoDesab : true), JSON.stringify(u17) + ' ' + hist.slice(0, 160));

  /* ------------------------------------------------------------ U14 teclado, foco e contraste */
  await page.click('nav button[data-aba="escala"]');
  await page.locator('#grade td[data-dia]').first().focus();
  await page.keyboard.press('ArrowRight');
  const focoDia = await page.evaluate(() => document.activeElement.dataset.dia);
  await page.keyboard.press('Enter');
  const abriu = await page.locator('#painelDia.aberto').count();
  const focoNoPainel = await page.evaluate(() => !!document.activeElement.closest('#painelDia'));
  await page.keyboard.press('Escape');
  const voltou = await page.evaluate(() => document.activeElement.dataset.dia);
  const contraste = await page.evaluate(() => {
    function rgb(s) { var m = s.match(/[\d.]+/g); return m ? m.map(Number) : [0, 0, 0, 1]; }
    function lum(c) { var a = c.slice(0, 3).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; }
    function fundo(e) { while (e) { var c = rgb(getComputedStyle(e).backgroundColor); if (c.length < 4 || c[3] > 0.5) return c; e = e.parentElement; } return [255, 255, 255]; }
    var sels = ['button.bt.ambar', 'button.bt.linha2', 'nav button', 'nav button.on', '.pill', '.mini-txt', '#barraComp', '.cartao h2', '#grade th', '.cod'];
    var piores = [];
    sels.forEach(function (s) { document.querySelectorAll(s).forEach(function (e) {
      if (!e.offsetParent) return;
      var f = rgb(getComputedStyle(e).color), b = fundo(e), L1 = lum(f), L2 = lum(b), cr = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
      piores.push({ s: s, cr: Math.round(cr * 100) / 100, t: (e.textContent || '').trim().slice(0, 20) });
    }); });
    piores.sort(function (x, y) { return x.cr - y.cr; });
    return piores.slice(0, 6);
  });
  ok('U14', 'teclado: setas movem o foco na grade, Enter abre o dia, Esc fecha e devolve o foco; contraste AA (≥ 4,5) nos textos e ações',
     focoDia === '2' && abriu === 1 && focoNoPainel && voltou === '2' && contraste[0].cr >= 4.5, 'foco=' + focoDia + ' abriu=' + abriu + ' noPainel=' + focoNoPainel + ' voltou=' + voltou + ' piores=' + JSON.stringify(contraste));

  /* ------------------------------------------------------------ U13 viewports e zoom */
  const vps = [[1366, 768, '1366x768'], [1920, 1080, '1920x1080'], [360, 800, '360x800'], [390, 844, '390x844'], [1093, 614, '1366_zoom125'], [683, 384, '1366_zoom200']];
  const resVP = [];
  for (const [w, h, rot] of vps) {
    await page.setViewportSize({ width: w, height: h });
    const abas = ['resumo', 'setores', 'equipe', 'escala', 'auditoria', 'relatorios', 'regras'];
    const ruins = [];
    for (const ab of abas) {
      await page.evaluate(x => irPara(x), ab);
      const r = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, gerar: !!Array.prototype.find.call(document.querySelectorAll('[data-gerar]'), function (b) { var r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0; }) }));
      if (r.sw > r.iw + 1 || !r.gerar) ruins.push(ab + ':' + r.sw + '/' + r.iw + (r.gerar ? '' : ':semGerar'));
    }
    await page.evaluate(() => irPara('escala'));
    await page.screenshot({ path: path.join(EVID, 'ux_vp_' + rot + '.png') });
    resVP.push(rot + (ruins.length ? ' ✗ ' + ruins.join(',') : ' ✓'));
  }
  ok('U13', 'sem rolagem horizontal global e com "Gerar" acessível em 1366×768, 1920×1080, 360×800, 390px, zoom 125% e 200%', resVP.every(x => /✓$/.test(x)), resVP.join(' | '));
  await page.setViewportSize({ width: 1366, height: 768 });

  /* ------------------------------------------------------------ U16 carga, UI responsiva e cancelamento */
  const tempos = [];
  for (const n of [5, 20, 80, 150]) {
    await page.evaluate(n => {
      ST.equipe = []; ST.setores = {}; ST.meses = {};
      for (var s = 0; s < Math.max(1, Math.round(n / 10)); s++) ST.setores['s' + s] = { nome: 'S' + s, modelo: 'supermercado', abertos: [1, 2, 3, 4, 5, 6, 0], min: 1 };
      for (var i = 0; i < n; i++) ST.equipe.push({ id: novoId(), matricula: i + 1, nome: 'Carga ' + i, cargo: 'C', turno: 'M', sexo: i % 2 ? 'M' : 'F', setor: 'S' + (i % Math.max(1, Math.round(n / 10))), escala: '5x2r', tipoFolga: 'fixa' });
      salvar(); ST.atual = null; el('#mes').value = '12'; el('#ano').value = '2026';
    }, n);
    const ini = Date.now();
    await page.evaluate(() => gerar());
    // a página responde enquanto o worker calcula?
    const resp = await page.evaluate(() => new Promise(r => { var t = performance.now(); setTimeout(() => r(performance.now() - t), 0); }));
    const viuOverlay = await page.evaluate(() => !el('#progressoGer').hidden);
    await page.waitForFunction(n => ST.atual && ST.atual.linhas.length === n, n, { timeout: 120000 });
    const viol = await page.evaluate(() => contarGraus(ST.atual).vi);
    tempos.push({ n, ms: Date.now() - ini, respostaUIms: Math.round(resp), overlay: viuOverlay, violacoes: viol });
  }
  // cancelamento: 150 pessoas, cancela logo; escala anterior intacta
  const antes = await page.evaluate(() => ST.atual.rev + '|' + ST.atual.linhas.length);
  // o clique no botão Cancelar acontece 20 ms depois de começar (antes de o worker terminar)
  const podiaCancelar = await page.evaluate(() => new Promise(r => { el('#mes').value = '1'; el('#ano').value = '2027'; gerar();
    setTimeout(() => { var vis = !el('#progressoGer').hidden; el('#btCancelarGer').click(); r(vis); }, 20); }));
  await page.waitForTimeout(1500);
  const depois = await page.evaluate(() => ST.atual.rev + '|' + ST.atual.linhas.length + '|' + ST.atual.mes);
  ok('U16', 'carga 5/20/80/150: UI responde durante a geração (worker), progresso visível, cancelamento mantém a escala anterior, 0 violação',
     tempos.every(t => t.respostaUIms < 250 && t.violacoes === 0) && tempos.filter(t => t.n >= 80).every(t => t.overlay) && podiaCancelar && depois.startsWith(antes),
     JSON.stringify(tempos) + ' cancelar=' + podiaCancelar + ' antes=' + antes + ' depois=' + depois);
  fs.writeFileSync(path.join(EVID, 'u16_tempos.json'), JSON.stringify(tempos, null, 2));

  /* ------------------------------------------------------------ demo separada + regras */
  await page.click('nav button[data-aba="resumo"]');
  await page.click('[data-demo]');
  await page.waitForTimeout(200);
  const demo = await page.evaluate(() => ({ nome: EMPRESA.nome, demo: ST.demo, instr: ST.instrumentos.length, setores: Object.keys(ST.setores).length }));
  await page.screenshot({ path: path.join(EVID, 'ux_visao_geral_demo.png') });
  await page.click('nav button[data-aba="regras"]');
  await page.screenshot({ path: path.join(EVID, 'ux_regras_cct.png'), fullPage: true });
  ok('U11c', 'demonstração é empresa separada, com fixture marcada e sem misturar dados', /Demonstra|Empresa exemplo/.test(demo.nome) && demo.demo && demo.instr === 2, JSON.stringify(demo));

  ok('U-rede', 'nenhuma requisição externa e nenhum erro de script', externas.length === 0 && erros.length === 0, 'externas=' + externas.length + ' erros=' + erros.join(' | '));
  await browser.close();
  const pass = R.filter(r => r.ok).length;
  console.log('\n' + pass + ' de ' + R.length + ' verificações E2E complementares passaram (Chromium headless, Linux).');
  const iJ = process.argv.indexOf('--json'); if (iJ !== -1) fs.writeFileSync(process.argv[iJ + 1], JSON.stringify(R, null, 2));
  fs.writeFileSync(path.join(EVID, 'e2e_ux_resultados.json'), JSON.stringify(R, null, 2));
  process.exitCode = pass === R.length ? 0 : 1;
})().catch(e => { console.error(e); process.exitCode = 2; });
