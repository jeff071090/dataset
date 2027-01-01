// Capturas antes (v2.0 auditada) x depois (RC 2.1), com a mesma equipe fictícia de exemplo, jan/2027.
// Uso: node tests/capturas_antes_depois.js [pasta]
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

const OUT = process.argv[2] || path.join(__dirname, '..', 'evidencias', 'antes_depois');
fs.mkdirSync(OUT, { recursive: true });
const ANTES = path.join(__dirname, '..', '..', 'homologacao', 'baseline_v2.0', 'Escala_CLT_NTW_v2.0.html');
const DEPOIS = path.join(__dirname, '..', 'dist', 'NTW_Escala_CLT_RC2_4_1.html');
(async () => {
  const b = await chromium.launch();
  for (const [rot, arq] of [['antes_v2.0', ANTES], ['depois_rc2.1', DEPOIS]]) {
    for (const [vp, w, h] of [['desktop', 1366, 768], ['celular', 390, 844]]) {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
      await ctx.route('**/*', r => /^(file|data|blob):/.test(r.request().url()) ? r.continue() : r.abort());
      const p = await ctx.newPage();
      p.on('dialog', d => d.accept());
      await p.goto('file://' + arq);
      await p.screenshot({ path: path.join(OUT, rot + '_' + vp + '_inicio.png') });
      await p.click('nav button[data-aba="equipe"]');
      if (await p.locator('#btExemplo').count()) await p.click('#btExemplo'); else await equipeTeste(p);
      await p.selectOption('#mes', '1'); await p.fill('#ano', '2027');
      await p.click('#btGerar');
      await p.waitForSelector('#grade table', { timeout: 60000, state: 'attached' });
      await p.waitForTimeout(400);
      await p.screenshot({ path: path.join(OUT, rot + '_' + vp + '_escala.png') });
      await ctx.close();
    }
  }
  await b.close();
  console.log('capturas em', OUT);
})();
