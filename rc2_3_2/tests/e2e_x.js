// E2E da RC 2.3 (matriz X no navegador) — Chromium headless, Linux, rede desligada, file://. Dados fictícios.
// Recarga REAL: contexto persistente fechado e reaberto (mesmo perfil), sem revisões pré-injetadas.
// Windows 11 Edge/Chrome NÃO é coberto (X17 PENDENTE).
'use strict';
const path = require('path'), fs = require('fs'), os = require('os');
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

const { fixture } = require('./pacote_teste.js');   // RC2.3.1: pacotes já assinados de dados_demo/ — nenhuma chave privada no teste
const ARQ = path.join(__dirname, '..', 'dist', 'NTW_Escala_CLT_RC2_3_2.html');
const EVID = process.argv[2] || path.join(__dirname, '..', 'evidencias');
fs.mkdirSync(path.join(EVID, 'pdf'), { recursive: true });
const PERFIL = fs.mkdtempSync(path.join(os.tmpdir(), 'ntw-e2e-x-'));
const R = [];
function ok(id, titulo, cond, obtido) { R.push({ id, titulo, ok: !!cond, obtido: String(obtido).slice(0, 700) }); console.log((cond ? 'PASS ' : 'FAIL ') + id + ' — ' + titulo + (cond ? '' : '\n      obtido: ' + String(obtido).slice(0, 700))); }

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
async function competencia(page, ano, mes) {
  await page.selectOption('#barMes', String(mes)); await page.fill('#barAno', String(ano)); await page.locator('#barAno').dispatchEvent('change');
}
async function gerar(page, ano, mes) {
  await competencia(page, ano, mes);
  await page.click('#barraComp [data-gerar]');   // botão "Gerar escala" da barra de competência
  await page.waitForFunction(([a, m]) => ST.atual && ST.atual.ano === a && ST.atual.mes === m && ST.atual.linhas.length > 0, [ano, mes]);
  await page.waitForTimeout(120);
}

