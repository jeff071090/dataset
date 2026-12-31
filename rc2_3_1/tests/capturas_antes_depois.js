// Capturas antes (v2.0 auditada) x depois (RC 2.1), com a mesma equipe fictícia de exemplo, jan/2027.
// Uso: node tests/capturas_antes_depois.js [pasta]
'use strict';
const path = require('path'), fs = require('fs');
const { chromium } = require('playwright');
const OUT = process.argv[2] || path.join(__dirname, '..', 'evidencias', 'antes_depois');
fs.mkdirSync(OUT, { recursive: true });
const ANTES = path.join(__dirname, '..', '..', 'homologacao', 'baseline_v2.0', 'Escala_CLT_NTW_v2.0.html');
const DEPOIS = path.join(__dirname, '..', 'dist', 'NTW_Escala_CLT_RC2_3_1.html');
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
      await p.click('#btExemplo');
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
