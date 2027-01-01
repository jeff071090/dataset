# Relatório de execução — RC 2.3.2 (NTW Escala CLT)

**Data:** 31/12/2026 · **Pedido:** ajustes solicitados após a aprovação da RC 2.3.1 — app e planilha sem nada pré-preenchido; cadastrar, salvar e excluir empresa; exemplo só numa empresa separada.

- **Pasta:** `rc2_3_2/` no branch `claude/sharp-heisenberg-e0ua18`. A RC 2.3.1 aprovada foi congelada em `homologacao/baseline_rc2.3.1/` (SHA-256 `5ea47bd7c703a91a09ffe25a6d988229919d1273aafbb6d441f21f1a7c98debf`); `rc2_3_1/` e as versões anteriores não foram alteradas. Nada foi publicado.
- **App:** `dist/NTW_Escala_CLT_RC2_3_2.html` — HTML único, offline. **Planilha modelo em branco:** `dist/Modelo_Equipe_Escala_CLT_NTW.xlsx` (gerada pelo próprio app). Hashes em `dist/SHA256SUMS`.
- **Escopo:** só interface de empresas, planilha modelo e textos. Motor de escala, regras, auditoria e gravação transacional sem mudança.

## O que mudou

| Pedido | Como ficou | Teste |
|---|---|---|
| Sistema sem nada pré-preenchido | Primeiro uso cria uma empresa **sem nome**; Visão geral mostra "Comece cadastrando a empresa". Removidos "Carregar exemplo" e "Exemplo de fazenda" (punham funcionários fictícios na empresa real). | Z01, Z10 |
| Planilha sem nada pré-preenchido | Abas Equipe e Setores sem nenhum valor, só cabeçalho e caixinhas de opção. Exemplos em abas "EXEMPLO … (não importa)". Vazio = padrão na importação. | Z02, Z03 |
| Preencher a empresa com os dados e salvar | Formulário (Nova / Dados): nome obrigatório e sem repetir, CNPJ com dígitos verificadores, cidade/UF, responsável, contato. Botão **Salvar** com "salvo às hh:mm". | Z04–Z07 |
| Excluir a empresa inteira | Botão **Excluir**: confirmação, oferta de backup antes, nome digitado. Índice gravado antes de apagar (se falhar, nada é apagado); apaga também cópias de recuperação; outra empresa intacta; excluída a última, o app volta em branco. | Z08, Z10 |
| Empresa exemplo para ver como fica | **Ver empresa exemplo**: empresa separada, fictícia, que pode ser excluída. | Z09 |

## Testes

151 de 151 verificações automatizadas passaram: unidade T 23, U 10, V 33, X 19, H 9; navegador (Chromium headless, Linux) E2E 13, U 14, V 9, X 8, H 3 e **Z 10 (nova)**. Tabela esperado × obtido: `docs/RESULTADOS_TUV.md`; log: `evidencias/run_todos.log`; telas: `evidencias/z_app_em_branco.png`, `evidencias/z_cadastro_empresa.png`.

**Ajuste em testes antigos (sem afrouxar):** os E2E que criavam empresa pela caixinha de texto agora usam o formulário; os que clicavam nos botões de exemplo removidos injetam a mesma equipe fictícia pelo mesmo `addFuncionario` que os botões usavam. As asserções são as mesmas.

**Continua pendente:** teste no Edge/Chrome do Windows 11 e uso por DP/gerente reais (H10/H11).
