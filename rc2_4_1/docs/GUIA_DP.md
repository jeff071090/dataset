# Guia do DP — revisão, enquadramento e regras (RC 2.3)

> Candidata a homologação. **Não usar com cliente nem com dados reais antes da autorização do CTO.**
> O app é offline. Nada nele é atualizado sozinho: normas, CCT/ACT e feriados entram por cadastro manual do DP.
> A base normativa embarcada foi revisada em **30/12/2026** (ela aparece no topo do app e em cada relatório do DP).

## 1. Enquadramento coletivo (aba Regras/CCT)

1. Informe o CNAE e a atividade efetiva, a UF e o município. O CNAE ajuda a pesquisar o enquadramento, mas **não decide** qual CCT vale.
2. Consulte o **Sistema Mediador (MTE)** e o sindicato. Para cada instrumento, cadastre: tipo (CCT/ACT/aditivo), registro, categoria, território, vigência, sindicatos, fonte, cláusulas e data da consulta. Marque **somente os parâmetros aprovados**:
   - regime compensatório de repousos (art. 7º, § 2º);
   - jornada diária máxima (por exemplo, 8h24);
   - prazo de divulgação da escala;
   - autorização para trabalho aos domingos e aos feriados.
   - intervalo intrajornada reduzido a 30 min (art. 611-A, III).
3. Todo cadastro ou alteração entra como **em revisão**. Para **validar**, é preciso informar o nome do responsável, a vigência completa e a **evidência mínima**: categoria, território, fonte e cláusulas. Aditivo só valida vinculado ao seu instrumento principal.
4. Se não houver instrumento aplicável, clique em **"DP confirmou: não há instrumento coletivo aplicável"** e informe o nome.
5. **Enquadramento único (limite desta versão):** o app aplica **um** instrumento principal (CCT ou ACT) à empresa inteira, mais os aditivos vinculados a ele. Dois principais validados na mesma competência = conflito, nenhuma exceção. Empresa com mais de uma categoria ou estabelecimento precisa de análise do DP fora do app.
6. **Registros do DP** (mesmo painel), sempre com nome e base:
   - **8h24 na 1ª etapa sem instrumento** (16/12/2026–15/12/2027, FAQ MTE item 15) — **RC 2.3.1: só para a EMPRESA INTEIRA** (setores em branco). Registro limitado a setores não é aplicado a ninguém e gera **P07** (esta versão não transporta a permissão entre setores). Só depois de conferir que não há CCT/ACT com outra distribuição, que o contrato prevê 44h/42h e que a categoria e as condições permitem. Contrato com carga semanal menor (ex.: 40h) **nunca** é elevado; a partir de 16/12/2027 vale 8h.
   - **Instituição da 12x36** (acordo individual escrito, CCT ou ACT — art. 59-A). Sem o registro, quem está na 12x36 fica com **P09**.
   - **Comércio em feriado sem cláusula de CCT** (exceção específica conferida pelo DP). Sem isso, comércio escalado em feriado é **pendência R14** e bloqueia. Pagar em dobro não autoriza abrir.

Todo registro do DP (8h24, 12x36, comércio em feriado, **prazo de compensação**) agora exige **início e fim de vigência**, **setores alcançados** (em branco = empresa toda), **condições** e base. Só vale se cobrir o mês inteiro da competência e o setor da pessoa. Não existe mais "registro eterno".

O nome digitado é um registro, não uma assinatura nem autenticação.

### 1.1 Cadastro manual de CCT/ACT (RC 2.3)

