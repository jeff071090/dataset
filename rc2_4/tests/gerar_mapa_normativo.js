// Gera docs/MAPA_NORMATIVO.md a partir do catálogo embarcado (05_normas.js), para não divergir do app.
'use strict';
const H = require('./harness.js'), fs = require('fs'), path = require('path');
const c = H.carregar();
const L = [];
L.push('# Matriz normativa e escopo — RC 2.4', '');
L.push('> Gerado de `src/js/05_normas.js` por `node tests/gerar_mapa_normativo.js`. Catálogo: **' + c.NORMAS_VERSAO + '** · corte **' + c.NORMAS_CORTE.split('-').reverse().join('/') + '**.');
L.push('> O catálogo **não promete validade universal**: vale para o enquadramento revisado pelo DP. CCT/ACT, feriados locais e autorizações entram por cadastro manual e só valem após validação nominal do DP. O app não se atualiza sozinho.', '');
L.push('## Regras', '', '| ID | Gravidade | Regra | Perfil | Valor aplicado | Vigência / fonte |', '|---|---|---|---|---|---|');
const sev = { vi: 'violação', al: 'alerta', pend: 'pendência', op: 'operacional' };
c.REGRAS.forEach(r => L.push('| ' + r.id + ' | ' + (sev[r.sev] || r.sev) + ' | ' + r.t + ' | ' + (r.perfil || '') + ' | ' + String(r.v || '').replace(/\|/g, '/') + ' | ' + (r.ref || '') + ' — ' + (r.f || []).map(k => c.FONTES[k] ? c.FONTES[k].t : k).join('; ') + ' |'));
L.push('', '## Fontes', '');
Object.keys(c.FONTES).forEach(k => L.push('- **' + k + '** — ' + c.FONTES[k].t + ' — ' + c.FONTES[k].u));
L.push('', '## Caso de teste da CCT local (fixture de demonstração)', '',
  '- CCT do comércio varejista de Tangará da Serra e região (inclui Campo Novo do Parecis/MT), registro MT000067/2025, vigência 01/01/2025–31/12/2026, e 3º termo aditivo válido só de 16 a 31/12/2026.',
  '- Carregada apenas na empresa **Empresa exemplo (fictícia)** e marcada como fixture. Em **dezembro/2026** a CCT principal está vigente; o aditivo cobre só parte do mês e por isso não habilita exceção no mês inteiro.',
  '- Em **janeiro/2027** a situação é **vencida**: nenhuma exceção coletiva é aplicada e a pendência **P07** bloqueia a revisão até o DP cadastrar e validar o novo instrumento ou registrar que não há instrumento (testes U05 e U20).', '',
  '## Calendário 2027', '',
  '- Nacionais (Lei 662/1949 e leis específicas) aplicados; 01/01/2027 é feriado.',
  '- Carnaval (08 e 09/02), Quarta de Cinzas (10/02) e Corpus Christi (27/05) são **pontos facultativos** da Portaria MGI 10.334/2026 e **nunca** são aplicados automaticamente à empresa privada.',
  '- Sexta-feira Santa (26/03/2027) é feriado religioso local (Lei 9.093/1995): pendente (P06) até o DP confirmar para o município.',
  '- eSocial: lembrete informativo de 15/01/2027 para as novas jornadas (o app não transmite nada).', '',
  '## Leituras normativas da RC 2.3.1 (para validação do DP/CTO)', '',
  '- **8h24 na 1ª etapa (16/12/2026–15/12/2027):** o FAQ do MTE (item 15) admite distribuir 42h em 5 dias de 8h24 sem novo acordo quando não há instrumento com distribuição diferente. O app só aplica com instrumento validado que preveja a jornada **ou** com registro nominal do DP; nunca acima da carga semanal do contrato; nunca a partir de 16/12/2027.',
  '- **Comércio em feriado (R14):** pendência bloqueante sem cláusula de CCT validada (Lei 10.101/2000, art. 6º-A) ou exceção registrada pelo DP. Pagar em dobro não autoriza a abertura.',
  '- **Feriado compensado (P04):** cada FER_COMP precisa de uma FOLGA_COMP exclusiva; a obrigação aberta passa para o mês seguinte.',
  '- **Interjornada na virada (R09/R16):** horários absolutos do mês anterior revisado; 11h + 24h por repouso; 36h entre plantões da 12x36. Sem horários guardados → P01.',
  '- **Intervalo (R10):** 30 min só com CCT/ACT validada que autorize (art. 611-A, III); pausa fora da jornada, entrada = saída ou intervalo ≥ jornada são inválidos.',
  '- **12x36 (P09):** exige registro do DP de que a escala foi instituída (acordo individual escrito, CCT ou ACT — art. 59-A).',
  '- **Enquadramento único:** um instrumento principal para a empresa inteira + aditivos vinculados; dois principais = conflito; aditivo órfão ou sem evidência mínima não é aplicado.');
