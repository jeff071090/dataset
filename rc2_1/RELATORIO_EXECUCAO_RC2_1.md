# NTW — Escala CLT | Relatório de execução da Ordem de Serviço RC 2.1

- **Data:** 30/12/2026 (corte normativo do catálogo: 30/12/2026)
- **Situação:** candidata a homologação. Pela ordem do parecer, **não é autorização de produção**: não houve publicação, deploy, uso com cliente nem dados reais.
- **Base congelada (v2.0):** `homologacao/baseline_v2.0/Escala_CLT_NTW_v2.0.html`. O SHA-256 `149863cbaa5fdb530a8bc84d3dbb335f8292ee7cc51ee3e566a6d722be3782f2` confere com o parecer. O arquivo não foi alterado.
- **Entrega:** `rc2_1/dist/NTW_Escala_CLT_RC2_1.html` (SHA-256 `181739cfa9fa559ed849d2fe4ec6636d0f6fa82c7a9829fd4cac74d2270a3024`, também em `dist/SHA256SUMS`), já com a ordem complementar. O build é reproduzível: duas execuções de `python3 build.py` geram o mesmo hash.

## 0. Ordem complementar do CTO — UX, CCT/ACT, impressão e adequação 2027

Esta seção cobre a segunda ordem (`NTW_ESCALA_CLT_ORDEM_COMPLEMENTAR_RC2_1_UX_CCT_MURAIS_2027.md`). Ela complementa, e não substitui, as correções P0 e os testes T01–T22 descritos a partir da seção 1.

**Situação:** o que está abaixo é o que a **RC 2.1 candidata** implementa e o que os testes automatizados obtiveram. **Nada foi homologado.**
- Não há autorização de produção, publicação, uso com cliente nem dados reais.
- Edge e Chrome no **Windows 11 seguem pendentes** (U15).
- A comparação com casos reais do DP também está pendente (U19).

### 0.1 Achados UX → correção na RC 2.1

