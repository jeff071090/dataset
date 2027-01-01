# Changelog — NTW Escala CLT

## RC 2.4.1 (01/01/2027) — intervenção final do parecer RC 2.4, candidata, NÃO homologada

Parecer: `NTW_ESCALA_CLT_PARECER_CTO_RC2_4_E_HOMOLOGACAO_CONTROLADA.md`. Base: RC 2.4 congelada em `homologacao/baseline_rc2.4/` (139069fb…5b6e); `rc2_4/` intacta. Sem funcionalidade nova, sem mudança de regra legal nem de identidade visual.

- **F01–F03 (P0) identidade na importação** (`80_importacao.js`): prévia classifica cada linha em nova / atualização / conflito / bloqueio / ignorada, com antes → depois. Bloqueio: homônimos sem matrícula no lote, matrícula repetida no lote, matrícula ou nome duplicados no cadastro. Conflito com decisão por linha: vincular matrícula a cadastro sem matrícula, nome alterado, admissão diferente, matrícula de vínculo encerrado (só vínculo novo). Nada é aplicado com bloqueio ou conflito sem decisão (sem importação parcial). Valor inválido nunca limpa; campo crítico em branco só limpa com confirmação. Fluxo único para arquivo e colar lista, com oferta de backup antes e relatório da última importação. `duplicatasEquipe` mostra cadastro ambíguo (manual, edição, backup antigo) na aba Equipe e na prévia da restauração.
- **F04 (P1) capacidade — opção conservadora**: sem arquivamento. Limite formal do piloto (1 empresa real, 40 pessoas, 12 competências). Uso do espaço soma todas as empresas do navegador; avisos a partir de 50% e 70%. Textos que mandavam "arquivar e remover meses" foram corrigidos; remover mês avisa que as revisões ficam. Backup com contagem e soma de verificação; botão **Verificar backup**; restauração recusa backup com soma divergente.
- **G08**: toast com `pointer-events:none` (não bloqueia clique).
- Texto de validação de CCT não afirma mais papel exclusivo do DP: nome digitado é trilha declarativa.
- Guias com o nome de arquivo atual; G06 autocontido (HTML congelados com hash conferido em `baselines/`).
- Testes novos: F (9, aceitação; 2/9 na RC 2.4), E2E F (9), G06 (6, inclui RC 2.4 e rollback para a RC 2.4), verificação da reprodução do CTO. W04 ficou mais rígido (nome alterado exige decisão; matrícula repetida bloqueia tudo).

### Rollback
Salvar backup na RC 2.4.1 → abrir `baselines/baseline_rc2.4/NTW_Escala_CLT_RC2_4.html` → Restaurar backup (testado em G06-rollback-RC2.4; também RC 2.3.1).

## RC 2.4 (31/12/2026) — sprint consolidada, candidata, NÃO homologada

Ordem: `NTW_ESCALA_CLT_SPRINT_CONSOLIDADA_HOMOLOGACAO_RC2_4.md`. Base: RC 2.3.2 (`homologacao/baseline_rc2.3.2/`, 61434b2b…d068), que só acrescentou empresa em branco sobre a RC 2.3.1 aprovada (5ea47bd7…98debf, intacta).

