# NTW — Escala CLT | Relatório de execução da Ordem de Serviço RC 2.2

- **Data:** 31/12/2026 (catálogo normativo: `RC 2.2 · catálogo 2026.12.30`, corte 30/12/2026)
- **Situação:** **candidata, não homologada. Produção: NO-GO.** Não houve publicação, deploy, cliente, dados reais nem integração com o Business Hub. O link de teste publicado antes da RC 2.1 **não** foi atualizado.
- **Bases congeladas (não alteradas):**
  - v2.0: `homologacao/baseline_v2.0/Escala_CLT_NTW_v2.0.html` — SHA-256 `149863cbaa5fdb530a8bc84d3dbb335f8292ee7cc51ee3e566a6d722be3782f2`
  - RC 2.1: `homologacao/baseline_rc2.1/NTW_Escala_CLT_RC2_1.html` — SHA-256 `181739cfa9fa559ed849d2fe4ec6636d0f6fa82c7a9829fd4cac74d2270a3024`
- **"Branch de correção":** esta sessão só pode gravar no branch `claude/sharp-heisenberg-e0ua18`; a correção foi feita na pasta `rc2_2/` desse branch, sem tocar em `rc2_1/` nem na raiz.
- **Entrega:** `rc2_2/dist/NTW_Escala_CLT_RC2_2.html` — SHA-256 `01b0dc940d80c0e3aa549e8c140e84187bbf3234f7c4f0b45177fec86e883a1e` (`dist/SHA256SUMS`). Build reproduzível: duas execuções de `python3 build.py` dão o mesmo hash. HTML único, sem dependência online, sem `fetch`/XHR/beacon, sem CDN, sem telemetria (E2E confirma 0 requisições externas).

## 1. Bloqueadores → correção → teste

