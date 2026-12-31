# Guia rápido do gerente — Planejador de Escalas e Folgas (RC 2.2)

> Ferramenta de **planejamento**. Ela não é ponto, não calcula folha e não emite parecer jurídico. Quem revisa a escala é o DP.
> Versão candidata: só use com dados fictícios até a homologação.

**Abrir:** dê duplo clique no arquivo `NTW_Escala_CLT_RC2_2.html` (Edge ou Chrome). Funciona sem internet. Os dados ficam neste computador.

## Todo mês, em 6 passos

| # | Onde | O que fazer |
|---|------|-------------|
| 1 | **Setores** | Crie os setores, escolha a atividade e marque os dias em que cada um funciona. Informe quantas pessoas precisam trabalhar por dia. |
| 2 | **Equipe** | Cadastre as pessoas: uma a uma, colando do Excel ou pela planilha modelo. Confira o horário, o intervalo e a carga semanal do contrato de cada uma. Se o aviso ⚠ aparecer, o horário não fecha com a jornada. Use **Buscar na equipe** para achar alguém numa lista grande. |
| 3 | **Calendário** | Confira os feriados do mês. Acrescente os da cidade (com a fonte) e os dias em que a empresa fecha. |
| 4 | **Gerar escala** | Escolha o mês e o ano na barra do topo e clique no botão laranja. Com muitas pessoas aparece uma barra de progresso, que pode ser cancelada. |
| 5 | **Escala / Pendências** | Veja quem trabalha e quem folga. Clique no **número do dia** para ver cada setor, numa **célula** para ver o motivo daquele dia e no **nome** para abrir a ficha da pessoa. A barra de revisão lista **todos os motivos** que impedem a revisão. Resolva o que estiver em vermelho e mande o resto para o DP. |
| 6 | **Relatórios** | Depois que o DP marcar a escala como **revisada**, imprima o **mural** (da empresa ou por setor), a **semanal**, a **individual** ou a **lista do dia**. Registre a data em que a escala foi divulgada. |

## O que significa cada código no mural

**H01, H02, H03…** = horário de trabalho (inclusive plantão 12x36); a legenda de cada página diz o horário de cada código · **DSR** = descanso semanal remunerado · **FG** = folga da escala · **FC** = folga compensatória de feriado · **FE** = feriado sem trabalho · **FT** (em cima do código de horário) = feriado trabalhado naquele horário · **AF** = ausente · **—** = fora do contrato · **★** no cabeçalho = dia de feriado.

Os códigos de horário nunca se confundem com os de descanso, mesmo impressos em preto e branco. Cada setor começa com uma faixa com o nome dele; se o setor continua na página seguinte, a faixa se repete com "(continuação)".

## Situação da escala

- **Apta para revisão do DP:** é o melhor resultado possível. O app nunca diz "conforme".
- **Pendente de informação:** falta algum dado, como o mês anterior, o sexo, a escala, a CCT ou um feriado local.
- **Conflito operacional:** colegas do mesmo setor de folga juntos, ou setor abaixo do mínimo.
- **Violação / inviável:** quebra uma regra legal. Não pode ser marcada como revisada.
- **Desatualizada:** você mudou algum cadastro ou parâmetro depois de gerar. Gere de novo.

**Marca de estado em tudo o que sai do app** (tela, impressão, planilha e nome do arquivo): **RASCUNHO**, **SIMULAÇÃO**, **DESATUALIZADA** ou **SUBSTITUÍDA**. A revisada sai sem marca-d'água e mostra no cabeçalho **"REVISADA — ainda não divulgada"** ou **"DIVULGADA em dd/mm/aaaa"**.

## Lembretes

- Ajuste manual só funciona no **rascunho** e sempre pede o motivo. Uma escala revisada não muda mais: use **Copiar como rascunho**.
- Mural e escala individual **não** mostram sexo, matrícula, salário, motivo de ausência nem achados. Na central de impressão dá para imprimir **só uma pessoa** (modelo individual) ou **só um setor**.
- A planilha pode sair só de um setor. A versão **pseudonimizada (uso restrito)** troca nomes, matrículas e empresa por códigos, mas continua sendo dado pessoal: não divulgue.
- Marcar domingo ou feriado como dia de funcionamento **não** autoriza trabalho nesses dias. Quem confirma a autorização é o DP.
- Faça backup em **Parâmetros → Salvar backup**. "Começar do zero" também fica em Parâmetros.
- Se o navegador não conseguir guardar (espaço cheio), o app avisa e **não** marca a escala como revisada.
