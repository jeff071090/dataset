# Relatório de execução — RC 2.4.1 (intervenção final do parecer RC 2.4)

**Situação: candidata, NÃO homologada. Produção: NO-GO.** Aprovada pelo CTO apenas para continuar testes controlados com dados fictícios. Windows 11 (Edge/Chrome), Excel, impressão em papel, aceite do DP e piloto real (Etapa B) **NÃO EXECUTADOS** — não são declarados aprovados por equivalência.

Parecer: `NTW_ESCALA_CLT_PARECER_CTO_RC2_4_E_HOMOLOGACAO_CONTROLADA.md` (01/01/2027). Data desta execução: 01/01/2027.

## 1. Versões e hash testado

| Versão | Situação | SHA-256 do HTML |
|---|---|---|
| RC 2.3.1 (aprovada pelo CTO) | congelada em `homologacao/baseline_rc2.3.1/`, intacta | `5ea47bd7c703a91a09ffe25a6d988229919d1273aafbb6d441f21f1a7c98debf` |
| RC 2.3.2 | congelada em `homologacao/baseline_rc2.3.2/` | `61434b2b59f35d44196ff77fcf779a1f64e6700325bbda2ee6bbecb98d2dd068` |
| RC 2.4 (parecer) | **congelada agora** em `homologacao/baseline_rc2.4/`; pasta `rc2_4/` intacta | `139069fbd412a003b8059088fec7c77e1b5d47370000d41ca4021d891d2e5b6e` |
| **RC 2.4.1 (esta entrega, hash exato testado)** | `rc2_4_1/dist/NTW_Escala_CLT_RC2_4_1.html` | **`eb269397b113b721ce712d2f432e4fa0d2ffa3aa0a86b7ad3f97c1443e28f270`** |

v2.0, RC 2.1, RC 2.2, RC 2.3 e as pastas `rc2_2/`…`rc2_4/` não foram alteradas. Nenhuma funcionalidade nova, nenhuma regra legal alterada, identidade visual igual.

## 2. Ambiente

- Linux (contêiner), Node v22.24.0, Python 3.13.18.
- Chromium 159 headless via Playwright 1.63.0, `file://`, **rede bloqueada e contada** (zero requisições externas em todas as suítes).
- LibreOffice 24.2.7.2 e poppler para arquivos reais (G07).
- **Não disponível aqui:** Windows 11, Edge, Chrome no Windows, Excel, impressora, DP humano, cliente.

## 3. Comandos reproduzíveis

```
cd rc2_4_1
python3 build.py                                   # dist/NTW_Escala_CLT_RC2_4_1.html + dist/SHA256SUMS
bash tests/rodar_todos.sh                          # regressão integral (log: evidencias/run_todos.log)
node tests/run_tests_f.js ../rc2_4                 # aceitação F sobre a RC 2.4 (antes): 2/9
node tests/run_tests_f.js                          # aceitação F sobre a RC 2.4.1 (depois): 9/9
node tests/aceite/repro_cto_f01_f03.js ../rc2_4    # reprodução do CTO, sem alteração (antes)
node tests/aceite/repro_cto_f01_f03_verifica.js    # a mesma reprodução, conferida (depois)
node tests/migracao_g06.js                         # autocontido: HTML congelados com hash conferido
```

## 4. Achados do parecer — correção e prova (antes × depois)