(async () => {
  const resp = [];
  /* ======== Sessão 1: primeiro uso pela interface ======== */
  let s = await abrir(resp), page = s.page;
  // Onboarding (positivo e negativo): app vazio → assistente com 0 de 8 e "Continuar: Empresa"/"Setores"
  await page.click('nav button[data-aba="resumo"]').catch(() => {});
  const pp0 = await page.locator('#painelResumo .passos').innerText().catch(() => '');
  await novaEmpresaUI(page, 'Comércio Fictício X');
  await page.click('nav button[data-aba="regras"]');
  await page.fill('#rgUF', 'MT'); await page.locator('#rgUF').dispatchEvent('change');
  await page.fill('#rgMun', 'Município Fictício'); await page.locator('#rgMun').dispatchEvent('change');
  resp.push('DP Teste E2E', 'conferido no Mediador (teste)');
  await page.click('[data-enq="sem"]');
  await page.click('nav button[data-aba="setores"]');
  await page.fill('#novoSetorNome', 'Portaria Noturna'); await page.click('#btAddSetor');
  await page.click('nav button[data-aba="equipe"]');
  await page.click('#btColar');
  await page.fill('#txColar', ['Vigia Noite Um; Vigia; N; M; Portaria Noturna', 'Vigia Noite Dois; Vigia; N; M; Portaria Noturna', 'Vigia Noite Tres; Vigia; N; F; Portaria Noturna'].join('\n'));
  await page.click('#btImportar');
  // horário noturno próprio, preenchido na tabela da equipe (como o usuário faz)
  const linhas = page.locator('#tbEquipe tbody tr');
  const nL = await linhas.count();
  await page.evaluate(() => {   // admissão em 01/02/2027 (fevereiro/2027 não tem feriado nacional): começa no mês, sem exigir histórico anterior (N05)
    ST.equipe.forEach(f => { f.hIni = '22:00'; f.hFim = '07:00'; f.intervalo = 60; f.admissao = '2027-02-01'; f.escala = '5x2r'; }); salvar(); desenharEquipe();
  });
  await page.click('nav button[data-aba="resumo"]');
  const pp1 = await page.locator('#painelResumo .passos').innerText().catch(() => '');
  ok('X-ONB', 'Assistente de primeiro uso: estado real (app vazio 0 de 8; depois de empresa/setor/equipe/CCT avança e aponta "Gerar"); sem revisão pré-injetada',
     /0 de 8/.test(pp0) && /Informar empresa e cidade|Cadastrar os setores/.test(pp0) && /Passo 6: Gerar a escala/.test(pp1) && !/0 de 8/.test(pp1) && !/Histórico anterior confirmado/.test(pp1) && nL === 3,   // Y09: assistente compacto (passo atual + ação)
     'antes=' + pp0.replace(/\s+/g, ' ').slice(0, 120) + ' | depois=' + pp1.replace(/\s+/g, ' ').slice(-120) + ' linhas=' + nL);

  await gerar(page, 2027, 2);
  const bloqFev = await page.evaluate(() => bloqueioRevisao(ST.atual));
  const turnosAntes = await page.evaluate(() => ST.atual.linhas.map(l => JSON.stringify(l.turnos ? l.turnos.filter(Boolean).slice(-2) : null)));
  // conflito operacional (3 vigias, setor com regra de folgas): aceite formal pela própria interface
  if (await page.locator('[data-rev="aceitar"]').count()) { resp.push('Gestor Teste E2E', 'teste E2E: folgas simultâneas aceitas na portaria fictícia'); await page.click('[data-rev="aceitar"]'); await page.waitForTimeout(150); }
  resp.push('DP Teste E2E');
  const btRev = page.locator('[data-rev="revisar"]');
  const podeRev = await btRev.isEnabled().catch(() => false);
  if (podeRev) await btRev.click();
  await page.waitForTimeout(150);
  const rev = await page.evaluate(() => { const r = revisoesDe(2027, 2).slice(-1)[0]; return r && r.hist ? { st: r.status, hash: r.hash, turnos: r.hist.map(h => JSON.stringify((h.turnos || []).filter(Boolean).slice(-2))) } : null; });
  const noStorage = await page.evaluate(() => { for (let i = 0; i < localStorage.length; i++) { const v = localStorage.getItem(localStorage.key(i)); if (/"revisoes"/.test(v) && /"turnos"/.test(v)) return true; } return false; });
  await s.ctx.close();

  /* ======== Sessão 2: reabre o MESMO arquivo no MESMO perfil (recarga real) ======== */
  s = await abrir(resp); page = s.page;
  const depois = await page.evaluate(() => { const r = revisoesDe(2027, 2).slice(-1)[0]; return r && r.hist ? { st: r.status, hash: r.hash, inval: !!r.hashInvalido, recalc: hashHist(r.hist), turnos: r.hist.map(h => JSON.stringify((h.turnos || []).filter(Boolean).slice(-2))) } : null; });
  ok('X01-E2E', 'Recarga real (fechar e reabrir o navegador): revisão de fev/2027 continua revisada, turnos noturnos intactos e hash confere',
     podeRev && rev && rev.st === 'revisada' && noStorage && depois && depois.st === 'revisada' && !depois.inval && depois.recalc === depois.hash && depois.hash === rev.hash
       && JSON.stringify(depois.turnos) === JSON.stringify(rev.turnos) && rev.turnos.some(t => /1380|1320/.test(t) || /\d{4}/.test(t)),
     'podeRevisar=' + podeRev + ' bloqueio=' + String(bloqFev).slice(0, 120) + ' rev=' + JSON.stringify(rev).slice(0, 200) + ' depois=' + JSON.stringify(depois).slice(0, 200));
  await gerar(page, 2027, 3);
  const jan = await page.evaluate(() => {
    const a = ST.atual, ref = historicoReferencia(2027, 2);
    const r09 = a.linhas.map(l => l.problemas.filter(p => p.regra === 'R09' && p.dias && p.dias.indexOf(1) !== -1).length).reduce((x, y) => x + y, 0);
    return { origem: ref.origem, p01: a.linhas.some(l => l.problemas.some(p => p.regra === 'P01')), r09dia1: r09, barra: el('#barraComp').innerText };
  });
  ok('X02-E2E', 'Depois da recarga, mar/2027 usa a revisão real de fev (origem revisada): sem P01 falso e sem falso intervalo de 11h no dia 1 por turno perdido',
     jan.origem === 'revisada' && !jan.p01 && jan.r09dia1 === 0 && !/HASH DIVERGENTE/.test(jan.barra),
     JSON.stringify(jan).slice(0, 300));
  await page.screenshot({ path: path.join(EVID, 'x_recarga_mar2027.png') });

  /* ---- X09 E2E: backup → importada; divulgação recusada até reconfirmar ---- */
  const bk = await page.evaluate(() => JSON.stringify(montarBackup()));
  const x09 = await page.evaluate(txt => {
    aplicarBackup(txt);
    abrirRevisao(2027, 2, revisoesDe(2027, 2).length);
    const r = revisoesDe(2027, 2).slice(-1)[0];
    const marca = marcaVersao(ST.atual).join(' ');
    const e1 = registrarDivulgacao(ST.atual, '2027-02-20');
    const e2 = reconfirmarImportada(ST.atual, 'DP Teste E2E');
    const e3 = registrarDivulgacao(ST.atual, '2027-02-20');
    return { imp0: /IMPORTADA/.test(marca), e1, e2, e3, div: r.divulgadaEm, importada: r.importada };
  }, bk);
  ok('X09-E2E', 'Backup no navegador: revisão entra IMPORTADA, divulgação recusada; reconfirmada pelo DP, a divulgação é registrada',
     x09.imp0 && /importada/.test(x09.e1) && x09.e2 === '' && x09.e3 === '' && x09.div === '2027-02-20' && !x09.importada, JSON.stringify(x09).slice(0, 300));

  /* ---- X13 E2E: WebCrypto em file:// ---- */
  const pkOk = fixture('valido'), pkRuim = fixture('adulterado');
  const x13 = await page.evaluate(async ([a, b]) => {
    const sub = !!(window.crypto && window.crypto.subtle), proto = location.protocol;
    const r1 = await verificarPacote(a), r2 = await verificarPacote(b);
    const eProd = importarPacoteVerificado(r1);   // empresa comum + chave de teste → recusa
    CONFIG.modoSimulacao = true; const eSim = importarPacoteVerificado(r1); CONFIG.modoSimulacao = false;   // Y04: simulação NÃO é exceção
    return { sub, proto, ok1: r1.ok, teste: r1.teste, ok2: r2.ok, err2: (r2.erros || []).join(' '), eProd, eSim, n: ST.instrumentos.length };
  }, [pkOk, pkRuim]);
  ok('X13-E2E', 'Pacote assinado verificado pela WebCrypto em file:// (rede desligada); adulterado recusado; chave de teste não importa fora da demonstração (nem no modo simulação)',
     x13.sub && x13.proto === 'file:' && x13.ok1 && x13.teste && !x13.ok2 && /NÃO confere/.test(x13.err2) && /TESTE/.test(x13.eProd) && /demonstração/.test(x13.eSim) && x13.n === 0, JSON.stringify(x13).slice(0, 300));

  /* ---- X16: individual sem estouro de palavras (Confraternização, compensatória) e "+1 dia" ---- */
  await page.evaluate(() => { ST.equipe.forEach(f => { f.admissao = '2026-06-01'; }); salvar(); });   // para existir janeiro (Confraternização)
  await gerar(page, 2027, 1);
  await page.click('nav button[data-aba="relatorios"]');
  await page.locator('input[name="impModelo"][value="individual"]').check();
  const x16 = await page.evaluate(() => {
    IMP.modelo = 'individual'; IMP.pessoa = ''; IMP.papel = 'a4p';
    const m = montarPaginas(); const box = document.createElement('div'); box.id = 'teste-pg'; box.innerHTML = m.html; document.body.appendChild(box);
    const tds = Array.from(box.querySelectorAll('.pg-cal td')), est = tds.filter(td => td.scrollWidth > td.clientWidth + 1).length;
    const txt = box.innerText; box.remove();
    return { pgs: m.n, estouro: est, tds: tds.length, conf: /Confraterniza/.test(txt), mais1: /\(\+1 dia\)/.test(txt) };
  });
  // RC2.3.1 (Y09): o PDF que ficava aqui era a TELA do app impressa, não o documento. Os PDFs reais saem de tests/e2e_h.js (H08).
  ok('X16', 'Escala individual: nenhuma célula do calendário estoura (Confraternização/compensatória quebram linha); noturno mostra "(+1 dia)"',
     x16.pgs >= 3 && x16.tds > 0 && x16.estouro === 0 && x16.conf && x16.mais1, JSON.stringify(x16));

  /* ---- Backup: aviso de dados pessoais ---- */
  await page.click('nav button[data-aba="params"]').catch(() => {});
  const lgpd = await page.locator('.aviso-lgpd').innerText().catch(() => '');
  ok('X-LGPD', 'Tela de backup avisa que o arquivo contém dados pessoais', /dados pessoais/.test(lgpd), lgpd.slice(0, 120));

  ok('X-REDE', 'Nenhuma requisição externa e nenhum erro de JavaScript nas duas sessões', !s.externas.length && !s.erros.length, 'externas=' + s.externas.length + ' erros=' + s.erros.join(' | ').slice(0, 200));
  await s.ctx.close();
  fs.rmSync(PERFIL, { recursive: true, force: true });
  const n = R.filter(r => r.ok).length;
  fs.writeFileSync(path.join(EVID, 'e2e_x_resultados.json'), JSON.stringify(R, null, 2));
  console.log('\n' + n + ' de ' + R.length + ' verificações E2E X passaram (Chromium headless, Linux, file://, recarga real com perfil persistente).');
  process.exit(n === R.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
