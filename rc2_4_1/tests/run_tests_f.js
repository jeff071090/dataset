// Matriz W/Z (RC 2.4). Uso: node tests/run_tests_w.js [raiz-da-RC] [--json saida.json]
// Sem raiz: roda contra esta RC. Com raiz (ex.: ../rc2_3_1): prova que os casos FALHAM no baseline.
'use strict';
const fs = require('fs'), path = require('path');
const args = process.argv.slice(2), j = args.indexOf('--json');
const pos = args.filter((a, i) => a !== '--json' && args[i - 1] !== '--json');
if (pos[0]) process.env.RC_RAIZ = path.resolve(pos[0]);
const { casos, R } = require('./casos_f.js');
casos();
const ok = R.filter(r => r.ok).length;
console.log('\n' + ok + ' de ' + R.length + ' casos F (aceitação, unidade) passaram' + (pos[0] ? ' — raiz ' + pos[0] : '') + '.');
if (j !== -1) fs.writeFileSync(args[j + 1], JSON.stringify({ quando: new Date().toISOString(), ambiente: 'Node ' + process.version + ' (VM, sem navegador)', raiz: pos[0] || 'RC 2.4', resultados: R }, null, 2));
process.exit(ok === R.length ? 0 : 1);
