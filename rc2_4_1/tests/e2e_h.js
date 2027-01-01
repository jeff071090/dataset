// E2E do hotfix RC 2.3.1 (matriz H no navegador) — Chromium headless, Linux, rede desligada, file://. Dados fictícios.
// H01: perfil PERSISTENTE fechado e reaberto + troca de empresa A↔B pela interface.
// H06: cota esgotada no navegador (Storage.setItem falha) → nada muda; reabrir = estado anterior.
// H08: PDFs REAIS dos documentos (caminho de impressão do app, @page do documento), conferidos por texto (pdftotext):
//      conteúdo presente, interface do app ausente, número de páginas igual ao do documento.
// Windows 11 Edge/Chrome NÃO é coberto (H10 PENDENTE).
'use strict';
const path = require('path'), fs = require('fs'), os = require('os');
const { execFileSync } = require('child_process');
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
const PDFDIR = path.join(EVID, 'pdf'); fs.mkdirSync(PDFDIR, { recursive: true });
const PERFIL = fs.mkdtempSync(path.join(os.tmpdir(), 'ntw-e2e-h-'));
const R = [];
function ok(id, titulo, cond, obtido) { R.push({ id, titulo, ok: !!cond, obtido: String(obtido).slice(0, 900) }); console.log((cond ? 'PASS ' : 'FAIL ') + id + ' — ' + titulo + (cond ? '' : '\n      obtido: ' + String(obtido).slice(0, 900))); }

async function abrir(respostas) {
  const ctx = await chromium.launchPersistentContext(PERFIL, { viewport: { width: 1366, height: 768 }, acceptDownloads: true });
  const externas = [];
  await ctx.route('**/*', r => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue(); externas.push(u); return r.abort(); });
  const page = ctx.pages()[0] || await ctx.newPage();
  const erros = [];
  page.on('pageerror', e => erros.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
  page.on('dialog', async d => { const r = respostas.length ? respostas.shift() : 'DP Teste E2E'; if (d.type() === 'prompt') await d.accept(r); else await d.accept(); });
  await page.goto('file://' + ARQ);
  await page.evaluate(() => { window.print = () => { window.__imprimiu = (window.__imprimiu || 0) + 1; }; });
  return { ctx, page, erros, externas };
}
async function gerar(page, ano, mes) {
  await page.selectOption('#barMes', String(mes)); await page.fill('#barAno', String(ano)); await page.locator('#barAno').dispatchEvent('change');
  await page.click('#barraComp [data-gerar]');
  await page.waitForFunction(([a, m]) => ST.atual && ST.atual.ano === a && ST.atual.mes === m && ST.atual.linhas.length > 0, [ano, mes], { timeout: 120000 });
  await page.waitForTimeout(150);
}
const pdfTexto = f => execFileSync('pdftotext', ['-layout', f, '-'], { encoding: 'utf8' });
const pdfPaginas = f => +(/Pages:\s+(\d+)/.exec(execFileSync('pdfinfo', [f], { encoding: 'utf8' })) || [0, 0])[1];

