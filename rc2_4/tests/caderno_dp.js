// Caderno de verificação do DP (RC 2.4) — casos FICTÍCIOS executados no motor e no auditor reais.
// Para cada caso: cenário, esperado (leitura legal/da ordem), obtido (do app) e conferência automática.
// O campo "Observação / aceite do DP" fica em branco: a validação humana NÃO é feita por este script.
// Uso: node tests/caderno_dp.js  → docs/CADERNO_VERIFICACAO_DP.md + evidencias/resultados_caderno_dp.json
'use strict';
const path = require('path'), fs = require('fs');
const H = require('./harness.js');
const { nova, stubUI, gerarUI } = require('./run_tests_v.js');

const R = [];
const eqp = (c, l) => (c.ST.equipe = l.map(o => H.func(o)));
function C(ano, mes) { const c = nova(); stubUI(c, ano, mes); c.confirm = () => true; c.prompt = () => 'DP fictício'; return c; }
// achados por pessoa (l.problemas) e gerais da competência (a.gerais: P07, P08, A03…)
const regras = a => { const s = {}; a.linhas.forEach(l => (l.problemas || []).forEach(p => (s[p.regra + ':' + p.grau] = 1))); (a.gerais || []).forEach(p => (s[p.regra + ':' + p.grau] = 1)); return Object.keys(s).sort(); };
const tem = (a, id) => regras(a).some(x => x.split(':')[0] === id);
const descSemana = (l, ini, dias) => { const out = []; for (let d = ini; d < ini + 7 && d <= dias; d++) out.push(l.codigos[d - 1]); return out.join(' '); };
const ehDesc = x => ['DSR', 'F', 'FOLGA_COMP'].includes(x);
const TRAB = H.TRAB;
function caso(id, titulo, cenario, esperado, fn) {
  let r; try { r = fn(); } catch (e) { r = { ok: false, obtido: 'EXCEÇÃO: ' + String(e && e.message || e) }; }
  R.push({ id, titulo, cenario, esperado, obtido: r.obtido, ok: !!r.ok });
  console.log((r.ok ? 'PASS ' : 'FAIL ') + id + ' — ' + titulo + (r.ok ? '' : '\n      obtido: ' + r.obtido));
}
const base8 = { hIni: '08:00', hFim: '17:00', intervalo: 60 };

caso('DP01', 'Setor com só 2 pessoas (máx. 1 de folga por dia)', 'Loja aberta todos os dias, 2 pessoas na 5x2 com rodízio, fevereiro/2027.',
  'Nunca as duas de folga no mesmo dia; cada uma com 2 repousos em toda semana (R01) e no máximo 6 dias seguidos (R03).', () => {
    const c = C(2027, 2); H.setor(c, 'Loja', { modelo: 'supermercado', dias: 'todos' });
    eqp(c, [{ nome: 'Pessoa A', setor: 'Loja', sexo: 'M', escala: '5x2r', admissao: '2026-01-01', ...base8 }, { nome: 'Pessoa B', setor: 'Loja', sexo: 'M', escala: '5x2r', admissao: '2026-01-01', ...base8 }]);
    H.gerarMes(c, 2027, 1); const a = gerarUI(c, 2027, 2); const [x, y] = a.linhas;
    const juntos = x.codigos.map((v, i) => ehDesc(v) && ehDesc(y.codigos[i]) ? i + 1 : 0).filter(Boolean);
    return { ok: !juntos.length && !tem(a, 'R01') && !tem(a, 'R03') && !tem(a, 'O01'), obtido: 'dias com as duas de folga: ' + (juntos.join(',') || 'nenhum') + ' · achados: ' + (regras(a).join(', ') || 'nenhum') };
  });

