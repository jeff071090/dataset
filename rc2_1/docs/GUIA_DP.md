# Guia do DP — revisão, enquadramento e regras (RC 2.1)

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
3. Todo cadastro ou alteração entra como **em revisão**. Para **validar**, é preciso informar o nome do responsável e a vigência completa.
4. Se não houver instrumento aplicável, clique em **"DP confirmou: não há instrumento coletivo aplicável"** e informe o nome.

| Situação na competência | Efeito no motor |
|---|---|
| Não informada / em revisão | Só a lei. Pendência **P07**. Em revisão, só simulação. |
| Validada e vigente no mês inteiro | Aplica os parâmetros aprovados (regime § 2º, 8h24, prazo de divulgação). |
| Parcial (cobre só parte do mês) | Nenhuma exceção coletiva no mês. |
| Vencida | Nenhuma exceção expirada. Pendência **P07**. |
| Conflito (2 validados para a mesma categoria) | Nenhuma exceção. O DP decide. |
| Vencendo | Alerta **A01** a 60, 30, 15 e 7 dias do fim. |

Os parâmetros coletivos só valem para a competência inteiramente coberta. Um aditivo vale só dentro da própria vigência e não apaga o histórico do instrumento principal. Exemplo da fixture: o 3º aditivo da CCT do comércio de Tangará da Serra e região (MT000067/2025) cobre só 16 a 31/12/2026 e **não** se aplica a janeiro/2027 (teste U05).

## 2. Calendário

- Os nacionais vêm da Lei 662/1949 e das leis específicas. Desmarcar um nacional exige justificativa registrada.
- **Pontos facultativos** (Portaria MGI 10.334/2026: Carnaval, Quarta de Cinzas, Corpus Christi) valem para a Administração Federal e **nunca** entram sozinhos para a empresa privada. Viram feriado só com fundamento (lei local ou CCT).
- **Sexta-feira Santa** (Lei 9.093/1995, feriado religioso local): fica pendente (**P06**) até o DP confirmar para o município.
- Feriado local acrescentado exige tipo, fonte e situação. Feriado "a confirmar" gera **P06**.
- Fechamento da empresa: o dia vira FER para todos, inclusive para a 12x36.

## 3. Revisão da escala

- Cada geração cria uma **revisão em rascunho**. "Marcar como revisada" exige o nome do responsável e só funciona sem violação, sem pendência (inclusive as gerais P06, P07 e P08), sem falta de cobertura, fora do modo simulação e com a escala atualizada.
- Uma escala revisada é imutável. A revisada anterior do mesmo mês fica como **substituída** e pode ser reaberta (só leitura). Para alterar, use **Copiar como rascunho**.
- Registre a **data de divulgação**. O prazo vem do instrumento validado.
- O mês revisado é a base do mês seguinte (dias seguidos, domingos e semana da virada).

## 4. Catálogo de regras

Cada achado traz um ID e a base legal:
- **R01 a R15:** regras legais;
- **P01 a P08:** pendências de informação;
- **O01:** regra operacional da empresa;
- **A01:** alerta de vencimento de instrumento.

A lista completa, com vigência e fonte, está em `docs/MAPA_NORMATIVO.md` e na aba **Como usar** do app.

**Leituras que precisam da validação do DP/CTO:**
- revezamento das mulheres lido como nunca 2 domingos seguidos trabalhados;
- regra do comércio aplicada a todos os sexos, e setor sem atividade tratado como comércio;
- mínimo mensal de ⌈2×dias÷7⌉ no regime por CCT;
- descanso de 11h mais 24h;
- 8h24 só com instrumento;
- semana de transição (14 a 20/12/2026) com 2 repousos.

## 5. Antes de liberar um cliente (U19)

Antes de liberar, compare com o DP casos reais (anonimizados) de escritório, varejo, supermercado, restaurante e fazenda. Perfis especiais (turnos ininterruptos, regimes rurais de permanência, categorias diferenciadas, art. 8º) ficam pendentes até haver enquadramento comprovado.
