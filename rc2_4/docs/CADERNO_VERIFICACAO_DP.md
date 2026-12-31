# Caderno de verificação do DP — RC 2.4

> **Casos fictícios** (nenhum dado real), executados no motor e no auditor reais por `node tests/caderno_dp.js`. A coluna **Obtido** vem do app; **Conferência automática** só diz se o obtido bate com o esperado escrito aqui. A coluna **Observação / aceite do DP** é para a validação humana, que **não foi feita** (gate G10 pendente). Nada aqui autoriza cliente ou produção.

Conferência automática: **23 de 23** casos com obtido igual ao esperado.

Legenda dos achados: `vi` violação · `pend` pendência (bloqueia revisão) · `al` alerta · `op` operacional (regra da empresa).

## DP01 — Setor com só 2 pessoas (máx. 1 de folga por dia)

| Campo | Conteúdo |
|---|---|
| Cenário | Loja aberta todos os dias, 2 pessoas na 5x2 com rodízio, fevereiro/2027. |
| Esperado | Nunca as duas de folga no mesmo dia; cada uma com 2 repousos em toda semana (R01) e no máximo 6 dias seguidos (R03). |
| Obtido (app) | dias com as duas de folga: nenhum · achados: nenhum |
| Conferência automática | confere |
| Observação do DP | |
| Aceite do DP (nome, data) | ☐ aceito ☐ não aceito — |

## DP02 — Setor com 3 pessoas e mínimo de 2 trabalhando

| Campo | Conteúdo |
|---|---|
| Cenário | Caixa aberto todos os dias, mínimo 2 trabalhando, 3 pessoas 5x2 com rodízio, março/2027. |
| Esperado | Todo dia com pelo menos 2 trabalhando (O02 sem achado) e todos com 2 repousos por semana. |
| Obtido (app) | dias com menos de 2: nenhum · achados: R14:al |
| Conferência automática | confere |
| Observação do DP | |
| Aceite do DP (nome, data) | ☐ aceito ☐ não aceito — |

## DP03 — Setor impossível: 2 pessoas e mínimo de 2 trabalhando todo dia

| Campo | Conteúdo |
|---|---|
| Cenário | Mesmo setor do DP02 com só 2 pessoas. |
| Esperado | O app NÃO esconde: aponta falta de cobertura (O02) ou inviabilidade, sem tirar repousos legais. |
| Obtido (app) | achados: R14:al · R01: false |
| Conferência automática | confere |
| Observação do DP | |
| Aceite do DP (nome, data) | ☐ aceito ☐ não aceito — |

## DP04 — Jornadas diferentes no mesmo setor (8h e meio período 6h)

| Campo | Conteúdo |
|---|---|
| Cenário | Escritório seg–sex: uma pessoa 08:00–17:00 (1h almoço) e outra meio período 08:00–14:15 (15 min). |
| Esperado | Integral com 40h/semana e meio período com 30h/semana; sem achado de horas (R07/R08/P10) nem de intervalo (R10). |
| Obtido (app) | horas por dia trabalhado: 8h e 6h · achados de horas/intervalo: nenhum |
| Conferência automática | confere |
| Observação do DP | |
| Aceite do DP (nome, data) | ☐ aceito ☐ não aceito — |

## DP05 — Feriados consecutivos (municipal 20/04 + Tiradentes 21/04/2027)

| Campo | Conteúdo |
|---|---|
| Cenário | Supermercado aberto todos os dias; feriado municipal fictício cadastrado e confirmado em 20/04; política: compensar. |
| Esperado | Cada feriado trabalhado tem tratamento (compensação ou dobro); nenhum feriado sem tratamento (R13). |
| Obtido (app) | 20/04 e 21/04 por pessoa: DSR/FER_COMP FER_COMP/DSR FER_COMP/FER_COMP · achados: O01:op, R14:al |
| Conferência automática | confere |
| Observação do DP | |
| Aceite do DP (nome, data) | ☐ aceito ☐ não aceito — |

## DP06 — Admissão no meio do mês

| Campo | Conteúdo |
|---|---|
| Cenário | Pessoa admitida em 15/02/2027 na 5x2 com rodízio. |
| Esperado | Dias antes da admissão ficam fora do contrato (não contam trabalho nem repouso); não exige histórico de janeiro (sem P01). |
| Obtido (app) | 01–14/02: FORA · achados: nenhum |
| Conferência automática | confere |
| Observação do DP | |
| Aceite do DP (nome, data) | ☐ aceito ☐ não aceito — |

## DP07 — Desligamento no meio do mês

| Campo | Conteúdo |
|---|---|
| Cenário | Pessoa desligada em 10/02/2027. |
| Esperado | Depois do desligamento fica fora do contrato; a escala até o dia 10 continua auditada. |
| Obtido (app) | 11–28/02: FORA · achados: nenhum |
| Conferência automática | confere |
| Observação do DP | |
| Aceite do DP (nome, data) | ☐ aceito ☐ não aceito — |