- **Abrangência:** para validar um CCT/ACT o DP confirma que o instrumento abrange **todos os trabalhadores e estabelecimentos** cadastrados. Sem essa confirmação, ele só serve para simulação.
- **Cláusulas:** cada parâmetro mostra se **rege** (o app aplica) ou é **informativo**. Cláusula **não suportada** (banco de horas, turno ininterrupto, escala diferente de 5x2/6x1/12x36 etc.) fica marcada e **impede a validação**: o instrumento só fica para simulação.
- **Versões (RC 2.3.1):** um instrumento validado **não é editado**. Use **Nova versão / vigência**; ela entra em revisão e mostra o **impacto**. Ao validar:
  - **Renovação** (a nova começa depois do fim da anterior): a anterior **continua valendo na própria vigência** e encerra no seu fim. Fevereiro continua com a regra antiga; julho usa a nova. Aditivos da anterior seguem válidos no período dela.
  - **Substituição retroativa** (a nova começa dentro da vigência da anterior): o app pede **confirmação explícita** e **motivo**, e a anterior só deixa de valer **a partir do início da nova**. Os meses anteriores continuam com ela.
  - Lacuna entre versões (mês sem instrumento) → **P07**.
  - A tela mostra o estado de cada versão **no mês selecionado**: em revisão, vigente no mês, encerrada, substituída (retroativo desde…), não aplicável.
  - A impressão digital da escala só considera os instrumentos que **alcançam aquele mês**: registrar uma versão futura não deixa desatualizadas as escalas de meses que ela não alcança.
- **Candidato em revisão (RC 2.3.1):** aditivo ou nova CCT **em revisão** que alcança a competência, mesmo com um principal válido, gera **P07** e impede revisão/divulgação. O DP **valida** o candidato ou o declara **Não aplicável (DP)** — com justificativa obrigatória, nome, data e escopo registrados. Rascunho que só alcança meses futuros não bloqueia os meses anteriores.
- **Retirar** marca o instrumento como retirado, sem apagar.
- **Aditivo:** pode **revogar** permissões do principal (nunca herdadas depois de revogadas). Aditivo que cobre só parte do mês deixa a competência **parcial** (P07) até o DP confirmar a competência com a **regra mais restritiva** entre as versões (botão no painel).
- **"Sem instrumento" antigo:** se houver qualquer instrumento ativo (novo, parcial ou em revisão) na competência, o registro antigo de "não há CCT" **não vale** e o app pede nova confirmação.
- **Jornada diária máxima** do instrumento limita de fato a jornada do dia; horário acima disso, ou acima da carga do contrato, gera **P10** e bloqueia.
- **Domingo:** o instrumento pode **autorizar**, **vedar** (P07 se houver domingo trabalhado) ou não dizer nada.
- **Prazo de compensação de feriado:** sem prazo comprovado (cláusula do instrumento ou registro do DP), feriado trabalhado com folga compensatória fica como **P04 — sem prazo comprovado**. Com prazo, cada obrigação é guardada (pessoa, feriado de origem, FC de destino, prazo, situação) e passa de um mês para o outro; uma FC não serve para dois feriados nem substitui DSR.

### 1.2 Pacote de convenção coletiva assinado (RC 2.3 — somente teste)

- **Regras/CCT → Importar pacote de convenção coletiva**: arquivo `.json` assinado digitalmente (ECDSA P-256 / SHA-256). O app confere a assinatura **no próprio navegador, sem internet**, usando a WebCrypto. Não executa código nem abre endereços.
- Antes de importar, mostra a **prévia**: antes × depois dos parâmetros, cláusulas que regem / informativas / não suportadas e competências afetadas.
- São recusados: arquivo adulterado, chave desconhecida, esquema diferente, parâmetro ou campo desconhecido, versão já importada ou anterior, categoria/território diferente da versão anterior, conflito com instrumento manual de mesmo registro e aditivo sem o pacote principal.
- O pacote entra **em revisão**; o DP valida pelo nome como no cadastro manual. Nada é apagado.
- **Nesta versão só existe uma chave de TESTE** ("NTW-TESTE-2026"). A importação produtiva fica **desabilitada** até a NTW gerar e autorizar uma chave oficial (a chave privada nunca vai no app). **RC 2.3.1: com a chave de teste, SÓ na empresa de demonstração** — o modo simulação de uma empresa comum não é mais exceção.
- **Proveniência:** o instrumento importado guarda chave, "teste", pacote, versão, *digest* SHA-256 do conteúdo assinado, data da verificação e esquema. Edição, nova versão e backup não removem esses dados. Se um instrumento de teste aparecer numa empresa comum (por backup ou dado antigo da RC 2.3 sem proveniência), ele **não vale**, **não pode ser validado** e gera **P07** até ser retirado ou declarado não aplicável.
- O catálogo legal nacional (lei, decreto) é separado dos dados de CCT: o pacote não altera regra legal. **Não há atualização automática.** Distribuição pelo Business Hub é só uma possibilidade futura.

