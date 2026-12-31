# Relatório de execução — Ordem RC 2.3 (NTW Escala CLT)

**Data:** 31/12/2026 · **Ordem:** `NTW_ESCALA_CLT_PARECER_CTO_RC2_2_E_ORDEM_RC2_3.md`
**Situação: candidata, NÃO homologada. Produção, publicação, cliente, dados reais, Business Hub e piloto real continuam NO-GO.**

- **"Branch de correção":** pasta `rc2_3/` no branch `claude/sharp-heisenberg-e0ua18` (o mesmo branch de trabalho das RCs anteriores). Nada foi publicado; o link de teste online antigo não foi atualizado.
- **Congelamentos:** RC 2.2 copiada para `homologacao/baseline_rc2.2/` (SHA-256 `01b0dc940d80c0e3aa549e8c140e84187bbf3234f7c4f0b45177fec86e883a1e`, igual ao do parecer). v2.0, v2.1 (raiz), RC 2.1 e `rc2_2/` não foram alteradas.
- **App:** `rc2_3/dist/NTW_Escala_CLT_RC2_3.html` — HTML único, offline, sem CDN, sem fetch, sem telemetria (E2E X-REDE: nenhuma requisição externa). SHA-256 em `dist/SHA256SUMS`.
- **Dados:** somente fictícios. Nenhum nome real em log de teste.

## 1. Resultado dos testes (automatizados)

| Suíte | Ambiente | Resultado |
|---|---|---|
| T (regressão RC 2.0) | Node VM | 23/23 |
| U (ordem complementar) | Node VM | 10/10 |
| V (RC 2.2) | Node VM | 33/33 |
| **X (RC 2.3, unidade)** | Node VM (+ WebCrypto do Node) | **19/19** |
| E2E T | Chromium headless, Linux, offline | 13/13 |
| E2E U | Chromium headless, Linux | 14/14 |
| E2E V | Chromium headless, Linux, offline | 9/9 |
| **E2E X** (recarga real `file://`, perfil persistente fechado e reaberto) | Chromium headless, Linux, offline | **8/8** |
| **Total** | | **129/129** |

Tabela esperado × obtido de cada caso: `docs/RESULTADOS_TUV.md` (gerada dos logs JSON em `evidencias/`, não editada à mão).

**Não executado — PENDENTE (não declarado como PASS):**
- **X17 / U15 / V18** — Edge e Chrome no Windows 11. Não há máquina Windows neste ambiente.
- **X18 / U19** — caso real do DP e uso por gerente real. O roteiro de primeiro uso foi automatizado (X-ONB), a validação humana não.
- **Chave oficial de assinatura** — não gerada (não autorizada). A importação produtiva de pacote está desabilitada.

## 2. Mudanças na semântica de testes antigos (transparência)

Nenhuma asserção foi afrouxada. Três ajustes, todos para **exigir mais**:
1. **U05** — dezembro com aditivo parcial agora é **parcial + P07** até o DP confirmar a competência; confirmado, vale a regra mais restritiva. É a exigência da N03 (antes o teste aceitava a aplicação direta).
2. **Fixtures** de T/U/V receberam a evidência nova obrigatória: `escopoTotal` (abrangência confirmada) nos instrumentos validados e vigência (`ini`/`fim`/`setores`) nos registros do DP. Sem isso os casos falhavam corretamente.
3. **V (impressão individual)** — a pessoa é escolhida pelo **ID** (N11, homônimos), não pelo nome.

O harness de unidade usa o mesmo `normalizarHist`/`hashHist` do app. Os casos de primeiro uso (X06, X07, X-ONB) **não** usam revisões pré-injetadas: a revisão anterior é feita pelo fluxo do app.

## 3. Itens da ordem → correção → evidência

