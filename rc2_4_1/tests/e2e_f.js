// E2E F — RC 2.4.1: importação pela INTERFACE real (colar lista e arquivo CSV), com os diálogos do navegador respondidos como
// um usuário faria; persistência ao reabrir; aviso (toast) não bloqueia cliques; última aba acessível em 1366×768 a 150%.
// Chromium headless (Playwright), perfil persistente, file://, rede externa bloqueada e contada. Dados 100% fictícios.
// NÃO substitui Chrome/Edge no Windows 11 (G03 continua NÃO EXECUTADO).
const path = require('path'), fs = require('fs'), os = require('os');
const { chromium } = require('playwright');
const ARQ = path.join(__dirname, '..', 'dist', 'NTW_Escala_CLT_RC2_4_1.html');
const EVID = process.argv[2] || path.join(__dirname, '..', 'evidencias');
const PERFIL = fs.mkdtempSync(path.join(os.tmpdir(), 'ntw-e2e-f-'));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'ntw-e2e-f-arq-'));
const R = [], EXTERNAS = [], ERROS = [], DIALOGOS = [];
function ok(id, titulo, cond, obtido) { R.push({ id, titulo, ok: !!cond, obtido: String(obtido).slice(0, 700) }); console.log((cond ? 'PASS ' : 'FAIL ') + id + ' — ' + titulo + (cond ? '' : '\n      obtido: ' + String(obtido).slice(0, 700))); }
let RESPOSTAS = [];   // fila: true/false para confirm, texto para prompt, null = cancelar
async function abrir(ctx, escala) {
  const page = await ctx.newPage();
  page.on('pageerror', e => ERROS.push(String(e)));
  page.on('dialog', async d => {
    const r = RESPOSTAS.length ? RESPOSTAS.shift() : (d.type() === 'alert' ? true : false);
    DIALOGOS.push(d.type() + ': ' + d.message().split('\n')[0].slice(0, 90) + ' → ' + JSON.stringify(r));
    if (d.type() === 'alert') return d.accept();
    if (r === null || r === false) return d.dismiss();
    return d.type() === 'prompt' ? d.accept(String(r)) : d.accept();
  });
  await page.goto('file://' + ARQ);
  return page;
}
const equipe = page => page.evaluate(() => ST.equipe.map(f => ({ id: f.id, nome: f.nome, matricula: f.matricula, admissao: f.admissao, desligamento: f.desligamento })));
const colar = async (page, texto) => { await page.evaluate(() => irPara('equipe')); await page.click('#btColar'); await page.fill('#txColar', texto); await page.click('#btImportar'); await page.waitForTimeout(300); };