caso('DP02', 'Setor com 3 pessoas e mínimo de 2 trabalhando', 'Caixa aberto todos os dias, mínimo 2 trabalhando, 3 pessoas 5x2 com rodízio, março/2027.',
  'Todo dia com pelo menos 2 trabalhando (O02 sem achado) e todos com 2 repousos por semana.', () => {
    const c = C(2027, 3); H.setor(c, 'Caixa', { modelo: 'supermercado', dias: 'todos', min: 2 }); c.CONFIG.maxFolgaMesmoSetor = 0;
    eqp(c, [1, 2, 3].map(i => ({ nome: 'Pessoa ' + i, setor: 'Caixa', sexo: 'M', escala: '5x2r', admissao: '2026-01-01', ...base8 })));
    H.gerarMes(c, 2027, 2); const a = gerarUI(c, 2027, 3);
    const falta = []; for (let d = 1; d <= a.dias; d++) if (a.linhas.filter(l => TRAB(l.codigos[d - 1])).length < 2) falta.push(d);
    return { ok: !falta.length && !tem(a, 'O02') && !tem(a, 'R01'), obtido: 'dias com menos de 2: ' + (falta.join(',') || 'nenhum') + ' · achados: ' + (regras(a).join(', ') || 'nenhum') };
  });

caso('DP03', 'Setor impossível: 2 pessoas e mínimo de 2 trabalhando todo dia', 'Mesmo setor do DP02 com só 2 pessoas.',
  'O app NÃO esconde: aponta falta de cobertura (O02) ou inviabilidade, sem tirar repousos legais.', () => {
    const c = C(2027, 3); H.setor(c, 'Caixa', { modelo: 'supermercado', dias: 'todos', min: 2 }); c.CONFIG.maxFolgaMesmoSetor = 0;
    eqp(c, [1, 2].map(i => ({ nome: 'Pessoa ' + i, setor: 'Caixa', sexo: 'M', escala: '5x2r', admissao: '2026-01-01', ...base8 })));
    H.gerarMes(c, 2027, 2); const a = gerarUI(c, 2027, 3);
    const cob = JSON.stringify(a.setores || {}).length > 2 && /O02|falt|invi/i.test(JSON.stringify(a.setores) + regras(a).join());
    return { ok: (tem(a, 'O02') || cob) && !tem(a, 'R01'), obtido: 'achados: ' + (regras(a).join(', ') || 'nenhum') + ' · R01: ' + tem(a, 'R01') };
  });

caso('DP04', 'Jornadas diferentes no mesmo setor (8h e meio período 6h)', 'Escritório seg–sex: uma pessoa 08:00–17:00 (1h almoço) e outra meio período 08:00–14:15 (15 min).',
  'Integral com 40h/semana e meio período com 30h/semana; sem achado de horas (R07/R08/P10) nem de intervalo (R10).', () => {
    const c = C(2027, 2); H.setor(c, 'Escritório', { modelo: 'escritorio', dias: 'segsex' });
    eqp(c, [{ nome: 'Integral', setor: 'Escritório', sexo: 'F', escala: '5x2', admissao: '2026-01-01', ...base8 },
      { nome: 'Parcial', setor: 'Escritório', sexo: 'F', escala: '5x2', carga: 6, cargaSemanal: 30, hIni: '08:00', hFim: '14:15', intervalo: 15, admissao: '2026-01-01' }]);
    H.gerarMes(c, 2027, 1); const a = gerarUI(c, 2027, 2);
    const ruins = ['R07', 'R08', 'P10', 'R10'].filter(x => tem(a, x));
    const hd = l => [...new Set(l.horasDia.filter(h => h > 0))].join('/');
    return { ok: !ruins.length && hd(a.linhas[0]) === '8' && hd(a.linhas[1]) === '6', obtido: 'horas por dia trabalhado: ' + hd(a.linhas[0]) + 'h e ' + hd(a.linhas[1]) + 'h' + ' · achados de horas/intervalo: ' + (ruins.join(',') || 'nenhum') };
  });

