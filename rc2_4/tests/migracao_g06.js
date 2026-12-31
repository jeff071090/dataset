// G06 — migração de backups das versões anteriores (RC 2.3, RC 2.3.1, RC 2.3.2) para a RC 2.4 e rollback (RC 2.4 → RC 2.3.1).
// Node VM: cada versão é carregada a partir do PRÓPRIO código-fonte congelado da pasta dela. Dados fictícios.
// Uso: node tests/migracao_g06.js [--json saida.json]
'use strict';
const fs = require('fs'), path = require('path');
const AQUI = path.join(__dirname, '..');
const R = [];
const out = r => { R.push(r); console.log((r.ok ? 'PASS ' : 'FAIL ') + r.id + ' — ' + r.titulo + (r.ok ? '' : '\n      obtido: ' + r.obtido)); };
function ctxDe(raiz) {
  const H = require(path.join(raiz, 'tests', 'harness.js')), V = require(path.join(raiz, 'tests', 'run_tests_v.js'));
  const c = V.nova(); V.stubUI(c, 2027, 2);
  ['desenharRegras', 'desenharPlano', 'desenharEquipe', 'desenharRegime', 'desenharParams', 'desenharEmpresas', 'desenharSetores', 'fecharDia', 'desenharGrade', 'desenharAuditoria', 'desenharMeses', 'desenharResumo'].forEach(k => (c[k] = () => {}));
  c.confirm = () => true; c.prompt = () => 'DP fictício';
  return { c, H, V };
}
function backupDe(raiz) {
  const { c, H, V } = ctxDe(raiz);
  H.setor(c, 'Loja', { modelo: 'supermercado', dias: 'todos', min: 1 });
  V.eq(c, [{ nome: 'Mig A', sexo: 'F', escala: '5x2r', cargaSemanal: 40 }, { nome: 'Mig B', sexo: 'M', escala: '5x2r' }, { nome: 'Mig C', sexo: 'F', escala: '5x2r' }]);
  c.ST.enquadramento = Object.assign({}, c.ST.enquadramento, { semInstrumento: true, validador: 'DP fictício' });
  const a = V.gerarUI(c, 2027, 1), rv = c.motivosBloqueio(a).length ? 'bloqueada' : c.marcarRevisada(a, 'DP fictício');
  return { bk: JSON.stringify(c.montarBackup()), ids: c.ST.equipe.map(f => f.id).join(','), rv, revs: (c.ST.revisoes['2027-01'] || []).length };
}
[['RC 2.3', 'rc2_3'], ['RC 2.3.1', 'rc2_3_1'], ['RC 2.3.2', 'rc2_3_2']].forEach(([rot, dir]) => {
  let r;
  try {
    const o = backupDe(path.join(AQUI, '..', dir));
    const { c, V } = ctxDe(AQUI);
    const aceitou = c.aplicarBackup(o.bk);
    const rv = (c.ST.revisoes['2027-01'] || [])[0] || {};
    const b = V.gerarUI(c, 2027, 2);
    const ok = aceitou === true && c.ST.equipe.map(f => f.id).join(',') === o.ids && c.ST.equipe.length === 3 && !!c.ST.meses['2027-01'] && rv.importada === true && !rv.hashInvalido && rv.rev >= 1 && !!b && b.linhas.length === 3;
    r = { ok, obtido: JSON.stringify({ revisouNaOrigem: o.rv, aceitou, ids: c.ST.equipe.map(f => f.id).join(',') === o.ids, revImportada: rv.importada, hashInvalido: !!rv.hashInvalido, fev: b && b.linhas.length }) };
  } catch (e) { r = { ok: false, obtido: 'EXCEÇÃO ' + String(e && e.stack || e).split('\n').slice(0, 2).join(' | ') }; }
  out(Object.assign({ id: 'G06-' + dir, titulo: 'Backup da ' + rot + ' abre na RC 2.4: mesmas pessoas e IDs, mês guardado, revisão entra para reconfirmação (sem hash divergente), gera o mês seguinte' }, r));
});
// rollback: backup gerado na RC 2.4 abre na RC 2.3.1 (campos novos são ignorados; nada essencial se perde)
(function () {
  let r;
  try {
    const o = backupDe(AQUI);
    const { c } = ctxDe(path.join(AQUI, '..', 'rc2_3_1'));
    const aceitou = c.aplicarBackup(o.bk);
    r = { ok: aceitou === true && c.ST.equipe.map(f => f.id).join(',') === o.ids && !!c.ST.meses['2027-01'], obtido: JSON.stringify({ aceitou, ids: c.ST.equipe.map(f => f.id).join(',') === o.ids, mes: !!c.ST.meses['2027-01'] }) };
  } catch (e) { r = { ok: false, obtido: 'EXCEÇÃO ' + String(e).slice(0, 200) }; }
  out(Object.assign({ id: 'G06-rollback', titulo: 'Rollback: backup da RC 2.4 abre na RC 2.3.1 com as mesmas pessoas/IDs e o mês guardado' }, r));
})();
const ok = R.filter(r => r.ok).length;
console.log('\n' + ok + ' de ' + R.length + ' casos G06 (migração/rollback) passaram.');
const j = process.argv.indexOf('--json');
if (j !== -1) fs.writeFileSync(process.argv[j + 1], JSON.stringify({ quando: new Date().toISOString(), ambiente: 'Node ' + process.version + ' (VM, código-fonte congelado de cada versão)', resultados: R }, null, 2));
process.exit(ok === R.length ? 0 : 1);
