# Parecer de limitações — RC 2.3.1 (hotfix)

**Situação:** candidata para desenvolvimento e homologação com dados fictícios. **NO-GO** para cliente, dados reais, publicação, piloto real e integração produtiva ao Business Hub. Nada neste documento autoriza produção — e 100% dos testes automatizados não bastam enquanto H10 e H11 não forem executados.

## 1. O que NÃO foi testado (não declarado como PASS)

| Item | Motivo |
|---|---|
| **H10 — Windows 11, Edge e Chrome** | Exige máquina Windows. Todo E2E desta RC roda em Chromium headless no Linux (file://, rede bloqueada). Inclui a capacidade real do armazenamento local nesses navegadores. |
| **H11 — DP e gerente reais** | Roteiros automatizados (assistente, revisão, impressão) não substituem uso por pessoas nem conferência de caso real do DP. |

## 2. Limitações conhecidas desta versão

1. **Capacidade do navegador.** O app guarda tudo no armazenamento local do navegador (~5 milhões de caracteres por endereço no Chrome/Edge). Medição de unidade com escalas revisadas (`evidencias/H07_capacidade.json`): 30 pessoas × 12 meses ≈ 1,3 milhão de caracteres; 100 × 12 ≈ 4,4 milhões (perto do limite); **150 × 12 ≈ 6,6 milhões — não cabe**. Escalas inviáveis, com muitos conflitos, ocupam muito mais (numa rodada com cenário inviável, 150 × 12 chegou a 20,9 milhões). Ao passar do limite nenhuma alteração é gravada (a transação é desfeita e o app avisa), mas o trabalho do mês não fica guardado até o usuário salvar backup e remover meses antigos. Empresas acima de ~100 pessoas (ou com muitos meses guardados) precisam de rotina de arquivamento — ou de outra forma de armazenamento numa versão futura. **Não prometer 3.000 pessoas.**
2. **Tempo de gravação com estado grande.** Cada gravação relê o estado inteiro para garantir que reabre (Y08). Com 150 pessoas × 12 meses, gerar e revisar as 12 competências levou ~7 s no Node (Linux); em cenários com muitos conflitos, minutos. O tempo no Windows 11 não foi medido (H10).
3. **8h24 sem instrumento só para a empresa inteira (MVP do Y05).** Registro do DP limitado a setores não é aplicado a ninguém e gera P07. Escopo por pessoa/setor no gerador, auditor, exportação e impressão fica para versão futura.
4. **Enquadramento único.** Um instrumento principal (CCT ou ACT) por empresa, mais os aditivos vinculados. Mais de uma categoria/estabelecimento exige análise do DP fora do app.
5. **Sem chave oficial de pacote.** Só existe a chave pública de TESTE; pacote de teste só entra na empresa de demonstração. A importação produtiva continua desabilitada (nenhuma chave oficial foi gerada neste hotfix, por ordem expressa).
6. **Geração mês a mês.** Na semana que atravessa para um mês que começa com feriado, equipes mínimas podem ficar com um dia de conflito operacional; o app aponta, não esconde.
7. **Substituição retroativa** de instrumento aplica-se a partir do início da nova versão para a empresa inteira; não há substituição parcial por setor.
8. **Prazo de compensação (N09)** só com prova (cláusula ou registro do DP); sem prova, P04 — o app não sintetiza prazos retrospectivos.

## 3. Leituras que dependem de decisão do CTO/DP

- Contagem de **rascunhos** no limite de 300 revisões por competência (adotada para casar gravação e leitura; o rascunho mais antigo é descartado antes de recusar).
- Tratar instrumento de pacote **sem proveniência** (dado da RC 2.3) como teste/legado em empresa comum.
- Exigir **download ou cópia preservada** do dado ilegível antes de restaurar um backup por cima dele.
- Aba Auditoria do XLSX **vazia** na exportação por setor (para o gerente).
