# Relatório de execução — Hotfix RC 2.3.1 (NTW Escala CLT)

**Data:** 31/12/2026 · **Ordem:** `NTW_ESCALA_CLT_PARECER_CTO_RC2_3_E_ORDEM_RC2_3_1.md`
**Situação: hotfix candidato, NÃO homologado. Produção, cliente, dados reais, publicação, piloto real e integração produtiva ao Business Hub continuam NO-GO.** Mesmo com 100% dos testes automatizados, H10 (Windows 11) e H11 (DP/gerente reais) não foram executados — a liberação não é possível.

- **"Branch de correção":** pasta `rc2_3_1/` no branch `claude/sharp-heisenberg-e0ua18`. Nada foi publicado; o link de teste online antigo não foi atualizado.
- **Congelamentos:** RC 2.3 copiada para `homologacao/baseline_rc2.3/` (SHA-256 `d10e207cc2609df42563e95538100187f62a28f0a52f505a182640f6297abc5b`, igual ao do parecer). v2.0, v2.1 (raiz), RC 2.1, RC 2.2 e `rc2_3/` não foram alteradas.
- **App:** `rc2_3_1/dist/NTW_Escala_CLT_RC2_3_1.html` — HTML único, offline, sem CDN, sem fetch, sem telemetria (E2E: nenhuma requisição externa). SHA-256 em `dist/SHA256SUMS`.
- **Escopo:** só os itens Y01–Y09 e o runner X. Sem redesign, sem framework, sem dependência online. Nenhuma chave oficial gerada; **nenhuma chave privada** no HTML, no ZIP ou nos testes.
- **Dados:** somente fictícios. Nenhum nome real em log de teste.

## 1. Resultado dos testes (automatizados)

| Suíte | Resultado |
|---|---|
| T — regressão RC 2.0 (unidade) | 23/23 |
| U — UX/CCT/2027 (unidade) | 10/10 |
| V — RC 2.2 (unidade) | 33/33 |
| X — RC 2.3 (unidade, sem chave privada) | 19/19 |
| H — hotfix RC 2.3.1 (unidade, inclui Apêndice A) | 9/9 |
| E2E T (navegador) | 13/13 |
| E2E U (navegador) | 14/14 |
| E2E V (navegador) | 9/9 |
| E2E X (navegador, recarga real) | 8/8 |
| E2E H (perfil real, cota, PDFs reais) | 3/3 |
| **Total automatizado** | **141/141** |

Tabela esperado × obtido: `docs/RESULTADOS_TUV.md`. Ambiente: Node (VM) e Chromium headless (Playwright) no Linux, `file://`, rede bloqueada.

**Pendentes (não executados, não declarados como PASS):** H10 — Edge e Chrome no Windows 11; H11 — uso por DP e gerente reais.

## 2. Apêndice A do parecer: antes × depois

O script do Apêndice A foi copiado sem alteração para `tests/apendice_cto_y.js`. Para o "depois", `tests/apendice_cto_y_isolado.js` executa as mesmas linhas, cada uma isolada (uma recusa correta não interrompe as demais provas). As saídas brutas estão em `evidencias/Y_antes_RC2_3.log` e `evidencias/Y_depois_RC2_3_1.log`; a conversão em asserções é o caso **H09-Y**.

| Prova | RC 2.3 (antes — falha) | RC 2.3.1 (depois — PASS) |
|---|---|---|
| Y01 base reaberta em VM nova | confirmada vira rascunho (`depois:false`, ref vazia) | `depois:true`, ref `base_real` |
| Y02 renovação | anterior `substituido`, fevereiro `nao_informada`, limite 0 | anterior `validado`, fevereiro `vigente`, limite 6; julho `vigente` |
| Y03 aditivo em revisão | `apto`, sem pendência, revisão aceita | `pendente`, **P07**, revisão recusada |
| Y04 pacote de teste no modo simulação | importado, validado, `apto`, revisado | **recusado** ("só pode ser importado na empresa de demonstração"); a prova não encontra instrumento para continuar |
| Fixture adulterada | recusada | recusada |
| Y05 8h24 só da portaria aplicada ao escritório | jornada 8.4, `apto` | jornada 8, **P07**, revisão recusada |
| Y06 validar CCT com cota esgotada | retorno vazio, `validado` | retorno com o motivo, continua `em_revisao` |
| Y07 restaurar backup com cota esgotada | `true`, memória com "Pessoa Outra" | `false`, memória intacta ("Pessoa Teste") |
| Y08 51 instrumentos | grava (`true`) e não reabre | gravação **recusada** antes; nada inimportável fica gravado |