| ID | Achado do parecer | O que a RC 2.2 faz | Teste |
|---|---|---|---|
| B01 | Status "conflito" escondia P07 e liberava revisão | `motivosBloqueio()` reaudita uma cópia da escala sob o enquadramento coletivo efetivo e lista **todos** os motivos (violação, pendência de linha e geral, setor, simulação, desatualizada). Pendência prevalece sobre conflito no status. Conflito operacional (O01, falta de cobertura, almoço) só libera com **aceite formal** (responsável + motivo) amarrado ao hash da lista de conflitos. | V01, V01-P01/P02/P03/P06/P08, V01b |
| B02 | 12x36 sem checagem de 36h | Regra **R16** (violação): plantão iniciado menos de 36h depois do fim do anterior, com horários reais (07–19 e 19–07), inclusive vindo do mês anterior. **P09** sem registro de instituição da 12x36. | V02, V02b |
| B03 | Interjornada não atravessava o mês | O histórico revisado guarda os horários absolutos de cada dia (`turnos`). R09 usa o fim real do último dia do mês anterior; requisito 11h + 24h por repouso. Sem horários guardados → **P01**. | V03, V03b |
| B04 | FER_COMP sem folga vinculada / R14 só alerta | `parearCompensacoes()` exige uma FOLGA_COMP exclusiva para cada FER_COMP, com carry do mês anterior; aberta → **P04** (bloqueia); FC sem feriado → alerta. **R14** passa a pendência bloqueante sem cláusula de CCT validada ou exceção registrada pelo DP. | V04, V05 |
| B05 | CCT sem vínculo com o trabalhador; aditivo órfão aplicado | MVP de enquadramento único: 1 principal (CCT ou ACT) + aditivos vinculados por `paiId`. Dois principais = conflito (em qualquer ordem). Aditivo órfão, de principal não validado, parcial ou expirado não é aplicado. Validação exige categoria, território, fonte e cláusulas. Fixture ignorada fora da empresa de demonstração. | V06, V06b, V07, U05, U06, U20 |
| B06 | 30 min sem base; pausa inválida virava horas | R10: 30 min sem CCT/ACT validada com o parâmetro "intervalo reduzido" = violação; pausa fora da jornada, entrada = saída, intervalo ≥ jornada = violação. Horas não são mais tiradas da jornada da escala quando há horário cadastrado (geração e edição). | V08, V08b, V08c |
| B07 | Setor vazio sumia | Setor cadastrado sem ninguém ativo aparece na auditoria e na cobertura; com mínimo, é violação/bloqueio. | V09, V09b |
| B08 | Projeção usada como histórico confirmado | Revisada guarda `hist` imutável + `hash`; `historicoReferencia()` diz a origem (revisada, importada, projeção, legado). **P08** quando não é revisada; **A03** quando há rascunho mais novo; impressão digital inclui origem/rev. | V10, V10b, V20 |
| B09 | XLSX "anonimizado" com nomes | `montarXlsx({pseudo})`: todas as células de todas as abas passam pela troca de nomes (inteiros e partes, por palavra inteira), matrículas e empresa; motivos de edição omitidos; pacote sem docProps; nome neutro `Escala_pseudonimizada_uso_restrito_…`; rótulo e aviso LGPD. Testado em todos os arquivos XML do pacote e no arquivo baixado. | V11, T20d |
| B10 | Estado de rascunho faltando em saídas; parâmetros do CONFIG atual | Marca única em tela, impressão (marca-d'água + cabeçalho), XLSX (linha de estado em cada aba) e nome do arquivo. Revisada mostra "ainda não divulgada" ou "DIVULGADA em dd/mm/aaaa". Planilha lê `a.cfgEfetiva` (retrato da geração). Edição recalcula horas, dias seguidos, domingos, feriados em dobro e compensados. | V12, V20, V20a |
| B11 | Letras de horário colidiam com D; mural sem separação | Códigos H01, H02… (plantão incluso), DSR/FG/FC/FE/AF, FT sobre o código de horário, ★ no cabeçalho do feriado, "seg/ter…" legível, faixa de setor em toda página com "(continuação)", páginas equilibradas, divulgação no cabeçalho, impressão de uma pessoa, intervalo real na semanal, XLSX por setor. | V13, V14, V14b, V15 |

## 2. Demais itens da ordem

- **8h24 (FAQ MTE item 15):** na 1ª etapa (16/12/2026–15/12/2027) só com instrumento validado que preveja a jornada ou com registro nominal do DP (contrato, categoria, condições). Nova **carga semanal contratual** por pessoa: o contrato nunca é elevado (40h fica 8h/dia). A partir de 16/12/2027, 8h. → V16.
- **Interface (seção 5):** competência na barra do topo; selo do estado da revisão; busca na equipe; "Começar do zero" só em Parâmetros; alternativas práticas quando o setor não fecha; texto "não vigente para <mês>"; registros do DP num cartão próprio. → V19, V19b.
- **Segurança/backup (seção 6):** revisão importada marcada `importada` (não é prova; P08); backup adulterado é recusado sem mexer nos dados (antes, `equipe` que não era lista **quebrava** a validação — corrigido); listas acima do limite são recusadas com mensagem, nada é cortado em silêncio (corte de 400 removido); falha ao guardar impede "revisada" e restaura o histórico; retenção visível. → V17, V17b.

## 3. Resultados

| Suíte | Ambiente | Resultado |
|---|---|---|
| T01–T22 (regressão) | Node | 23/23 |
| U01–U20 (unidade) | Node | 10/10 |
| V01–V20 (unidade, 33 casos) | Node | 33/33 |
| E2E T20/T21/T22 | Chromium headless, Linux, offline | 13/13 |
| E2E complementar U | Chromium headless, Linux | 14/14 |
| E2E V (V12–V19) | Chromium headless, Linux, offline | 9/9 |

Tabela completa esperado × obtido: `docs/RESULTADOS_TUV.md` (gerada dos logs JSON em `evidencias/`).

**Testes ajustados, com motivo (nenhum para aceitar defeito):**
- T20d esperava o nome antigo `_anonimo_`; a ordem B09 exige nome neutro e prova de ausência de nomes. O teste ficou mais rígido (lê o arquivo baixado).
- U05/U06/U20 ganharam as evidências mínimas que a B05 passou a exigir; U05 agora também confere que a fixture é ignorada fora da demonstração.
- O harness registra, nos cenários legais antigos, as exceções do DP (12x36 instituída, comércio em feriado) para isolar cada regra; os casos V04/V05/V02 testam essas mesmas regras sem o registro.

**Pendentes (não declarados como PASS):**
- **U15 / V18:** Edge e Chrome no Windows 11 — exige máquina Windows.
- **U19 / V19 (parte humana):** gerente real e comparação com casos reais do DP. O roteiro foi só automatizado.

## 4. Evidências

`evidencias/`: logs JSON de todas as suítes; PDFs de todos os modelos (`pdf/`: mural empresa A4 retrato/paisagem/A3/P&B, mural por setor, semanal, individual, diária, DP, e mural com 150 pessoas em A3, A4 paisagem P&B e A4 retrato P&B); capturas desktop e celular; XLSX completo, de setor e pseudonimizado (fictícios).

## 5. Decisões que continuam com o CTO e o DP

1. Leituras já listadas na RC 2.1 (domingos das mulheres, comércio para todos os sexos, mínimo ⌈2×dias÷7⌉, 11h + 24h, semana de transição, conflito de virada com equipe mínima).
2. **8h24 sem instrumento** com registro do DP (FAQ MTE item 15): confirmar se o escritório aceita esse fluxo ou se exige instrumento sempre.
3. **Comércio em feriado:** a exceção registrada pelo DP cobre casos fora da CCT (ex.: atividade autorizada por ato do MTE e lei municipal) — confirmar o uso.
4. **Enquadramento único:** empresas com mais de uma categoria ou estabelecimento ficam fora do escopo desta versão.
5. **Pseudonimização:** continua dado pessoal; definir quem pode receber o arquivo.
6. **Feriado compensado:** o app pareia na ordem (folga posterior paga o feriado aberto mais antigo; folga antecipada paga o próximo). O prazo máximo da compensação depende da CCT e não é conferido automaticamente.

Não autorizo produção. Próximo passo pela ordem: V18/U15 no Windows, validação do DP e teste com gerente; depois, decisão sobre piloto controlado.