## DP08 — Troca de setor na virada do mês

| Campo | Conteúdo |
|---|---|
| Cenário | Janeiro na Loja (revisado), fevereiro no Caixa; mesma pessoa (mesmo id). |
| Esperado | A continuidade da virada usa o histórico da mesma pessoa: sem P01 e sem estourar 6 dias seguidos (R03) nem a semana que cruza o mês. |
| Obtido (app) | setor em fevereiro: Caixa · achados: nenhum |
| Conferência automática | confere |
| Observação do DP | |
| Aceite do DP (nome, data) | ☐ aceito ☐ não aceito — |

## DP09 — Mudança de escala na virada (5x2 fixa → 5x2 com rodízio)

| Campo | Conteúdo |
|---|---|
| Cenário | Janeiro 5x2 fixa (revisado), fevereiro 5x2 com rodízio no mesmo setor. |
| Esperado | Sem semana com menos de 2 repousos na virada e no máximo 6 dias seguidos contando o fim de janeiro. |
| Obtido (app) | 1ª semana de fevereiro: DSR DSR M M M M M · achados: nenhum |
| Conferência automática | confere |
| Observação do DP | |
| Aceite do DP (nome, data) | ☐ aceito ☐ não aceito — |

## DP10 — Escala 6x1 em 2027

| Campo | Conteúdo |
|---|---|
| Cenário | Pessoa marcada como 6x1 em fevereiro/2027 (EC 141 em vigor). |
| Esperado | Violação R15 (a 6x1 não cumpre os 2 repousos semanais a partir de 16/12/2026). |
| Obtido (app) | achados: R15:al |
| Conferência automática | confere |
| Observação do DP | |
| Aceite do DP (nome, data) | ☐ aceito ☐ não aceito — |

## DP11 — Mulher no comércio aos domingos

| Campo | Conteúdo |
|---|---|
| Cenário | Supermercado aberto todos os dias, 3 empregadas na 5x2 com rodízio, maio/2027. |
| Esperado | Nenhuma com 2 domingos seguidos trabalhados (art. 386 CLT, leitura protetiva) e ao menos 1 domingo de repouso a cada 3 semanas (R05). |
| Obtido (app) | pessoas com 2 domingos seguidos trabalhados: 0 · achados: O01:op, R14:al |
| Conferência automática | confere |
| Observação do DP | |
| Aceite do DP (nome, data) | ☐ aceito ☐ não aceito — |

## DP12 — 12x36 instituída

| Campo | Conteúdo |
|---|---|
| Cenário | Portaria com 2 porteiros 12x36 (07:00–19:00), instituição registrada pelo DP. |
| Esperado | Descanso de 36h entre plantões, inclusive na virada (R16 sem achado); média mensal acima do limite vira alerta R11 (compensar/pagar), nunca supressão silenciosa. |
| Obtido (app) | achados: nenhum |
| Conferência automática | confere |
| Observação do DP | |
| Aceite do DP (nome, data) | ☐ aceito ☐ não aceito — |

## DP13 — 12x36 sem instituição registrada

| Campo | Conteúdo |
|---|---|
| Cenário | Mesmo caso do DP12 sem registro de acordo individual, CCT ou ACT. |
| Esperado | Pendência P09 (instituição da 12x36), bloqueando a revisão. |
| Obtido (app) | achados: P09:pend |
| Conferência automática | confere |
| Observação do DP | |
| Aceite do DP (nome, data) | ☐ aceito ☐ não aceito — |

## DP14 — Sexo não informado

| Campo | Conteúdo |
|---|---|
| Cenário | Pessoa sem sexo no cadastro, setor que trabalha aos domingos. |
| Esperado | Pendência P02: a regra dominical não é presumida. |
| Obtido (app) | achados: P02:pend |
| Conferência automática | confere |
| Observação do DP | |
| Aceite do DP (nome, data) | ☐ aceito ☐ não aceito — |

## DP15 — Sem escala do mês anterior

| Campo | Conteúdo |
|---|---|
| Cenário | Pessoa admitida em 2026, sem nenhuma escala de janeiro/2027 guardada. |
| Esperado | Pendência P01: a semana e os domingos que cruzam a virada não são comprovados. |
| Obtido (app) | achados: P01:pend |
| Conferência automática | confere |
| Observação do DP | |
| Aceite do DP (nome, data) | ☐ aceito ☐ não aceito — |

## DP16 — Mês anterior só em rascunho