- **Z01** pacote de TESTE retirado/não aplicável não gera mais P07.
- **Z02** ações finais recusadas sem gravação garantida (modo memória, somente leitura, sessão obsoleta).
- **Z03** concorrência otimista entre abas; aviso "alterada em outra aba".
- **W01/W02** Worker recebe o estado serializado completo (inclui `basesHist` e `demo`).
- **W03/W09** validação estrita de horas e datas em todos os caminhos.
- **W04** importação reconcilia por matrícula/nome único; prévia novos/atualizados/conflitos; mescla por coluna presente.
- **W05** `hashSnap` e coerência retrato × histórico; revisão duplicada é fatal no backup.
- **W06** auditoria de descanso simultâneo inclui 5x2 fixa; `limiteFolgaSetor` único (0 = sem limite).
- **W07** `revSeq` persistido por competência, sem teto de 999.
- **W08** carga semanal importada (1–44).
- **W10** identidade de operação; resultado de geração obsoleto descartado.
- **W11** demo não divulga; marca DEMONSTRAÇÃO; backup demo × normal recusado.
- **W12** comércio em feriado só com CCT + lei municipal.
- **G08** cabeçalho quebra linha em 1366×768 a 150% (estourava 81 px).
- Cadastro da primeira empresa reaproveita a empresa em branco do primeiro uso (não sobra "(empresa sem nome)").
- Testes novos: W/Z (15), E2E W (7), G06 migração/rollback (4), G07 arquivos (25), G08 capturas (2), G09 capacidade (4), caderno DP (23). `rodar_todos.sh` roda tudo.

### Rollback
Salvar backup na RC 2.4 → abrir `homologacao/baseline_rc2.3.1/NTW_Escala_CLT_RC2_3_1.html` → Restaurar backup. Testado em `tests/migracao_g06.js` (G06-rollback). Campos novos (`revSeq`, `hashSnap`, lei municipal) são ignorados pela versão antiga.

## RC 2.3.2 (31/12/2026) — ajustes pedidos após a aprovação da RC 2.3.1

Base: RC 2.3.1 congelada em `homologacao/baseline_rc2.3.1/` (SHA-256 5ea47bd7…98debf); `rc2_3_1/` intacta. Sem mudança no motor, nas regras ou na auditoria.

- **App em branco:** o primeiro uso cria uma empresa SEM nome (antes "Empresa 1") e a Visão geral pede o cadastro. Saíram os botões "Carregar exemplo" e "Exemplo de fazenda", que jogavam funcionários fictícios na empresa real.
- **Planilha modelo em branco:** abas Equipe e Setores sem nenhum valor (antes 300 linhas com Manhã/auto/Integral/não e 40 com "todos"/"não"); caixinhas de opção mantidas; exemplos em abas "EXEMPLO … (não importa)", ignoradas na importação.
- **Cadastro da empresa:** formulário com nome (obrigatório, sem repetir), CNPJ (dígitos verificadores), cidade/UF, responsável e contato; botões **Nova** e **Dados**. Gravação transacional.
- **Salvar:** botão no topo e indicador "salvo às hh:mm".
- **Excluir empresa:** confirmação, oferta de backup antes, nome digitado; o índice é gravado antes de apagar (falha → nada apagado); apaga também as cópias de recuperação; excluída a última, o app volta em branco.
- **Empresa exemplo:** "Usar demonstração" virou **Ver empresa exemplo** (empresa separada, fictícia, pode ser excluída).
- Testes: nova suíte **E2E Z** (10 verificações, perfil persistente). E2E antigos passaram a cadastrar a empresa pelo formulário e a injetar a equipe fictícia pelo mesmo `addFuncionario` dos botões removidos (mesmas asserções).

## RC 2.3.1 (31/12/2026) — hotfix candidato, NÃO homologado

Ordem: `NTW_ESCALA_CLT_PARECER_CTO_RC2_3_E_ORDEM_RC2_3_1.md`. Base: RC 2.3 congelada em `homologacao/baseline_rc2.3/` (SHA-256 d10e207c…bc5b); v2.0, RC 2.1, RC 2.2 e `rc2_3/` intactas. Sem redesign e sem escopo novo.