## 3. Itens da ordem → correção → evidência

| Item | Correção (arquivo) | Testes |
|---|---|---|
| **Y01** | `validarBaseHist(k, b, equipe)` pura, contra a equipe do estado candidato; pessoa deve pertencer ao período (admissão ≤ fim do mês da base). Confirmação grava a forma **canônica** (`sanitizarBasesHist`) e tira o hash dela, dentro de `transacao`. (`48_base_hist.js`, `70_persistencia_ui.js`) | H01, H01-E2E (perfil persistente fechado/reaberto; empresa A→B→A pela interface), H09-Y |
| **Y06** | `transacao(fn)`: serializa antes, aplica, grava; se `fn` recusar ou a gravação falhar, volta exatamente ao estado anterior e devolve o motivo. `salvar()` com ponto de retorno `ULTIMO_SALVO`, aviso único e rollback. Todos os caminhos de escrita revistos (lista no CHANGELOG). Ações sobre instrumentos trabalham numa cópia. (`70`, `56`, `57`, `47`, `45`, `30`, `40`, `27`, `48`, `80`) | H06 (14 caminhos com cota esgotada: falha devolvida, memória e armazenamento intactos, reabrir = anterior), H06-E2E, H09-Y |
| **Y07** | `aplicarBackup`: confirmação com origem (empresa, versão), destino e quantidades; restauração transacional. Dado ilegível: `SOMENTE_LEITURA` mesmo quando a cópia de recuperação falha; `salvar` recusa gravar por cima; restaurar exige baixar a cópia ou já ter cópia preservada. | H06 (ilegível sem espaço para cópia; com espaço; recuperação; sem download nem cópia → recusa) |
| **Y08** | `LIM` único (gravação/leitura/importação/exportação) e `conferirReabrivel` antes de gravar; limite de instrumentos checado na criação e na importação; revisões: 300 por competência **contando rascunhos** em `novaRevisao` (descarta o rascunho mais antigo antes de recusar). Indicador de espaço usado e aviso ≥ 70%. | H07 (49/50/51 instrumentos; 299/300/301 revisões), H07b (capacidade medida) |
| **Y02** | Renovação não mexe na anterior; substituição retroativa só com confirmação + motivo, a partir do início da nova (`substituidoDesde`, `retroativo`); `fimEfetivo`; impressão digital só com instrumentos que alcançam a competência. (`26_instrumentos.js`, `56_regras_ui.js`, `45_status_ui.js`) | H02, H09-Y |
| **Y03** | Candidato `em_revisao` sobre principal vigente → **P07**; status `nao_aplicavel` com validador, motivo, data e escopo; rascunho futuro não bloqueia meses anteriores. | H03, H09-Y |
| **Y04** | Pacote de TESTE só com `ST.demo`; `proveniencia` {keyId, teste, pacoteId, versao, digest SHA-256 do payload, verificadoEm, schema} gravada e preservada (sanitizador, nova versão, backup); legado sem proveniência = teste; fora da demo: excluído, não valida, P07, revisão bloqueada. (`27_pacote_cct.js`, `26`, `56`, `70`) | H04, X13b, X13-E2E (recusa também no modo simulação), H09-Y |
| **Y05** | MVP: confirmação de 8h24 sem instrumento só vale para a empresa inteira; registro com setores → não aplicado + P07. `pendenciasGerais` usa o efetivo da competência dentro de `comColetivo` (antes recalculava sobre a configuração já efetiva e escondia o bloqueio). Demais registros já conferiam o setor da pessoa. | H05, H09-Y |
| **Y09** | PDFs reais dos documentos (caminho de impressão do app, `@page` do documento) conferidos por texto; PDF de tela da RC 2.3 removido. Assistente compacto + "Dia a dia"; rótulo "Informar/confirmar histórico anterior"; Auditoria do XLSX restrita; orientação de backup; estados das versões no mês selecionado. | H08 (7 PDFs: 150 pessoas, 31 dias, nomes longos, noturno, feriado, PB, A4/A3; páginas do PDF = do documento; sem interface; mural sem matrícula/sexo), X-ONB |
| **Runner X** | Sem chave privada: fixtures de `dados_demo/` + par ECDSA efêmero gerado na memória e injetado só na VM; X14b confere que o HTML só tem a chave pública de teste, que nenhum arquivo de teste contém chave privada e que a chave efêmera não vaza para o `dist`. | X (19/19) |

