// E2E RC 2.1 — T20 (offline), T21 (multiempresa), T22 (desatualização/rascunho) no Chromium headless (Linux).
// Uso: node tests/e2e.js [pasta_de_evidencias]
// Toda requisição que não seja file:// é abortada e contada (deve ser zero).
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
fs.mkdirSync(EVID, { recursive: true });
const R = [];
function ok(id, titulo, cond, obtido) { R.push({ id, titulo, ok: !!cond, obtido }); console.log((cond ? 'PASS ' : 'FAIL ') + id + ' — ' + titulo + (cond ? '' : '\n      obtido: ' + obtido)); }

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1400, height: 900 }, deviceScaleFactor: 2 });
  let externas = [];
  await ctx.route('**/*', r => { const u = r.request().url(); if (u.startsWith('file:') || u.startsWith('data:') || u.startsWith('blob:')) return r.continue(); externas.push(u); return r.abort(); });
  await ctx.setOffline(true);
  const page = await ctx.newPage();
  const erros = [], alertas = [];
  page.on('pageerror', e => erros.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
  page.on('dialog', async d => { alertas.push(d.type() + ':' + d.message().slice(0, 80)); if (d.type() === 'prompt') await d.accept(page.__resposta || 'Empresa Teste'); else await d.accept(); });
  const url = 'file://' + ARQ;

  // ---------------- T20: abre offline, gera, imprime, exporta, reimporta, backup, recarrega
  await page.goto(url);
  ok('T20a', 'abre via file:// sem rede, sem erro de script', erros.length === 0 && await page.locator('#empresaSel option').count() >= 1, erros.join(' | '));
  await page.click('nav button[data-aba="equipe"]');
  await equipeTeste(page);
  await page.selectOption('#mes', '1'); await page.fill('#ano', '2027');
  await page.click('#btGerar');
  await page.waitForSelector('#statusEscala .status-faixa');
  const status = await page.locator('#statusEscala .status-faixa b.st').innerText();
  ok('T20b', 'gera jan/2027 e mostra status (nunca "conforme")', /Apto para revisão|Pendente|Conflito|Violação|Inviável/.test(status) && !/conforme/i.test(await page.locator('#statusEscala').innerText()), status);
  await page.screenshot({ path: path.join(EVID, 'escala_status.png'), fullPage: false });
  await page.click('nav button[data-aba="auditoria"]');
  await page.screenshot({ path: path.join(EVID, 'auditoria_relatorio_conflitos.png'), fullPage: true });
  await page.click('nav button[data-aba="escala"]');
  await page.locator('.lnk-func').first().click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(EVID, 'ficha_individual.png') });
  await page.keyboard.press('Escape');

  // painel do dia + edição em rascunho pela interface
  await page.locator('#grade td[data-dia="5"]').first().click();
  await page.waitForSelector('#painelDia.aberto #edCod');
  await page.selectOption('#edCod', 'AUS');
  await page.fill('#edMotivo', 'atestado médico (teste)');
  await page.click('[data-editar-dia]');
  const temLog = await page.locator('#statusEscala').innerText();
  ok('T22a', 'edição manual exige motivo, registra e reaudita', /EDITADA À MÃO \(1\)/.test(temLog) && /atestado/.test(temLog), temLog.slice(0, 300));
  await page.screenshot({ path: path.join(EVID, 'edicao_rascunho.png') });
  await page.click('[data-fechar-dia]');

  // impressão: relatório para o cliente sem abrir a janela de impressão
  await page.evaluate(() => { window.print = () => { window.__imprimiu = (window.__imprimiu || 0) + 1; }; });
  await page.click('#btRelatorio');
  const rel = await page.evaluate(() => ({ n: window.__imprimiu || 0, tam: document.querySelector('#relatorio').innerHTML.length }));
  ok('T20c', 'relatório para impressão é montado', rel.n === 1 && rel.tam > 1000, JSON.stringify(rel));
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await page.pdf({ path: path.join(EVID, 'escala_impressao.pdf'), landscape: true, printBackground: true });

  // exportação .xlsx (normal e anonimizada)
  const [dl1] = await Promise.all([page.waitForEvent('download'), page.click('#btXlsx')]);
  const xlsx1 = path.join(EVID, dl1.suggestedFilename()); await dl1.saveAs(xlsx1);
  const [dl2] = await Promise.all([page.waitForEvent('download'), page.click('#btXlsxAnon')]);
  const xlsx2 = path.join(EVID, dl2.suggestedFilename()); await dl2.saveAs(xlsx2);
  // RC2.2 (B09/B10): versão pseudonimizada com nome neutro e sem nenhum nome da equipe no arquivo baixado (zip sem compressão: o texto aparece cru)
  const nomesEq = await page.evaluate(() => ST.equipe.map(f => f.nome));
  const cru2 = fs.readFileSync(xlsx2).toString('utf8');
  const vazou = nomesEq.filter(n => cru2.includes(n));
  ok('T20d', 'exporta .xlsx marcado com o estado da revisão (RASCUNHO) e versão pseudonimizada de uso restrito sem nenhum nome', fs.statSync(xlsx1).size > 3000 && /^Escala_pseudonimizada_uso_restrito_/.test(dl2.suggestedFilename()) && /RASCUNHO|SIMULA/.test(dl1.suggestedFilename()) && /RASCUNHO|SIMULA/.test(dl2.suggestedFilename()) && !vazou.length && /PSEUDONIMIZADA/.test(cru2), dl1.suggestedFilename() + ' / ' + dl2.suggestedFilename() + ' vazou=' + JSON.stringify(vazou));

  // planilha modelo: baixa, reimporta (acrescentar)
  await page.click('nav button[data-aba="equipe"]');
  const nAntes = await page.evaluate(() => ST.equipe.length);
  const [dl3] = await Promise.all([page.waitForEvent('download'), page.click('#btModelo')]);
  const modelo = path.join(EVID, 'modelo_baixado.xlsx'); await dl3.saveAs(modelo);
  // planilha preenchida (fictícia), gerada pelo próprio escritor .xlsx do app
  const b64 = await page.evaluate(async () => {
    const cols = COLUNAS_EQUIPE.map(t => ({ t, w: 14 }));
    const rows = [['Zeca Importado', 'Caixa', 'Manhã', 'Masculino', 'Caixa', '07:00', '15:20', '11:00', 60, '5x2 rodízio', 'Integral', '', '', '', '', 'Z1', ''],
                  ['Yara Importada', 'Caixa', 'Tarde', '', 'Caixa', '13:00', '21:20', '17:00', 60, 'auto', 'Integral', '23/01/2027', '', '', '', 'Y1', '05/02/2027-14/02/2027 férias']];
    const blob = pacoteXlsx([{ nome: 'Equipe', xml: planilhaXml(cols, rows, 1) }]);
    const u8 = new Uint8Array(await blob.arrayBuffer()); let s = ''; u8.forEach(b => s += String.fromCharCode(b)); return btoa(s);
  });
  const preenchida = path.join(EVID, 'equipe_ficticia_preenchida.xlsx'); fs.writeFileSync(preenchida, Buffer.from(b64, 'base64'));
  await page.setInputFiles('#arqEquipe', preenchida);
  await page.waitForTimeout(800);
  const imp = await page.evaluate(() => ST.equipe.slice(-2).map(f => [f.nome, f.sexo, f.escala, f.admissao, f.ausencias, !!f.id].join('|')));
  const nDepois = await page.evaluate(() => ST.equipe.length);
  ok('T20e', 'importa planilha .xlsx preenchida, com prévia e confirmação (OK = substituir); sexo vazio fica vazio; admissão e férias lidas', nDepois === 2 && /Zeca Importado\|M\|5x2r/.test(imp[0]) && /Yara Importada\|\|\|2027-01-23\|05\/02\/2027/.test(imp[1]), nAntes + ' → ' + nDepois + ' ' + JSON.stringify(imp) + ' ' + alertas.slice(-2).join(' | '));

  // backup → zerar → restaurar → recarregar
  const [dl4] = await Promise.all([page.waitForEvent('download'), page.click('nav button[data-aba="params"]').then(() => page.click('#btBackup'))]);
  const bkp = path.join(EVID, 'backup_ficticio.json'); await dl4.saveAs(bkp);
  const nBkp = await page.evaluate(() => ST.equipe.length);
  await page.click('#btZerar');
  const nZero = await page.evaluate(() => ST.equipe.length);
  await page.setInputFiles('#arqBackup', bkp);
  await page.waitForTimeout(500);
  const nRest = await page.evaluate(() => ST.equipe.length);
  await page.reload();
  const nReload = await page.evaluate(() => ST.equipe.length);
  ok('T20f', 'backup, começar do zero, restaurar e recarregar sem perda', nZero === 0 && nRest === nBkp && nReload === nBkp, [nBkp, nZero, nRest, nReload].join(' / '));

  // backup malicioso: nada de script executado, nada alterado
  const mal = path.join(EVID, 'backup_malicioso.json');
  fs.writeFileSync(mal, '{"equipe":[{"nome":"<img src=x onerror=alert(666)>","__proto__":{"pwn":1}}],"meses":{"2027-01":[{"nome":"x","codigos":["<script>"]}]}}');
  const alertasAntes = alertas.length;
  await page.click('nav button[data-aba="params"]');
  await page.setInputFiles('#arqBackup', mal);
  await page.waitForTimeout(500);
  await page.click('nav button[data-aba="equipe"]');
  const xss = await page.evaluate(() => ({ img: document.querySelectorAll('img[onerror]').length, pwn: ({}).pwn, nome: ST.equipe[0] && ST.equipe[0].nome }));
  const disparou = alertas.slice(alertasAntes).some(a => /666/.test(a));
  ok('T19e', 'backup malicioso no navegador: texto escapado, sem poluição de protótipo', xss.img === 0 && xss.pwn === undefined && !disparou, JSON.stringify(xss) + ' alertas=' + alertas.slice(alertasAntes).join('|'));
  await page.setInputFiles('#arqBackup', bkp); await page.waitForTimeout(400);

  // ---------------- T21: multiempresa
  await novaEmpresaUI(page, 'Empresa Dois (teste)');
  const nNova = await page.evaluate(() => ST.equipe.length);
  await page.click('nav button[data-aba="equipe"]');
  await fazendaTeste(page);
  const nFaz = await page.evaluate(() => ST.equipe.length);
  const opcoes = await page.locator('#empresaSel option').allInnerTexts();
  const primeira = await page.locator('#empresaSel option').first().getAttribute('value');
  await page.selectOption('#empresaSel', primeira);
  const nVolta = await page.evaluate(() => ST.equipe.length);
  await page.reload();
  const nPosReload = await page.evaluate(() => ({ n: ST.equipe.length, emp: EMPRESA.nome }));
  ok('T21', 'empresas isoladas no mesmo navegador (criar, trocar, recarregar)', nNova === 0 && nFaz > 0 && nVolta === nBkp && opcoes.length === 2 && nPosReload.n === nBkp, JSON.stringify({ nNova, nFaz, nVolta, opcoes, nPosReload }));
  await page.screenshot({ path: path.join(EVID, 'multiempresa.png') });

  // ---------------- T22: desatualização
  await page.click('nav button[data-aba="equipe"]');
  await page.selectOption('#mes', '2'); await page.fill('#ano', '2027');
  await page.click('#btGerar');
  await page.waitForSelector('#statusEscala .status-faixa');
  await page.evaluate(() => { ST.equipe[0].hIni = '06:00'; salvar(); });
  await page.click('nav button[data-aba="escala"]');
  const st2 = await page.locator('#statusEscala').innerText();
  ok('T22b', 'mudança depois de gerar marca a escala como desatualizada', /Desatualizada/.test(st2) && /DESATUALIZADA/.test(st2), st2.slice(0, 200));
  await page.screenshot({ path: path.join(EVID, 'desatualizada.png') });

  // ---------------- parâmetros legais travados
  await page.click('nav button[data-aba="params"]');
  const travado = await page.locator('#formParams input[data-p="limiteDiasConsecutivos"]').isDisabled();
  ok('T20g', 'constantes legais travadas fora do modo simulação', travado, 'disabled=' + travado);

  ok('T20h', 'nenhuma requisição externa durante todo o teste', externas.length === 0, externas.join(' '));
  ok('T20i', 'nenhum erro de script durante todo o teste', erros.length === 0, erros.join(' | '));

  await browser.close();
  const pass = R.filter(r => r.ok).length;
  console.log('\n' + pass + ' de ' + R.length + ' verificações E2E passaram (Chromium ' + 'headless, Linux, rede desligada).');
  fs.writeFileSync(path.join(EVID, 'resultado_e2e.json'), JSON.stringify({ quando: new Date().toISOString(), navegador: 'Chromium headless (Playwright) em Linux', resultados: R }, null, 2));
  process.exitCode = pass === R.length ? 0 : 1;
})().catch(e => { console.error(e); process.exitCode = 2; });
