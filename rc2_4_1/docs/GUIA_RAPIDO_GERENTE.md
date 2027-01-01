# Guia rápido do gerente — Planejador de Escalas e Folgas (RC 2.3.2)

> Ferramenta de **planejamento**. Ela não é ponto, não calcula folha e não emite parecer jurídico. Quem revisa a escala é o DP.
> Versão candidata: só use com dados fictícios até a homologação.

**Abrir:** dê duplo clique no arquivo `NTW_Escala_CLT_RC2_4_1.html` (Edge ou Chrome). Funciona sem internet. Os dados ficam neste computador.

## Primeiro uso (assistente da Visão geral)

Na primeira vez, a **Visão geral** mostra um assistente com 8 passos e marca cada um só quando o dado existe de verdade:

1. **Empresa** — no topo, **Dados** (ou o botão **Cadastrar empresa** da Visão geral): nome, CNPJ, cidade/UF (para os feriados locais), responsável e contato → **Salvar empresa**.
2. **Setores** — dias de funcionamento, mínimo de pessoas, almoço.
3. **Equipe** — cadastrar ou importar a planilha modelo.
4. **Informar/confirmar histórico anterior** — quem já trabalhava antes do mês precisa da escala anterior **real**: a revisão confirmada no app ou a **base histórica real** que o DP registra na aba Equipe (últimos 7 dias, fonte, responsável e data). **Nunca invente uma escala passada.** Quem foi admitido no dia 1º do mês não precisa disso.
5. **CCT/ACT, local e feriados** — a convenção validada pelo DP, ou o registro de que não há instrumento.
6. **Gerar a escala.**
7. **Resolver pendências** — violação, pendência e conflito impedem a revisão.
8. **Revisar e divulgar** — o DP marca como revisada e registra a divulgação.

O Resumo mostra **só o passo atual** e uma barra de progresso; o botão leva direto ao que falta (por exemplo, **Informar/confirmar histórico anterior**). A lista completa abre em **Ver todos os passos**. Depois da preparação, o Resumo passa a mostrar o **Dia a dia**: quem trabalha hoje, imprevistos, mural, próximo mês e backup.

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
- Faça backup em **Parâmetros → Salvar backup**. **O backup contém dados pessoais** (nomes, horários, ausências, revisões): guarde em local protegido e não envie por canal aberto. Revisões que voltam de um backup chegam como **IMPORTADAS** e o DP precisa reconfirmar antes de divulgar. "Começar do zero" também fica em Parâmetros.
- Horário noturno mostra a saída com **(+1 dia)** quando termina no dia seguinte (ex.: 22:00–06:00 (+1 dia)).
- Se o navegador não conseguir guardar (espaço cheio), o app avisa e **não** marca a escala como revisada.

## Backup e espaço no navegador (RC 2.3.1)

- Salve um **backup por semana** e sempre antes de restaurar outro, trocar de computador ou limpar o navegador. Ele contém dados pessoais: guarde em pasta restrita.
- Ao restaurar, o app mostra **de qual empresa e versão** é o arquivo e **para qual empresa** vai, com as quantidades, e pede confirmação. Se não conseguir gravar, **nada muda**.
- O navegador guarda cerca de **5 milhões de caracteres** por endereço. Medição desta versão (unidade, Linux, escalas revisadas): 30 pessoas × 12 meses ≈ 1,3 milhão; 100 × 12 ≈ 4,4 milhões (perto do limite); **150 × 12 ≈ 6,6 milhões — não cabe**. Escalas com muitos conflitos ocupam bem mais. Em Parâmetros → Backup aparece o espaço usado (todas as empresas e só a aberta); a partir de 50% e de 70% o Resumo avisa. Acima do limite, nenhuma alteração é gravada: o app desfaz e avisa. **RC 2.4.1: esta versão não arquiva competências** — remover um mês guardado libera pouco espaço, porque as revisões ficam. No piloto: **1 empresa real, até 40 pessoas, até 12 competências** por navegador.
- Depois de salvar o backup, use **Verificar backup** (Parâmetros): confere a soma de verificação, a contagem e se o arquivo abre, sem alterar nada.
- A planilha da escala por setor **não leva a auditoria individual** (aba restrita ao DP).


