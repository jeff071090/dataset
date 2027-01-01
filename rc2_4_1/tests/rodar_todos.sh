#!/usr/bin/env bash
# Regressão integral da RC 2.4.1 (uma rodada, sobre o build atual de dist/). Uso: bash tests/rodar_todos.sh
# Requer Node + Playwright/Chromium (navegador) e python3. Nenhuma chave privada é necessária
# (os testes de pacote assinado usam chave efêmera gerada na própria VM).
cd "$(dirname "$0")/.."
export NODE_PATH="${NODE_PATH:-$(npm root -g)}"
E=evidencias; falhas=0
roda() { echo "== $*"; "$@" || falhas=$((falhas+1)); }
python3 build.py
roda node tests/run_tests.js --json $E/resultado_T.json
roda node tests/run_tests_ux.js --json $E/resultado_U.json
roda node tests/run_tests_v.js --json $E/resultado_V.json
roda node tests/run_tests_x.js --json $E/resultado_X.json
roda node tests/run_tests_h.js --json $E/resultados_h.json
roda node tests/run_tests_w.js --json $E/resultados_w.json
roda node tests/run_tests_f.js --json $E/resultados_f.json
roda node tests/migracao_g06.js --json $E/resultados_g06.json
roda node tests/aceite/repro_cto_f01_f03_verifica.js
node tests/rodar_apendice_w.js . > $E/W_depois_RC2_4_1.log 2>&1   # apêndice A da RC 2.4 (log de evidência)
node tests/apendice_cto_y_isolado.js > $E/Y_depois_RC2_4_1.log 2>&1   # apêndice da RC 2.3.1 (log de evidência)
roda node tests/caderno_dp.js
roda node tests/capacidade_g09.js
node tests/gerar_mapa_normativo.js
roda node tests/e2e.js
roda node tests/e2e_ux.js
roda node tests/e2e_v.js
roda node tests/e2e_x.js
roda node tests/e2e_h.js
roda node tests/e2e_emp.js
roda node tests/e2e_w.js
roda node tests/e2e_f.js
roda node tests/capturas_rc2_4.js
roda python3 tests/g07_arquivos.py
python3 tests/gerar_tabela_resultados.py
echo "SUÍTES COM FALHA: $falhas"
exit $falhas
