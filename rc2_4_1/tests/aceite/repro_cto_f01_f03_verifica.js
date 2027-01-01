// Confere a saída da reprodução do CTO (repro_cto_f01_f03.js, sem alteração) contra o comportamento exigido pelo parecer.
// RC 2.4 (antes): "0 2 0 [id_1,id_1]" / "0 [[id_2,''],[p_…,'123']]" / "0 [[id_3,'Maria Lopes','2027-01-01','']]".
// RC 2.4.1 (depois): nada aplicado sem decisão — nenhum id colapsado, nenhuma duplicação, vínculo antigo intacto.
const { execFileSync } = require('child_process'), path = require('path');
const out = execFileSync(process.execPath, [path.join(__dirname, 'repro_cto_f01_f03.js'), process.argv[2] || path.join(__dirname, '..', '..')], { encoding: 'utf8' });
const L = out.trim().split('\n');
const ok = /^0 0 0 \[\]$/.test(L[0]) && /\[ \[ 'id_\d+', '' \] \]$/.test(L[2]) && /'Ana Silva', '2025-01-01', '2026-12-31' \] \]$/.test(L[3]);
console.log(out + (ok ? 'PASS' : 'FAIL') + ' repro do CTO: F01 sem colapso, F02 sem duplicação, F03 vínculo antigo intacto (sem decisão nada é aplicado)');
process.exit(ok ? 0 : 1);
