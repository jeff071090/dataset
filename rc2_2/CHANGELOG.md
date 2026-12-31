# Changelog — NTW Escala CLT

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
