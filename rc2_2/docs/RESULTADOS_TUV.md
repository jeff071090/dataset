# Resultados T/U/V — esperado × obtido (RC 2.2)

> Gerado por `python3 tests/gerar_tabela_resultados.py` a partir dos logs JSON em `evidencias/`. Ambiente: Node (VM) e Chromium headless (Playwright) em Linux, rede desligada. **Windows 11 Edge/Chrome não foi testado (U15/V18 PENDENTES).**

## T — regressão do parecer RC 2.0 (unidade, Node) — 23/23

| ID | Caso | Esperado | Obtido | Resultado |
|---|---|---|---|---|
| T01 | Datas de vigência da EC 141 e semana de transição | 2026-12-16 2027-12-16 0 1 1 2 1 2 | 2026-12-16 2027-12-16 0 1 1 2 1 2 | PASS |
| T02 | Mulher no comércio: nunca 2 domingos seguidos trabalhados (dez/26–fev/27, inclusive bordas) | 0 falhas independentes, 0 violações | 0 falha(s)  / violações:  | PASS |
| T03 | Homem no comércio: 1 domingo de repouso a cada 3 semanas (jan–fev/2027) | nenhuma janela de 3 domingos sem repouso | ok | PASS |
| T04 | Demais atividades: preferencialmente 1 domingo a cada 4 semanas, como alerta (R06) | perfil demais, R06 = alerta, 0 falhas | perfis=demais,demais,demais sev=al falhas= | PASS |
| T05 | 2 mulheres, mínimo 1 trabalhando, máximo 1 de folga | viável, sempre 1 trabalhando, quinzenal ok | ok (apto,apto) | PASS |
| T06 | 3 mulheres, máximo 1 domingo de folga: inviabilidade explícita | status inviavel com pré-checagem dominical | inviavel / domingo: em cada 2 domingos seguidos, a regra dominical exige 3 domingo(s) de repouso somando a equipe, mas só cabem 2 (1 por domingo). | PASS |
| T07 | 3 homens no comércio, mínimo 1 e máximo 1 (fev–abr/2027, com histórico) | apto, ≤1 de folga/dia, 1 domingo a cada 3 | ok (apto,apto,apto) | PASS |
| T07b | Mesma equipe, semana que cruza dez→jan com feriado em 01/01: conflito tem de ser APONTADO (limitação conhecida) | todo dia com 2 de folga aparece como O01 e o status é "conflito"; zero falha legal | dias com excesso=[3] apontados=[3] status=conflito falhas legais=0 | PASS |
| T08 | 4 pessoas, setor 7 dias, máximo 1 de folga: inviável | inviavel (folgas), sem sacrificar regra legal | inviavel / folgas,domingo / violações legais: nenhuma | PASS |
| T09 | Setor seg–sáb: conversão da 6x1 e feriado nunca trabalhado | convertida, domingo e 01/01 de folga | ok (5x2r 01/01=FER, 5x2r 01/01=FER) | PASS |
| T10 | Setor seg–sex: folgas coincidentes no fim de semana são aceitas | sem O01 nem violação; todos folgam sáb/dom | O01=0 violações=0 fimSemanaJuntos=true status=pendente | PASS |
| T11 | 07:00–17:00 com 60 min = 9h/dia, 45h/semana (acima de 42h) | 9h/dia, 45h/semana, R07 violação, R08 alerta (1h extra/dia) | 9h/dia, 45h/semana (seg 04–dom 10), 180h no mês; R08:al,R07:vi,R07:vi,R07:vi,R07:vi,P01:pend | PASS |
| T12 | Contratos 40h/42h (8h24) e tempo parcial 4h/5h/6h | sem R07 nos 5; R07 no parcial 36h | Oito=8 OitoVinte=8.4 P4=4 P5=5 P6=6 / 6x1 parcial: R07:vi,R07:vi,R14:al,P01:pend,R15:al | PASS |
| T13 | 12x36: jan/2027 192h x 186h; jan/2028 limite 177,14h | 16 plantões=192h; R11 cita 186h (2027) e 177,14h (2028) | 16 plantões=192h; R11 2027: 192h no mês contra média permitida de 186h = 186,00h (limite semanal × dias ÷ 7): excedente de 6h a compensar ou pagar como extra, conforme o instrumento coletivo. / 2028: 192h no mês contra média permitida de 177h09 = 177,14h (limi | PASS |
| T14 | Regime compensatório CCT com 8 repousos no mês: falha (mínimo 9) | ⌈2×31÷7⌉ = 9 → R02 violação | mínimo=9 R02=vi Regime compensatório: 8 repousos em 31 dias de vigência no mês; o mínimo é 9 (⌈2 × 31 ÷ 7⌉). Confira também se o instrumento coletivo está válido. | PASS |
| T15 | Feriados: tratamento obrigatório (compensar ou dobro); trabalho sem tratamento é violação | trabalhado = FER_DOBRO; não trabalhado = FER/DSR/F; ao forçar "M" → R13 | 25/12=FER_DOBRO,FER_DOBRO,DSR falhas= após sabotagem: R13:vi | PASS |
| T16 | Histórico por ID estável e homônimos | histórico por ID; homônimos nunca misturados; nome único migra | hist=true semP01=true renomear=true migração homônimos=["","",""] único=true | PASS |
| T17 | Admissão em 23/01/2027 e sexo vazio | dias 1–22 FORA; perfil ""; P02 pendente; nunca vira M | FORA 1–22=true trabalha depois=true perfil="" sexo="" status=pendente P02:pend | PASS |
| T18 | Almoço, ausência, funcionário único e setor sem ativos | AUS 11–15; vazio 12:00–13:00; alerta de pessoa única; setor vazio sem erro | AUS=true almoço=[{"janela":"12:00–13:00","dias":[1,4,6,7,8,9,16,17,19,20,21,22,23,25,27,28,29,30]}] único=true sem admitido futuro=true | PASS |
| T19 | Importações e backups inválidos ou maliciosos | tudo saneado ou recusado, sem mutação | {"semPoluicao":true,"sexoVazio":true,"escalaVazia":true,"horaVazia":true,"intervaloLimitado":true,"ausLimitada":true,"codigoRejeitado":true,"mesInvalidoIgnorado":true,"setorLimpo":true,"maxFolga":true,"consecutivosTravados":true,"turnoLimpo":true} naoMuda=true | PASS |
| T21u | Multiempresa: dados separados e migração da chave antiga intacta (localStorage simulado) | migra sem apagar a v1; empresas isoladas | migrou=true isolada=true dois=true v1 intacta=true | PASS |
| T22u | Desatualização e edição manual em rascunho | fresca; recusa sem motivo; registra e reaudita; vira desatualizada e bloqueia edição | fresca=true semMotivo="informe o motivo" edição="" log=true stale=true bloqueia=true | PASS |
| CAL | Cobertura de calendário 2026–2028 (40 pessoas, 8 setores): zero falha legal independente | 0 falhas | 0 falha(s) em 27 meses, 1221 ms | PASS |

## U — ordem complementar UX/CCT/2027 (unidade, Node) — 10/10

| ID | Caso | Esperado | Obtido | Resultado |
|---|---|---|---|---|
| U02 | Próximo mês reaproveita cadastro e histórico; nova revisão começa em rascunho | jan e fev em rascunho; fev usa os 3 cadastros e o histórico de jan | jan=rascunho fev=rascunho hist=true | PASS |
| U04 | Admitido em 23/01: FORA não vira descanso; grade, ficha e XLSX usam a mesma contagem | 22 dias FORA; descansos só dentro de 23–31 (≤ 4); soma fecha com o contrato | fora=22 RS={"d":3,"t":6,"nc":9,"f":22} | PASS |
| U05 | CCT MT000067/2025 + aditivo valem em dez/2026; jan/2027 fica pendente sem novo instrumento | dez vigente (aditivo parcial não habilita exceção no mês inteiro); jan vencida, sem exceção, P07 pendente; histórico intacto | foraDemo=nao_informada dez=vigente/reg false jan=vencida/reg false/8 pend=P07,P07 | PASS |
| U06 | Dois instrumentos na mesma categoria = conflito; prazo de divulgação e vencimento 60/30/15/7 | conflito; vigente vencendo em 11 dias (faixa de 15); divulgar até 19/02/2027 para março | conf=conflito venc=11 prazo=2027-02-19 | PASS |
| U07 | Calendário 2027: 01/01 feriado; pontos facultativos nunca automáticos; Sexta-feira Santa pendente até o DP confirmar | 01/01 ativo; carnaval e Corpus Christi (27/05) só como ponto facultativo; 26/03 pendente até confirmação | jan=2027-01-01 fev= pf=2027-02-08,2027-02-09,2027-02-10,2027-05-27 pendMar=1→0 mar=2027-03-26 | PASS |
| U08 | Troca manual que tira repouso não pode ser marcada como revisada | edição registrada; revisão recusada | edição="" bloqueio="violação R01 (Repousos semanais) — 1 ocorrência(s); violação R07 (Limite semanal de horas) — 1 ocorrência(s); pendência P01 (Histórico do mês anterior) — 3 ocorrência(s)" revisar="violação R01 (Repousos semanais) — 1 ocorrência(s); violação | PASS |
| U09 | Mudar setor ou CCT depois de gerar marca desatualizada e bloqueia a revisão | desatualizada ao mudar o setor; volta ao desfazer; desatualizada ao cadastrar CCT | s1=true volta=true s2=true | PASS |
| U17 | Revisada vira imutável; nova geração cria rascunho; a anterior fica substituída e reabre igual | rev1 revisada → substituída; rev2 revisada; rev1 reabre igual e só leitura | b0="" r1="" ed="revisão revisada é imutável — copie como rascunho para ajustar" status=substituida,revisada reab=true | PASS |
| U18 | Catálogo normativo tem data de corte e nenhum texto promete atualização automática | NORMAS_CORTE datado; sem promessa de atualização/garantia | corte=2026-12-30 promessa=false (refs de rede no código: true, só fontes citadas) | PASS |
| U20 | CCT vencida, em revisão, desconhecida ou de outra categoria: nenhuma exceção aplicada; antes/depois | só a validada e vigente no mês inteiro aplica regime e 8h24 | {"desconhecida":"nao_informada/-/8","em_revisao":"em_revisao/-/8","vencida":"vencida/-/8","parcial":"parcial/-/8","validada":"vigente/REG/8.4"} | PASS |

## V — ordem RC 2.2 (unidade, Node) — 33/33

| ID | Caso | Esperado | Obtido | Resultado |
|---|---|---|---|---|
| V01 | Conflito O01 + P07 (repro B01): revisão bloqueada com todos os motivos visíveis | status pendente; bloqueio cita P07 (e O01 se houver); marcarRevisada recusada | status=pendente O01=true bloqueio="pendência geral P07: Não vigente para janeiro/2027: o último instrumento validado terminou em 31/12/2026. Exceções coletivas expiradas não são aplicadas. Consul" rev=rascunho | PASS |
| V01-P01 | Pendência prevalece e bloqueia: sem histórico de dezembro | bloqueio cita /P01/; não revisa; status pendente/violação | status=pendente bloqueio="pendência P01 (Histórico do mês anterior) — 3 ocorrência(s)" | PASS |
| V01-P02 | Pendência prevalece e bloqueia: sexo não informado | bloqueio cita /P02/; não revisa; status pendente/violação | status=pendente bloqueio="pendência P02 (Sexo não informado) — 1 ocorrência(s); 4 conflito(s) de regra interna (folgas simultâneas/almoço) sem aceite formal — corrija ou registre o aceite (DP/gestor, motivo" | PASS |
| V01-P03 | Pendência prevalece e bloqueia: escala contratual não confirmada | bloqueio cita /P03/; não revisa; status pendente/violação | status=pendente bloqueio="pendência P03 (Escala contratual não confirmada) — 1 ocorrência(s); 2 conflito(s) de regra interna (folgas simultâneas/almoço) sem aceite formal — corrija ou registre o aceite (DP/" | PASS |
| V01-P06 | Pendência prevalece e bloqueia: Sexta-feira Santa (26/03/2027) não confirmada | bloqueio cita /P06/; não revisa; status pendente/violação | status=pendente bloqueio="pendência geral P06: Sexta-feira Santa (26/03/2027) aplicada como feriado; confirme a lei municipal de o município (Lei 9.093/1995)." | PASS |
| V01-P08 | Pendência prevalece e bloqueia: dezembro só como projeção (rascunho) | bloqueio cita /P08/; não revisa; status pendente/violação | status=pendente bloqueio="pendência geral P08: O histórico de dezembro/2026 não tem revisão confirmada neste app: a continuidade usa um histórico não revisado. Gere e revise o mês anterior.; 2 conflito(s) d" | PASS |
| V01b | Conflito só operacional: bloqueia até aceite formal; aceite caduca se a escala muda | bloqueia sem aceite; aceite exige nome e motivo; com aceite o motivo some | b0="2 conflito(s) de regra interna (folgas simultâneas/almoço) sem aceite formal — corrija ou registre o aceite (DP/gestor, " e0="informe responsável e motivo" e1="" b1="" | PASS |
| V09 | Loja cadastrada (7 dias, mínimo 2) sem equipe: setor visível, falta de cobertura, sem revisão final | setor Loja no resultado, 28 dias de falta, status ≠ apto, bloqueio cita Loja | loja={"vazio":true,"falta":28} status=conflito bloqueio="setor "loja" cadastrado sem ninguém ativo (mínimo 2); setor "loja" abaixo do mínimo de 2 em 28 dia(s)" | PASS |
| V09b | Setor com todos ausentes (férias) continua com falta de cobertura | falta todos os dias; bloqueio | falta=28 | PASS |
| V10 | Fev revisada; novo rascunho de fev editado; março usa a revisão confirmada (rev/hash) e não fica sem P08 indevido | referência = revisão confirmada (códigos da rev), projeção diferente, A03 sem P08; sem revisão → P08 e bloqueio | er="" ed="" origem=revisada gerais=A03 semRev.P08=true | PASS |
| V10b | Nova revisão confirmada do mês anterior deixa o mês seguinte desatualizado | rascunho não invalida março; nova revisão confirmada invalida | antes=false rascunho=false novaRev=true | PASS |
| V02 | Edição cria 3 plantões seguidos na 12x36: R16 (36h) bloqueante | R16 violação nos dias seguidos; revisão bloqueada | dia=3 ed="" R16=[[3,4]] bloqueio="violação R16 (12x36 — descanso de 36h) — 1 ocorrência(s)" | PASS |
| V02b | 12x36 noturna 19:00–07:00: plantão no dia seguinte ao último da virada = 12h de descanso → R16 | R16 em 01/01 (12h de descanso desde 07:00) | ["12x36 com menos de 36h de descanso ininterrupto entre plantões: sex 01/01 (12h de descanso), sáb 02/01 (12h de"] | PASS |
| V03 | 31/12 até 23h e 01/01 às 04h (5h de descanso): R09 bloqueia; sem horários no histórico → P01 | R09 vi citando 5h; sem turnos → P01 | R09=["Descanso entre o fim de uma jornada e o início da seguinte abaixo de 11h (mais 24h por repouso semanal no meio): sex 01/"] P01=true | PASS |
| V03b | Mesmo horário todo dia (08–17) com 1 dia de folga: 35h ok; troca de turno 22h→06h sem descanso suficiente aponta R09 | sem R09 no normal; R09 em 01/03 (2h de descanso) | normal=true R09=[[1]] | PASS |
| V08 | 07:00–15:30 com 30 min sem base coletiva: R10 violação e bloqueio | R10 vi; status ≠ apto; bloqueio | R10=["vi"] status=violacao | PASS |
| V08b | 30 min com CCT validada que autoriza a redução: só alerta | R10 alerta com base | ["al:Intervalo reduzido para 30 min com base no instrumento colet"] estado=vigente | PASS |
| V08c | Pausa fora da jornada e entrada = saída: R10 violação; horas não inventadas | fora da jornada, iguais e intervalo ≥ duração = violação; horas 0 (não usa a jornada da escala) | fora=["Intervalo de 18:00–19:00 fora da jornada"] iguais=["Horário inválido: entrada e saída iguais"] curto=["Horário inválido: o intervalo (60 min) é"] horas=0 | PASS |
| V04 | FER_COMP sem FC (FC trocada por DSR): P04 bloqueia; FC duplicada vira alerta; carry do mês anterior | P04 + bloqueio; 1 par e 1 FC órfã; carry pago no mês seguinte | ed="" P04=1 bloqueio="pendência P04 (Compensação de feriado pendente) — 1 ocorrência(s); 2 conflito(s)" par={"pares":[{"feriado":2,"folga":3}],"semFolga":[],"folgasOrfas":[4]} carry={"pares":[{"feriado":0,"folga":1}],"semFolga":[],"folgasOrfas":[]} | PASS |
| V05 | Comércio em feriado: sem autorização bloqueia; CCT válida sem cláusula bloqueia; com cláusula vira alerta | pend/pend/al | sem=pend,pend semClausula=pend,pend comClausula=al,al | PASS |
| V06 | Dois principais = conflito; aditivo órfão não vale; sem evidência não vale; fixture só na demo | conflito sem exceção; órfão ignorado + P07; incompleto sem exceção; fixture ignorada fora da demo | conf=conflito/false orfao=vigente/intv false/P07 true inc=incompleto fixture=nao_informada | PASS |
| V16 | 8h24 só com instrumento ou confirmação do DP; contrato de 40h não é elevado; não vale após 15/12/2027 | sem confirmação 8h + pendência; com DP 8h24; contrato 40h fica 8h; 2ª etapa 8h | sem=8 pend=true com=8.4 j44=8.4 j40=8 fase2=8 | PASS |
| V20a | Edição manual: horas, dias seguidos, domingos, feriados em dobro e compensados reconciliados | horas, maxDias e emDobro recalculados | h 176→184 dobro [1]→[] maxDias=7 | PASS |
| V11 | XLSX pseudonimizado: nenhum nome, sobrenome, matrícula, empresa ou motivo livre em NENHUM arquivo do pacote | 0 ocorrências em 8 arquivos; rótulo; nome neutro; sem docProps; completa mantém nomes | achados=[] rotulo=true nome=Escala_pseudonimizada_uso_restrito_2027-02_RASCUNHO.xlsx docProps=false completaTemNome=true | PASS |
| V12 | Marca em todas as saídas (rascunho, simulação, desatualizada, substituída; revisada × divulgada); parâmetros do retrato | RASCUNHO em xlsx, nome e impressão; SIMULAÇÃO; SUBSTITUÍDA; revisada sem marca-d'água e "não divulgada"; parâmetros do retrato | m1=RASCUNHO nome=Escala_CLT_2027-02_RASCUNHO_NTW.xlsx retrato=true desat=DESATUALIZADA/Escala_CLT_2027-02_DESATUALIZADA_NTW.xlsx sim=SIMULAÇÃO sub=SUBSTITUÍDA rev=null/REVISADA — ainda não divulgada | PASS |
| V13 | Mural: H01/H02 sem colisão com DSR; 12x36 com código de horário; FT leva o horário; ★ no feriado; dia da semana legível; separador de setor | sem letra solta; H01..; sem P; FT+Hnn; ★ em 01/01; "sex"; separadores | letras=[] H=true semP=true FT=true ★=true ds=true sep=true | PASS |
| V14 | 40 pessoas em 3 setores: páginas equilibradas, setor repetido "(continuação)"; individual de 1 pessoa = 1 página; semanal com intervalo real | ≥2 páginas com diferença ≤4 pessoas; cabeçalho de setor em cada página; individual 1 página; intervalo real | pgs=[14,13,13] cont=true ind=1 intervalo=true | PASS |
| V15 | XLSX com escopo de um setor: só as pessoas do setor; escopo registrado | 2 pessoas, só Padaria, escopo e nome do arquivo | n=2 nome=Escala_CLT_2027-02_Padaria_RASCUNHO_NTW.xlsx temCaixa=false | PASS |
| V06b | CCT A/B de categorias distintas em qualquer ordem: sempre conflito, nunca escolha arbitrária | conflito nas duas ordens, nenhuma exceção | conflito/conflito reg false/false | PASS |
| V07 | Aditivo parcial/expirado/de principal não validado não vale; CCT × ACT contraditórios bloqueiam | parcial não vale em março e vale em abril; expirado não; aditivo de principal não validado não; CCT × ACT conflito | parcialMar=false parcialAbr=true exp=false naoValidado=em_revisao/false cctAct=conflito | PASS |
| V14b | 150 pessoas, 3 setores, A3 paisagem, nomes longos: todo mundo aparece uma vez por bloco de dias, separadores e estado no cabeçalho | 150 por bloco; cada página com estado e separador de setor | paginas=22 porBloco={"mes":150} cab=true | PASS |
| V17 | Backup: revisão "revisada" importada não é prova (P08); truncado/adulterado recusado sem perda; 450 pessoas sem corte; cota cheia impede marcar revisada | importada + P08; truncado recusado; adulterado com erro; 450 mantidas; cota → erro e continua rascunho | importada=true ref=importada P08=true trunc=JSON inválido adult=["backup adulterado ou corrompido: \"equipe\" não é uma lista"] grande=450 cota="pendência P01 (Histórico do mês anterior) — 2 ocorrência(s)" rev=rascunho | PASS |
| V20 | Revisada reabre igual depois de mudar cadastro e CONFIG: mesmos códigos, horas e parâmetros do retrato | mesmos códigos/horas/nome e parâmetro do retrato | rev="" abrir="true" nome=Sn A pol0=compensar | PASS |

## E2E — navegador (T20/T21/T22) — 13/13

| ID | Caso | Esperado | Obtido | Resultado |
|---|---|---|---|---|
| T20a | abre via file:// sem rede, sem erro de script | (ver título) |  | PASS |
| T20b | gera jan/2027 e mostra status (nunca "conforme") | (ver título) | Pendente de informação | PASS |
| T22a | edição manual exige motivo, registra e reaudita | (ver título) | Pendente de informaçãoRASCUNHOEDITADA À MÃO (1) 0 violação(ões) · 18 pendência(s) · 0 conflito(s) operacional(is) · 1 alerta(s) · 0 de 7 pessoa(s) sem achados Edições manuais: Ana Paula Silva dia 5 M→AUS (atestado médico (teste)). | PASS |
| T20c | relatório para impressão é montado | (ver título) | {"n":1,"tam":99439} | PASS |
| T20d | exporta .xlsx marcado com o estado da revisão (RASCUNHO) e versão pseudonimizada de uso restrito sem nenhum nome | (ver título) | Escala_CLT_2027-01_RASCUNHO_NTW.xlsx / Escala_pseudonimizada_uso_restrito_2027-01_RASCUNHO.xlsx vazou=[] | PASS |
| T20e | importa planilha .xlsx preenchida, com prévia e confirmação (OK = substituir); sexo vazio fica vazio; admissão e férias lidas | (ver título) | 7 → 2 ["Zeca Importado/M/5x2r///true","Yara Importada///2027-01-23/05/02/2027-14/02/2027 férias/true"] confirm:2 pessoa(s) lida(s) de "equipe_ficticia_preenchida.xlsx".  Avisos (1): - linha 3 / confirm:Substituir os 7 funcionário(s) que já estão na lista?  OK  | PASS |
| T20f | backup, começar do zero, restaurar e recarregar sem perda | (ver título) | 2 / 0 / 2 / 2 | PASS |
| T19e | backup malicioso no navegador: texto escapado, sem poluição de protótipo | (ver título) | {"img":0,"nome":"<img src=x onerror=alert(666)>"} alertas=confirm:Substituir os dados da empresa "Empresa 1" pelo backup (1 pessoa(s), 1 mês(es))? | PASS |
| T21 | empresas isoladas no mesmo navegador (criar, trocar, recarregar) | (ver título) | {"nNova":0,"nFaz":9,"nVolta":2,"opcoes":["Empresa 1","Empresa Dois (teste)"],"nPosReload":{"n":2,"emp":"Empresa 1"}} | PASS |
| T22b | mudança depois de gerar marca a escala como desatualizada | (ver título) | Desatualizada — gere de novoDESATUALIZADARASCUNHO 0 violação(ões) · 3 pendência(s) · 0 conflito(s) operacional(is) · 2 alerta(s) · 1 de 2 pessoa(s) sem achados A equipe, um setor, um parâmetro, um fer | PASS |
| T20g | constantes legais travadas fora do modo simulação | (ver título) | disabled=true | PASS |
| T20h | nenhuma requisição externa durante todo o teste | (ver título) |  | PASS |
| T20i | nenhum erro de script durante todo o teste | (ver título) |  | PASS |

## E2E — navegador complementar (U) — 14/14

| ID | Caso | Esperado | Obtido | Resultado |
|---|---|---|---|---|
| U01 | primeiro uso: empresa → setor → 3 pessoas → proposta, sem ler manual (8 cliques, 0.5 s automatizado) | (ver título) | linhas=3 primeiro=Visão geral Usar demonstração Primeiro acesso Crie os setores (dias de funcionamento, mínimo de pessoas e almoço). Cadas | PASS |
| U03 | filtros por setor, semana, nome e visão; operacional esconde sexo, DP mostra | (ver título) | port=8/8 colsSem=7 busca=1 semSexoOp=true dp=true | PASS |
| U03b | clicar no dia mostra quem trabalha/descansa por setor e mínimo exigido | (ver título) | Dia 04/01 por setor ‹ › Fechar ×  segunda, 04/01. Projeção da escala: não comprova presença.  Caixa · 8 trabalhando de 1 exigido(s) mínimo atendido Quem trabalha Cíntia Terceira — 07:00–16:00 · interv | PASS |
| U04 | admitido em 23/01: descansos ≤ 4 e DP/ficha usam a mesma contagem | (ver título) | {"escala":"12x36","RS":{"dias":31,"trabalho":5,"feriadoTrab":0,"dsr":0,"folga":4,"folgaComp":0,"feriadoNaoTrab":0,"ausente":0,"fora":22,"descansos":4,"noContrato":9,"horasNormais":60,"horasDobro":0,"domingosFolga":1,"domingosTrab":1,"maxDomSeq":1,"maxDiasSeq": | PASS |
| U10 | A4 retrato/paisagem e A3: páginas do PDF = páginas montadas; cabeçalho, competência, paginação e legenda em todas; nada estoura; fonte ≥ 10pt | (ver título) | [{"a":"mural_empresa_a4p.pdf","n":8,"pdf":8,"of":0,"cab":true,"leg":true,"f":13.3333,"cort":0},{"a":"mural_empresa_a4p_pb.pdf","n":8,"pdf":8,"of":0,"cab":true,"leg":true,"f":13.3333,"cort":0},{"a":"mural_empresa_a4l.pdf","n":5,"pdf":5,"of":0,"cab":true,"leg":t | PASS |
| U11 | murais/semanal/individual/diária sem sexo, matrícula e achados; DP com achados; RASCUNHO em todas as páginas | (ver título) | ["mural_empresa_a4p.pdf:sens=false:rasc=true","mural_empresa_a4p_pb.pdf:sens=false:rasc=true","mural_empresa_a4l.pdf:sens=false:rasc=true","mural_empresa_a3l.pdf:sens=false:rasc=true","mural_setor_a4p.pdf:sens=false:rasc=true","semanal_a4l.pdf:sens=false:rasc= | PASS |
| U11b | legenda do mural traz plantão 12x36 e turno noturno | (ver título) | {"plantao":true,"turnoNoite":true} | PASS |
| U12 | relatório DP concilia descansos com a grade; revisão identificada; XLSX marcado como rascunho | (ver título) | {"tot":306,"soma":306,"rev":true} xlsx=Escala_CLT_2027-01_RASCUNHO_NTW.xlsx | PASS |
| U17 | histórico lista as revisões do mês; "Marcar como revisada" bloqueado com motivo enquanto houver pendência | (ver título) | {"bloqueio":"pendência R14 (Comércio em feriado) — 15 ocorrência(s); pendência P03 (Escala contratual não confirmada) — 3 ocorrência(s); pendência P01 (Histórico do mês anterior) — 25 ocorrência(s); pendência P09 (Instituição da 12x36) — 8 ocorrência(s); pendê | PASS |
| U14 | teclado: setas movem o foco na grade, Enter abre o dia, Esc fecha e devolve o foco; contraste AA (≥ 4,5) nos textos e ações | (ver título) | foco=2 abriu=1 noPainel=true voltou=2 piores=[{"s":"button.bt.linha2","cr":5.26,"t":"Exportar .xlsx"},{"s":"button.bt.linha2","cr":5.26,"t":".xlsx pseudonimizado"},{"s":"button.bt.linha2","cr":5.26,"t":"Imprimir…"},{"s":"button.bt.linha2","cr":5.26,"t":"Marcar | PASS |
| U13 | sem rolagem horizontal global e com "Gerar" acessível em 1366×768, 1920×1080, 360×800, 390px, zoom 125% e 200% | (ver título) | 1366x768 ✓ / 1920x1080 ✓ / 360x800 ✓ / 390x844 ✓ / 1366_zoom125 ✓ / 1366_zoom200 ✓ | PASS |
| U16 | carga 5/20/80/150: UI responde durante a geração (worker), progresso visível, cancelamento mantém a escala anterior, 0 violação | (ver título) | [{"n":5,"ms":80,"respostaUIms":1,"overlay":true,"violacoes":0},{"n":20,"ms":125,"respostaUIms":0,"overlay":true,"violacoes":0},{"n":80,"ms":393,"respostaUIms":0,"overlay":true,"violacoes":0},{"n":150,"ms":617,"respostaUIms":1,"overlay":true,"violacoes":0}] can | PASS |
| U11c | demonstração é empresa separada, com fixture marcada e sem misturar dados | (ver título) | {"nome":"Demonstração (fictícia)","demo":true,"instr":2,"setores":3} | PASS |
| U-rede | nenhuma requisição externa e nenhum erro de script | (ver título) | externas=0 erros= | PASS |

## E2E — navegador RC 2.2 (V) — 9/9

| ID | Caso | Esperado | Obtido | Resultado |
|---|---|---|---|---|
| V19 | roteiro do gerente (empresa → setores → equipe → competência na barra → gerar): busca, selo de estado e motivos visíveis — automatizado; teste com gerente real PENDENTE | (ver título) | busca=3 comp=true barra=Empresa: Comércio Fictício V19 Competência: janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro Escala: Inviável com as reg motivos=5 faixa=Inviável com as regras atuaisRASCUNHO 0 violação(ões) · 11  | PASS |
| V19b | "Começar do zero" fora da tela principal (só em Parâmetros, como ação secundária) | (ver título) | noResumo=false | PASS |
| V15 | individual de uma pessoa imprime só ela; XLSX com escopo de setor só traz o setor | (ver título) | {"n":1,"eva":true,"outros":false} arquivo=Escala_CLT_2027-02_Padaria_RASCUNHO_NTW.xlsx | PASS |
| V13 | 4 horários + plantões diurno/noturno + feriado trabalhado: códigos H01.. sem letra solta, FT com horário, ★ no feriado (P&B incluso) | (ver título) | [{"p":"a3l","pb":false,"letra":0,"H":2933,"ft":98,"est":true},{"p":"a4l","pb":true,"letra":0,"H":2933,"ft":98,"est":true},{"p":"a4p","pb":true,"letra":0,"H":2933,"ft":98,"est":true}] | PASS |
| V14 | 150 pessoas, A3/A4, nomes longos: separador de setor em toda página, estado no cabeçalho, nada cortado, fonte ≥ 10pt, PDF = páginas montadas, todos presentes | (ver título) | [{"p":"a3l","pb":false,"n":12,"pdf":12,"sep":true,"est":true,"of":0,"cort":0,"f":13.3333,"todos":true,"porPg":[10,15,15,12,12,15]},{"p":"a4l","pb":true,"n":21,"pdf":21,"sep":true,"est":true,"of":0,"cort":0,"f":13.3333,"todos":true,"porPg":[4,7,8,8,8,8]},{"p":" | PASS |
| V12 | revisada sem marca-d'água e "ainda não divulgada"; após registrar a divulgação, cabeçalho e XLSX mostram a data | (ver título) | {"naoDiv":true,"div":true,"xlsx":true} | PASS |
| V17b | navegador com armazenamento cheio: marcar revisada falha com mensagem e a escala continua rascunho | (ver título) | {"msg":"não foi possível guardar no navegador — salve um backup e tente de novo","status":"rascunho","antes":"rascunho"} | PASS |
| V-net | nenhuma requisição externa durante o teste | (ver título) | [] | PASS |
| V-js | nenhum erro de script durante o teste | (ver título) | [] | PASS |

## Pendentes (não executados — não declarados como PASS)

| ID | Motivo |
|---|---|
| U15 / V18 | Edge e Chrome no Windows 11 (file://, offline, geração, cancelamento, recarga, PDF, XLSX, backup): exige máquina Windows. Executar pela equipe. |
| U19 / V19 (parte humana) | Teste com gerente real e comparação com casos reais do DP: o roteiro foi automatizado (V19), a validação humana não. |

Total automatizado: **102 de 102** verificações passaram.
