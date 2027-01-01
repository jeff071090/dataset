# Relatório de execução — Sprint consolidada RC 2.4

**Situação: candidata, NÃO homologada. Produção: NO-GO.** Gates G03 (Windows 11), G07 (Excel) e G10 (validação humana do DP) não foram executados e não são declarados aprovados por equivalência. Nada foi publicado, nenhum cliente recebeu o arquivo, nenhum dado real foi usado e nenhuma chave oficial foi gerada.

Ordem: `NTW_ESCALA_CLT_SPRINT_CONSOLIDADA_HOMOLOGACAO_RC2_4.md` (CTO). Data: 31/12/2026.

## 1. Baseline e versões

| Versão | Situação | SHA-256 do HTML |
|---|---|---|
| RC 2.3.1 (aprovada pelo CTO) | congelada em `homologacao/baseline_rc2.3.1/`, intacta (nunca sobrescrita) | `5ea47bd7c703a91a09ffe25a6d988229919d1273aafbb6d441f21f1a7c98debf` |
| RC 2.3.2 (app/planilha em branco, cadastro de empresa) | congelada em `homologacao/baseline_rc2.3.2/` | `61434b2b59f35d44196ff77fcf779a1f64e6700325bbda2ee6bbecb98d2dd068` |
| **RC 2.4** (esta entrega) | `rc2_4/dist/NTW_Escala_CLT_RC2_4.html` | `139069fbd412a003b8059088fec7c77e1b5d47370000d41ca4021d891d2e5b6e` |

v2.0, RC 2.1, RC 2.2, RC 2.3 e as pastas `rc2_2/`, `rc2_3/`, `rc2_3_1/`, `rc2_3_2/` não foram alteradas. A RC 2.4 parte da RC 2.3.2 (que só acrescentou cadastro/empresa em branco sobre a 2.3.1 aprovada).

## 2. Ambiente de execução

- Linux (contêiner), Node v22.24.0, Python 3.13.18.
- Navegador: Chromium 159.0.8154.112 headless via Playwright 1.63.0, `file://`, **rede bloqueada** (toda requisição fora de file/data/blob abortada e contada: zero em todas as suítes).
- LibreOffice 24.2.7.2 (headless) e poppler (pdfinfo/pdftotext) para G07.
- **Não disponível:** Windows 11, Microsoft Edge, Google Chrome estável no Windows, Microsoft Excel.

## 3. Comandos reproduzíveis

```
cd rc2_4
python3 build.py                      # monta dist/NTW_Escala_CLT_RC2_4.html e dist/SHA256SUMS
bash tests/rodar_todos.sh             # regressão integral (unidade + navegador + G06/G07/G08/G09 + caderno DP)
node tests/rodar_apendice_w.js ../rc2_3_1   # Apêndice A do CTO sobre a RC 2.3.1 (reproduz os 15 achados)
node tests/rodar_apendice_w.js .            # o mesmo sobre a RC 2.4
RC_RAIZ=../rc2_3_1 node tests/run_tests_w.js   # matriz W/Z sobre a baseline: 0/15
```

Logs: `evidencias/run_todos.log` (rodada integral sobre o mesmo build, exit 0, "SUÍTES COM FALHA: 0"), `evidencias/W_antes_RC2_3_1.log`, `evidencias/W_depois_RC2_4.log`, JSON de cada suíte em `evidencias/`. Tabela esperado × obtido: `docs/RESULTADOS_TUV.md`.

## 4. Achados da ordem — mudança, risco/impacto e teste