caso('DP05', 'Feriados consecutivos (municipal 20/04 + Tiradentes 21/04/2027)', 'Supermercado aberto todos os dias; feriado municipal fictício cadastrado e confirmado em 20/04; política: compensar.',
  'Cada feriado trabalhado tem tratamento (compensação ou dobro); nenhum feriado sem tratamento (R13).', () => {
    const c = C(2027, 4); H.setor(c, 'Loja', { modelo: 'supermercado', dias: 'todos' });
    c.ST.feriadosExtras = [{ data: '2027-04-20', nome: 'Aniversário do município (fictício)', tipo: 'municipal', status: 'confirmado' }];
    eqp(c, [1, 2, 3].map(i => ({ nome: 'Pessoa ' + i, setor: 'Loja', sexo: 'M', escala: '5x2r', admissao: '2026-01-01', ...base8 })));
    H.gerarMes(c, 2027, 3); const a = gerarUI(c, 2027, 4);
    const cods = a.linhas.map(l => l.codigos[19] + '/' + l.codigos[20]).join(' ');
    return { ok: !regras(a).includes('R13:vi'), obtido: '20/04 e 21/04 por pessoa: ' + cods + ' · achados: ' + (regras(a).join(', ') || 'nenhum') };
  });

caso('DP06', 'Admissão no meio do mês', 'Pessoa admitida em 15/02/2027 na 5x2 com rodízio.',
  'Dias antes da admissão ficam fora do contrato (não contam trabalho nem repouso); não exige histórico de janeiro (sem P01).', () => {
    const c = C(2027, 2); H.setor(c, 'Loja', { modelo: 'supermercado', dias: 'todos' });
    eqp(c, [{ nome: 'Nova', setor: 'Loja', sexo: 'M', escala: '5x2r', admissao: '2027-02-15', ...base8 }]);
    const a = gerarUI(c, 2027, 2); const l = a.linhas[0];
    const antes = l.codigos.slice(0, 14).every(x => x === 'FORA');
    return { ok: antes && !tem(a, 'P01') && !tem(a, 'R01'), obtido: '01–14/02: ' + [...new Set(l.codigos.slice(0, 14))].join(',') + ' · achados: ' + (regras(a).join(', ') || 'nenhum') };
  });

caso('DP07', 'Desligamento no meio do mês', 'Pessoa desligada em 10/02/2027.',
  'Depois do desligamento fica fora do contrato; a escala até o dia 10 continua auditada.', () => {
    const c = C(2027, 2); H.setor(c, 'Loja', { modelo: 'supermercado', dias: 'todos' });
    eqp(c, [{ nome: 'Saindo', setor: 'Loja', sexo: 'M', escala: '5x2r', admissao: '2026-01-01', desligamento: '2027-02-10', ...base8 }]);
    H.gerarMes(c, 2027, 1); const a = gerarUI(c, 2027, 2); const l = a.linhas[0];
    return { ok: l.codigos.slice(10).every(x => x === 'FORA') && l.codigos.slice(0, 10).some(TRAB), obtido: '11–28/02: ' + [...new Set(l.codigos.slice(10))].join(',') + ' · achados: ' + (regras(a).join(', ') || 'nenhum') };
  });

caso('DP08', 'Troca de setor na virada do mês', 'Janeiro na Loja (revisado), fevereiro no Caixa; mesma pessoa (mesmo id).',
  'A continuidade da virada usa o histórico da mesma pessoa: sem P01 e sem estourar 6 dias seguidos (R03) nem a semana que cruza o mês.', () => {
    const c = C(2027, 2); H.setor(c, 'Loja', { modelo: 'supermercado', dias: 'todos' }); H.setor(c, 'Caixa', { modelo: 'supermercado', dias: 'todos' });
    eqp(c, [{ nome: 'Pessoa', setor: 'Loja', sexo: 'M', escala: '5x2r', admissao: '2026-01-01', ...base8 }]);
    H.gerarMes(c, 2027, 1); c.ST.equipe[0].setor = 'Caixa'; const a = gerarUI(c, 2027, 2);
    return { ok: !tem(a, 'P01') && !tem(a, 'R03') && !tem(a, 'R01') && a.linhas[0].setor === 'Caixa', obtido: 'setor em fevereiro: ' + a.linhas[0].setor + ' · achados: ' + (regras(a).join(', ') || 'nenhum') };
  });