(async () => {
  const ctx = await chromium.launchPersistentContext(PERFIL, { viewport: { width: 1366, height: 768 } });
  await ctx.route('**/*', r => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue(); EXTERNAS.push(u); return r.abort(); });
  let page = await abrir(ctx);
  await page.evaluate(() => { criarEmpresaComDados({ nome: 'Empresa F fictícia', cnpj: '', cidade: '', uf: '', responsavel: '', contato: '' });
    ST.equipe = [sanitizarFuncionario({ id: novoId(), nome: 'Ana Silva', matricula: '', sexo: 'F', setor: 'Loja', escala: '5x2r', admissao: '2026-01-01' })]; salvar(); desenharEquipe(); });
  const e0 = await equipe(page);

  // F01 pela interface: homônimos sem matrícula no lote → recusa total
  RESPOSTAS = [];
  await colar(page, 'Nome;Matrícula;Sexo\nAna Silva;;F\nAna Silva;;F');
  const e1 = await equipe(page), d1 = DIALOGOS.slice(-1)[0] || '';
  ok('F-E01', 'Colar lista com dois homônimos sem matrícula: importação RECUSADA pela prévia, equipe intacta', JSON.stringify(e1) === JSON.stringify(e0) && /RECUSADA/.test(d1), d1 + ' | ' + JSON.stringify(e1));

  // F02 por ARQUIVO CSV: conflito "vincular"; cancelar no prompt → nada muda
  const csv = path.join(TMP, 'equipe_ficticia.csv'); fs.writeFileSync(csv, 'Nome;Matrícula;Sexo\nAna Silva;123;F\n');
  await page.evaluate(() => irPara('equipe'));
  RESPOSTAS = [true, null];   // prévia OK; prompt cancelado
  await page.setInputFiles('#arqEquipe', csv); await page.waitForTimeout(600);
  const e2 = await equipe(page);
  ok('F-E02', 'Arquivo CSV com matrícula nova para pessoa sem matrícula: cancelar a decisão não altera nada', JSON.stringify(e2) === JSON.stringify(e0), JSON.stringify(e2) + ' | ' + DIALOGOS.slice(-2).join(' || '));

  // F02 de novo: resposta inválida é recusada e perguntada de novo; "M" vincula ao mesmo id; sem backup; acrescentar
  RESPOSTAS = [true, 'X', 'M', false, false];
  await page.setInputFiles('#arqEquipe', csv); await page.waitForTimeout(600);
  const e3 = await equipe(page);
  ok('F-E03', 'Decisão "M" (mesma pessoa) vincula a matrícula 123 ao cadastro existente mantendo o id; resposta inválida pede de novo', e3.length === 1 && e3[0].id === e0[0].id && e3[0].matricula === '123', JSON.stringify(e3) + ' | ' + DIALOGOS.slice(-5).join(' || '));

  // reabrir: persistiu com o mesmo id
  await page.close(); page = await abrir(ctx);
  const e4 = await equipe(page);
  ok('F-E04', 'Fechar e reabrir: a vinculação persistiu com o mesmo id e a matrícula 123', e4.length === 1 && e4[0].id === e0[0].id && e4[0].matricula === '123', JSON.stringify(e4));

  // F03 pela interface: desligar, importar outra pessoa com a mesma matrícula → "N" cria vínculo novo; o antigo fica
  await page.evaluate(() => { ST.equipe[0].desligamento = '2026-12-31'; salvar(); });
  RESPOSTAS = [true, 'M', 'N', false, false];   // "M" não é opção para vínculo encerrado → pede de novo → "N"
  await colar(page, 'Nome;Matrícula;Admissão\nMaria Lopes;123;01/01/2027');
  const e5 = await equipe(page), velho = e5.find(f => f.id === e0[0].id), nova = e5.find(f => f.id !== e0[0].id);
  ok('F-E05', 'Matrícula reaproveitada após desligamento: "M" recusado, "N" cria vínculo novo; o antigo (nome, admissão, desligamento) fica intacto',
    e5.length === 2 && velho && velho.nome === 'Ana Silva' && velho.desligamento === '2026-12-31' && nova && nova.nome === 'Maria Lopes' && nova.admissao === '2027-01-01', JSON.stringify(e5));

  // relatório da última importação
  RESPOSTAS = [true];
  await page.click('#btRelImport'); await page.waitForTimeout(200);
  const rel = DIALOGOS.slice(-1)[0] || '';
  ok('F-E06', 'Botão "Relatório da última importação" mostra as linhas aplicadas', /Relatório da última importação/.test(rel), rel);

  // backup verificável pela interface
  const bk = await page.evaluate(() => JSON.stringify(montarBackup()));
  const fbk = path.join(TMP, 'backup_ficticio.json'); fs.writeFileSync(fbk, bk);
  const alt = JSON.parse(bk); alt.equipe[0].nome = 'Pessoa Alterada'; const fal = path.join(TMP, 'backup_alterado.json'); fs.writeFileSync(fal, JSON.stringify(alt));
  await page.evaluate(() => irPara('params'));
  await page.setInputFiles('#arqVerificar', fbk); await page.waitForTimeout(400);
  const t1 = await page.textContent('#toast');
  await page.setInputFiles('#arqVerificar', fal); await page.waitForTimeout(400);
  const t2 = await page.textContent('#toast');
  ok('F-E07', 'Verificar backup: íntegro = VERIFICADO; alterado = PROBLEMA (soma não confere); nada alterado', /VERIFICADO/.test(t1) && /PROBLEMA/.test(t2) && (await equipe(page)).length === 2, t1.slice(0, 120) + ' || ' + t2.slice(0, 160));

  // G08: aviso visível não bloqueia clique; última aba acessível a 150%
  await page.close();
  const ctx2 = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), 'ntw-e2e-f2-')), { viewport: { width: 911, height: 512 }, deviceScaleFactor: 1.5 });
  await ctx2.route('**/*', r => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue(); EXTERNAS.push(u); return r.abort(); });
  const p2 = await abrir(ctx2);
  const g = await p2.evaluate(() => { aviso('Aviso de teste bem longo para cobrir a área de baixo da tela e verificar se ele bloqueia algum clique do usuário.', 'err');
    const t = document.querySelector('#toast'), pe = getComputedStyle(t).pointerEvents; return { pe }; });
  await p2.waitForTimeout(400);
  const bt = p2.locator('nav button[data-aba="ajuda"]'); await bt.scrollIntoViewIfNeeded(); await bt.click({ timeout: 3000 });
  const aba = await p2.evaluate(() => document.querySelector('nav button.on').dataset.aba);
  const larg = await p2.evaluate(() => ({ doc: document.documentElement.scrollWidth, vw: window.innerWidth }));
  ok('F-G08', '1366×768 a 150% (911×512 CSS): aviso não intercepta clique (pointer-events:none); a última aba ("Como usar") abre; sem rolagem horizontal da página',
    g.pe === 'none' && aba === 'ajuda' && larg.doc <= larg.vw + 1, JSON.stringify({ g, aba, larg }));
  await ctx2.close(); await ctx.close();

  ok('F-REDE', 'Nenhuma requisição externa e nenhum erro de página', EXTERNAS.length === 0 && ERROS.length === 0, JSON.stringify({ EXTERNAS, ERROS }));
  const n = R.filter(r => r.ok).length;
  console.log('\n' + n + ' de ' + R.length + ' casos F (E2E) passaram.');
  fs.writeFileSync(path.join(EVID, 'resultados_e2e_f.json'), JSON.stringify({ quando: new Date().toISOString(), ambiente: 'Chromium ' + chromium.name() + ' headless (Playwright), Linux — NÃO é Windows', dialogos: DIALOGOS, resultados: R }, null, 2));
  process.exit(n === R.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