| ID | Defeito (RC 2.3.1) | Correção na RC 2.4 | Risco / impacto da mudança | Teste |
|---|---|---|---|---|
| Z01 | Pacote legado de TESTE marcado "não aplicável"/"retirado" ainda gerava P07 | Instrumento de teste com status `retirado`/`nao_aplicavel` deixa de contar como pendência | Baixo: só filtra itens já encerrados pelo DP | W Z01, Apêndice A1 |
| Z02 | Em modo só memória, validação de CCT dava erro mas terminava "validado" | `transacao(fn, oQue, final=true)` recusa ações finais (validar, não aplicável, retirar, aceite, revisão, confirmação de base, enquadramento) em modo memória, somente leitura ou sessão obsoleta, sem mudar nada | Médio: ações finais ficam indisponíveis sem armazenamento — intencional | W Z02, E2E W-E06 |
| Z03 | Duas abas da mesma empresa: a aba velha sobrescrevia a nova | Concorrência otimista: `salvar()` compara o dado guardado com o último lido; diferença → conflito, sessão marcada obsoleta, aviso "alterada em outra aba — recarregue"; evento `storage` também marca | Médio: quem editar em duas abas precisa recarregar uma delas | W Z03, E2E W-E05 |
| W01 | Payload do Worker omitia `basesHist` | Worker recebe o estado serializado e validado inteiro (`validarEstado(serializarEstado())`) | Baixo | W W01, E2E W-E01 |
| W02 | Payload do Worker omitia `demo` | idem | Baixo | W W02 |
| W03 | Horas 25:00–27:00 aceitas na base | Validador único `horaValida`/`sHora` (00:00–23:59) em base, cadastro e importação | Baixo; horário inválido vira vazio + aviso | W W03 |
| W04 | Reimportar duplicava a pessoa; corrigir nome perdia o id | Reconciliação por matrícula (vínculo estável) e, sem matrícula, por nome único; matrícula repetida na planilha ignorada; prévia com novos/atualizados/conflitos; modo acrescentar mescla só as colunas presentes | Médio: coluna presente e vazia limpa o campo (regra documentada) | W W04 |
| W05 | Backup com retrato divergente do histórico era aceito | Revisão guarda `hashSnap`; sanitizador confere retrato × histórico e marca incoerente; revisão duplicada é FATAL | Médio: backups adulterados são recusados | W W05, G06 |
| W06 | Descanso simultâneo da 5x2 fixa em setor aberto não era auditado | Auditor conta todos os descansos em dia de funcionamento, inclusive 5x2 fixa; limite único `limiteFolgaSetor` (0 = sem limite); setor sem cadastro só com 5x2 fixa → fim de semana fechado; O01 sugere rodízio/fechar dia/aceite | Médio: empresas com 5x2 fixa em setor aberto passam a ver conflito (correto) | W W06, caderno DP20 |
| W07 | Revisão 1000 relia como 1 | `revSeq` por competência persistido, nunca reciclado, sem teto de 999 | Baixo | W W07 |
| W08 | Carga semanal ignorada na importação | `cargaSemanal` lida (formato BR), faixa 1–44, fora disso aviso | Baixo | W W08 |
| W09 | Mês 13/dia 00 aceitos em datas | `sData` estrito (data real do calendário) | Baixo | W W09 |
| W10 | Callback atrasado do Worker caía na empresa errada | Identidade de operação (empresa + hash do estado + id); `cancelarOperacoesPendentes` ao trocar de empresa e ao cancelar; resultado obsoleto descartado | Baixo | W W10, E2E W-E03/W-E04 |
| W11 | Empresa demo podia divulgar como real | Divulgação recusada na demo; marca "DEMONSTRAÇÃO — DADOS FICTÍCIOS" em tela/impressão/planilha; backup demo não entra em empresa normal e vice-versa | Baixo | W W11 |
| W12 | Autorização de feriado no comércio por ACT era aceita | Só CCT validada com cláusula **e** lei municipal informada (Lei 10.101/2000, art. 6º-A); motivo exato na pendência R14 | Médio: regra mais restritiva (leitura legal) | W W12, V05 reforçado, caderno DP21/DP22 |

Antes/depois: o Apêndice A do CTO reproduz os 15 achados na RC 2.3.1 (`evidencias/W_antes_RC2_3_1.log`) e todos se comportam corretamente na RC 2.4 (`W_depois_RC2_4.log`); a matriz W/Z dá **0/15 na RC 2.3.1** e **15/15 na RC 2.4**.

### Defeitos achados durante a própria sprint (e corrigidos)

- **G08:** em 1366×768 a 150% (≈911 px úteis) o cabeçalho estourava 81 px em todas as abas (rolagem horizontal da página). Cabeçalho passa a quebrar linha.
- **Empresa em branco sobrando:** o primeiro uso cria uma empresa sem nome; cadastrar a primeira empresa criava uma segunda e deixava "(empresa sem nome)" na lista. Agora a empresa em branco **sem nenhum dado** é preenchida em vez de sobrar.

## 5. Testes antigos ajustados (motivo documentado; nenhum afrouxado)

- `tests/harness.js` (`gerarMes`): a revisão fictícia passou a ter retrato coerente com o histórico. Antes era `snap:{linhas:[]}`, que a regra nova W05 (corretamente) acusa como divergente.
- `tests/casos_h.js` H07b: `maxFolgaMesmoSetor` 99 → 0. 99 estava fora do intervalo gravável (0–50) e não sobrevivia à releitura, o que a correção W01 (estado único serializado) expôs; 0 = sem limite é o valor documentado.
- `tests/casos_v.js` V05: com W12 a autorização exige lei municipal; o caso positivo recebeu o campo e foi **acrescentado** um caso negativo (CCT sem lei → pendência). Reforço, não afrouxamento.
- `tests/e2e_z.js` → `tests/e2e_emp.js` (IDs EMP01–EMP10) para não colidir com os IDs Z01–Z03 desta ordem; asserções iguais.

## 6. Matriz de aceite por gate