### Prioridade 1 — integridade transacional e leitura
- **Y01** `validarBaseHist(k, b, equipe)` é pura: confere contra a equipe do estado CANDIDATO (não a global) e se a pessoa pertencia ao período (admissão até o fim do mês da base). Hash da base tirado da forma **canônica** (a mesma da releitura) — a confirmação sobrevive a reabrir em outra sessão/VM e à troca de empresa. Backup continua exigindo reconfirmação.
- **Y06/Y07** Gravação **transacional** (`transacao`, `salvar` com ponto de retorno `ULTIMO_SALVO`): falha de gravação desfaz a alteração, avisa uma vez e devolve o motivo — nunca sucesso falso. Aplicado a todos os caminhos de escrita: instrumentos (validar, nova versão, retirar, remover, não aplicável), registros do DP, setores, geração, ajuste manual, aceite, cópia como rascunho, revisão, divulgação, reconfirmação, base histórica, importação de planilha e de pacote, começar do zero, restauração de backup.
- **Y07** Restaurar backup: prévia com empresa/versão de origem, destino e quantidades; gravação atômica com rollback. Dado guardado ilegível fica **somente leitura** até a recuperação explícita, mesmo sem cópia de recuperação; antes de substituí-lo o app baixa uma cópia (sem download nem cópia preservada, recusa).
- **Y08** Limites iguais na gravação, leitura, importação e exportação (instrumentos 50, revisões 300 por competência **contando rascunhos**, meses 360, bases 24, parciais 200, setores 500); o app recusa **antes** de gravar algo que não reabriria (`conferirReabrivel`). Capacidade medida (`evidencias/H07_capacidade.json`) e indicador de espaço usado; nada de prometer 3.000 pessoas.

### Prioridade 2 — regras efetivas de CCT/DP
- **Y02** Renovação não apaga o passado: a versão anterior continua valendo na própria vigência; substituição retroativa só com confirmação e motivo do DP, a partir do início da nova (`substituidoDesde`); lacuna → P07. Impressão digital por competência (só instrumentos que alcançam o mês).
- **Y03** Candidato em revisão sobre principal válido → **P07** e revisão/divulgação bloqueadas; ação **Não aplicável (DP)** com justificativa, data e escopo; rascunho futuro não bloqueia meses anteriores.
- **Y04** Pacote de TESTE só na **empresa de demonstração** (modo simulação deixou de ser exceção). Proveniência estrutural (chave, teste, pacote, versão, digest SHA-256, verificação, esquema) preservada em edição, nova versão e backup. Fora da demo: não vale, não valida, P07 — inclusive dado antigo sem proveniência (tratado como teste/legado).
- **Y05** (opção MVP) 8h24 sem instrumento só com registro do DP para a **empresa inteira**; registro setorial não é aplicado e gera P07. Os demais registros já conferiam o setor da pessoa.

### Prioridade 3 — UX e evidência
- **Y09** PDFs **reais** dos documentos no E2E (H08; o PDF da RC 2.3 era a tela do app e foi removido). Assistente compacto (passo atual + progresso; lista sob demanda); rótulo **Informar/confirmar histórico anterior**; cartão **Dia a dia** depois da preparação; aba Auditoria do XLSX restrita ao DP (vazia na exportação por setor); orientação de backup; estados das versões de CCT no mês selecionado.
- Rodapé de impressão sem quebra no número da página.

### Testes
- Runner X **sem chave privada**: fixtures assinados de `dados_demo/` + par ECDSA **efêmero** gerado na memória e injetado só na VM; `tests/chaves_teste/` removido.
- Matriz **H** (unidade) e **E2E H** (perfil persistente, troca A↔B, cota no navegador, 7 PDFs reais); Apêndice A do parecer convertido em asserções (`evidencias/Y_antes_RC2_3.log` × `Y_depois_RC2_3_1.log`).

## RC 2.3 (31/12/2026) — candidata, NÃO homologada

Ordem: `NTW_ESCALA_CLT_PARECER_CTO_RC2_2_E_ORDEM_RC2_3.md`. Base: RC 2.2 congelada em `homologacao/baseline_rc2.2/` (SHA-256 01b0dc94…3a1e); v2.0, RC 2.1 e `rc2_2/` intactas.