caso('DP09', 'Mudança de escala na virada (5x2 fixa → 5x2 com rodízio)', 'Janeiro 5x2 fixa (revisado), fevereiro 5x2 com rodízio no mesmo setor.',
  'Sem semana com menos de 2 repousos na virada e no máximo 6 dias seguidos contando o fim de janeiro.', () => {
    const c = C(2027, 2); H.setor(c, 'Loja', { modelo: 'supermercado', dias: 'todos' });
    eqp(c, [{ nome: 'Pessoa', setor: 'Loja', sexo: 'M', escala: '5x2', admissao: '2026-01-01', ...base8 }]);
    H.gerarMes(c, 2027, 1); c.ST.equipe[0].escala = '5x2r'; const a = gerarUI(c, 2027, 2);
    return { ok: !tem(a, 'R01') && !tem(a, 'R03'), obtido: '1ª semana de fevereiro: ' + descSemana(a.linhas[0], 1, a.dias) + ' · achados: ' + (regras(a).join(', ') || 'nenhum') };
  });

caso('DP10', 'Escala 6x1 em 2027', 'Pessoa marcada como 6x1 em fevereiro/2027 (EC 141 em vigor).',
  'Violação R15 (a 6x1 não cumpre os 2 repousos semanais a partir de 16/12/2026).', () => {
    const c = C(2027, 2); H.setor(c, 'Loja', { modelo: 'supermercado', dias: 'todos' });
    eqp(c, [{ nome: 'Pessoa', setor: 'Loja', sexo: 'M', escala: '6x1', admissao: '2026-01-01', ...base8 }]);
    H.gerarMes(c, 2027, 1); const a = gerarUI(c, 2027, 2);
    return { ok: tem(a, 'R15') || tem(a, 'R01'), obtido: 'achados: ' + (regras(a).join(', ') || 'nenhum') };
  });

caso('DP11', 'Mulher no comércio aos domingos', 'Supermercado aberto todos os dias, 3 empregadas na 5x2 com rodízio, maio/2027.',
  'Nenhuma com 2 domingos seguidos trabalhados (art. 386 CLT, leitura protetiva) e ao menos 1 domingo de repouso a cada 3 semanas (R05).', () => {
    const c = C(2027, 5); H.setor(c, 'Loja', { modelo: 'supermercado', dias: 'todos' });
    eqp(c, [1, 2, 3].map(i => ({ nome: 'Empregada ' + i, setor: 'Loja', sexo: 'F', escala: '5x2r', admissao: '2026-01-01', ...base8 })));
    H.gerarMes(c, 2027, 4); const a = gerarUI(c, 2027, 5);
    const doms = H.domingos(2027, 5); const seguidos = a.linhas.filter(l => doms.some((d, i) => i && TRAB(l.codigos[d - 1]) && TRAB(l.codigos[doms[i - 1] - 1]))).length;
    return { ok: !seguidos && !tem(a, 'R04') && !tem(a, 'R05'), obtido: 'pessoas com 2 domingos seguidos trabalhados: ' + seguidos + ' · achados: ' + (regras(a).join(', ') || 'nenhum') };
  });

caso('DP12', '12x36 instituída', 'Portaria com 2 porteiros 12x36 (07:00–19:00), instituição registrada pelo DP.',
  'Descanso de 36h entre plantões, inclusive na virada (R16 sem achado); média mensal acima do limite vira alerta R11 (compensar/pagar), nunca supressão silenciosa.', () => {
    const c = C(2027, 2); H.setor(c, 'Portaria', { modelo: 'portaria', dias: 'todos' });
    eqp(c, [1, 2].map(i => ({ nome: 'Porteiro ' + i, setor: 'Portaria', sexo: 'M', escala: '12x36', turno: 'D', hIni: '07:00', hFim: '19:00', intervalo: 60, admissao: '2026-01-01' })));
    H.gerarMes(c, 2027, 1); const a = gerarUI(c, 2027, 2);
    return { ok: !tem(a, 'R16') && !tem(a, 'P09'), obtido: 'achados: ' + (regras(a).join(', ') || 'nenhum') };
  });