| Gate | Situação | Evidência |
|---|---|---|
| G01 build/hashes | **PASS** — build determinístico; o ZIP extraído em pasta limpa refaz o mesmo HTML (SHA acima); `SHA256SUMS_PACOTE.txt` confere | `dist/SHA256SUMS`, `SHA256SUMS_PACOTE.txt` |
| G02 motor/auditor | **PASS (automatizado)** — T 23/23, U 10/10, V 33/33, X 19/19, H 9/9, W 15/15; semana entre competências coberta (T/V/X, caderno DP08/DP09) | `docs/RESULTADOS_TUV.md` |
| G03 navegador real Chrome/Edge Win11 | **NÃO EXECUTADO** — sem Windows neste ambiente. Equivalente parcial: Chromium Linux (E2E 64/64), não substitui | — |
| G04 dados/concorrência | **PASS (automatizado)** — duas abas (Z03), modo memória (Z02), callback atrasado (W10), backup adulterado (W05), reabrir (E2E W-E07) | E2E W 7/7 |
| G05 onboarding | **Parcial** — roteiro automatizado (EMP01–EMP10, assistente); uso por gerente real **não executado** | E2E EMP |
| G06 atualização offline/migração/rollback | **PASS (automatizado)** — backups da RC 2.3, 2.3.1 e 2.3.2 abrem na RC 2.4; backup da RC 2.4 volta para a RC 2.3.1 (rollback) | `resultados_g06.json` 4/4 |
| G07 arquivos reais | **Parcial** — 5 XLSX abertos no LibreOffice e 19 PDFs reais inspecionados (25/25). **Excel não executado** | `resultados_g07.json` |
| G08 UX 1366×768 / 1920×1080, 125%/150% | **PASS em Chromium Linux** (após correção do cabeçalho); zoom do Windows não testado | `resultados_g08.json`, `rc24_*.png` |
| G09 capacidade | **Medido** (ver §7) | `resultados_g09.json`, `H07_capacidade.json` |
| G10 matriz normativa + DP | **Parcial** — matriz gerada do catálogo; caderno DP com 23 casos fictícios (23/23 conferem); **aceite humano do DP não executado** | `MATRIZ_NORMATIVA_E_ESCOPO.md`, `docs/CADERNO_VERIFICACAO_DP.md` |

Resultados por família de ID (Y/Z/W/T/U/V/X/H): todos PASS nas suítes automatizadas; pendentes humanos e de plataforma continuam U15/V18/X17/H10 (Windows) e U19/V19/X18/H11 (gerente/DP reais). Total automatizado: **231 de 231**.

## 7. Limite medido (não prometido)

O navegador guarda ~5 Mi caracteres **por origem**, e todas as empresas abertas no mesmo navegador dividem esse espaço.

| Cenário (12 meses gerados e revisados) | Espaço | % de 5 Mi | Cabe? |
|---|---|---|---|
| 20 pessoas | 0,89 Mi | 17% | sim |
| 30 pessoas | 1,34 Mi | 26% | sim |
| 40 pessoas | 1,77 Mi | 34% | sim |
| 2 empresas × 40 pessoas | 3,54 Mi | 68% | sim |
| 100 pessoas | 4,39 Mi | 84% | sim, perto do limite |
| 150 pessoas | 6,56 Mi | 125% | **não** |

Geração de 150 pessoas: ~0,7 s por mês no navegador (U16). Recomendação de uso: até ~100 pessoas por navegador com 12 meses; acima disso, arquivar meses antigos por backup e excluí-los. Medição em Node VM e Chromium Linux; confirmar no Windows (G03).

## 8. Pós-migração (o que o usuário vê ao abrir a RC 2.4 com dados antigos)

- Revisões antigas sem `hashSnap` continuam abrindo; o retrato é conferido com o histórico e, se incoerente, a revisão fica marcada e não serve de base oficial.
- `revSeq` é reconstruído a partir da maior revisão existente.
- Instrumentos com autorização de feriado sem lei municipal: a pendência R14 passa a aparecer (comportamento novo, correto).
- Setores com 5x2 fixa em dias de funcionamento: O01 passa a aparecer.
- Rollback: o backup da RC 2.4 restaura na RC 2.3.1 (campos novos são ignorados pela versão antiga).

## 9. Limitações conhecidas

- Um mês por vez: na semana que atravessa para um mês que começa com feriado, equipes mínimas podem ter um dia com conflito operacional (apontado, não escondido).
- O gerador não evita coincidência de descanso da 5x2 fixa em setor aberto: o auditor aponta (O01).
- Capacidade por navegador (§7). Sem sincronização entre máquinas.
- Pseudonimização da planilha reduz exposição, mas o arquivo continua sendo dado pessoal.

## 10. Itens para o DP/CTO decidirem

1. Aceitar ou não cada caso do caderno DP (G10).
2. Demo pode marcar "revisada" (com marca DEMONSTRAÇÃO) mas não divulgar — confirmar.
3. Regra de mescla da importação: coluna presente e vazia limpa o campo.
4. Comércio em feriado: exigir lei municipal mesmo com CCT validada (leitura adotada) — confirmar.
5. As leituras herdadas (domingos das mulheres, R05 para todos, ⌈2×dias÷7⌉, 11h + 24h, semana de transição) continuam como no relatório da RC 2.3.1.
