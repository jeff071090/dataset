// G06 — migração de backups das versões anteriores (RC 2.3, 2.3.1, 2.3.2, 2.4) para a RC 2.4.1 e rollback (RC 2.4.1 → RC 2.4 e → RC 2.3.1).
// RC2.4.1: AUTOCONTIDO. Cada versão antiga é carregada do seu HTML CONGELADO (hash conferido com o SHA256SUMS dela), que
// viaja no pacote em baselines/ (no repositório: ../homologacao/baseline_*). Não depende das pastas de código antigas.
// Node VM, dados fictícios. Uso: node tests/migracao_g06.js [--json saida.json]
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const AQUI = path.join(__dirname, '..');
const H = require('./harness.js'), V = require('./run_tests_v.js');
const R = [];
const out = r => { R.push(r); console.log((r.ok ? 'PASS ' : 'FAIL ') + r.id + ' — ' + r.titulo + (r.ok ? '' : '\n      obtido: ' + r.obtido)); };
const VERSOES = { 'RC 2.3': ['baseline_rc2.3', 'NTW_Escala_CLT_RC2_3.html'], 'RC 2.3.1': ['baseline_rc2.3.1', 'NTW_Escala_CLT_RC2_3_1.html'],
  'RC 2.3.2': ['baseline_rc2.3.2', 'NTW_Escala_CLT_RC2_3_2.html'], 'RC 2.4': ['baseline_rc2.4', 'NTW_Escala_CLT_RC2_4.html'] };
function codigoCongelado(rot) {
  const [pasta, arq] = VERSOES[rot];
  const cands = [path.join(AQUI, 'baselines', pasta), path.join(AQUI, '..', 'homologacao', pasta)];
  const dir = cands.find(d => fs.existsSync(path.join(d, arq)));
  if (!dir) throw new Error('HTML congelado da ' + rot + ' não encontrado (' + cands.join(' | ') + ')');
  const buf = fs.readFileSync(path.join(dir, arq)), sha = crypto.createHash('sha256').update(buf).digest('hex');
  const somas = fs.readFileSync(path.join(dir, 'SHA256SUMS'), 'utf8');
  if (somas.indexOf(sha) === -1) throw new Error('hash do HTML congelado da ' + rot + ' NÃO confere com o SHA256SUMS');
  const html = buf.toString('utf8'), i = html.indexOf('<script>\n'), f = html.lastIndexOf('</script>');
  return { codigo: html.slice(i + 9, f), sha };
}
function ctx(codigo) {
  const c = H.carregar(codigo); H.reset(c); V.stubUI(c, 2027, 2);
  ['desenharRegras', 'desenharPlano', 'desenharEquipe', 'desenharRegime', 'desenharParams', 'desenharEmpresas', 'desenharSetores', 'fecharDia', 'desenharGrade', 'desenharAuditoria', 'desenharMeses', 'desenharResumo'].forEach(k => (c[k] = () => {}));
  c.confirm = () => true; c.prompt = () => 'DP fictício';
  return c;
}
function backupDe(c) {
  H.setor(c, 'Loja', { modelo: 'supermercado', dias: 'todos', min: 1 });
  V.eq(c, [{ nome: 'Mig A', sexo: 'F', escala: '5x2r', cargaSemanal: 40 }, { nome: 'Mig B', sexo: 'M', escala: '5x2r' }, { nome: 'Mig C', sexo: 'F', escala: '5x2r' }]);
  c.ST.enquadramento = Object.assign({}, c.ST.enquadramento, { semInstrumento: true, validador: 'DP fictício' });
  const a = V.gerarUI(c, 2027, 1), rv = c.motivosBloqueio(a).length ? 'bloqueada' : c.marcarRevisada(a, 'DP fictício');
  return { bk: JSON.stringify(c.montarBackup()), ids: c.ST.equipe.map(f => f.id).join(','), rv, revs: (c.ST.revisoes['2027-01'] || []).length };
}
const hashes = {};
Object.keys(VERSOES).forEach(rot => {
  let r;
  try {
    const cg = codigoCongelado(rot); hashes[rot] = cg.sha;
    const o = backupDe(ctx(cg.codigo)), c = ctx();
    const aceitou = c.aplicarBackup(o.bk);
    const rv = (c.ST.revisoes['2027-01'] || [])[0] || {};
    const b = V.gerarUI(c, 2027, 2);
    const ok = aceitou === true && c.ST.equipe.map(f => f.id).join(',') === o.ids && c.ST.equipe.length === 3 && !!c.ST.meses['2027-01'] && rv.importada === true && !rv.hashInvalido && rv.rev >= 1 && !!b && b.linhas.length === 3;
    r = { ok, obtido: JSON.stringify({ sha: cg.sha.slice(0, 12), revisouNaOrigem: o.rv, aceitou, ids: c.ST.equipe.map(f => f.id).join(',') === o.ids, revImportada: rv.importada, hashInvalido: !!rv.hashInvalido, fev: b && b.linhas.length }) };
  } catch (e) { r = { ok: false, obtido: 'EXCEÇÃO ' + String(e && e.stack || e).split('\n').slice(0, 2).join(' | ') }; }
  out(Object.assign({ id: 'G06-' + rot.replace(/ /g, ''), titulo: 'Backup da ' + rot + ' (HTML congelado, hash conferido) abre na RC 2.4.1: mesmas pessoas e IDs, mês guardado, revisão para reconfirmação, gera o mês seguinte' }, r));
});
['RC 2.4', 'RC 2.3.1'].forEach(rot => {
  let r;
  try {
    const o = backupDe(ctx()), c = ctx(codigoCongelado(rot).codigo);
    const aceitou = c.aplicarBackup(o.bk);
    r = { ok: aceitou === true && c.ST.equipe.map(f => f.id).join(',') === o.ids && !!c.ST.meses['2027-01'], obtido: JSON.stringify({ aceitou, ids: c.ST.equipe.map(f => f.id).join(',') === o.ids, mes: !!c.ST.meses['2027-01'] }) };
  } catch (e) { r = { ok: false, obtido: 'EXCEÇÃO ' + String(e).slice(0, 200) }; }
  out(Object.assign({ id: 'G06-rollback-' + rot.replace(/ /g, ''), titulo: 'Rollback: backup da RC 2.4.1 (com soma de verificação) abre na ' + rot + ' com as mesmas pessoas/IDs e o mês guardado' }, r));
});
const ok = R.filter(r => r.ok).length;
console.log('\n' + ok + ' de ' + R.length + ' casos G06 (migração/rollback) passaram.');
const j = process.argv.indexOf('--json');
if (j !== -1) fs.writeFileSync(process.argv[j + 1], JSON.stringify({ quando: new Date().toISOString(), ambiente: 'Node ' + process.version + ' (VM, HTML congelado de cada versão com hash conferido)', hashes, resultados: R }, null, 2));
process.exit(ok === R.length ? 0 : 1);