| ID | Defeito na RC 2.4 (reprodução do CTO) | Correção na RC 2.4.1 | Antes (RC 2.4) | Depois (RC 2.4.1) |
|---|---|---|---|---|
| **F01** (P0) | Ana sem matrícula no cadastro + duas "Ana Silva" sem matrícula na planilha colapsavam no mesmo id | Homônimos sem matrícula no lote = **bloqueio** de todas as linhas; nada é aplicado (acrescentar ou substituir); prévia mostra o motivo. Homônimos com matrículas diferentes entram como pessoas distintas | `0 2 0 [id_1,id_1]` (F_antes) · F01/F01b FAIL | `0 0 0 []` · F01, F01b, F-E01 PASS |
| **F02** (P0) | Ana sem matrícula + planilha "Ana; 123" → 2 cadastros | **Conflito "vincular"**: M = mesma pessoa (mantém id e histórico), N = pessoa nova (original intacta), I = ignorar. Sem decisão, nada muda | `[[id_2,''],[p_…,'123']]` · F02 FAIL | 1 cadastro até decidir · F02, F-E02, F-E03, F-E04 PASS |
| **F03** (P0) | Matrícula 123 desligada em 31/12/2026 reaproveitada por outra pessoa admitida em 01/01/2027 → o id antigo era sobrescrito | Vínculo encerrado + admissão posterior = **conflito "vínculo"** só com N (vínculo novo) ou I. Volta de ex-funcionário também é vínculo novo. Admissão diferente em vínculo ativo e nome alterado exigem decisão. O vínculo antigo, a revisão dele e a continuidade (ligada pelo id) ficam intactos; jan/2027 é gerado sem herança | `[[id_3,'Maria Lopes','2027-01-01','']]` · F03/F03b FAIL | antigo intacto · F03, F03b, F-E05 PASS |
| F01–F03 (campos) | Coluna presente e vazia apagava; formato inválido era tratado como vazio em alguns campos | Valor inválido **nunca** limpa (mantém o atual e avisa). Campo crítico em branco (admissão, desligamento, horários, sexo, carga, escala) só limpa com confirmação explícita; a prévia mostra `[LIMPA CAMPO CRÍTICO]`. Zeros à esquerda da matrícula preservados | F03c FAIL | F03c PASS |
| F01–F03 (transação) | — (já atômica na RC 2.4) | Mantida: falha de gravação desfaz tudo; sucesso reabre com os mesmos ids; substituir preserva o id da mesma pessoa | F03d PASS (guarda de regressão) | F03d PASS |
| F01–F03 (cadastro existente) | Duplicatas criadas manualmente, por edição ou por backup antigo passavam despercebidas | `duplicatasEquipe`: aviso "Cadastro ambíguo" na aba Equipe e na prévia da restauração; a importação bloqueia essas pessoas até a correção. Não impede gerar (não muda regra) | — | F01b PASS |
| **F04** (P1) | "Remover mês"/"limpar histórico" apagavam só `ST.meses`; as revisões (a maior parte) ficavam. Textos mandavam "arquivar e remover meses antigos" | **Opção conservadora do parecer** (sem arquivamento): limite formal do piloto; uso soma todas as empresas do navegador; avisos em 50% e 70%; textos corrigidos em app, README e guias; remover mês avisa que as revisões ficam; backup com contagem e soma de verificação, botão **Verificar backup**, restauração recusa soma divergente | F04 FAIL | F04, F-E07 PASS |
| G08 | Toast podia ficar sobre botões | `pointer-events:none` no toast; última aba acessível a 150% | — | F-G08 PASS |
| Textos | Regras/CCT dizia "Só o DP valida" | "Registro declarativo: esta versão offline não tem login nem perfis de acesso" | — | revisão de texto |
| Guias | `GUIA_RAPIDO_GERENTE.md` citava `NTW_Escala_CLT_RC2_3.html`; README citava a RC 2.4 | Nomes atualizados | — | revisão de texto |
| G06 | Dependia das pastas antigas; a RC 2.3.2 faltava no ZIP | Autocontido: carrega o HTML congelado de cada versão (hash conferido com o SHA256SUMS dela), que viaja em `baselines/` no pacote | 3/3 (CTO) | 6/6 (inclui RC 2.4 e rollback para a RC 2.4) |

Logs: `evidencias/F_antes_RC2_4.log`, `evidencias/F_depois_RC2_4_1.log`, `evidencias/resultados_f_antes_RC2_4.json` (2/9 — só F03d e F05, que são guardas de cobertura), `evidencias/resultados_f.json` (9/9).

### Decisão de desenho registrada (para o CTO)
- **Volta de ex-funcionário = vínculo novo**, nunca o mesmo id. Motivo: o parecer define o id como "identidade imutável do vínculo"; readmitir no mesmo id deixaria a admissão posterior ao desligamento no mesmo registro e misturaria históricos. Se o CTO preferir outra leitura, é uma linha de código e um teste.
- Pessoa **sem matrícula** e um único cadastro com o mesmo nome: vira conflito (M/N/I), nunca fusão silenciosa.

## 5. Testes que mudaram (nenhum afrouxado)

| Teste | Mudança | Por quê |
|---|---|---|
| W04 | Nome alterado na mesma matrícula agora **exige** decisão "mesma"; matrícula repetida no lote **bloqueia** todas as linhas (antes descartava uma e importava a outra) | Mais rígido, exigido por F01/F03 ("nenhuma importação parcial silenciosa") |
| W05, H04, H06 (prova "restaurar backup") | O teste que adultera o backup de propósito agora recalcula a soma de verificação antes de restaurar | A soma detecta corrupção, não é assinatura; recalcular faz o teste continuar exercitando a defesa interna (hash do retrato, proveniência, gravação) em vez de parar na primeira barreira |
| G06 | Passa a usar os HTML congelados; inclui RC 2.4 e rollback para a RC 2.4 | Pedido do parecer (reexecutável de forma independente) |
| Apêndices do CTO (scripts verbatim) | `W_depois_RC2_4_1.log`: a prova W05 do apêndice agora termina em exceção porque o backup adulterado é **recusado inteiro** pela soma de verificação antes de abrir. `Y_depois_RC2_4_1.log`: Y07 registra `erro: ""` porque o backup editado é recusado pela soma antes de tentar gravar (retorno `false`, nome intacto). Mesmas 2 exceções de script que já havia na RC 2.3.1 | Comportamento mais rígido; o caminho "cota cheia na restauração" continua coberto por H06 (com soma recalculada) |

## 6. Matriz de gates — resultado e ambiente