L.push('', '## Mudanças normativas e de auditoria da RC 2.4 (sprint consolidada)', '',
  '- **R14 / W12 — comércio em feriado:** a autorização coletiva só vale com **CCT** (não ACT) validada que contenha a cláusula de feriados **e** com a **lei municipal** informada no cadastro do instrumento (Lei 10.101/2000, art. 6º-A). ACT, CCT sem lei municipal ou cláusula sem instrumento validado: pendência R14 com o motivo exato. Exceção nominal do DP continua possível.',
  '- **O01 / W06 — folgas simultâneas:** passa a contar **todos** os descansos em dia de funcionamento do setor, inclusive da 5x2 fixa (antes excluída). Limite 0 = sem limite. Setor sem cadastro em que todos são 5x2 fixa: fim de semana tratado como fechado. O gerador não consegue evitar a coincidência da 5x2 fixa: o auditor aponta conflito e sugere 5x2 com rodízio, fechar o dia ou aceite formal.',
  '- **R07 / G02 — semana entre competências:** a semana de segunda a domingo que cruza o mês usa o histórico revisado do mês anterior (já existente desde a RC 2.2); sem histórico: P01; histórico só em rascunho: P08. Coberto por T/V/X e pelos testes W.',
  '- **P05 — exceção do art. 8º:** continua como pendência (caso especial não homologado). Teto do RGPS de 2026 (R$ 8.475,55) é parâmetro editável só em simulação.',
  '- **R11 — 12x36:** média mensal acima do limite gera alerta para compensar ou pagar como extra conforme o instrumento (Decreto 13.173/2026); o app não suprime plantões silenciosamente.', '',
  '## Escopo', '',
  '| Faz | Não faz |', '|---|---|',
  '| Planeja escalas mensais (5x2 fixa, 5x2 com rodízio, 6x1 até 15/12/2026, 12x36, meio período) dentro das regras acima | Não transmite nada ao eSocial, ponto eletrônico ou folha; não calcula salário, DSR em dinheiro ou adicionais |',
  '| Audita a escala gerada ou editada e explica cada achado com dia e fonte | Não declara "conforme" nem substitui a revisão do DP; o melhor estado é "apto para revisão do DP" |',
  '| Aplica CCT/ACT somente depois de cadastrada e validada nominalmente pelo DP | Não lê nem interpreta convenção automaticamente; não consulta o Mediador; não se atualiza pela internet |',
  '| Guarda dados no navegador da máquina, por empresa, com backup manual | Não sincroniza entre máquinas; não tem servidor; capacidade medida ~100 pessoas × 12 meses revisados por empresa |',
  '| Feriados nacionais e os locais cadastrados pelo DP | Não conhece feriados estaduais/municipais por conta própria; pontos facultativos federais nunca são aplicados |',
  '| Exceção do art. 8º e regimes especiais ficam como pendência | Não homologa exceção do art. 8º, regimes por CCT fora do suportado, trabalho intermitente, teletrabalho ou jornada 12x36 diferente de 12h |', '',
  '## Itens para validação do DP (não decididos pelo app)', '',
  'Ver `docs/CADERNO_VERIFICACAO_DP.md` (casos fictícios com esperado e campo de aceite) e a seção "Itens DP" do `RELATORIO_EXECUCAO_RC2_4.md`. Nenhuma leitura acima foi alterada para fazer teste passar.');
fs.writeFileSync(path.join(__dirname, '..', 'MATRIZ_NORMATIVA_E_ESCOPO.md'), L.join('\n') + '\n');
fs.writeFileSync(path.join(__dirname, '..', 'docs', 'MAPA_NORMATIVO.md'), '# Mapa normativo\n\nA partir da RC 2.4 o conteúdo está em `MATRIZ_NORMATIVA_E_ESCOPO.md` (raiz do pacote), gerado pelo mesmo script.\n');
console.log('ok', c.REGRAS.length, 'regras');
