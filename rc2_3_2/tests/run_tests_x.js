// Matriz X (parecer CTO RC2.2 → RC2.3) — nível de unidade (Node VM, sem navegador). Dados fictícios.
// Uso: node tests/run_tests_x.js [--json saida.json]
'use strict';
const fs = require('fs');
const { R } = require('./run_tests_v.js');
require('./casos_x.js');
(async () => {
await require('./casos_x_pacote.js').casos(r => { R.push(r); console.log((r.ok ? 'PASS ' : 'FAIL ') + r.id + ' — ' + r.titulo + (r.ok ? '' : '\n      esperado: ' + r.esperado + '\n      obtido:   ' + r.obtido)); });
const ok = R.filter(r => r.ok).length;
console.log('\n' + ok + ' de ' + R.length + ' casos X (unidade) passaram.');
const j = process.argv.indexOf('--json');
if (j !== -1) fs.writeFileSync(process.argv[j + 1], JSON.stringify({ quando: new Date().toISOString(), ambiente: 'Node ' + process.version + ' (VM, sem navegador)', resultados: R }, null, 2));
process.exit(ok === R.length ? 0 : 1);
})();