### N01–N09 (prioridade absoluta)
- **N01** Histórico com `turnos` validados (`normalizarHist`): esquema conferido, hash calculado **depois** da normalização e verificado ao carregar/importar (`HASH DIVERGENTE`); turno incoerente é descartado com erro, nunca inventado; dado gravado ilegível vai para chave de recuperação. Impressão digital canônica (`jsonCanonico`, setores pela mesma normalização da gravação) — o mesmo estado dá o mesmo hash antes e depois de recarregar.
- **N02** Jornada diária máxima do instrumento limita a jornada do dia; horário acima → **P10**. Domingo tri-estado (autorizado/vedado/não informado; vedado + domingo trabalhado → P07). Catálogo `PARAMS_CCT` com efeito real (aplicado × informativo); cláusula não suportada bloqueia a validação.
- **N03** Aditivo que cobre parte do mês → competência **parcial** até o DP confirmar com a regra mais restritiva (`maisRestritivo`); permissão revogada por aditivo nunca é herdada; versões antigas preservadas.
- **N04** "Sem CCT" antigo não mascara instrumento novo/parcial/em revisão (exige reconfirmação). Registros do DP com vigência (ini/fim), setores, condições e base (`registroDPValido`); nada de registro eterno.
- **N05** Base histórica real da primeira competência (aba Equipe): 7 dias, sequência de dias e domingos, FC em aberto, tipo/fonte/responsável/data; coerência conferida; base de backup volta a rascunho. Admissão no dia 1º não exige histórico (correção de `veioAntes`).
- **N06** Retenção: revisada/substituída nunca truncada; mesmo limite (300 por competência) na gravação, leitura e importação; recusa antes de perder dado.
- **N07** Divulgação recusada para importada não reconfirmada, desatualizada, substituída, simulação, com pendência ou hash divergente; gravação atômica com rollback; marca IMPORTADA em tela, impressão e planilha; botão **Reconfirmar revisão (DP)**.
- **N08** Contrato menor que o horário real (ex.: 36h com dia de 8h) → **P10**; 12x36 com plantão ≠ 12h → **P11**, fica em rascunho.
- **N09** Prazo de compensação de feriado só com prova (cláusula ou registro do DP com vigência); obrigações persistidas (pessoa, origem, destino, prazo, situação, tratamento) e levadas ao mês seguinte; FC não reutilizada.

### N10 — CCT manual e pacote assinado
- Confirmação positiva de abrangência (todos os trabalhadores/estabelecimentos) para validar; senão só simulação. Nova versão sem editar a validada, com **impacto** (competências e escalas afetadas); validar a nova substitui a anterior; **retirar** sem apagar.
- **Importar pacote de convenção coletiva** (offline): JSON estritamente tipado, assinatura ECDSA P-256/SHA-256 verificada pela WebCrypto (`crypto.subtle`) com chave pública de **TESTE** embutida; prévia antes × depois; recusa adulterado, chave desconhecida, esquema/campo/parâmetro desconhecido, duplicado, versão inferior, categoria/território diferente, conflito com manual e aditivo órfão; cria **em revisão**; importação produtiva desabilitada sem chave oficial; nenhuma chave privada no HTML ou no ZIP.

### N11, UX e impressão
- **N11** Pseudônimo pelo ID estável (homônimos distintos), numeração sem corte acima de 999; código nunca confundido com matrícula. `INTEGRACAO_FUTURA.md` não diz mais "anonimizada".
- Escala individual: palavras longas quebram dentro da célula; horário noturno com **(+1 dia)**; seleção de pessoa por ID.
- Assistente de primeiro uso (8 passos com estado real); aviso de dados pessoais no backup; versão do rodapé automática; cartões mais compactos.

### Testes
- Nova matriz **X** (19 casos de unidade + 8 E2E com recarga real em `file://` por perfil persistente). T/U/V mantidos; **U05 endurecido** pela N03 (dez parcial agora é P07 até confirmação do DP); fixtures receberam a evidência nova exigida (abrangência, vigência dos registros), sem relaxar asserções.
- Defeitos achados pelos testes novos e corrigidos: revisão confirmada aparecia desatualizada depois de reabrir o arquivo (normalização de setores); validação de instrumento verificava evidência antes da confirmação de escopo; confirmação de base exigia responsável antes de recebê-lo; `ST.basesHist` ausente em contexto novo; códigos "Colaborador 1001" trocados por "(mat.)" quando colidiam com matrícula.