| Situação na competência | Efeito no motor |
|---|---|
| Não informada / em revisão | Só a lei. Pendência **P07**. Em revisão, só simulação. |
| Validada e vigente no mês inteiro | Aplica os parâmetros aprovados (regime § 2º, 8h24, prazo de divulgação). |
| Parcial (cobre só parte do mês) | Nenhuma exceção coletiva no mês. |
| Vencida | Nenhuma exceção expirada. Pendência **P07**. |
| Conflito (2 principais validados, de qualquer categoria) | Nenhuma exceção. O DP decide. |
| Instrumento validado sem evidência mínima | Nenhuma exceção ("CCT sem evidência"). |
| Aditivo sem vínculo com o principal aplicado | Não aplicado. Pendência **P07**. |
| Vencendo | Alerta **A01** a 60, 30, 15 e 7 dias do fim. |

Os parâmetros coletivos só valem para a competência inteiramente coberta. Um aditivo vale só dentro da própria vigência e não apaga o histórico do instrumento principal. Exemplo da fixture: o 3º aditivo da CCT do comércio de Tangará da Serra e região (MT000067/2025) cobre só 16 a 31/12/2026 e **não** se aplica a janeiro/2027 (teste U05).

## 2. Calendário

- Os nacionais vêm da Lei 662/1949 e das leis específicas. Desmarcar um nacional exige justificativa registrada.
- **Pontos facultativos** (Portaria MGI 10.334/2026: Carnaval, Quarta de Cinzas, Corpus Christi) valem para a Administração Federal e **nunca** entram sozinhos para a empresa privada. Viram feriado só com fundamento (lei local ou CCT).
- **Sexta-feira Santa** (Lei 9.093/1995, feriado religioso local): fica pendente (**P06**) até o DP confirmar para o município.
- Feriado local acrescentado exige tipo, fonte e situação. Feriado "a confirmar" gera **P06**.
- Fechamento da empresa: o dia vira FER para todos, inclusive para a 12x36.

## 3. Revisão da escala

- Cada geração cria uma **revisão em rascunho**. "Marcar como revisada" exige o nome do responsável e só funciona sem violação, sem pendência (inclusive as gerais P06, P07, P08 e P09), fora do modo simulação, com a escala atualizada e com o navegador conseguindo guardar. A decisão é tomada por uma reauditoria independente; a barra mostra **todos** os motivos.
- **Conflito operacional** (folgas simultâneas, setor abaixo do mínimo, almoço descoberto) não é violação legal, mas também bloqueia até o DP ou gestor registrar o **aceite formal** (nome e motivo). O aceite vale só para aquela lista de conflitos: se ela mudar, é preciso aceitar de novo. Pendência de informação sempre prevalece sobre conflito.
- **Feriado compensado** só conta com uma folga compensatória (FC) vinculada e exclusiva. FC trocada por DSR, removida ou ainda não agendada (inclusive feriado do mês anterior) gera **P04** e bloqueia.
- **Interjornada na virada do mês:** o app usa os horários guardados no mês anterior revisado (11h + 24h por repouso; 36h na 12x36, regra R16). Os horários fazem parte do histórico com hash: depois de recarregar ou importar backup, o hash é conferido; se não bater, a revisão fica **HASH DIVERGENTE** e não serve de base. Mês anterior sem horários guardados → **P01**.
- **Primeira competência no app (base histórica real):** para quem já trabalhava antes, registre na aba **Equipe → Base histórica real** os últimos 7 dias do mês anterior (código e horário), dias seguidos trabalhados, domingos seguidos e folgas compensatórias em aberto, com **tipo de base, fonte, responsável e data da conferência**. O app confere a coerência (ex.: dias seguidos compatíveis com os dias trabalhados informados) e recusa base incompleta. Base de backup volta para rascunho. Quem foi admitido no dia 1º não precisa de base.
- **Contrato × horário:** horário real acima da carga do contrato (ex.: contrato de 36h com dia de 8h) gera **P10** até o DP corrigir. **12x36** com plantão diferente de 12h (8h, 13h) gera **P11** e fica em rascunho.
- **Intervalo:** 30 min sem base coletiva validada é violação (R10). Pausa fora da jornada, entrada igual à saída ou intervalo maior que a jornada também. O app não inventa horas quando o horário é inválido.
- Uma escala revisada é imutável. A revisada anterior do mesmo mês fica como **substituída** e pode ser reaberta (só leitura). Para alterar, use **Copiar como rascunho**.
- Registre a **data de divulgação**. O prazo vem do instrumento validado.
- O mês revisado é a base **confirmada** do mês seguinte (dias seguidos, domingos, horários e semana da virada), guardada como cópia imutável com hash. Se o mês anterior não tiver revisão feita neste app (só projeção, legado ou backup importado), aparece **P08**; rascunho mais novo que a revisada gera **A03**.
- Revisões vindas de backup ficam marcadas como **IMPORTADA — NÃO RECONFIRMADA** em tela, impressão e planilha: **não podem ser divulgadas** até o DP clicar em **Reconfirmar revisão (DP)** (só se a escala não estiver desatualizada e não tiver pendências). Divulgação também é recusada para revisão desatualizada, substituída, simulação, com pendência ou com hash divergente. Se o navegador não conseguir guardar, nada é registrado.
- **Retenção:** revisões revisadas e substituídas **nunca** são apagadas nem truncadas (gravação, leitura e importação seguem o mesmo limite: 300 revisões confirmadas por competência). Passou do limite, a operação é **recusada antes** de perder qualquer dado. Rascunhos antigos podem ser descartados para caber no armazenamento.

