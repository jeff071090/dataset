// Matriz V (parecer CTO RC2.1 → RC2.2) — nível de unidade (Node VM, sem navegador). Dados fictícios.
// Uso: node tests/run_tests_v.js [--json saida.json]
'use strict';
const H = require('./harness.js');
const fs = require('fs');
const R = [];
function caso(id, titulo, fn) {
  let r;
  try { r = fn(); } catch (e) { r = { ok: false, esperado: '', obtido: 'EXCEÇÃO: ' + String(e && e.stack || e).split('\n').slice(0, 3).join(' | ') }; }
  R.push(Object.assign({ id, titulo }, r));
  console.log((r.ok ? 'PASS ' : 'FAIL ') + id + ' — ' + titulo + (r.ok ? '' : '\n      esperado: ' + r.esperado + '\n      obtido:   ' + r.obtido));
}
const nova = cfg => { const c = H.carregar(); H.reset(c, cfg); return c; };
const eq = (c, l) => (c.ST.equipe = l.map(o => H.func(o)));
const stubUI = (c, ano, mes) => {
  c.aviso = () => {}; ['desenharGrade', 'desenharAuditoria', 'desenharMeses', 'desenharResumo', 'irPara', 'desenharBarraComp', 'desenharRevisoes', 'desenharFeriados'].forEach(k => (c[k] = () => {}));
  const mem = new Map(); c.localStorage = { getItem: k => mem.get(k) || null, setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k) };
  c.EMPRESA.id = 'e_teste'; c.confirm = () => true; c.prompt = () => null;
  const els = {}; c.el = s => (els[s] = els[s] || { value: s === '#ano' ? String(ano || 2027) : s === '#mes' ? String(mes || 1) : '', textContent: '', innerHTML: '', hidden: false, style: {}, classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } } });
  c.__els = els; c.__mem = mem;
};
const gerarUI = (c, ano, mes) => { c.el('#ano').value = String(ano); c.el('#mes').value = String(mes); c.gerar(); return c.ST.atual; };
const regras = (a, grau) => [].concat(...a.linhas.map(l => l.problemas.filter(p => !grau || p.grau === grau).map(p => p.regra)));
const temRegra = (a, id, grau) => regras(a, grau).includes(id);
const idx = (c, a, nome) => a.linhas.findIndex(l => l.nome === nome);

module.exports = { caso, nova, eq, stubUI, gerarUI, regras, temRegra, idx, R };
if (require.main === module) {
  require('./casos_v.js');
  const fim = () => {
    const ok = R.filter(r => r.ok).length;
    console.log('\n' + ok + ' de ' + R.length + ' casos V (unidade) passaram.');
    const j = process.argv.indexOf('--json');
    if (j !== -1) fs.writeFileSync(process.argv[j + 1], JSON.stringify({ quando: new Date().toISOString(), ambiente: 'Node ' + process.version + ' (VM, sem navegador)', resultados: R }, null, 2));
    process.exit(ok === R.length ? 0 : 1);
  };
  fim();
}