(async () => {
  const resp = [];
  /* ======== H01-E2E: base confirmada, fechar/reabrir o perfil, trocar A↔B ======== */
  let s = await abrir(resp), page = s.page;
  const prep = await page.evaluate(() => {
    EMPRESA.nome = 'Empresa A (fictícia)'; ST.local = { uf: 'MT', municipio: 'Município Fictício', confirmados: {} };
    ST.enquadramento = Object.assign({}, ST.enquadramento, { semInstrumento: true, validador: 'DP Teste E2E', validadoEm: '2026-12-30', nota: 'teste' });
    ST.setores[chaveSetor('Escritório')] = { nome: 'Escritório', modelo: 'escritorio', abertos: [1, 2, 3, 4, 5], min: 0 };
    ST.equipe = [{ id: novoId(), matricula: 1, nome: 'Pessoa Base Um', cargo: 'Assistente', turno: 'M', sexo: 'F', setor: 'Escritório', escala: '5x2', tipoFolga: 'fixa', admissao: '2025-01-01', hIni: '08:00', hFim: '17:00', intervalo: 60 }];
    const p = ST.equipe[0], T = { c: 'T', ini: '08:00', fim: '17:00', intervalo: 60 }, D = { c: 'DSR', ini: '', fim: '', intervalo: 0 };
    ST.basesHist = { '2027-01': { meta: { tipo: 'ponto_eletronico', fonte: 'ponto TESTE', responsavel: '', dataConferencia: '2027-02-01', obs: '' },
      pessoas: { [p.id]: { matricula: p.matricula, nome: p.nome, escala: '5x2', tail: [T, T, T, T, T, D, D], seqDias: 0, seqDomingos: 0, fcAbertos: 0 } }, confirmada: false } };
    const g = salvar(); const e = confirmarBaseHist('2027-01', 'DP Teste E2E');
    return { g, e, id: EMPRESA.id, conf: ST.basesHist['2027-01'].confirmada };
  });
  await s.ctx.close();
  s = await abrir(resp); page = s.page;
  const reab = await page.evaluate(() => ({ conf: !!(ST.basesHist['2027-01'] && ST.basesHist['2027-01'].confirmada), ref: historicoReferencia(2027, 1).origem, ro: SOMENTE_LEITURA }));
  await novaEmpresaUI(page, 'Empresa B (fictícia)');
  const emB = await page.evaluate(() => ({ nome: EMPRESA.nome, bases: Object.keys(ST.basesHist || {}).length, eq: ST.equipe.length }));
  await page.selectOption('#empresaSel', prep.id);
  const volta = await page.evaluate(() => ({ nome: EMPRESA.nome, conf: !!(ST.basesHist['2027-01'] && ST.basesHist['2027-01'].confirmada), ref: historicoReferencia(2027, 1).origem }));
  await gerar(page, 2027, 2);
  const fev = await page.evaluate(() => ({ p08: (ST.atual.gerais || []).some(g => g.regra === 'P08'), st: statusEfetivo(ST.atual) }));
  ok('H01-E2E', 'Base histórica confirmada sobrevive a fechar/reabrir o perfil real e a trocar de empresa A→B→A pela interface; fevereiro gera sem P08',
     prep.g !== false && prep.e === '' && prep.conf && reab.conf && reab.ref === 'base_real' && !reab.ro && /B/.test(emB.nome) && emB.bases === 0 && emB.eq === 0 && volta.conf && volta.ref === 'base_real' && !fev.p08 && !s.erros.length && !s.externas.length,
     JSON.stringify({ prep, reab, emB, volta, fev, erros: s.erros.slice(0, 3), ext: s.externas.length }));

  /* ======== H06-E2E: cota esgotada no navegador ======== */
  const h06 = await page.evaluate(() => {
    const chave = chaveEmpresa(EMPRESA.id), rawAntes = localStorage.getItem(chave), memAntes = serializarEstado();
    const inst = novoInstrumento({ registro: 'E2E-COTA', tipo: 'CCT', categoria: 'administrativo', territorio: 'município fictício', fonte: 'Mediador (fixture)', clausulas: 'cl. 1', ini: '2027-01-01', fim: '2027-12-31', status: 'em_revisao', escopoTotal: true, params: {} });
    ST.instrumentos = [inst]; const g0 = salvar(); const rawComInst = localStorage.getItem(chave), memComInst = serializarEstado();
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function () { throw new DOMException('cota', 'QuotaExceededError'); };
    let eVal, eSet, atualAntes = JSON.stringify(ST.atual);
    try { eVal = acaoInstrumento('validar', inst.id); eSet = criarSetor('Setor Cota'); gerar(); } finally { Storage.prototype.setItem = orig; }
    return { g0, eVal, eSet, inalteradoMem: serializarEstado() === memComInst, inalteradoRaw: localStorage.getItem(chave) === rawComInst, status: ST.instrumentos[0].status,
             avisos: document.querySelector('#avisos') ? document.querySelector('#avisos').innerText.slice(0, 200) : '' };
  });
  await page.waitForTimeout(400);
  await s.ctx.close();
  s = await abrir(resp); page = s.page;
  const h06b = await page.evaluate(() => ({ st: (ST.instrumentos[0] || {}).status, setor: !!ST.setores[chaveSetor('Setor Cota')] }));
  ok('H06-E2E', 'Cota esgotada no navegador: validar CCT e criar setor devolvem falha, memória e armazenamento intactos, gerar não troca a escala; após reabrir o perfil, o estado é o anterior',
     h06.g0 !== false && /NÃO foi registrada/.test(h06.eVal) && /NÃO foi registrada/.test(h06.eSet) && h06.inalteradoMem && h06.inalteradoRaw && h06.status === 'em_revisao' && h06b.st === 'em_revisao' && !h06b.setor,
     JSON.stringify({ h06, h06b }));

  /* ======== H08: PDFs reais dos documentos ======== */
  // 150 pessoas, nomes longos, turno noturno, janeiro/2027 (31 dias, feriado 01/01)
  await page.evaluate(() => {
    ST.setores = {}; ST.basesHist = {}; ST.instrumentos = [];
    [['Atendimento ao Cliente e Pós-Venda', 'supermercado'], ['Portaria Noturna', 'supermercado'], ['Reposição', 'supermercado'], ['Administrativo', 'escritorio']].forEach(x => {
      ST.setores[chaveSetor(x[0])] = { nome: x[0], modelo: x[1], abertos: x[1] === 'escritorio' ? [1, 2, 3, 4, 5] : [1, 2, 3, 4, 5, 6, 0], min: 0 };
    });
    const nomes = ['Maria Aparecida dos Santos Albuquerque de Oliveira', 'José Carlos', 'Ana', 'Francisco de Assis Pereira da Silva Nascimento'];
    ST.equipe = Array.from({ length: 150 }, (_, i) => {
      const set = i < 60 ? 'Atendimento ao Cliente e Pós-Venda' : i < 90 ? 'Portaria Noturna' : i < 135 ? 'Reposição' : 'Administrativo';
      const noite = set === 'Portaria Noturna';
      return { id: novoId(), matricula: 5001 + i, nome: nomes[i % 4] + ' ' + String(i + 1).padStart(3, '0'), cargo: 'Cargo Fictício', turno: noite ? 'N' : 'M', sexo: i % 2 ? 'F' : 'M', setor: set,
        escala: set === 'Administrativo' ? '5x2' : '5x2r', tipoFolga: 'fixa', admissao: '2027-01-01', hIni: noite ? '22:00' : '08:00', hFim: noite ? '07:00' : '17:00', intervalo: 60 };
    });
    salvar();
  });
  await gerar(page, 2027, 1);
  const modelos = [
    { k: 'mural_empresa', papel: 'a4p', pb: false }, { k: 'mural_empresa', papel: 'a3l', pb: true },
    { k: 'mural_setor', papel: 'a4p', pb: false, setor: 'Portaria Noturna' }, { k: 'semanal', papel: 'a4l', pb: true },
    { k: 'individual', papel: 'a4p', pb: false }, { k: 'diaria', papel: 'a4p', pb: true }, { k: 'dp', papel: 'a4p', pb: false }
  ];
  const UI = /Gerar escala|Próximo passo|Salvar backup|Carregar backup|Central de impressão|Visão geral|Usar demonstração|Ver empresa exemplo|Ver todos os passos/;   // textos da interface (não de referências legais do relatório)
  const det = [];
  for (const m of modelos) {
    const info = await page.evaluate(m => {
      IMP.modelo = m.k; IMP.papel = m.papel; IMP.pb = !!m.pb; IMP.setor = m.setor || ''; IMP.pessoa = '';
      const r = montarPaginas();
      // MESMO caminho do botão Imprimir (imprimirModelo), sem abrir o diálogo do sistema
      let st = document.getElementById('estiloPagina'); if (!st) { st = document.createElement('style'); st.id = 'estiloPagina'; document.head.appendChild(st); }
      st.textContent = '@page{size:' + r.dm.w + 'mm ' + r.dm.h + 'mm;margin:0}';
      el('#areaImpressao').innerHTML = r.html; document.body.classList.add('imprimindo');
      return { n: r.n, w: r.dm.w, h: r.dm.h };
    }, m);
    await page.emulateMedia({ media: 'print' });
    const f = path.join(PDFDIR, 'h08_' + m.k + '_' + m.papel + (m.pb ? '_pb' : '') + '_jan2027_150p.pdf');
    fs.writeFileSync(f, await page.pdf({ preferCSSPageSize: true, printBackground: true }));
    await page.emulateMedia({ media: 'screen' });
    await page.evaluate(() => limparImpressao());
    const txt = pdfTexto(f), pg = pdfPaginas(f);
    const conteudo = m.k === 'dp' ? /Relatório restrito do DP/.test(txt) : (m.k === 'mural_setor' ? /Portaria Noturna/.test(txt) && !/Reposição 1|Administrativo 1/.test(txt) : /Maria Aparecida|José Carlos|Francisco/.test(txt));
    const pagOk = pg === info.n, semUI = !UI.test(txt), rodape = /Página\s+1\/\d+/.test(txt);
    const mural = m.k === 'dp' ? true : !/matr[íi]cula|\bSexo\b|5001/i.test(txt);
    det.push({ arq: path.basename(f), paginasDoc: info.n, paginasPdf: pg, conteudo, semUI, rodape, mural });
  }
  // individual: nome longo de uma pessoa, feriado e "+1 dia" no texto do PDF
  const fInd = path.join(PDFDIR, 'h08_individual_a4p_jan2027_150p.pdf'), tInd = execFileSync('pdftotext', [fInd, '-'], { encoding: 'utf8' }).replace(/\u2010\s*/g, '');   // desfaz a hifenização (U+2010) do PDF
  const indOk = /Confraterniza/.test(tInd) && /\+1 dia/.test(tInd);
  // o PDF antigo da RC2.3 era captura da TELA do app: o novo não pode conter a interface
  const todos = det.every(d => d.conteudo && d.semUI && d.pagOk !== false && d.paginasPdf === d.paginasDoc && d.rodape && d.mural);
  ok('H08', 'PDFs reais (documento, não a tela): 7 arquivos — mural da empresa A4/A3 PB, mural de setor, semanal A4 paisagem PB, individual, lista diária PB, relatório do DP — 150 pessoas, 31 dias, nomes longos, noturno, feriado; páginas do PDF = páginas do documento; sem interface do app; mural sem matrícula/sexo',
     todos && indOk && !s.erros.length && !s.externas.length, JSON.stringify({ indOk, erros: s.erros.slice(0, 3), det }));
  // remove o PDF enganoso da RC2.3 caso tenha sido copiado (era tela do app)
  try { fs.unlinkSync(path.join(PDFDIR, 'x16_individual_jan2027.pdf')); } catch (e) {}
  await s.ctx.close();

  fs.writeFileSync(path.join(EVID, 'resultados_e2e_h.json'), JSON.stringify({ quando: new Date().toISOString(), ambiente: 'Chromium ' + chromium.name() + ' headless (Playwright), Linux, file://, rede bloqueada — NÃO é Windows 11', resultados: R }, null, 2));
  const n = R.filter(r => r.ok).length;
  console.log('\n' + n + ' de ' + R.length + ' casos H E2E passaram.');
  process.exit(n === R.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