## Empresas: cadastrar, salvar e excluir (RC 2.3.2)

- O app e a planilha modelo vêm **em branco**. Nada é preenchido por conta própria.
- **Dados**: nome, CNPJ (conferido), cidade/UF, responsável e contato da empresa aberta. **Nova**: cadastra outra empresa, que abre vazia e separada (equipe, setores, escalas e histórico de cada uma não se misturam).
- **Salvar**: o app já grava a cada alteração; o botão grava na hora e mostra "salvo às hh:mm". Guardar fora do navegador continua sendo o **backup** (Parâmetros → Salvar backup).
- **Excluir**: apaga DEFINITIVAMENTE a empresa aberta e tudo dela neste navegador. O app pergunta se você quer **baixar um backup antes** e pede que você **digite o nome da empresa** para confirmar. Nome errado não exclui. Se o navegador não conseguir gravar a lista de empresas, nada é apagado. Excluída a última, o app volta em branco.
- **Ver empresa exemplo** (Visão geral): cria uma empresa **separada** com dados fictícios, só para ver como fica. Não mexe na empresa real e pode ser excluída depois.
- **Planilha modelo**: abas **Equipe** e **Setores** em branco, só com as caixinhas de opção. O que ficar vazio o app completa com o padrão (turno Manhã, escala auto, jornada Integral). As abas **EXEMPLO … (não importa)** mostram como fica preenchido e não entram na importação.

## O que mudou na RC 2.4

- **Uma aba por empresa.** Se a mesma empresa estiver aberta em outra aba e for alterada lá, esta aba avisa **"alterada em outra aba — recarregue"** e não grava por cima. Recarregue a página.
- **Sem armazenamento** (navegador bloqueando dados), o app funciona só para olhar: validar CCT, marcar revisão e confirmar histórico ficam bloqueados para não parecer que foi salvo.
- **Reimportar a planilha (RC 2.4.1)** não duplica nem mistura pessoas. A prévia mostra quem entra, quem é atualizado (antes → depois), os **conflitos** e os **bloqueios**:
  - **Bloqueia tudo** (corrija a planilha): duas linhas com o mesmo nome e sem matrícula; a mesma matrícula em duas linhas; matrícula já duplicada no cadastro.
  - **Pede decisão por linha** (M = mesma pessoa, N = vínculo novo, I = ignorar): pessoa sem matrícula que recebe matrícula; nome diferente na mesma matrícula; admissão diferente; matrícula de alguém desligado (aqui só N ou I: **volta de ex-funcionário é sempre vínculo novo** e o antigo fica intacto).
  - Cancelar em qualquer pergunta = nada muda. Valor inválido (ex.: 25:00) nunca apaga o que está cadastrado. Coluna de admissão, desligamento, horários, sexo, carga ou escala **em branco** só apaga o dado se você confirmar.
  - O app oferece baixar um backup antes de aplicar. O resultado linha a linha fica em **Equipe → Relatório da última importação**.
  - Cadastro já ambíguo (mesmo nome sem matrícula, mesma matrícula em períodos sobrepostos) aparece em destaque na aba Equipe.
- **5x2 fixa em setor que abre todos os dias:** se duas pessoas folgam juntas no sábado/domingo, aparece o aviso de folga simultânea com a sugestão (5x2 com rodízio, fechar o dia no setor ou registrar o aceite).
- **Empresa exemplo** mostra "DEMONSTRAÇÃO — DADOS FICTÍCIOS" e não pode ser divulgada à equipe.
- **Espaço:** todas as empresas do navegador dividem cerca de 5 milhões de caracteres. Duas empresas de 40 pessoas com 12 meses usam ~68%. Avisos a partir de 50% e 70%. No piloto controlado, use **uma empresa real por navegador** (limite formal; F04).
- **Nome do revisor/validador** é um registro declarativo (quem conferiu), não login: o app não tem perfis de acesso.
- **Atualizar a versão:** salve o backup de cada empresa, abra o arquivo novo no mesmo navegador e na mesma pasta; se os dados não aparecerem, use Restaurar backup. Ver `README.md`.