| ID | Achado | O que a RC 2.1 faz | Teste |
|---|---|---|---|
| UX-01 | Lista de equipe pesada | Equipe mantida; setores saíram para uma aba própria; filtros na escala; visão operacional sem colunas técnicas | U01, U03 |
| UX-02 | Sem filtros nem modos | Filtros por nome, setor, turno, situação e período (semana); visão operacional ou DP; empresa no seletor do topo | U03 |
| UX-03 (bloq.) | Impressão da tela crua | Central de impressão com 6 modelos em páginas `.pg` medidas em mm, com cabeçalho próprio, legenda, paginação "i/N", fonte ≥ 10pt, A4 retrato, A4 paisagem e A3, cor ou P&B. O botão "Imprimir" da escala agora leva à central | U10, U11 |
| UX-04 (bloq.) | Admitido em 23/01 com 24 descansos | Fonte única `resumoLinha()` usada pela grade, ficha, relatório e DP. FORA não conta como descanso. Horas recalculadas após edição | U04, U12 |
| UX-05 | Público misturado | Mural, semanal, individual e diária **sem** sexo, matrícula, salário, motivo de ausência, achados e status da auditoria. O relatório do DP é marcado RESTRITO | U11 |
| UX-06 | Horas reais da 12x36 e virada | Legenda do mural traz o plantão e o turno noturno (22:00–07:00); horas pelo horário cadastrado | U11b |
| UX-07 (bloq.) | Textos com promessas | Textos vêm do catálogo (`regra('R04')` …). Sem "nunca coincidem" nem "conforme"; "proposta de planejamento, não é ponto" | U18 |
| UX-08 | Sem histórico imutável | Revisões por competência: rascunho → revisada (com responsável) → substituída. Reabrir em só leitura, "Copiar como rascunho", data de divulgação | U17, U02 |
| UX-09 (bloq.) | Escala velha parecendo final | Impressão digital inclui equipe, setores, parâmetros, CCT, enquadramento, calendário, fechamentos e local. Escala desatualizada bloqueia "Marcar como revisada". Rascunho sai com marca d'água e .xlsx "RASCUNHO" | U09, U08 |
| UX-10 | Contraste e teclado | Âmbar com texto escuro (#14284B); F e "—" escurecidos; foco visível; setas na grade, Enter abre e Esc fecha devolvendo o foco; painéis com `role=dialog`; toast `aria-live` | U14 |
| UX-11 | Sem painel de ação; demo misturada | Visão geral com cartões de ação (pessoas ativas, quem trabalha hoje, cobertura, pendências, divulgação, CCT, próximas datas). "Usar demonstração" cria uma empresa separada com dados fictícios | U01, U11c |
| UX-12 | Sem cadastro de CCT/ACT | Aba Regras/CCT: tipo, registro, categoria, território, vigência, sindicatos, fonte, cláusulas, consulta, parâmetros aprovados; validação nominal; estados e alertas de vencimento a 60/30/15/7 dias | U05, U06, U20 |
| UX-13 | Setor só existia com gente | Setor independente com ID estável (chave), inclusive sem pessoas; criar e remover setor vazio | U01 |
| UX-14 | Tagline | "Planeje folgas, organize horários e revise pendências." e título "Planejador de Escalas e Folgas" | — |

**Também entregue:**
- calendário tipado (nacional, religioso local, ponto facultativo, local, CCT e fechamento), com UF e município, justificativa obrigatória para desmarcar um feriado nacional e pendência P06;
- lembrete informativo do eSocial (15/01/2027);
- geração num **Web Worker** criado a partir do próprio HTML (blob: funciona em `file://`, sem rede), com barra de progresso e **Cancelar**, que mantém a escala anterior;
- visão diária por setor (clique no número do dia) e lista do dia no celular.

**Correção de motor encontrada no teste U16:** antes de 16/12/2026, a 5x2 com rodízio podia sair com 6 dias de 8h (48h acima de 44h). O auditor já apontava R07, então não havia falso verde. Agora o solver exige repousos suficientes para não passar do limite semanal com a jornada da pessoa (`repousosNecessarios`). A rotulagem DSR/F continua seguindo só o mínimo legal. T12 continua apontando o parcial de 36h, que é um caso contratual que o auditor deve flagrar.

### 0.2 Testes U — esperado × obtido

| ID | Esperado | Obtido (resumo) | Resultado |
|---|---|---|---|
| U01 | Primeiro uso sem manual: empresa → setor → 3 pessoas → proposta | 8 cliques; cartão "Primeiro acesso"; 3 linhas geradas | PASS (automatizado; teste com gerente real pendente) |
| U02 | Mês seguinte reaproveita cadastro e histórico; revisão obrigatória | jan e fev em rascunho; fev usa o histórico de jan | PASS |
| U03 | Filtros e escopo | Portaria 8/8; semana com 7 colunas; busca 1; operacional sem "Sexo", DP com "Sexo"; dia por setor com mínimo | PASS |
| U04 | Admitido em 23/01: grade, ficha, XLSX e relatório concordam | 22 FORA; descansos ≤ 4; DP = ficha = `resumoLinha` | PASS |
| U05 | Fixture MT000067/2025 e aditivo só em dez/26; jan/27 pendente | dez vigente (aditivo parcial não habilita); jan vencida, sem exceção, P07 | PASS |
| U06 | Dois instrumentos, conflito, prazo e vencimento | conflito; vence em 11 dias (faixa de 15); divulgar até 19/02/2027 | PASS |
| U07 | Calendário 2027 | 01/01 ativo; 08, 09 e 10/02 e 27/05 só como ponto facultativo; 26/03 pendente → confirmado | PASS |
| U08 | Troca manual não finaliza escala ilegal | edição registrada; "Marcar como revisada" recusado ("há violação") | PASS |
| U09 | Edição após gerar → desatualizada; final bloqueado | setor e CCT marcam desatualizada; desfazer volta | PASS |
| U10 | A4/A3, 31 dias, nomes e setores longos, várias páginas | 9 PDFs: páginas do PDF = páginas montadas; 0 estouro; 0 nome cortado; cabeçalho e legenda em todas; fonte mínima 13,33 px (10pt) | PASS |
| U11 | Murais sem dados de DP; horários 12x36 e noturno | sens=false em todos os modelos de mural; DP com achados; RASCUNHO em todas | PASS |
| U12 | DP e XLSX conciliados com o snapshot | 306 descansos na grade = 306 no relatório DP; revisão identificada; `…_RASCUNHO_NTW.xlsx` | PASS |
| U13 | 1366×768, 1920×1080, 360×800, 390, zoom 125% e 200% | sem rolagem horizontal global e com "Gerar" acessível nos 6 | PASS (zoom emulado por viewport) |
| U14 | Teclado, foco, diálogo, contraste AA | setas, Enter e Esc devolvem o foco; menor contraste medido 5,03 | PASS (amostra de seletores; sem leitor de tela real) |
| U15 | Edge/Chrome no Windows 11 | **não executado** | **PENDENTE** |
| U16 | 5/20/80/150 sem congelar, com cancelamento | dez/2026: 81, 110, 316 e 669 ms; UI respondeu em ≤ 15 ms; progresso visível; Cancelar manteve a escala anterior; 0 violação | PASS (Linux) |
| U17 | Histórico e versão correta | revisada → substituída; reabre igual e só leitura; histórico na aba Relatórios | PASS |
| U18 | Catálogo com corte datado, sem falsa garantia | `NORMAS_CORTE` = 2026-12-30; nenhum texto de atualização automática | PASS |
| U19 | Cruzamento com DP em casos reais | **não executado** (exige DP e dados reais autorizados) | **PENDENTE** |
| U20 | CCT vencida, desconhecida, em revisão ou parcial: nenhuma exceção | só "validada e vigente no mês inteiro" aplica regime e 8h24 | PASS |

**Totais:**
- `node tests/run_tests.js`: **23/23**;
- `node tests/run_tests_ux.js`: **10/10**;
- `node tests/e2e.js`: **13/13**;
- `node tests/e2e_ux.js`: **14/14**.

Todos rodaram em Chromium headless sob Linux, com rede desligada, **0 requisições externas e 0 erros de script**.

### 0.3 Evidências e documentos

- `evidencias/pdf/`: os 6 modelos (mural da empresa em A4 retrato, A4 retrato P&B, A4 paisagem e A3 paisagem; mural por setor; semanal; individual; diária; DP).
- `evidencias/ux_*.png`: escala, dia por setor, central de impressão, visão geral da demo, Regras/CCT e os 6 viewports.
- `evidencias/antes_depois/`: v2.0 × RC 2.1, desktop e celular.
- `evidencias/e2e_ux_resultados.json`, `resultados_unidade_ux.json`, `u16_tempos.json`.
- Documentos:
  - `docs/GUIA_RAPIDO_GERENTE.md` (1 página);
  - `docs/GUIA_DP.md`;
  - `docs/MAPA_NORMATIVO.md` (gerado do catálogo);
  - `docs/INTEGRACAO_FUTURA.md` (proposta; nada implementado).

### 0.4 Limitações desta rodada

1. **Pendentes:** U15 (Windows 11) e U19 (DP com casos reais). A usabilidade (U01) foi medida só com roteiro automatizado; falta um gerente real.
2. **Visão:** a edição da equipe continua em tabela. Não há formulário lateral por pessoa, nem filtro por turno ou setor na lista de cadastro (só na escala).
3. **Impressão:** a paginação é calculada em mm e conferida pelo PDF do Chromium. Em outros navegadores, a pessoa deve imprimir em 100% e com o mesmo papel. O "salvar como PDF" no Windows faz parte da U15.
4. **Exportação por setor:** existe na impressão (mural por setor e filtro de setor). O .xlsx continua com a empresa inteira.
5. **Fechamento da empresa:** vira FER também para a 12x36.
6. **T07b** (virada com feriado em equipe mínima) continua como conflito operacional apontado.

## 1. O que foi feito, por frente da ordem

### S01 — Congelamento e motor independente
- A v2.0 foi extraída do histórico git e congelada com checksum.
- A fonte foi dividida em módulos (`src/js/*.js`, carregados em ordem) e `build.py` monta o HTML único autocontido.
- O motor e o auditor rodam no Node sem navegador (`tests/harness.js`), e é isso que permite testar.
- O catálogo normativo é versionado e offline (`src/js/05_normas.js`) e contém:
  - as constantes legais congeladas (`Object.freeze`);
  - as regras R01–R15 (normas), P01–P05 (pendências de informação) e O01–O03 (regras internas da empresa);
  - as fontes primárias, as vigências e a severidade de cada regra.
- As constantes legais só mudam no **modo simulação**. Nesse modo, toda escala sai marcada como SIMULAÇÃO e nunca recebe o status "apto".

### S02 — Motor e auditor
- **Ordem de prioridade do solver:** legal > cobertura > máximo interno de folgas simultâneas > preferências. Os pesos são lexicográficos: legal 10⁶, cobertura 10⁴, preferência 10³, interno 10².
- **Etapas do solver:**
  1. Planejamento dos domingos por prazo (EDF, "prazo mais cedo primeiro"), feito por setor e por perfil dominical.
  2. Busca local: troca repouso↔trabalho dentro da mesma semana, troca entre duas pessoas, desloca a folga compensatória dentro da janela de compensação e converte repouso que sobra na semana.
  3. Fallback legal (`garantirLegal`): quando não há solução, abre repouso extra em vez de violar a lei.
- **Janela contínua entre meses:** o histórico é ligado por ID estável e confere a semana seg–dom que cruza a virada, os dias seguidos e os domingos seguidos. Sem o mês anterior da pessoa, aparece a pendência **P01**.
- **Rodízio dominical por perfil:**
  - mulher: nunca 2 domingos seguidos trabalhados (R04);
  - comércio, todos os sexos: no máximo 2 seguidos (R05);
  - demais atividades: preferencialmente 1 domingo de folga a cada 4, como alerta (R06);
  - sexo não informado: pendência **P02**, com a regra mais protetiva aplicada enquanto isso.
- **Repousos:** 1 por semana até 15/12/2026 e 2 a partir de 16/12/2026. É a fase do domingo que decide a semana de transição (leitura protetiva).
- **CCT (regime compensatório):** pelo menos 1 repouso a cada 6 dias e mínimo mensal de ⌈2×dias÷7⌉.
- **Outras regras conferidas:**
  - interjornada de 11h, mais 24h por repouso semanal;
  - até 2h extras por dia;
  - limite semanal de 44, 42 ou 40h, e 30h no tempo parcial, calculado com as horas **reais** do horário cadastrado;
  - intervalos de refeição;
  - dias de fechamento do setor;
  - feriados;
  - ausências (código novo `AUS`);
  - dias fora do contrato.
- **12x36 (Decreto 13.173/2026):** a alternância é mantida e o auditor aponta o excedente sobre a média mensal (limite semanal × dias ÷ 7). Suprimir plantões virou opção da empresa.
- **Pré-checagens de capacidade por setor:** vagas semanais de folga e vagas dominicais por perfil. O caso inviável aparece **explicitamente** (status "Inviável com as regras atuais"), nunca escondido.
- **Auditor independente** (`36_auditor.js`):
  - recalcula tudo a partir dos códigos finais, inclusive das edições manuais;
  - dá a cada linha um destes status: *apto para revisão do DP*, *pendente de informação*, *conflito operacional*, *violação* ou *inviável*;
  - **nunca** usa o status "conforme".
- **Edição manual:**
  - só em rascunho e com motivo obrigatório;
  - fica registrada com data, pessoa, dia, de→para e motivo;
  - é reauditada na hora;
  - fica bloqueada se a escala estiver desatualizada.
- **Escala desatualizada:** uma impressão digital (equipe, setores, parâmetros, feriados e histórico do mês anterior) detecta qualquer mudança depois da geração. A tela e a exportação mostram DESATUALIZADA.

### S03 — Interface
- **Seletor de empresa** no topo, com os botões Nova e Renomear.
- **Faixa de status** nas abas Escala e Auditoria, com:
  - contagem por severidade;
  - pré-checagens dos setores;
  - almoço sem cobertura (varredura no tempo, de 5 em 5 minutos);
  - registro das edições;
  - marcas RASCUNHO, SIMULAÇÃO e DESATUALIZADA.
- **Painel do dia:** ganhou o ajuste manual em rascunho.
- **Sexo:** a opção "— informar —" fica destacada. O sexo nunca é presumido como M na importação, no cadastro ou no backup.
- **Parâmetros legais** travados, com a chave de modo simulação.
- **Aba Como usar:** o catálogo normativo é gerado direto do catálogo, com fontes e leituras adotadas. O texto sobre a "liminar" e o teto de 180h saiu.
- **Exportação .xlsx:**
  - status, marcas e catálogo na aba de parâmetros;
  - registro de edições na aba de auditoria;
  - **versão anonimizada**;
  - nome do arquivo com RASCUNHO quando a escala não está apta.
- **Cobertura:** "precisa contratar" virou "capacidade teórica". A simulação usa o perfil mais protetivo, não "homens fictícios".
- **Mantidos:** CSV/XLSX, ficha individual imprimível, relatório para o cliente, backup JSON e planilha modelo, que ganhou as colunas Matrícula e Ausências.

### S04 — Segurança e offline
- **Rede:** não há fetch, XMLHttpRequest, WebSocket, sendBeacon nem CDN. Uma busca no HTML final deu 0 ocorrências, e o E2E contou **0 requisições externas** com a rede desligada.
- **Armazenamento separado por empresa:**
  - um índice `ntw_escala_clt_rc2::empresas` e uma chave por empresa;
  - a chave antiga `prisma_escala_clt_v1` é migrada uma única vez e **mantida intacta**.
- **`validarEstado`:**
  - copia só os campos conhecidos;
  - valida tipos e intervalos, horários, datas, códigos de dia e o tamanho de cada mês;
  - ignora `__proto__`, `constructor` e `prototype`;
  - limita o tamanho dos textos;
  - não deixa as constantes legais mais brandas fora da simulação.
- **Backup e importação atômicos:** tudo é validado **antes** de mudar o estado, e uma falha não altera nada.
- **XLSX:** limites de 10 MB por arquivo, 300 arquivos internos e 40 MB descompactados (proteção contra "zip bomb"), além de checagem de limites do ZIP.
- **Importação:**
  - prévia com avisos por linha;
  - confirmação antes de substituir;
  - limite de 3000 linhas;
  - preserva o ID quando matrícula e nome coincidem.
- **Escape:** os valores numéricos e de texto dos parâmetros também passaram a ser escapados na tela.
- **Um defeito encontrado nos testes** (já existia na v2.1): o CSS `display:flex` anulava o atributo `hidden`, e o aviso de "armazenamento bloqueado" aparecia sempre. Corrigido com a regra global `[hidden]{display:none!important}`.

## 2. Achados do parecer → correção → teste

| Achado | Correção | Teste |
|---|---|---|
| P0-01: domingos seguidos (mulher e comércio) | Planejamento dominical EDF por perfil, janela contínua com o mês anterior, auditor R04, R05 e R06 | T02, T03, T04, CAL |
| P0-02: máximo de 1 de folga e mínimo de 1 com conflito escondido | Custo de setor no solver; O01/O02 no auditor com dias; status "conflito"; pré-checagem de capacidade | T05, T07, T07b, T08 |
| P0-03: 6x1 em setor seg–sáb trabalhando domingo e Natal | Conversão da 6x1, dia fechado vira repouso, feriado em setor que fecha não é trabalhado, R12 | T09 |
| P0-04: 07–17 calculado como 8h | Horas reais pelo horário; R07 semanal e R08 diário | T11, T12 |
| P0-05: CCT com 8 DSR passava | R02 com ⌈2×dias÷7⌉ e 1 repouso a cada 6 dias | T14 |
| P0-06: admissão no meio do mês e sexo virando M | Mínimo proporcional com arredondamento para cima; FORA; perfil ''; P02 pendente; `normSexo` devolve '' | T17, T19 |
| P0-07: histórico ligado por nome | IDs estáveis; histórico por ID; migração só para nome único; homônimos ficam pendentes | T16, T21u |
| P0-08: 12x36 com horário e horas errados | Horário de plantão próprio (07–19), horas de 12h, R11 pela média mensal | T13 |
| P0-09: backup e configuração sem validação | `validarEstado`, aplicação atômica, limites, escape | T19, T19e |
| Parâmetros legais editáveis | Constantes travadas e modo simulação marcado | T20g |
| Escala decidida pelo cargo | Sugestão vira pendência P03 até a escala ser confirmada | T22u (status), auditoria |
| Divisores como teto | Textos e regras corrigidos: limite semanal; divisor só como referência | Revisão de texto |
| Mudanças depois de gerar | Impressão digital e status DESATUALIZADA | T22u, T22b |
| Importação | IDs, prévia, mensagens por linha, limites | T19, T20e |
| Dados pessoais | Exportação anonimizada; testes só com nomes fictícios | T20d |

## 3. Resultado dos testes

- **Motor e auditor** (`node tests/run_tests.js`): **23 de 23 casos passaram**. São T01–T19, mais T07b, T21u, T22u e CAL.
  - A checagem é feita por um **verificador independente**, que recalcula as regras a partir dos códigos finais sem usar o auditor do app.
  - O caso CAL cobre outubro/2026 a dezembro/2028 com 40 pessoas e 8 setores: fevereiro bissexto de 2028, viradas de ano, turnos noturnos e 12x36. Resultado: zero falha legal.
  - Resultado detalhado: `evidencias/resultado_testes_T01_T19.json`.
- **Navegador** (`node tests/e2e.js`): **13 de 13 verificações passaram** no Chromium headless (Playwright) em **Linux**, com a rede desligada e toda requisição não-`file://` abortada e contada. Cobrem:
  - T20: abrir, gerar, imprimir, exportar .xlsx normal e anonimizado, importar planilha preenchida, backup, zerar, restaurar, recarregar e travas legais;
  - T21: multiempresa;
  - T22: rascunho e desatualização;
  - T19e: backup malicioso no navegador.
  - Resultado: `evidencias/resultado_e2e.json`.

## 4. Limitações e o que não foi feito

1. **Navegador:** não foi testado em **Edge nem Chrome no Windows 11**, como a ordem pede. Só houve Chromium headless em Linux. O teste E2E no Windows continua **pendente** e precisa ser feito pela equipe.
2. **T07b, limitação conhecida do motor:** o motor planeja um mês por vez. Quando a semana que cruza a virada termina num mês que começa com feriado (por exemplo, dez/2026→jan/2027 e abr→mai/2027), uma equipe muito apertada (3 pessoas, mínimo 1, máximo 1) pode ficar com **um dia** com 2 pessoas de folga. Esse dia é **apontado** como conflito operacional (O01), o status fica "conflito" e não há falha legal. Nos meses sem esse padrão a escala fecha "apta" (T07). Resolver de vez exige planejar dois meses juntos.
3. **Itens da S03:** na rodada complementar (seção 0) entraram:
   - visão diária por setor;
   - filtros;
   - UF e município;
   - justificativa obrigatória para desmarcar um feriado nacional;
   - Sexta-feira Santa como feriado local a confirmar;
   - mural e impressão por setor;
   - roteiro de primeiro acesso na Visão geral.

   Ainda **não** há um assistente passo a passo bloqueante nem exportação .xlsx por setor.
4. **Compensação de feriado em mês posterior** (prazo da CCT): continua dentro do mês. O que fica sem folga aparece como pagamento em dobro ou pendência P04. Não há controle de "débito" entre meses.
5. **Sobrescrever um mês já gerado:** agora cada geração cria uma nova revisão e a anterior fica no histórico (seção 0). Se a escala aberta já estiver revisada, o app pede confirmação. O histórico usado para emendar o mês seguinte é o da última escala gerada ou revisada.
6. **Remuneração (art. 8º):** o campo continua opcional e só serve para a exceção. Não entra na exportação.
7. **Fonte não confirmada:** a certidão de julgamento do STF (ADIs) respondeu 403. A opção de 8h24 sem CCT fica com ressalva em Parâmetros e na ajuda.

## 5. Divergências normativas para decisão do CTO e do DP

São leituras adotadas. Nenhuma trava a entrega, mas todas precisam de validação:
1. **Mulheres (R04):** "revezamento quinzenal" (art. 386 da CLT; Portaria 2.041, art. 5º, §3º) foi lido como "nunca 2 domingos seguidos trabalhados", tratado como violação.
2. **Comércio (R05):** a regra de 1 domingo a cada 3 semanas vale para todos os sexos. **Setor sem atividade definida é tratado como comércio**, por ser a leitura mais protetiva.
3. **Mínimo mensal da CCT:** foi adotado ⌈2×dias÷7⌉ = 9 em 31 dias. Uma leitura alternativa ("9 a cada 28 dias") não foi adotada.
4. **35h/59h:** aparece no FAQ do MTE só como exemplo. O auditor confere 11h mais 24h por repouso.
5. **8h24:** a EC fala em instrumento coletivo para ampliar a jornada diária. A opção fica disponível com essa ressalva até a certidão do STF ser confirmada.
6. **Semana de transição (14–20/12/2026):** a fase do domingo decide, então são exigidos 2 repousos (leitura protetiva). A Portaria 2.041 não traz regra específica para essa semana.

## 6. Fontes primárias (verificadas em 30/12/2026, exceto onde indicado)
- EC 141/2026 — planalto.gov.br (arts. 6º a 8º, art. 7º, XIII e XV da CF)
- Decreto 13.173/2026 — arts. 3º e 5º
- Portaria MTE 2.041/2026, compilada em 11/12/2026 — arts. 4º, 5º e 12
- Portarias MTE 2.141/2026 e 2.184/2026 (consolidadas em 14/12/2026) — regimes especiais e art. 6º-A
- FAQ do MTE sobre o fim da 6x1 — itens 6, 7, 9, 12 e 17
- Portaria MTE 1.316/2026 — comércio em feriados
- eSocial — prazo de 15/01/2027 para as novas jornadas
- STF, julgamento de mérito das ADIs: **certidão não acessada (HTTP 403)**

## 7. Como reproduzir
```
cd rc2_1
python3 build.py                 # gera dist/NTW_Escala_CLT_RC2_1.html e dist/SHA256SUMS
node tests/run_tests.js          # T01–T19 + extras (Node 18+)
node tests/run_tests_ux.js       # U02, U04–U09, U17, U18, U20
node tests/e2e.js                # T20–T22 (precisa do Playwright com Chromium)
node tests/e2e_ux.js             # U01, U03, U04, U10–U14, U16, U17 + PDFs dos 6 modelos
node tests/capturas_antes_depois.js
node tests/gerar_mapa_normativo.js
```
Todos os nomes usados nos testes e nas evidências são fictícios.