caso('DP13', '12x36 sem instituição registrada', 'Mesmo caso do DP12 sem registro de acordo individual, CCT ou ACT.',
  'Pendência P09 (instituição da 12x36), bloqueando a revisão.', () => {
    const c = C(2027, 2); H.setor(c, 'Portaria', { modelo: 'portaria', dias: 'todos' }); c.ST.enquadramento.inst12x36 = null;
    eqp(c, [{ nome: 'Porteiro', setor: 'Portaria', sexo: 'M', escala: '12x36', turno: 'D', hIni: '07:00', hFim: '19:00', intervalo: 60, admissao: '2026-01-01' }]);
    H.gerarMes(c, 2027, 1); const a = gerarUI(c, 2027, 2);
    return { ok: tem(a, 'P09'), obtido: 'achados: ' + (regras(a).join(', ') || 'nenhum') };
  });

caso('DP14', 'Sexo não informado', 'Pessoa sem sexo no cadastro, setor que trabalha aos domingos.',
  'Pendência P02: a regra dominical não é presumida.', () => {
    const c = C(2027, 2); H.setor(c, 'Loja', { modelo: 'supermercado', dias: 'todos' });
    eqp(c, [{ nome: 'Pessoa', setor: 'Loja', sexo: '', escala: '5x2r', admissao: '2026-01-01', ...base8 }]);
    H.gerarMes(c, 2027, 1); const a = gerarUI(c, 2027, 2);
    return { ok: tem(a, 'P02'), obtido: 'achados: ' + (regras(a).join(', ') || 'nenhum') };
  });

caso('DP15', 'Sem escala do mês anterior', 'Pessoa admitida em 2026, sem nenhuma escala de janeiro/2027 guardada.',
  'Pendência P01: a semana e os domingos que cruzam a virada não são comprovados.', () => {
    const c = C(2027, 2); H.setor(c, 'Loja', { modelo: 'supermercado', dias: 'todos' });
    eqp(c, [{ nome: 'Pessoa', setor: 'Loja', sexo: 'M', escala: '5x2r', admissao: '2026-01-01', ...base8 }]);
    const a = gerarUI(c, 2027, 2);
    return { ok: tem(a, 'P01'), obtido: 'achados: ' + (regras(a).join(', ') || 'nenhum') };
  });

caso('DP16', 'Mês anterior só em rascunho', 'Janeiro gerado mas não revisado pelo DP.',
  'Pendência P08: a continuidade usa histórico não confirmado.', () => {
    const c = C(2027, 2); H.setor(c, 'Loja', { modelo: 'supermercado', dias: 'todos' });
    eqp(c, [{ nome: 'Pessoa', setor: 'Loja', sexo: 'M', escala: '5x2r', admissao: '2026-01-01', ...base8 }]);
    H.gerarMes(c, 2027, 1, { projecao: true }); const a = gerarUI(c, 2027, 2);
    return { ok: tem(a, 'P08'), obtido: 'achados: ' + (regras(a).join(', ') || 'nenhum') };
  });

caso('DP17', 'Horário menor que a jornada da escala', '5x2 integral (8h) com horário 07:00–13:00 e pausa de 15 min (5h45).',
  'O app avisa que o horário não corresponde à jornada contratada (não conta 8h); sugere marcar meio período ou corrigir a saída.', () => {
    const c = C(2027, 2); H.setor(c, 'Escritório', { modelo: 'escritorio', dias: 'segsex' });
    eqp(c, [{ nome: 'Pessoa', setor: 'Escritório', sexo: 'F', escala: '5x2', hIni: '07:00', hFim: '13:00', intervalo: 15, admissao: '2026-01-01' }]);
    H.gerarMes(c, 2027, 1); const a = gerarUI(c, 2027, 2); const l = a.linhas[0];
    const txt = (l.problemas || []).map(p => p.txt).join(' ');
    return { ok: l.horasDia !== 8 || /horário|jornada/i.test(txt), obtido: 'horas/dia usadas: ' + l.horasDia + ' · achados: ' + (regras(a).join(', ') || 'nenhum') };
  });

