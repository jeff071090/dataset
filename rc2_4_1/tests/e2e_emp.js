// E2E EMP (ex-"Z" da RC 2.3.2; renomeada na RC 2.4 para não colidir com Z01–Z03 do CTO): app e planilha em branco; cadastrar, salvar, editar e EXCLUIR empresa; empresa exemplo separada.
// Chromium headless (Playwright), perfil PERSISTENTE (fecha e reabre o navegador de verdade), file://, rede bloqueada.
// Dados 100% fictícios.
const path = require('path'), fs = require('fs'), os = require('os'), { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const ARQ = path.join(__dirname, '..', 'dist', 'NTW_Escala_CLT_RC2_4_1.html');
const EVID = process.argv[2] || path.join(__dirname, '..', 'evidencias');
const PERFIL = fs.mkdtempSync(path.join(os.tmpdir(), 'ntw-e2e-z-'));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'ntw-e2e-z-arq-'));
const R = [];
function ok(id, titulo, cond, obtido) { R.push({ id, titulo, ok: !!cond, obtido: String(obtido).slice(0, 700) }); console.log((cond ? 'PASS ' : 'FAIL ') + id + ' — ' + titulo + (cond ? '' : '\n      obtido: ' + String(obtido).slice(0, 700))); }

// fila de respostas: true/false para confirm, texto para prompt
async function abrir(fila) {
  const ctx = await chromium.launchPersistentContext(PERFIL, { viewport: { width: 1366, height: 768 }, acceptDownloads: true });
  const externas = [];
  await ctx.route('**/*', r => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue(); externas.push(u); return r.abort(); });
  const page = ctx.pages()[0] || await ctx.newPage();
  const erros = [];
  page.on('pageerror', e => erros.push(String(e)));
  page.on('dialog', async d => { const r = fila.length ? fila.shift() : true; if (d.type() === 'prompt') await d.accept(typeof r === 'string' ? r : ''); else if (r === false) await d.dismiss(); else await d.accept(); });
  await page.goto('file://' + ARQ);
  return { ctx, page, erros, externas };
}
async function formEmpresa(page, botao, dd) {
  await page.click(botao);
  for (const [k, v] of Object.entries(dd)) await page.fill('#' + k, v);
  await page.click('#btSalvarEmp'); await page.waitForTimeout(250);
  return { aberto: !(await page.locator('#modalEmpresa').isHidden()), erro: (await page.locator('#empErro').isHidden()) ? '' : await page.locator('#empErro').innerText() };
}
const chaves = page => page.evaluate(() => { const o = []; for (let i = 0; i < localStorage.length; i++) o.push(localStorage.key(i)); return o; });
// lê o .xlsx: nomes das abas e valores das abas Equipe/Setores (sem depender de biblioteca)
function lerModelo(arq) {
  const py = `import zipfile,re,sys,json
z=zipfile.ZipFile(sys.argv[1]); wb=z.read('xl/workbook.xml').decode()
nomes=re.findall(r'<sheet [^>]*name="([^"]+)"',wb); out={'abas':nomes,'valores':{}}
rels=z.read('xl/_rels/workbook.xml.rels').decode(); alvo=dict(re.findall(r'Id="([^"]+)"[^>]*Target="([^"]+)"',rels))
for m in re.finditer(r'<sheet [^>]*name="([^"]+)"[^>]*r:id="([^"]+)"',wb):
  x=z.read('xl/'+alvo[m.group(2)].lstrip('/').replace('xl/','')).decode()
  vals=[(c,v) for c,v in re.findall(r'<c r="([A-Z]+[0-9]+)"[^>]*?(?:/>|>(.*?)</c>)',x) if v and int(re.sub('[A-Z]','',c))>1]
  out['valores'][m.group(1)]=len(vals); out.setdefault('val',{})[m.group(1)]=x.count('<dataValidation ')
print(json.dumps(out))`;
  return JSON.parse(execFileSync('python3', ['-I', '-c', py, arq]).toString());
}
// preenche só o NOME na linha 2 da aba Equipe (como um usuário faria no Excel)
function preencherNome(arq, saida, nome) {
  const py = `import zipfile,re,sys
z=zipfile.ZipFile(sys.argv[1]); o=zipfile.ZipFile(sys.argv[2],'w',zipfile.ZIP_DEFLATED)
for i in z.infolist():
  d=z.read(i.filename)
  if i.filename=='xl/worksheets/sheet1.xml':
    x=d.decode(); x=re.sub(r'<c r="A2"([^>]*?)/>', r'<c r="A2"\\1 t="inlineStr"><is><t>'+sys.argv[3]+'</t></is></c>', x, count=1); d=x.encode()
  o.writestr(i,d)
o.close()`;
  execFileSync('python3', ['-I', '-c', py, arq, saida, nome]);
}

