// Gera docs/MAPA_NORMATIVO.md a partir do catálogo embarcado (05_normas.js), para não divergir do app.
'use strict';
const H = require('./harness.js'), fs = require('fs'), path = require('path');
const c = H.carregar();
const L = [];
L.push('# Mapa de implementação normativa — RC 2.3.2', '');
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
fs.writeFileSync(path.join(__dirname, '..', 'docs', 'MAPA_NORMATIVO.md'), L.join('\n') + '\n');
console.log('ok', c.REGRAS.length, 'regras');
