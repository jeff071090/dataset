# NTW Escala CLT — RC 2.4 (candidata, NÃO homologada)

Planejador de escalas e folgas (CLT + EC 141/2026) em **um único arquivo HTML**, 100% offline: não acessa a internet, não usa CDN e não envia telemetria. **Produção: NO-GO** até Windows 11 (G03), Excel (G07) e aceite do DP (G10).

## Arquivos
- `dist/NTW_Escala_CLT_RC2_4.html` — o app (abrir com duplo clique no Chrome ou Edge).
- `dist/Modelo_Equipe_Escala_CLT_NTW.xlsx` — planilha modelo em branco.
- `RELATORIO_EXECUCAO_RC2_4.md` — o que mudou, testes, gates, limitações.
- `MATRIZ_NORMATIVA_E_ESCOPO.md` — regras aplicadas, fontes e o que o app não faz.
- `docs/` — guia do gerente, guia do DP, guia CCT, caderno de verificação do DP, checklist de QA, resultados.

## Regras de uso
1. Use só em **um navegador por máquina** e em **uma aba por empresa**. Se outra aba alterar a empresa, o app avisa "alterada em outra aba — recarregue" e não grava por cima.
2. **Backup** semanal (Parâmetros → Salvar backup) e sempre antes de atualizar a versão, restaurar, trocar de computador ou limpar o navegador. O backup tem dados pessoais: pasta restrita.
3. A escala só serve de base oficial depois de **revisada pelo DP**. O app nunca diz "conforme"; o melhor estado é "apto para revisão do DP".
4. **Limite medido:** ~5 milhões de caracteres por navegador, divididos entre todas as empresas. 40 pessoas × 12 meses ≈ 34%; 100 × 12 ≈ 84%; 150 × 12 não cabe. Acima de 70% o app avisa: arquive meses antigos por backup.

## Atualização offline (de uma versão para outra)
1. Na versão atual: **Salvar backup** de cada empresa.
2. Abra o novo arquivo HTML **no mesmo navegador e na mesma pasta de sempre** (o endereço `file://` precisa ser o mesmo para enxergar os dados). Se o caminho mudar, use **Restaurar backup**.
3. Confira a Visão geral e a aba Pendências. Mudanças esperadas ao passar para a RC 2.4: ver §8 do relatório.
4. **Rollback:** abra o HTML anterior (RC 2.3.1) e restaure o backup feito na RC 2.4; os campos novos são ignorados.

## Recuperação
- Dado guardado ilegível → o app entra em **somente leitura**, baixa uma cópia e só sai disso restaurando um backup.
- Falha de gravação → a alteração é desfeita e nada aparece como feito.

## Reconstruir e testar
```
python3 build.py           # refaz o HTML; o SHA-256 deve ser igual ao de SHA256SUMS_PACOTE.txt
bash tests/rodar_todos.sh  # requer Node + Playwright/Chromium + LibreOffice (G07)
```
Nenhum teste precisa de chave privada.
