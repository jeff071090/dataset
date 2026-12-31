// Matriz H (parecer CTO RC2.3 → hotfix RC2.3.1) — nível de unidade. Uso: node tests/run_tests_h.js [--json saida.json]
'use strict';
const fs = require('fs');
const { casos, R } = require('./casos_h.js');
(async () => {
  await casos();
  const ok = R.filter(r => r.ok).length;
  console.log('\n' + ok + ' de ' + R.length + ' casos H (unidade) passaram.');
  const j = process.argv.indexOf('--json');
  if (j !== -1) fs.writeFileSync(process.argv[j + 1], JSON.stringify({ quando: new Date().toISOString(), ambiente: 'Node ' + process.version + ' (VM, sem navegador)', resultados: R }, null, 2));
  process.exit(ok === R.length ? 0 : 1);
})();