### Defeitos encontrados durante o hotfix (corrigidos)
- **Hash da base não canônico:** com matrícula gravada como número, a confirmação não sobrevivia à releitura (o tipo mudava). A trava nova de gravação recusou a operação — e o E2E H01 expôs o caso. Corrigido com a forma canônica.
- **Limite de revisões incoerente:** a gravação contava só revisões confirmadas e a leitura contava todas; 300 confirmadas + rascunhos gravavam e não reabriam.
- **Falso sucesso na importação de planilha e em "restaurar parâmetros":** a mensagem de sucesso aparecia mesmo com falha de gravação.
- **Rodapé de impressão:** o número da página quebrava linha no relatório do DP.

## 4. Mudanças na semântica de testes antigos (transparência)

Nenhum teste foi afrouxado para aceitar defeito.
- **X13 / X13b:** as ações sobre instrumentos passaram a trabalhar numa cópia transacional; os testes agora releem o instrumento pelo id depois da ação, em vez de manter a referência antiga. As asserções são as mesmas.
- **X13b / X14 / X14b:** assinatura com chave efêmera em memória (antes: arquivo de chave privada). X14b ficou mais rigoroso (também confere ausência de arquivo de chave privada e de vazamento da chave efêmera).
- **X13-E2E:** usa os pacotes já assinados de `dados_demo/` e passou a exigir recusa também no modo simulação (Y04).
- **X-ONB (E2E):** rótulos do assistente compacto ("Informar empresa e cidade", "Passo 6: Gerar a escala") em vez de "Continuar: …" (Y09); passou a exigir que o rótulo antigo "Histórico anterior confirmado" não apareça.
- **X16 (E2E):** deixou de gerar o PDF da tela; os PDFs reais estão no H08.

## 5. Capacidade medida (Y08 / H07b)

| Pessoas | Competências | Revisadas | Caracteres guardados | Cabe em ~5 Mi caracteres? | Tempo (gerar + revisar 12 meses) | Reabre |
|---|---|---|---|---|---|---|
| 30 | 12 | 12 | 1.335.139 | sim | 1.4 s | sim |
| 100 | 12 | 12 | 4.387.655 | sim | 5.3 s | sim |
| 150 | 12 | 12 | 6.569.910 | **não** | 7.2 s | sim |

Medição de unidade (Node, Linux), cenário viável com setores de 6+ pessoas. O limite real do navegador no Windows 11 não foi medido (H10). Numa rodada anterior com cenário **inviável** (muitos conflitos registrados), 150 × 12 ocupou 20,9 milhões de caracteres e levou 553 s: escalas com conflitos pesam muito mais. Por isso o app mostra o espaço usado (Parâmetros → Backup) e avisa a partir de 70%; acima do limite, nada é gravado e a alteração é desfeita.

## 6. Decisões para o CTO / DP

Detalhadas em `docs/PARECER_LIMITACOES_RC2_3_1.md`, seção 3: rascunhos contando no limite de 300; pacote sem proveniência tratado como teste; cópia obrigatória do dado ilegível antes de restaurar; Auditoria vazia na exportação por setor; 8h24 só para a empresa inteira (MVP). Seguem valendo as decisões abertas das RCs anteriores.

## 7. Pacote

`homologacao/NTW_Escala_CLT_RC2_3_1_homologacao.zip` (+ `.sha256`), com `rc2_3_1/` completo (src, build, dist, hashes, suítes T/U/V/X/H e E2E, provas antes/depois, parecer de limitações, guias do gerente e do DP atualizados, PDFs reais de impressão), **sem** chave privada e sem dados reais. `SHA256SUMS_PACOTE.txt` lista o hash de cada arquivo. Conferido: o pacote extraído numa pasta limpa refaz o build com o **mesmo SHA-256** do HTML (`5ea47bd7…98debf`) e roda as suítes de unidade T/U/V/X/H (94/94) sem nenhuma chave privada — a assinatura de teste usa chave efêmera. Os E2E exigem Playwright/Chromium (rodaram a partir do repositório, mesmos arquivos). Evidência Windows: **PENDENTE**.