(async () => {
  /* ======== Sessão 1: primeiro uso ======== */
  let fila = [], s = await abrir(fila), page = s.page;
  const z1 = await page.evaluate(() => ({ nome: EMPRESA.nome, opc: [...document.querySelectorAll('#empresaSel option')].map(o => o.textContent), eq: ST.equipe.length,
    set: Object.keys(ST.setores).length, inst: ST.instrumentos.length, meses: Object.keys(ST.meses).length, local: ST.local.uf + ST.local.municipio,
    botoesExemplo: !!document.querySelector('#btExemplo, #btExemploFazenda'), card: /Comece cadastrando a empresa/.test(document.querySelector('#painelResumo').innerText) }));
  ok('EMP01', 'Primeiro uso em branco: nenhuma empresa preenchida, sem equipe/setores/CCT/meses; sem botões que jogam exemplo na empresa; Resumo pede o cadastro',
    z1.nome === '' && z1.opc.length === 1 && /sem nome/.test(z1.opc[0]) && !z1.eq && !z1.set && !z1.inst && !z1.meses && !z1.local && !z1.botoesExemplo && z1.card, JSON.stringify(z1));

  // planilha modelo
  await page.click('nav button[data-aba="equipe"]');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#btModelo')]);
  const modelo = path.join(TMP, 'modelo.xlsx'); await dl.saveAs(modelo);
  const m = lerModelo(modelo);
  ok('EMP02', 'Planilha modelo: abas Equipe e Setores sem NENHUM valor preenchido (só cabeçalho e caixinhas de opção); exemplos em abas separadas "EXEMPLO … (não importa)"',
    m.valores['Equipe'] === 0 && m.valores['Setores'] === 0 && m.val['Equipe'] >= 5 && m.val['Setores'] >= 3 && m.abas[0] === 'Equipe'
    && m.abas.includes('EXEMPLO equipe (não importa)') && m.abas.includes('EXEMPLO setores (não importa)') && m.valores['EXEMPLO equipe (não importa)'] > 0, JSON.stringify(m));
  await page.setInputFiles('#arqEquipe', modelo); await page.waitForTimeout(500);
  const z3a = await page.evaluate(() => ({ eq: ST.equipe.length, set: Object.keys(ST.setores).length, toast: document.querySelector('#toast').textContent }));
  const preench = path.join(TMP, 'modelo_um_nome.xlsx'); preencherNome(modelo, preench, 'Pessoa Planilha');
  await page.setInputFiles('#arqEquipe', preench); await page.waitForTimeout(600);
  const z3b = await page.evaluate(() => ({ eq: ST.equipe.map(f => [f.nome, f.turno, f.escala, f.jornada || '']), set: Object.keys(ST.setores).length }));
  ok('EMP03', 'Importar a planilha em branco não cria ninguém (nem exemplo); com só o nome preenchido importa 1 pessoa com os padrões (turno Manhã, escala auto)',
    z3a.eq === 0 && z3a.set === 0 && /Nenhum funcion/.test(z3a.toast) && z3b.eq.length === 1 && z3b.eq[0][0] === 'Pessoa Planilha' && z3b.eq[0][1] === 'M' && z3b.eq[0][2] === '' && z3b.set === 0,
    JSON.stringify({ z3a, z3b }));

  // cadastro da empresa (aberta, sem nome)
  const inval = await formEmpresa(page, '#btRenEmp', { empNome: 'Mercado Fictício Z', empCnpj: '11.111.111/1111-11' });
  const nomeAposInval = await page.evaluate(() => EMPRESA.nome);
  await page.click('#btCancelarEmp');
  const val = await formEmpresa(page, '#btRenEmp', { empNome: 'Mercado Fictício Z', empCnpj: '11222333000181', empCidade: 'Município Fictício', empUF: 'mt', empResp: 'Gestor Fictício', empContato: 'gestor@exemplo.invalid' });
  const z4 = await page.evaluate(() => ({ nome: EMPRESA.nome, cad: ST.cadastro, uf: ST.local.uf, mun: ST.local.municipio, salvo: document.querySelector('#statusSalvo').textContent }));
  ok('EMP04', 'Cadastrar empresa pelo formulário: CNPJ inválido é recusado sem gravar nada; válido grava nome, CNPJ, cidade/UF, responsável e contato; status "salvo às"',
    inval.aberto && /CNPJ inválido/.test(inval.erro) && nomeAposInval === '' && !val.aberto && z4.nome === 'Mercado Fictício Z' && z4.cad.cnpj === '11222333000181' && z4.uf === 'MT'
    && z4.mun === 'Município Fictício' && z4.cad.responsavel === 'Gestor Fictício' && /salvo às \d\d:\d\d/.test(z4.salvo), JSON.stringify({ inval, nomeAposInval, val, z4 }));

  // funcionários: incluir, excluir, salvar
  await page.click('#btAddFunc'); await page.click('#btAddFunc');
  await page.evaluate(() => { ST.equipe[1].nome = 'Pessoa Dois'; ST.equipe[2].nome = 'Pessoa Três'; desenharEquipe(); salvar(); });
  await page.evaluate(() => { ST.equipe = ST.equipe.filter(f => f.nome !== 'Pessoa Dois'); desenharEquipe(); });
  await page.click('#btSalvarTudo'); await page.waitForTimeout(200);
  const toastSalvar = await page.locator('#toast').innerText();
  // segunda empresa e nome repetido
  const dup = await formEmpresa(page, '#btNovaEmp', { empNome: 'mercado fictício z' }); await page.click('#btCancelarEmp');
  const b2 = await formEmpresa(page, '#btNovaEmp', { empNome: 'Padaria Fictícia B', empUF: 'SP', empCidade: 'Cidade Fictícia' });
  const z5 = await page.evaluate(() => ({ nome: EMPRESA.nome, eq: ST.equipe.length, opc: [...document.querySelectorAll('#empresaSel option')].map(o => o.textContent) }));
  await page.evaluate(() => { addFuncionario('Pessoa da Padaria', 'Padeiro', 'M', 'M', 'fixa', 'Padaria'); desenharEquipe(); salvar(); });
  ok('EMP05', 'Incluir/excluir funcionário e Salvar; nova empresa abre em branco e separada; nome repetido é recusado',
    /Tudo salvo/.test(toastSalvar) && /já existe/.test(dup.erro) && !b2.aberto && z5.nome === 'Padaria Fictícia B' && z5.eq === 0 && z5.opc.length === 2, JSON.stringify({ toastSalvar, dup, b2, z5 }));
  await s.ctx.close();

  /* ======== Sessão 2: reabrir o navegador ======== */
  fila = []; s = await abrir(fila); page = s.page;
  const ids = await page.evaluate(() => lerIndice().lista);
  const idA = ids.find(e => e.nome === 'Mercado Fictício Z').id, idB = ids.find(e => e.nome === 'Padaria Fictícia B').id;
  await page.selectOption('#empresaSel', idA);
  const z6 = await page.evaluate(() => ({ nome: EMPRESA.nome, cad: ST.cadastro, uf: ST.local.uf, eq: ST.equipe.map(f => f.nome) }));
  ok('EMP06', 'Fechar e reabrir o navegador: as duas empresas, os dados cadastrais e a equipe (com a inclusão e a exclusão) continuam',
    ids.length === 2 && z6.nome === 'Mercado Fictício Z' && z6.cad.cnpj === '11222333000181' && z6.uf === 'MT' && JSON.stringify(z6.eq) === JSON.stringify(['Pessoa Planilha', 'Pessoa Três']), JSON.stringify({ ids, z6 }));

  // editar dados
  const ed = await formEmpresa(page, '#btRenEmp', { empNome: 'Mercado Fictício Z Ltda', empResp: 'Outro Gestor' });
  const z7 = await page.evaluate(() => ({ nome: EMPRESA.nome, resp: ST.cadastro.responsavel, cnpj: ST.cadastro.cnpj, idx: lerIndice().lista.map(e => e.nome) }));
  ok('EMP07', 'Editar os dados da empresa (botão Dados): nome e responsável mudam, CNPJ fica, índice atualizado',
    !ed.aberto && z7.nome === 'Mercado Fictício Z Ltda' && z7.resp === 'Outro Gestor' && z7.cnpj === '11222333000181' && z7.idx.includes('Mercado Fictício Z Ltda'), JSON.stringify(z7));

  // excluir: nome errado → nada; cota no índice → nada; certo → some tudo da empresa
  await page.evaluate(id => localStorage.setItem('ntw_escala_clt_rc2::emp::' + id + '_recuperacao_123', '{"x":1}'), idA);
  fila.push(true, false, 'nome errado');
  await page.click('#btExcEmp'); await page.waitForTimeout(250);
  const aposErrado = await page.evaluate(() => ({ n: lerIndice().lista.length, nome: EMPRESA.nome }));
  await page.evaluate(() => { window.__set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (/::empresas$/.test(k)) { const e = new Error('cota'); e.name = 'QuotaExceededError'; throw e; } return window.__set.call(this, k, v); }; });
  fila.push(true, false, 'Mercado Fictício Z Ltda');
  await page.click('#btExcEmp'); await page.waitForTimeout(250);
  const aposCota = await page.evaluate(() => ({ n: lerIndice().lista.length, nome: EMPRESA.nome, toast: document.querySelector('#toast').textContent }));
  const chCota = await chaves(page);
  await page.evaluate(() => { Storage.prototype.setItem = window.__set; });
  fila.push(true, true, 'Mercado Fictício Z Ltda');
  const [bk] = await Promise.all([page.waitForEvent('download', { timeout: 5000 }).catch(() => null), page.click('#btExcEmp')]);
  await page.waitForTimeout(300);
  const ch = await chaves(page);
  const z8 = await page.evaluate(() => ({ idx: lerIndice().lista.map(e => e.nome), nome: EMPRESA.nome, eq: ST.equipe.map(f => f.nome) }));
  ok('EMP08', 'Excluir empresa: nome digitado errado não exclui; falha ao gravar a lista não apaga nada; com o nome certo apaga dados e cópias de recuperação, oferece backup antes e abre a outra empresa intacta',
    aposErrado.n === 2 && aposCota.n === 2 && /NÃO excluída/.test(aposCota.toast) && chCota.some(k => k.endsWith(idA)) && !!bk && /backup/.test(bk ? bk.suggestedFilename() : '')
    && !ch.some(k => k.includes(idA)) && z8.idx.length === 1 && z8.nome === 'Padaria Fictícia B' && JSON.stringify(z8.eq) === '["Pessoa da Padaria"]',
    JSON.stringify({ aposErrado, aposCota, backup: bk && bk.suggestedFilename(), resto: ch.filter(k => k.includes(idA)), z8 }));

  // empresa exemplo separada
  await page.click('nav button[data-aba="resumo"]');
  await page.click('[data-demo]'); await page.waitForTimeout(400);
  const z9 = await page.evaluate(() => ({ nome: EMPRESA.nome, demo: ST.demo, eq: ST.equipe.length, idx: lerIndice().lista.map(e => e.nome) }));
  const nomeEx = z9.nome;
  fila.push(true, false, nomeEx);
  await page.click('#btExcEmp'); await page.waitForTimeout(300);
  const z9b = await page.evaluate(() => ({ idx: lerIndice().lista.map(e => e.nome), nome: EMPRESA.nome, eq: ST.equipe.map(f => f.nome) }));
  ok('EMP09', '"Ver empresa exemplo" cria empresa SEPARADA com dados fictícios (a real não muda) e ela pode ser excluída',
    /Empresa exemplo/.test(z9.nome) && z9.demo && z9.eq > 0 && z9.idx.length === 2 && z9b.idx.length === 1 && z9b.nome === 'Padaria Fictícia B' && JSON.stringify(z9b.eq) === '["Pessoa da Padaria"]', JSON.stringify({ z9, z9b }));

  // excluir a última → volta ao app em branco
  fila.push(true, false, 'Padaria Fictícia B');
  await page.click('#btExcEmp'); await page.waitForTimeout(300);
  await s.ctx.close();
  fila = []; s = await abrir(fila); page = s.page;
  const z10 = await page.evaluate(() => ({ idx: lerIndice().lista, nome: EMPRESA.nome, eq: ST.equipe.length, set: Object.keys(ST.setores).length,
    card: /Comece cadastrando a empresa/.test(document.querySelector('#painelResumo').innerText), chaves: (() => { const o = []; for (let i = 0; i < localStorage.length; i++) o.push(localStorage.key(i)); return o; })() }));
  await page.screenshot({ path: path.join(EVID, 'z_app_em_branco.png') });
  await page.click('#btRenEmp'); await page.screenshot({ path: path.join(EVID, 'z_cadastro_empresa.png') }); await page.click('#btCancelarEmp');
  ok('EMP10', 'Excluir a última empresa e reabrir: app volta totalmente em branco (uma empresa sem nome, nada guardado das excluídas); sem erro de script e sem rede',
    z10.idx.length === 1 && z10.nome === '' && !z10.eq && !z10.set && z10.card && z10.chaves.filter(k => /::emp::/.test(k)).length <= 1 && s.erros.length === 0 && s.externas.length === 0,
    JSON.stringify({ z10, erros: s.erros, externas: s.externas }));
  await s.ctx.close();

  fs.writeFileSync(path.join(EVID, 'resultados_e2e_emp.json'), JSON.stringify({ ambiente: 'Chromium headless (Playwright), Linux, file://, perfil persistente, rede bloqueada', data: new Date().toISOString(), resultados: R }, null, 2));
  const n = R.filter(r => r.ok).length;
  console.log(n + ' de ' + R.length + ' verificações E2E EMP passaram (Chromium headless, Linux, file://, perfil persistente).');
  process.exit(n === R.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