## 3.1 Backup e migração

- O backup (.json) contém **dados pessoais**. Guarde protegido; não envie por canal aberto.
- A importação valida tudo antes: arquivo malformado ou que excederia limites é recusado inteiro, sem alterar nada. Dado gravado ilegível no navegador é copiado para uma chave de **recuperação** e nunca sobrescrito.
- Depois de importar: revisões chegam **importadas** (reconfirmar), bases históricas voltam para **rascunho** (reconfirmar), instrumentos validados sem nome do validador voltam para **em revisão**.

## 4. Catálogo de regras

Cada achado traz um ID e a base legal:
- **R01 a R16:** regras legais (R16 = 36h entre plantões da 12x36);
- **P01 a P11:** pendências de informação (P09 = instituição da 12x36 não registrada; P10 = horário acima do contrato ou do limite coletivo; P11 = 12x36 fora de 12h);
- **O01:** regra operacional da empresa;
- **A01:** alerta de vencimento de instrumento; **A03:** rascunho mais novo que a revisão usada como referência.

A lista completa, com vigência e fonte, está em `docs/MAPA_NORMATIVO.md` e na aba **Como usar** do app.

**Leituras que precisam da validação do DP/CTO:**
- revezamento das mulheres lido como nunca 2 domingos seguidos trabalhados;
- regra do comércio aplicada a todos os sexos, e setor sem atividade tratado como comércio;
- mínimo mensal de ⌈2×dias÷7⌉ no regime por CCT;
- descanso de 11h mais 24h;
- 8h24 sem instrumento só com registro nominal do DP (FAQ MTE item 15) e nunca acima do contrato;
- comércio em feriado exige cláusula de CCT validada ou exceção registrada (Lei 10.101/2000, art. 6º-A);
- semana de transição (14 a 20/12/2026) com 2 repousos.

## 5. Antes de liberar um cliente (U19)

Antes de liberar, compare com o DP casos reais (com dados minimizados e autorização; pseudonimizar não torna anônimo) de escritório, varejo, supermercado, restaurante e fazenda. Perfis especiais (turnos ininterruptos, regimes rurais de permanência, categorias diferenciadas, art. 8º) ficam pendentes até haver enquadramento comprovado.

## 6. Planilha e impressão

- A planilha sai com o **estado da revisão** na primeira linha das abas e no nome do arquivo; os parâmetros vêm do **retrato da geração**, não da configuração atual.
- **Pseudonimizada (uso restrito):** cada pessoa recebe um código pelo seu ID estável (homônimos ficam com códigos diferentes; acima de 999 a numeração continua: Colaborador 1000, 1001…). Nomes, sobrenomes soltos, matrículas e o nome da empresa viram códigos em todas as abas; motivos de edição (texto livre) são omitidos; o pacote não leva metadados de autor. Ainda é dado pessoal (LGPD, art. 13, § 4º): não divulgue.
- A planilha pode sair de um setor só (seletor **Escopo**).
- Relatório restrito do DP continua com achados, IDs de regra, ajustes manuais e instrumento coletivo.