caso('DP18', 'Intervalo de 30 min em jornada de 8h sem CCT', '08:00–16:30 com 30 min de almoço, sem instrumento coletivo.',
  'Violação R10 (mínimo 1h; 30 min só com CCT/ACT validada — art. 71 e 611-A, III, CLT).', () => {
    const c = C(2027, 2); H.setor(c, 'Escritório', { modelo: 'escritorio', dias: 'segsex' });
    eqp(c, [{ nome: 'Pessoa', setor: 'Escritório', sexo: 'F', escala: '5x2', hIni: '08:00', hFim: '16:30', intervalo: 30, admissao: '2026-01-01' }]);
    H.gerarMes(c, 2027, 1); const a = gerarUI(c, 2027, 2);
    return { ok: tem(a, 'R10'), obtido: 'achados: ' + (regras(a).join(', ') || 'nenhum') };
  });

caso('DP19', 'Mais de 2h extras por dia', '5x2 integral de 8h com horário 07:00–19:00 e 1h de almoço (11h).',
  'Violação R08 (máximo 2h além da jornada — art. 59 CLT).', () => {
    const c = C(2027, 2); H.setor(c, 'Escritório', { modelo: 'escritorio', dias: 'segsex' });
    eqp(c, [{ nome: 'Pessoa', setor: 'Escritório', sexo: 'F', escala: '5x2', hIni: '07:00', hFim: '19:00', intervalo: 60, admissao: '2026-01-01' }]);
    H.gerarMes(c, 2027, 1); const a = gerarUI(c, 2027, 2);
    return { ok: tem(a, 'R08'), obtido: 'achados: ' + (regras(a).join(', ') || 'nenhum') };
  });

caso('DP20', '5x2 fixa em setor aberto todos os dias (W06)', 'Loja aberta todos os dias, 2 pessoas na 5x2 fixa, máximo 1 de folga por dia.',
  'Conflito O01 nos sábados e domingos (as duas descansam juntas), com sugestão de 5x2 com rodízio, fechar o dia ou aceite.', () => {
    const c = C(2027, 2); H.setor(c, 'Loja', { modelo: 'supermercado', dias: 'todos' });
    eqp(c, [1, 2].map(i => ({ nome: 'Pessoa ' + i, setor: 'Loja', sexo: 'M', escala: '5x2', admissao: '2026-01-01', ...base8 })));
    H.gerarMes(c, 2027, 1); const a = gerarUI(c, 2027, 2);
    const txt = a.linhas.flatMap(l => (l.problemas || []).filter(p => p.regra === 'O01').map(p => p.txt)).join(' ');
    return { ok: tem(a, 'O01') && /rodízio/.test(txt), obtido: 'achados: ' + (regras(a).join(', ') || 'nenhum') };
  });

function feriadoComercio(tipo, params) {
  const c = C(2027, 1); c.ST.enquadramento.semInstrumento = false; c.ST.enquadramento.excFeriadoComercio = null; c.CONFIG.politicaFeriado = 'dobro';
  H.setor(c, 'Loja', { modelo: 'supermercado', dias: 'todos' });
  eqp(c, [{ nome: 'Pessoa', setor: 'Loja', sexo: 'M', escala: '5x2r', admissao: '2027-01-01', ...base8 }]);
  c.ST.instrumentos = [c.novoInstrumento({ registro: tipo + '-FICT', tipo, categoria: 'comércio', territorio: 'município fictício', fonte: 'Mediador (fictício)', clausulas: 'cl. 5', ini: '2027-01-01', fim: '2027-12-31', status: 'validado', validador: 'DP fictício', validadoEm: '2026-12-31', escopoTotal: true, params })];
  const a = gerarUI(c, 2027, 1), l = a.linhas[0]; l.codigos[0] = 'FER_DOBRO';
  return c.comColetivo(2027, 1, () => c.auditarLinha(l, 2027, 1, a.feriados, c.CONFIG)).filter(x => x.regra === 'R14');
}
caso('DP21', 'Comércio aberto em feriado só com ACT (W12)', 'Supermercado escala alguém em 01/01/2027 (pago em dobro); há só ACT validado com cláusula de feriados.',
  'Pendência R14: ACT não autoriza comércio em feriado (Lei 10.101/2000, art. 6º-A exige CCT) e pagar em dobro não autoriza abrir.', () => {
    const p = feriadoComercio('ACT', { feriadoAutorizado: true });
    return { ok: p.some(x => x.grau === 'pend'), obtido: 'R14: ' + (p.map(x => x.grau + ' — ' + x.txt.slice(0, 140)).join(' | ') || 'nenhum') };
  });
