# NTW Escala CLT — RC 2.4.1 (candidata, NÃO homologada)

Planejador de escalas e folgas (CLT + EC 141/2026) em **um único arquivo HTML**, 100% offline: não acessa a internet, não usa CDN e não envia telemetria. **Produção: NO-GO** até Windows 11 (G03), Excel (G07), aceite do DP (G10) e piloto real autorizado (Etapa B). Aprovada só para continuar testes controlados com dados fictícios.

## Arquivos
- `dist/NTW_Escala_CLT_RC2_4_1.html` — o app (abrir com duplo clique no Chrome ou Edge).
- `dist/Modelo_Equipe_Escala_CLT_NTW.xlsx` — planilha modelo em branco.
- `RELATORIO_EXECUCAO_RC2_4_1.md` — o que mudou (F01–F04), testes, gates, ambiente, limitações. `RELATORIO_EXECUCAO_RC2_4.md` fica como histórico.
- `MATRIZ_NORMATIVA_E_ESCOPO.md` — regras aplicadas, fontes e o que o app não faz.
- `docs/` — guia do gerente, guia do DP, guia CCT, caderno de verificação do DP, checklist de QA, resultados.

## Regras de uso
1. Use só em **um navegador por máquina** e em **uma aba por empresa**. Se outra aba alterar a empresa, o app avisa "alterada em outra aba — recarregue" e não grava por cima.
2. **Backup** semanal (Parâmetros → Salvar backup) e sempre antes de atualizar a versão, restaurar, trocar de computador ou limpar o navegador. O backup tem dados pessoais: pasta restrita.
3. A escala só serve de base oficial depois de **revisada pelo DP**. O app nunca diz "conforme"; o melhor estado é "apto para revisão do DP".
4. **Limite formal do piloto controlado (F04):** **1 empresa real por navegador, até 40 pessoas e até 12 competências revisadas** (medido: ~34% do espaço). O navegador guarda ~5 milhões de caracteres **por endereço, divididos entre todas as empresas** (medido: 20 × 12 ≈ 17%; 40 × 12 ≈ 34%; 2 empresas × 40 × 12 ≈ 68%; 150 × 12 = 125%, não cabe). **Esta versão NÃO tem arquivamento:** "remover mês guardado" apaga só o histórico de trabalho do mês e libera pouco espaço, porque as revisões confirmadas continuam guardadas (como devem). O app avisa a partir de 50% e de 70% do espaço total. Lançamento multiempresa continua bloqueado por F04.
5. **Importação (F01–F03):** o id interno é a identidade do vínculo; a matrícula é auxiliar. Homônimos sem matrícula, matrícula repetida e matrícula duplicada no cadastro **bloqueiam** a importação inteira. Pessoa sem matrícula que recebe matrícula, nome alterado, admissão diferente e matrícula reaproveitada após desligamento viram **conflito** com decisão explícita por linha (mesma pessoa / vínculo novo / ignorar). Volta de ex-funcionário é sempre vínculo novo. Nada é aplicado pela metade; valor inválido nunca apaga dado; campo crítico em branco só apaga com confirmação. CPF não é pedido.
6. **Backup verificável:** o arquivo leva contagem e soma de verificação (detecta arquivo truncado ou alterado; não é assinatura digital). Use **Parâmetros → Verificar backup** depois de salvar.
7. **Sem perfis de acesso:** o nome digitado em "revisada por"/"validado por" é uma trilha declarativa, não login nem autenticação. Esta versão offline não tem RBAC.

## Atualização offline (de uma versão para outra)
1. Na versão atual: **Salvar backup** de cada empresa.
2. Abra o novo arquivo HTML **no mesmo navegador e na mesma pasta de sempre** (o endereço `file://` precisa ser o mesmo para enxergar os dados). Se o caminho mudar, use **Restaurar backup**.
3. Confira a Visão geral, a aba Pendências e a aba Equipe (aviso de **cadastro ambíguo**, se houver). Mudanças esperadas ao passar para a RC 2.4.1: ver §7 do relatório.
4. **Rollback:** abra o HTML anterior (RC 2.4, em `baselines/baseline_rc2.4/` no pacote) e restaure o backup feito na RC 2.4.1; a soma de verificação é ignorada pela versão anterior (testado também para a RC 2.3.1).

## Recuperação
- Dado guardado ilegível → o app entra em **somente leitura**, baixa uma cópia e só sai disso restaurando um backup.
- Falha de gravação → a alteração é desfeita e nada aparece como feito.

## Reconstruir e testar
```
python3 build.py           # refaz o HTML; o SHA-256 deve ser igual ao de SHA256SUMS_PACOTE.txt
bash tests/rodar_todos.sh  # requer Node + Playwright/Chromium + LibreOffice (G07)
node tests/migracao_g06.js # autocontido: usa os HTML congelados de baselines/ (hash conferido)
```
Nenhum teste precisa de chave privada.