## Gravação, backup e limites (RC 2.3.1)

- **Toda alteração é transacional:** se o navegador não conseguir gravar (espaço esgotado, armazenamento bloqueado), a alteração é **desfeita**, o app avisa uma vez e **nada aparece como feito** (validação de CCT, revisão, divulgação, base histórica, setores, ajustes, geração, importação, restauração de backup).
- **Dado guardado ilegível** fica **protegido (somente leitura)**: nada é gravado por cima até a recuperação explícita (restaurar um backup). O app tenta guardar uma cópia; se não houver espaço para a cópia, o original continua intacto. Ao restaurar, ele baixa uma cópia do ilegível antes — sem download nem cópia preservada, a restauração é recusada.
- **Restaurar backup** mostra empresa e versão de origem, empresa de destino e quantidades, e pede confirmação. Bases históricas e revisões de backup voltam para reconfirmação.
- **Limites iguais na gravação e na leitura:** 50 instrumentos coletivos, 300 revisões por competência (**rascunhos contam**), 360 meses de histórico, 24 bases, 500 setores, 200 competências parciais. O app recusa **antes** de passar do limite; nada é gravado de um jeito que não reabra.
- **Capacidade medida, não prometida:** ver `evidencias/H07_capacidade.json`. O limite prático é o do navegador (~5 milhões de caracteres por endereço): 30 pessoas × 12 meses ≈ 1,3 milhão de caracteres; 100 × 12 ≈ 4,4 milhões (perto do limite); 150 × 12 ≈ 6,6 milhões (não cabe). Escalas inviáveis, com muitos conflitos registrados, ocupam bem mais (150 × 12 chegou a 20,9 milhões). A capacidade no Windows 11 precisa ser confirmada (H10). **RC 2.4.1 (F04):** sem arquivamento nesta versão; limite formal do piloto = 1 empresa real por navegador, até 40 pessoas e 12 competências revisadas (~34%, `evidencias/resultados_g09.json`). Remover mês guardado não remove revisões. Backup com soma de verificação e botão **Verificar backup**.
- **Identidade na importação (RC 2.4.1, F01–F03):** o id interno identifica o vínculo; a matrícula é auxiliar e nunca funde vínculos ambíguos. Bloqueios e conflitos descritos no `GUIA_RAPIDO_GERENTE.md`. Matrícula reaproveitada após desligamento gera vínculo novo: a revisão e a continuidade do vínculo antigo não passam para a pessoa nova (a continuidade é ligada pelo id).
- **Planilha:** a aba **Auditoria** é de uso restrito do DP (há regras por sexo e apontamentos individuais); na exportação por setor ela não leva conteúdo.

## RC 2.4 — mudanças para o DP

- **Comércio em feriado (R14):** só CCT validada com cláusula de feriados **e** lei municipal informada no instrumento. ACT não basta. Ver `docs/GUIA_CCT.md`.
- **Folgas simultâneas (O01):** a 5x2 fixa passa a contar. Parâmetro "máximo de folgas no mesmo setor": 0 = sem limite.
- **Ações finais** (validar instrumento, não aplicável, retirar, aceite, revisão, confirmação de histórico, enquadramento) são recusadas em modo só memória, somente leitura ou quando outra aba alterou a empresa — nada fica "validado" sem estar gravado.
- **Revisões:** numeração nunca reciclada (sem teto de 999); cada revisão guarda a impressão do retrato; backup com retrato diferente do histórico é recusado.
- **Datas e horas** são validadas de forma estrita (sem 25:00, sem mês 13, sem dia 00) no cadastro, na base histórica e na importação.
- **Caderno de verificação:** `docs/CADERNO_VERIFICACAO_DP.md` — 23 casos fictícios com esperado, obtido e campo para a sua observação e aceite. É o item pendente G10.
- **Capacidade medida:** ver `RELATORIO_EXECUCAO_RC2_4.md` §7 (20/40/100/150 pessoas e duas empresas).