| Item | O que foi feito | Teste |
|---|---|---|
| **N01** (P0) | `normalizarHist` valida `turnos` (null no descanso; início 0–1439, fim > início, ≤ 24h); hash calculado após normalizar e conferido ao carregar e ao importar (revisão vira **HASH DIVERGENTE** e não serve de base); turno incoerente descartado com erro; dado gravado ilegível copiado para chave de recuperação, nunca sobrescrito. Impressão digital canônica (`jsonCanonico`; setores normalizados como na gravação). | X01, X02, X01-E2E, X02-E2E |
| **N02** | Jornada diária máxima do instrumento limita o dia e o horário acima gera **P10**; domingo tri-estado; catálogo de parâmetros com efeito real; cláusula não suportada bloqueia. | X03, X03b, X13 |
| **N03** | Aditivo parcial → competência parcial (P07) até confirmação do DP com `maisRestritivo`; revogação nunca herdada; versões antigas preservadas. | X04, U05 |
| **N04** | "Sem CCT" antigo ignorado se há instrumento ativo (pede reconfirmação); registros do DP com vigência, setores, condições e base. | X05 |
| **N05** | Painel **Base histórica real** (aba Equipe) com metadados e conferência de coerência; base de backup → rascunho; admissão no dia 1º sem exigência de histórico. | X06, X06b, X07 |
| **N06** | Sem truncamento de revisada/substituída; limite único de 300 por competência em gravar/ler/importar; recusa antes de perder. | X08 |
| **N07** | `registrarDivulgacao` recusa importada, desatualizada, substituída, simulação, pendência e hash divergente; rollback; marca IMPORTADA; **Reconfirmar revisão (DP)**. | X09, X10, X09-E2E |
| **N08** | Contrato < horário real → P10; 12x36 ≠ 12h → P11 (rascunho). | X11 |
| **N09** | Prazo só com prova; obrigações persistidas e levadas ao mês seguinte; FC exclusiva. | X12 |
| **N10** | Abrangência, nova versão com impacto, retirar; **pacote assinado** (ECDSA P-256, WebCrypto, chave de TESTE, prévia, rejeições, em revisão). | X13, X13b, X14, X14b, X13-E2E |
| **N11** | Pseudônimo por ID, sem corte acima de 999; doc corrigido. | X15 |
| UX | Quebra de palavra no calendário individual, "(+1 dia)", assistente de 8 passos, aviso de dados pessoais no backup, rodapé automático, cartões compactos. | X16, X-ONB, X-LGPD |

### Defeitos encontrados pelos testes novos (corrigidos)
- Revisão confirmada passava a **desatualizada** depois de fechar e reabrir o arquivo (o sanitizador completava campos de setor). Só apareceu com a recarga real (E2E X); corrigido normalizando a impressão digital.
- Validação de instrumento conferia evidência antes da confirmação de abrangência (nunca validava).
- Confirmação da base histórica exigia o responsável antes de recebê-lo.
- `ST.basesHist` ausente em contexto novo.
- Na planilha pseudonimizada, "Colaborador 1001" virava "Colaborador (mat.)" quando o número coincidia com uma matrícula.

## 4. Pacote de convenção coletiva — segurança

- Verificação só com `crypto.subtle` (ECDSA P-256 / SHA-256); nenhuma criptografia própria. Testado em Node e no Chromium com `file://` e rede desligada.
- O conteúdo é JSON estrito; campo, parâmetro ou tipo desconhecido recusa o arquivo. Nada é executado; nenhuma URL é carregada.
- Chave embutida: **somente a pública de TESTE** (`NTW-TESTE-2026`, rotulada). As privadas de teste ficam em `tests/chaves_teste/` (só no repositório de desenvolvimento) e são **excluídas do ZIP**; X14b confere que o componente privado não está no HTML.
- Importação com chave de teste só na empresa de demonstração ou no modo simulação. Produção desabilitada até haver chave oficial.
- Pacotes de exemplo assinados (válido, v2 e adulterado) em `dados_demo/`.

## 5. Decisões para o CTO / DP

1. **Chave oficial:** quem gera, onde fica a custódia da chave privada e quem assina os pacotes. Sem isso a importação produtiva fica desligada.
2. **Limite de 300 revisões confirmadas por competência** (N06): valor proposto; acima disso o app recusa antes de perder dado.
3. **Regra "mais restritiva" no mês parcial** (N03): leitura adotada por item — jornada menor, prazo de compensação menor, prazo de divulgação maior, permissão só se as duas versões permitem, vedação se qualquer uma veda.
4. **Base histórica real:** 7 dias de cauda + contadores. Confirmar se o DP aceita esse mínimo e quais documentos valem como fonte (ponto, escala assinada, folha).
5. **Prazo de compensação sem prova** fica como P04 (bloqueia). Confirmar.
6. Seguem válidas as leituras já listadas na RC 2.2 (domingos das mulheres, comércio para todos os sexos, ⌈2×dias÷7⌉, 11h + 24h, semana de transição, conflito na virada com equipe mínima).

## 6. Pacote

`homologacao/NTW_Escala_CLT_RC2_3_homologacao.zip` (+ `.sha256`), com `rc2_3/` completo (dist, src, build, testes, logs esperado × obtido, guias, mapa normativo com fontes e data de corte, changelog, evidências de impressão e de recarga), **sem** as chaves privadas de teste. `SHA256SUMS_PACOTE.txt` lista o hash de cada arquivo. Evidência Windows: **PENDENTE**.
