# Changelog — NTW Escala CLT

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
