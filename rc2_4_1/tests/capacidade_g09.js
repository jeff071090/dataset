// G09 — capacidade MEDIDA (não prometida): 20, 40 e 150 pessoas × 12 competências geradas e revisadas,
// e duas empresas de 40 pessoas no MESMO navegador (o limite do localStorage é por origem: as empresas
// dividem o espaço). Node VM com o motor real; o navegador real no Windows 11 continua pendente (G03).
'use strict';
const path = require('path'), fs = require('fs');
const H = require('./harness.js');
const { nova, stubUI, gerarUI } = require('./run_tests_v.js');
const LIM = 5 * 1024 * 1024;   // ~5 Mi caracteres por origem (Chrome/Edge)
function empresa(n) {
  const c = nova(); stubUI(c, 2027, 1); c.confirm = () => true; c.CONFIG.maxFolgaMesmoSetor = 0;
  const ns = Math.max(1, Math.floor(n / 6));
  for (let k = 0; k < ns; k++) H.setor(c, 'Setor ' + k, { modelo: 'supermercado', min: 2 });
  c.ST.equipe = Array.from({ length: n }, (_, i) => H.func({ nome: 'Pessoa ' + String(i + 1).padStart(3, '0'), sexo: i % 2 ? 'F' : 'M', setor: 'Setor ' + (i % ns), escala: '5x2r', admissao: '2027-01-01', hIni: '08:00', hFim: '17:00', intervalo: 60 }));
  const t0 = Date.now(); let rev = 0;
  for (let m = 1; m <= 12; m++) { const a = gerarUI(c, 2027, m); if (c.marcarRevisada(a, 'DP fictício') === '') rev++; }
  let chars = 0; c.__mem.forEach((v, k) => { chars += String(k).length + String(v).length; });
  return { pessoas: n, revisadas: rev, caracteres: chars, segundos: Math.round((Date.now() - t0) / 100) / 10 };
}
const med = [20, 40, 150].map(empresa);
const duas = [empresa(40), empresa(40)];
const somaDuas = duas.reduce((s, x) => s + x.caracteres, 0);
const R = [
  ...med.map(m => ({ id: 'G09-' + m.pessoas, titulo: 'Medição: ' + m.pessoas + ' pessoas × 12 meses revisados (uma empresa) — PASS = medição executada; ver "cabe"', ok: m.revisadas === 12, obtido: (m.caracteres / 1e6).toFixed(2) + ' Mi caracteres (' + Math.round(100 * m.caracteres / LIM) + '% de 5 Mi) · ' + m.segundos + ' s · cabe: ' + (m.caracteres < LIM ? 'sim' : 'NÃO') })),
  { id: 'G09-2emp', titulo: 'Medição: 2 empresas × 40 pessoas × 12 meses no mesmo navegador — PASS = medição executada; ver "cabe"', ok: duas.every(x => x.revisadas === 12), obtido: (somaDuas / 1e6).toFixed(2) + ' Mi caracteres somados (' + Math.round(100 * somaDuas / LIM) + '% de 5 Mi) · cabe: ' + (somaDuas < LIM ? 'sim' : 'NÃO') }
];
R.forEach(r => console.log((r.ok ? 'PASS ' : 'FAIL ') + r.id + ' — ' + r.titulo + ' → ' + r.obtido));
fs.writeFileSync(path.join(__dirname, '..', 'evidencias', 'resultados_g09.json'), JSON.stringify({ quando: new Date().toISOString(), ambiente: 'Node ' + process.version + ' (VM, motor real; sem navegador)', limiteReferencia: '~5 Mi caracteres por origem (localStorage Chrome/Edge), dividido entre TODAS as empresas do navegador', medicoes: med, duasEmpresas: duas, resultados: R }, null, 2));
process.exit(R.every(r => r.ok) ? 0 : 1);
