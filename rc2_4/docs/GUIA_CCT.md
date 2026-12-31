# Guia CCT/ACT — RC 2.4 (uso do DP)

O app **não lê convenção sozinho** e **não consulta a internet**. Toda regra coletiva só vale depois que o DP cadastra o instrumento e o **valida nominalmente** (nome e data). Sem isso, as exceções coletivas não se aplicam e a pendência **P07** bloqueia a revisão.

## 1. Cadastrar (aba Regras/CCT → Novo instrumento)

| Campo | O que pôr | Obrigatório |
|---|---|---|
| Tipo | **CCT** (sindicato × sindicato) ou **ACT** (sindicato × empresa) | sim |
| Registro | número no Sistema Mediador do MTE (ex.: MT000067/2025) | sim |
| Categoria e território | como está no instrumento | sim |
| Fonte | onde o DP conferiu (Mediador, sindicato) | sim |
| Cláusulas | números das cláusulas que embasam cada parâmetro | sim |
| Vigência | início e fim | sim |
| Escopo | empresa inteira ou setores | sim |
| Parâmetros | só o que a cláusula prevê (intervalo de 30 min, 8h24, regime compensatório, 12x36, feriados no comércio, prazo de compensação) | conforme o caso |
| **Lei municipal (feriados no comércio)** — novo na RC 2.4 | número da lei municipal que permite o comércio em feriados | para abrir comércio em feriado |

Aditivo: cadastre como aditivo **vinculado** ao principal; aditivo sem principal não vale. Só um instrumento principal por empresa (dois = conflito).

## 2. Validar

Confira o texto no Mediador, preencha nome e data e clique **Validar**. A validação é uma **ação final**: se o navegador não conseguir gravar (modo só memória, somente leitura ou outra aba alterou a empresa), o app **recusa** e nada muda (RC 2.4/Z02, Z03).

## 3. Comércio em feriado (R14) — regra da RC 2.4

Abrir comércio em feriado exige, ao mesmo tempo (Lei 10.101/2000, art. 6º-A):
1. **CCT** validada com a cláusula de feriados — **ACT não basta**;
2. **lei municipal** informada no instrumento.

Faltando qualquer um, a pendência R14 diz exatamente o que falta. Pagar em dobro **não** autoriza abrir. Exceção pontual: registro nominal do DP em Regras/CCT.

## 4. Renovação e vencimento

- Nova versão não apaga a anterior: cada uma vale na sua vigência. Substituição retroativa só com motivo do DP.
- Avisos com 60, 30, 15 e 7 dias do fim (A01). Vencido sem renovação: P07 nos meses seguintes.
- Instrumento de **teste** (pacote assinado com chave de teste) só existe na **empresa exemplo**. Fora dela não vale; se estiver retirado ou marcado "não aplicável" deixa de gerar pendência (RC 2.4/Z01).

## 5. Sem instrumento

Se a empresa não tem CCT/ACT aplicável, registre **"não há instrumento"** (nome e data). As regras da CLT valem sem exceções coletivas e P07 deixa de bloquear.