| Gate | Resultado | Ambiente / evidência |
|---|---|---|
| G01 build e hashes | PASS — HTML `eb269397…f270`; ZIP extraído refaz o HTML idêntico | `SHA256SUMS_PACOTE.txt` |
| G02 motor e auditoria | PASS — T 23, U 10, V 33, X 19, H 9, W/Z 15, caderno 23 | Node VM |
| F aceitação do parecer | PASS — F 9/9 (2/9 na RC 2.4); E2E F 9/9; reprodução do CTO conferida | Node VM + Chromium Linux |
| G03 Edge/Chrome no Windows 11 | **NÃO EXECUTADO** | indisponível aqui |
| G04 dados e concorrência | PASS — E2E W 7, E2E X 8, E2E EMP 10, F03d | Chromium Linux |
| G05 primeiro uso | Parcial — roteiro automatizado; **gerente real NÃO EXECUTADO** | — |
| G06 migração e rollback | PASS — 6/6, autocontido | HTML congelados com hash conferido |
| G07 arquivos reais | Parcial — LibreOffice 25/25 e PDFs; **Excel NÃO EXECUTADO**; **impressão em papel NÃO EXECUTADA** | LibreOffice 24.2.7.2 |
| G08 telas | PASS — 1366×768/1920×1080 a 125%/150% simulados; toast e última aba | Chromium Linux (não Windows) |
| G09 capacidade | Medido (ver §7) | Node VM |
| G10 normas e DP | Parcial — matriz normativa e caderno (23 casos fictícios); **aceite do DP NÃO EXECUTADO** | — |
| CCT (item 4) | PASS — ver §8 | Node VM + Chromium |
| Etapa B (piloto real) | **NÃO EXECUTADO** (sem autorização formal nem dados reais) | — |

Total automatizado nesta rodada: **252/252** (251 nas tabelas de `docs/RESULTADOS_TUV.md` + a reprodução do CTO conferida).

## 7. Capacidade medida e limite formal do piloto (F04)

| Cenário (12 competências revisadas) | Caracteres | % de ~5 milhões |
|---|---|---|
| 20 pessoas | 0,89 Mi | 17% |
| 40 pessoas | 1,77 Mi | 34% |
| 2 empresas × 40 pessoas (mesmo navegador) | 3,55 Mi | 68% |
| 150 pessoas | 6,57 Mi | 125% — não cabe |

**Limite formal do piloto controlado:** 1 empresa real por navegador, até 40 pessoas, até 12 competências revisadas. Avisos a partir de 50% e 70% do espaço total (todas as empresas). Sem arquivamento nesta versão: remover o histórico de um mês libera pouco espaço (no teste F04, 6 pessoas × 3 meses, a remoção de um mês não tocou nas revisões). **Lançamento multiempresa continua bloqueado por F04.**

### Aceite proposto por segmento (para decisão do CTO)
| Segmento | Proposta |
|---|---|
| Escritório/comércio pequeno, 5x2 fixa ou rodízio, até 40 pessoas, 1 empresa por navegador | elegível ao piloto controlado após G03/G07/G10 |
| Comércio com feriado/domingo dependente de CCT + lei municipal | piloto só com o instrumento cadastrado e validado pelo DP |
| 12x36, saúde, portaria | piloto com acompanhamento do DP (regras de instrumento) |
| Acima de 40 pessoas ou mais de uma empresa por navegador | **fora** do piloto até existir arquivamento seguro |
| Rural/agro com regras específicas de CCT | fora até caderno DP específico |

## 8. CCT — item 4 do parecer

| Verificação pedida | Teste | Resultado |
|---|---|---|
| Vigência começando no meio do mês | F05 (jan parcial, P07) | PASS |
| Vigência terminando no meio do mês | F05 (mar parcial; abr vencida) | PASS |
| Sem CCT válida / sem instrumento | F05 (não informada; "sem CCT" do DP = só regras legais), X05 | PASS |
| Aditivo (parcial, órfão, revogação) | U05, V06, H02 | PASS |
| Não aplicável | H03, Z01 | PASS |
| Feriados locais (comércio: CCT + lei municipal) | W12, V05 | PASS |
| Pacote com chave de TESTE só na demonstração | H04, X13-E2E | PASS |
| Assinatura inválida / adulterado recusado | X13-E2E, H04 | PASS |
| Chave oficial | **não gerada** (sem autorização) | — |

## 9. Limitações conhecidas

- Sem arquivamento de competências (F04 resolvido pela opção conservadora; multiempresa bloqueado).
- Decisões de conflito na importação usam caixas de diálogo do navegador (sem nova tela — a ordem proíbe funcionalidade nova).
- A soma de verificação do backup detecta corrupção/edição acidental; não substitui assinatura digital.
- O nome do revisor/validador é trilha declarativa; não há login nem RBAC.
- Windows 11, Excel, papel, DP e piloto: NÃO EXECUTADOS.

## 10. Pacote

`homologacao/NTW_Escala_CLT_RC2_4_1_homologacao.zip` — HTML, fontes, planilha modelo, docs, logs de todas as suítes, testes novos, hashes, HTML congelados das versões anteriores (`baselines/`) para G06, PDFs/XLSX fictícios. Sem dados reais, sem chave privada, sem credencial. SHA-256 do ZIP em `homologacao/NTW_Escala_CLT_RC2_4_1_homologacao.zip.sha256`.