## RC 2.2 (31/12/2026) — candidata, NÃO homologada

Ordem: `NTW_ESCALA_CLT_PARECER_CTO_RC2_1_E_ORDEM_RC2_2.md`. Base: RC 2.1 congelada em `homologacao/baseline_rc2.1/` (SHA-256 181739cf…3024); v2.0 intacta.

### Bloqueadores P0
- **B01** Elegibilidade de revisão por predicado independente (`motivosBloqueio`, reauditoria de cópia): todos os motivos listados; pendência prevalece sobre conflito; conflito operacional exige aceite formal (responsável, motivo, chave da lista de conflitos).
- **B02** 12x36: regra **R16** (36h reais entre plantões, violação), inclusive na virada do mês; **P09** sem registro de instituição da 12x36.
- **B03** Interjornada na virada com horários absolutos guardados no mês anterior revisado (`turnos`); sem horários → P01.
- **B04** Feriado compensado: cada FER_COMP com FOLGA_COMP exclusiva (`parearCompensacoes`), obrigação aberta passa ao mês seguinte (**P04**); FC órfã vira alerta. **R14** comércio em feriado vira pendência bloqueante sem cláusula de CCT validada ou exceção registrada pelo DP.
- **B05** Enquadramento coletivo único: um principal + aditivos vinculados; dois principais = conflito; aditivo órfão/sem evidência não aplicado; validação exige categoria, território, fonte e cláusulas; fixture só na empresa de demonstração.
- **B06** Intervalo: 30 min sem base coletiva = violação; pausa fora da jornada, entrada = saída e intervalo ≥ jornada inválidos; horas não são inventadas a partir da jornada da escala quando o horário é inválido.
- **B07** Setor cadastrado sem ninguém fica visível; com mínimo, bloqueia.
- **B08** Histórico confirmado × projeção: revisão revisada guarda cópia imutável + hash; P08 quando a continuidade usa projeção/legado/importada; A03 quando há rascunho mais novo.
- **B09** XLSX pseudonimizado de verdade: nomes, sobrenomes soltos, matrículas e empresa substituídos em todas as abas; textos livres omitidos; sem docProps; nome de arquivo neutro; rótulo "PSEUDONIMIZADA — USO RESTRITO".
- **B10** Marca de estado única (`marcaVersao`/`marcaPrincipal`/`rotuloDivulgacao`) em tela, impressão, XLSX e nome do arquivo: RASCUNHO, SIMULAÇÃO, DESATUALIZADA, SUBSTITUÍDA; REVISADA × DIVULGADA. Parâmetros da planilha vêm do retrato da geração (`cfgEfetiva`). Derivados reconciliados após edição.
- **B11** Mural: códigos H01, H02… (sem colisão com DSR), plantão com código de horário, FT sobre o código de horário, ★ no feriado, dia da semana legível, faixa de setor repetida "(continuação)", paginação equilibrada, data de divulgação no cabeçalho, impressão de uma pessoa, intervalo real na semanal, XLSX por setor.

### Outros
- 8h24 (FAQ MTE item 15): só com instrumento ou registro nominal do DP; nova carga semanal contratual (nunca elevada); nunca após 15/12/2027.
- Interface: competência na barra do topo, selo de estado da revisão, busca na equipe, "Começar do zero" só em Parâmetros, alternativas práticas quando o setor não fecha, "não vigente para <mês>" no instrumento vencido.
- Backup/segurança: revisão importada não é prova (P08); recusa de backup adulterado ("equipe" que não é lista quebrava a validação) e de listas acima do limite, sem corte silencioso; falha ao guardar impede "revisada" e restaura o histórico do mês; política de retenção visível.
- Testes: V01–V20 (33 casos de unidade) + E2E V (9 verificações); T e U mantidos.