| Campo | Conteúdo |
|---|---|
| Cenário | Janeiro gerado mas não revisado pelo DP. |
| Esperado | Pendência P08: a continuidade usa histórico não confirmado. |
| Obtido (app) | achados: P08:pend |
| Conferência automática | confere |
| Observação do DP | |
| Aceite do DP (nome, data) | ☐ aceito ☐ não aceito — |

## DP17 — Horário menor que a jornada da escala

| Campo | Conteúdo |
|---|---|
| Cenário | 5x2 integral (8h) com horário 07:00–13:00 e pausa de 15 min (5h45). |
| Esperado | O app avisa que o horário não corresponde à jornada contratada (não conta 8h); sugere marcar meio período ou corrigir a saída. |
| Obtido (app) | horas/dia usadas: 5.75,5.75,5.75,5.75,5.75,0,0,5.75,5.75,5.75,5.75,5.75,0,0,5.75,5.75,5.75,5.75,5.75,0,0,5.75,5.75,5.75,5.75,5.75,0,0 · achados: R08:al |
| Conferência automática | confere |
| Observação do DP | |
| Aceite do DP (nome, data) | ☐ aceito ☐ não aceito — |

## DP18 — Intervalo de 30 min em jornada de 8h sem CCT

| Campo | Conteúdo |
|---|---|
| Cenário | 08:00–16:30 com 30 min de almoço, sem instrumento coletivo. |
| Esperado | Violação R10 (mínimo 1h; 30 min só com CCT/ACT validada — art. 71 e 611-A, III, CLT). |
| Obtido (app) | achados: R10:vi |
| Conferência automática | confere |
| Observação do DP | |
| Aceite do DP (nome, data) | ☐ aceito ☐ não aceito — |

## DP19 — Mais de 2h extras por dia

| Campo | Conteúdo |
|---|---|
| Cenário | 5x2 integral de 8h com horário 07:00–19:00 e 1h de almoço (11h). |
| Esperado | Violação R08 (máximo 2h além da jornada — art. 59 CLT). |
| Obtido (app) | achados: R07:vi, R08:vi |
| Conferência automática | confere |
| Observação do DP | |
| Aceite do DP (nome, data) | ☐ aceito ☐ não aceito — |

## DP20 — 5x2 fixa em setor aberto todos os dias (W06)

| Campo | Conteúdo |
|---|---|
| Cenário | Loja aberta todos os dias, 2 pessoas na 5x2 fixa, máximo 1 de folga por dia. |
| Esperado | Conflito O01 nos sábados e domingos (as duas descansam juntas), com sugestão de 5x2 com rodízio, fechar o dia ou aceite. |
| Obtido (app) | achados: O01:op |
| Conferência automática | confere |
| Observação do DP | |
| Aceite do DP (nome, data) | ☐ aceito ☐ não aceito — |

## DP21 — Comércio aberto em feriado só com ACT (W12)

| Campo | Conteúdo |
|---|---|
| Cenário | Supermercado escala alguém em 01/01/2027 (pago em dobro); há só ACT validado com cláusula de feriados. |
| Esperado | Pendência R14: ACT não autoriza comércio em feriado (Lei 10.101/2000, art. 6º-A exige CCT) e pagar em dobro não autoriza abrir. |
| Obtido (app) | R14: pend — Comércio escalado em feriado (sex 01/01) sem autorização comprovada (o instrumento principal é Acordo coletivo (ACT): o art. 6º-A da Lei 10. |
| Conferência automática | confere |
| Observação do DP | |
| Aceite do DP (nome, data) | ☐ aceito ☐ não aceito — |

## DP22 — Comércio em feriado com CCT + lei municipal (W12)

| Campo | Conteúdo |
|---|---|
| Cenário | Mesmo caso com CCT validada (cláusula de feriados) e lei municipal fictícia informada. |
| Esperado | Deixa de bloquear: R14 vira alerta informativo citando a lei municipal; sem CCT + lei, continua pendente. |
| Obtido (app) | CCT sem lei: pend · CCT + lei: al |
| Conferência automática | confere |
| Observação do DP | |
| Aceite do DP (nome, data) | ☐ aceito ☐ não aceito — |

## DP23 — Exceção do art. 8º da EC 141

| Campo | Conteúdo |
|---|---|
| Cenário | Pessoa com nível superior e remuneração de R$ 25.000 (≥ 2,5 × teto do RGPS de R$ 8.475,55). |
| Esperado | Pendência P05: caso especial não homologado; o app não dispensa o controle de horas sozinho. |
| Obtido (app) | achados: P05:pend |
| Conferência automática | confere |
| Observação do DP | |
| Aceite do DP (nome, data) | ☐ aceito ☐ não aceito — |

## Como reproduzir

```
node tests/caderno_dp.js
```

Para validar um caso na interface, recrie o cenário com nomes fictícios numa empresa de teste (ou na empresa exemplo), gere a competência indicada e confira a aba Pendências.
