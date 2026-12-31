# Guia do DP — revisão, enquadramento e regras (RC 2.2)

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
   - **8h24 na 1ª etapa sem instrumento** (16/12/2026–15/12/2027, FAQ MTE item 15): só depois de conferir que não há CCT/ACT com outra distribuição, que o contrato prevê 44h/42h e que a categoria e as condições permitem. Contrato com carga semanal menor (ex.: 40h) **nunca** é elevado; a partir de 16/12/2027 vale 8h.
   - **Instituição da 12x36** (acordo individual escrito, CCT ou ACT — art. 59-A). Sem o registro, quem está na 12x36 fica com **P09**.
   - **Comércio em feriado sem cláusula de CCT** (exceção específica conferida pelo DP). Sem isso, comércio escalado em feriado é **pendência R14** e bloqueia. Pagar em dobro não autoriza abrir.

O nome digitado é um registro, não uma assinatura nem autenticação.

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
- **Interjornada na virada do mês:** o app usa os horários guardados no mês anterior revisado (11h + 24h por repouso; 36h na 12x36, regra R16). Mês anterior sem horários guardados → **P01**.
- **Intervalo:** 30 min sem base coletiva validada é violação (R10). Pausa fora da jornada, entrada igual à saída ou intervalo maior que a jornada também. O app não inventa horas quando o horário é inválido.
- Uma escala revisada é imutável. A revisada anterior do mesmo mês fica como **substituída** e pode ser reaberta (só leitura). Para alterar, use **Copiar como rascunho**.
- Registre a **data de divulgação**. O prazo vem do instrumento validado.
- O mês revisado é a base **confirmada** do mês seguinte (dias seguidos, domingos, horários e semana da virada), guardada como cópia imutável com hash. Se o mês anterior não tiver revisão feita neste app (só projeção, legado ou backup importado), aparece **P08**; rascunho mais novo que a revisada gera **A03**.
- Revisões vindas de backup ficam marcadas como **importadas**: não valem como aprovação feita aqui.
- **Retenção:** revisões revisadas e substituídas nunca são apagadas; rascunhos antigos podem ser descartados para caber no armazenamento, e o app mostra quantos foram descartados.

## 4. Catálogo de regras

Cada achado traz um ID e a base legal:
- **R01 a R16:** regras legais (R16 = 36h entre plantões da 12x36);
- **P01 a P09:** pendências de informação (P09 = instituição da 12x36 não registrada);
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

Antes de liberar, compare com o DP casos reais (anonimizados) de escritório, varejo, supermercado, restaurante e fazenda. Perfis especiais (turnos ininterruptos, regimes rurais de permanência, categorias diferenciadas, art. 8º) ficam pendentes até haver enquadramento comprovado.

## 6. Planilha e impressão

- A planilha sai com o **estado da revisão** na primeira linha das abas e no nome do arquivo; os parâmetros vêm do **retrato da geração**, não da configuração atual.
- **Pseudonimizada (uso restrito):** nomes, sobrenomes soltos, matrículas e o nome da empresa viram códigos em todas as abas; motivos de edição (texto livre) são omitidos; o pacote não leva metadados de autor. Ainda é dado pessoal (LGPD, art. 13, § 4º): não divulgue.
- A planilha pode sair de um setor só (seletor **Escopo**).
- Relatório restrito do DP continua com achados, IDs de regra, ajustes manuais e instrumento coletivo.