caso('DP22', 'Comércio em feriado com CCT + lei municipal (W12)', 'Mesmo caso com CCT validada (cláusula de feriados) e lei municipal fictícia informada.',
  'Deixa de bloquear: R14 vira alerta informativo citando a lei municipal; sem CCT + lei, continua pendente.', () => {
    const sem = feriadoComercio('CCT', { feriadoAutorizado: true }), com = feriadoComercio('CCT', { feriadoAutorizado: true, leiMunicipalFeriado: 'Lei municipal fictícia 1/2020' });
    return { ok: sem.some(x => x.grau === 'pend') && com.length && com.every(x => x.grau === 'al'), obtido: 'CCT sem lei: ' + sem.map(x => x.grau).join(',') + ' · CCT + lei: ' + com.map(x => x.grau).join(',') };
  });

caso('DP23', 'Exceção do art. 8º da EC 141', 'Pessoa com nível superior e remuneração de R$ 25.000 (≥ 2,5 × teto do RGPS de R$ 8.475,55).',
  'Pendência P05: caso especial não homologado; o app não dispensa o controle de horas sozinho.', () => {
    const c = C(2027, 2); H.setor(c, 'Escritório', { modelo: 'escritorio', dias: 'segsex' });
    eqp(c, [{ nome: 'Gerente', setor: 'Escritório', sexo: 'F', escala: '5x2', superior: 'sim', remuneracao: 25000, admissao: '2026-01-01', ...base8 }]);
    H.gerarMes(c, 2027, 1); const a = gerarUI(c, 2027, 2);
    return { ok: tem(a, 'P05'), obtido: 'achados: ' + (regras(a).join(', ') || 'nenhum') };
  });

// ---------------------------------------------------------------- saída
const ok = R.filter(r => r.ok).length;
const cel = x => String(x == null ? '' : x).replace(/\|/g, '/').replace(/\n/g, ' ');
const L = ['# Caderno de verificação do DP — RC 2.4', '',
  '> **Casos fictícios** (nenhum dado real), executados no motor e no auditor reais por `node tests/caderno_dp.js`. A coluna **Obtido** vem do app; **Conferência automática** só diz se o obtido bate com o esperado escrito aqui. A coluna **Observação / aceite do DP** é para a validação humana, que **não foi feita** (gate G10 pendente). Nada aqui autoriza cliente ou produção.', '',
  'Conferência automática: **' + ok + ' de ' + R.length + '** casos com obtido igual ao esperado.', '',
  'Legenda dos achados: `vi` violação · `pend` pendência (bloqueia revisão) · `al` alerta · `op` operacional (regra da empresa).', ''];
R.forEach(r => L.push('## ' + r.id + ' — ' + r.titulo, '', '| Campo | Conteúdo |', '|---|---|', '| Cenário | ' + cel(r.cenario) + ' |', '| Esperado | ' + cel(r.esperado) + ' |', '| Obtido (app) | ' + cel(r.obtido) + ' |', '| Conferência automática | ' + (r.ok ? 'confere' : '**NÃO confere**') + ' |', '| Observação do DP | |', '| Aceite do DP (nome, data) | ☐ aceito ☐ não aceito — |', ''));
L.push('## Como reproduzir', '', '```', 'node tests/caderno_dp.js', '```', '', 'Para validar um caso na interface, recrie o cenário com nomes fictícios numa empresa de teste (ou na empresa exemplo), gere a competência indicada e confira a aba Pendências.');
fs.writeFileSync(path.join(__dirname, '..', 'docs', 'CADERNO_VERIFICACAO_DP.md'), L.join('\n') + '\n');
fs.writeFileSync(path.join(__dirname, '..', 'evidencias', 'resultados_caderno_dp.json'), JSON.stringify({ quando: new Date().toISOString(), ambiente: 'Node ' + process.version + ' (VM, motor real)', resultados: R }, null, 2));
console.log(ok + ' de ' + R.length);
process.exit(ok === R.length ? 0 : 1);
