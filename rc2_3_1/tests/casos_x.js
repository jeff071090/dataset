// Matriz X (parecer CTO RC2.2 → RC2.3) — nível de unidade (Node VM). Dados fictícios; nenhum nome real.
'use strict';
const H = require('./harness.js');
const { caso, nova, eq, stubUI, gerarUI, temRegra } = require('./run_tests_v.js');

const chave = c => c.chaveEmpresa(c.EMPRESA.id);
/** Recarrega o estado como o navegador faz ao reabrir: lê o JSON guardado, valida e aplica. */
function recarregar(c, opts) {
  const raw = c.__mem.get(chave(c));
  const d = JSON.parse(raw);
  if (opts && opts.mexer) opts.mexer(d);
  c.IMPORTANDO_BACKUP = !!(opts && opts.backup);
  let v; try { v = c.validarEstado(d); } finally { c.IMPORTANDO_BACKUP = false; }
  if (v.estado) c.aplicarEstado(v.estado);
  return v;
}
/** Pessoa admitida no dia 1 da competência: não precisa de mês anterior (N05). */
function apta(o) { return Object.assign({ nome: 'Pessoa Apta', setor: 'Escritório', escala: '5x2', sexo: 'F', hIni: '08:00', hFim: '17:00', intervalo: 60 }, o); }
function cenarioApto(ano, mes, extra) {
  const c = nova(); stubUI(c, ano, mes);
  H.setor(c, 'Escritório', { modelo: 'escritorio' });
  eq(c, [apta({ admissao: c.fmtData(ano, mes, 1) })].concat(extra || []));
  const a = gerarUI(c, ano, mes);
  return { c, a };
}
const turnosDe = r => JSON.stringify(r.hist.map(l => l.turnos));

/* ---------------- X01 / N01 — turnos e hash sobrevivem à recarga e ao backup */
caso('X01', 'Recarga e backup preservam os horários (turnos) e o hash do histórico revisado; adulteração é detectada', () => {
  const { c, a } = cenarioApto(2027, 2);
  const e = c.marcarRevisada(a, 'DP teste');
  const r0 = c.revisoesDe(2027, 2).find(r => r.status === 'revisada'), t0 = turnosDe(r0), h0 = r0.hash;
  const temTurno = r0.hist[0].turnos.some(t => Array.isArray(t) && t[0] === 480 && t[1] === 1020);
  recarregar(c);
  const r1 = c.revisoesDe(2027, 2).find(r => r.status === 'revisada'), ref1 = c.historicoReferencia(2027, 2);
  const okReload = r1 && turnosDe(r1) === t0 && r1.hash === h0 && !r1.hashInvalido && ref1.origem === 'revisada';
  c.salvar(); recarregar(c, { backup: true });
  const r2 = c.revisoesDe(2027, 2).find(r => r.status === 'revisada'), ref2 = c.historicoReferencia(2027, 2);
  const okBackup = r2 && turnosDe(r2) === t0 && !r2.hashInvalido && r2.importada && ref2.origem === 'importada';
  // adulteração: muda 1 minuto de um turno no arquivo
  c.salvar();
  const v3 = recarregar(c, { mexer: d => { const rv = d.revisoes['2027-02'].find(r => r.status === 'revisada'); const i = rv.hist[0].turnos.findIndex(Boolean); rv.hist[0].turnos[i][1] += 1; } });
  const r3 = c.revisoesDe(2027, 2).find(r => r.status === 'revisada'), ref3 = c.historicoReferencia(2027, 2);
  const okTamper = r3.hashInvalido && ref3.origem === 'hash_divergente' && v3.erros.some(x => /hash/.test(x)) && c.pendenciasGerais(2027, 3).some(p => p.regra === 'P08');
  return { ok: e === '' && temTurno && okReload && okBackup && okTamper, esperado: 'revisada com turnos 08:00–17:00; recarga e backup idênticos (hash ok); adulterado → hash divergente + P08',
           obtido: 'rev=' + JSON.stringify(e) + ' turno=' + temTurno + ' reload=' + okReload + ' backup=' + okBackup + ' adulterado=' + okTamper };
});

/* ---------------- X02 / N01 — descanso de 5h na virada e noturno, DEPOIS de recarregar */
function histFev(c, ultimo) {
  // histórico de fev/2027 de uma pessoa: termina com trabalho em 27 e 28/02 (turno informado), revisado de forma real (normalização + hash do app)
  const n = 28, cod = [], tur = [], hrs = [];
  for (let d = 1; d <= n; d++) { const t = d >= 27; cod.push(t ? 'M' : (d === 25 || d === 26 || d % 7 === 6 || d % 7 === 0 ? 'DSR' : 'M')); tur.push(cod[d - 1] === 'M' ? ultimo : null); hrs.push(cod[d - 1] === 'M' ? 8 : 0); }
  return { id: c.ST.equipe[0].id, matricula: '', nome: c.ST.equipe[0].nome, escala: '5x2', codigos: cod, turnos: tur, horas: hrs };
}
caso('X02', 'Virada fev→mar: 5h de descanso (23:00→04:00) apontado como R09 depois de recarregar; noturno 22:00–06:00 guardado com +1 dia; sem P01 falso', () => {
  const c = nova(); stubUI(c, 2027, 3);
  H.setor(c, 'Escritório', { modelo: 'escritorio' });
  eq(c, [apta({ nome: 'Pessoa Virada', admissao: '2025-01-01', hIni: '04:00', hFim: '13:00' }), apta({ nome: 'Pessoa Noite', admissao: '2027-03-01', hIni: '22:00', hFim: '06:00' })]);
  // fevereiro gerado e revisado pelo fluxo real, depois o histórico da 1ª pessoa reflete o ponto (14:00–23:00 nos últimos dias)
  const linha = histFev(c, [840, 1380]);
  const hist = c.normalizarHist([linha], 28, '2027-02', []);
  c.ST.revisoes['2027-02'] = [{ rev: 1, status: 'revisada', responsavel: 'DP teste', criadoEm: '', snap: { linhas: [] }, hist: hist, hash: c.hashHist(hist) }];
  c.salvar(); recarregar(c);
  const a = gerarUI(c, 2027, 3);
  const l0 = a.linhas[0], r09 = l0.problemas.filter(p => p.regra === 'R09'), p01 = l0.problemas.some(p => p.regra === 'P01');
  c.salvar(); recarregar(c);
  const proj = c.ST.meses['2027-03'], tN = proj[1].turnos.find(Boolean);
  const ok = r09.length === 1 && r09[0].dias.includes(1) && /5h/.test(r09[0].txt) && !p01 && tN && tN[0] === 1320 && tN[1] === 1800;
  return { ok, esperado: 'R09 em 01/03 com 5h; sem P01; noturno [1320,1800] (06:00 do dia seguinte) após recarga',
           obtido: 'R09=' + JSON.stringify(r09.map(p => [p.dias.slice(0, 2), p.txt.slice(0, 90)])) + ' P01=' + p01 + ' noturno=' + JSON.stringify(tN) };
});

/* ---------------- X03 / N02 — CCT de 6h × horário real de 8h */
function cctX(o) { return Object.assign({ tipo: 'CCT', registro: 'X-CCT', categoria: 'administrativos', territorio: 'município teste', fonte: 'Mediador (teste)', clausulas: 'cl. 5',
  ini: '2027-01-01', fim: '2027-12-31', status: 'validado', validador: 'DP teste', validadoEm: '2026-12-30', escopoTotal: true, params: {} }, o); }
caso('X03', 'CCT com jornada diária máxima de 6h: limite aplicado na geração e horário real de 8h bloqueia (P10)', () => {
  const c = nova(); stubUI(c, 2027, 2);
  H.setor(c, 'Escritório', { modelo: 'escritorio' });
  eq(c, [apta({ nome: 'Pessoa 8h', admissao: '2027-02-01' }), apta({ nome: 'Pessoa sem horário', admissao: '2027-02-01', hIni: '', hFim: '', intervalo: '' })]);
  c.ST.enquadramento.semInstrumento = false; c.ST.instrumentos = [c.novoInstrumento(cctX({ params: { jornadaDiariaMax: 6 } }))];
  const a = gerarUI(c, 2027, 2);
  const p10 = a.linhas[0].problemas.filter(p => p.regra === 'P10'), jor = Math.max(...a.linhas[0].jornadaDia), jor2 = Math.max(...a.linhas[1].jornadaDia);
  const p10b = a.linhas[1].problemas.some(p => p.regra === 'P10');   // sem horário próprio usa o horário do turno (8h): também diverge
  const b = c.bloqueioRevisao(a);
  const ok = p10.length === 1 && p10[0].grau === 'pend' && jor <= 6 && jor2 <= 6 && p10b && /P10/.test(b) && a.coletivo.jornadaMaxCCT === 6 && a.status !== 'apto';
  return { ok, esperado: 'P10 pendente (horário próprio e do turno); jornada do dia ≤ 6h; bloqueio cita P10', obtido: 'P10=' + p10.length + '/' + p10b + ' jor=' + jor + '/' + jor2 + ' status=' + a.status + ' bloqueio=' + /P10/.test(b) };
});
caso('X03b', 'Domingo em três estados: não informado / autorizado / vedado (vedado + domingo trabalhado = P07)', () => {
  const c = nova(); stubUI(c, 2027, 2);
  H.setor(c, 'Loja', { modelo: 'supermercado' });
  eq(c, [{ nome: 'Pessoa D1', sexo: 'M', admissao: '2027-02-01', escala: '5x2r' }, { nome: 'Pessoa D2', sexo: 'M', admissao: '2027-02-01', escala: '5x2r' }]);
  c.ST.enquadramento.semInstrumento = false;
  const est = p => { c.ST.instrumentos = [c.novoInstrumento(cctX({ params: p }))]; return c.coletivoEfetivo(2027, 2).domingoAutorizado; };
  const s0 = est({}), s1 = est({ domingoAutorizado: true }), s2 = est({ domingoVedado: true });
  const a = gerarUI(c, 2027, 2);
  const p07 = a.linhas.some(l => l.problemas.some(p => p.regra === 'P07' && /domingo/.test(p.txt)));
  const domTrab = a.linhas.some(l => l.codigos.some((x, i) => new Date(2027, 1, i + 1).getDay() === 0 && c.audTrab(x)));
  const ok = s0 === 'nao_informado' && s1 === 'autorizado' && s2 === 'vedado' && (!domTrab || p07);
  return { ok, esperado: 'nao_informado / autorizado / vedado; com vedado e domingo trabalhado → P07', obtido: [s0, s1, s2].join('/') + ' domingoTrabalhado=' + domTrab + ' P07=' + p07 };
});

/* ---------------- X04 / N03 — aditivo vigente a partir de 15/02 */
caso('X04', 'Aditivo a partir de 15/02: fevereiro bloqueado (P07) até o DP confirmar; confirmado = regra mais restritiva; revogação não é herdada em março', () => {
  const c = nova(); stubUI(c, 2027, 2);
  c.ST.enquadramento.semInstrumento = false; c.CONFIG.regimeCompensatorioCCT = true;
  const P = c.novoInstrumento(cctX({ registro: 'PRINC', params: { intervaloReduzido: true } }));
  const A = c.novoInstrumento(cctX({ tipo: 'ADITIVO', registro: 'AD-15', paiId: P.id, ini: '2027-02-15', fim: '2027-12-31', revoga: ['intervaloReduzido'], params: { regimeCompensatorio: true } }));
  c.ST.instrumentos = [P, A];
  const fev = c.coletivoEfetivo(2027, 2), pend = c.pendenciasGerais(2027, 2).some(p => p.regra === 'P07' && /meio de/.test(p.txt));
  c.ST.enquadramento.parciais = { ['2027-02|' + A.id]: { validador: 'DP teste', base: 'conferido (teste)', ini: '2027-02-01', fim: '2027-02-28' } };
  const fevC = c.coletivoEfetivo(2027, 2), mar = c.coletivoEfetivo(2027, 3);
  const ok = fev.sit.estado === 'parcial' && !fev.regimeCompensatorioCCT && pend
    && fevC.sit.estado === 'vigente' && fevC.regimeCompensatorioCCT === false && fevC.intervaloReduzido === false
    && mar.sit.estado === 'vigente' && mar.regimeCompensatorioCCT === true && mar.intervaloReduzido === false;
  return { ok, esperado: 'fev parcial + P07; confirmado: sem regime e sem intervalo reduzido (mais restritivo); mar: regime do aditivo, intervalo revogado',
           obtido: 'fev=' + fev.sit.estado + '/' + fev.regimeCompensatorioCCT + ' P07=' + pend + ' fevConf=' + fevC.sit.estado + '/reg ' + fevC.regimeCompensatorioCCT + '/intv ' + fevC.intervaloReduzido + ' mar=' + mar.sit.estado + '/reg ' + mar.regimeCompensatorioCCT + '/intv ' + mar.intervaloReduzido };
});

/* ---------------- X05 / N04 — "sem CCT" antigo não mascara instrumento novo */
caso('X05', '"Sem CCT" antigo + instrumento novo (em revisão, parcial, múltiplos): o novo prevalece e exige reconfirmação; registros do DP com vigência e escopo', () => {
  const c = nova(); stubUI(c, 2027, 3);
  c.ST.enquadramento = Object.assign({}, c.ST.enquadramento, { semInstrumento: true, validador: 'DP antigo', validadoEm: '2026-06-01' });
  const s0 = c.situacaoInstrumentos(2027, 3).estado;
  c.ST.instrumentos = [c.novoInstrumento(cctX({ status: 'em_revisao', validador: '' }))];
  const s1 = c.situacaoInstrumentos(2027, 3);
  c.ST.instrumentos = [c.novoInstrumento(cctX({ ini: '2027-03-15' }))];
  const s2 = c.situacaoInstrumentos(2027, 3).estado;
  c.ST.instrumentos = [c.novoInstrumento(cctX({ registro: 'A' })), c.novoInstrumento(cctX({ registro: 'B', categoria: 'outra' }))];
  const s3 = c.situacaoInstrumentos(2027, 3).estado;
  // registros do DP: sem vigência não valem; vigência parcial não vale; escopo por setor
  const reg = { validador: 'DP teste', base: 'acordo (teste)' };
  const v1 = c.registroDPValido(reg, 2027, 3), v2 = c.registroDPValido(Object.assign({ ini: '2027-03-10', fim: '2027-12-31' }, reg), 2027, 3);
  const v3 = c.registroDPValido(Object.assign({ ini: '2027-01-01', fim: '2027-12-31', setores: ['portaria'] }, reg), 2027, 3, 'Loja');
  const v4 = c.registroDPValido(Object.assign({ ini: '2027-01-01', fim: '2027-12-31', setores: ['portaria'] }, reg), 2027, 3, 'Portaria');
  const ok = s0 === 'sem_instrumento' && s1.estado === 'em_revisao' && s1.semCCTIgnorado && /reconfirmar/.test(s1.texto) && s2 === 'parcial' && s3 === 'conflito' && !v1 && !v2 && !v3 && v4;
  return { ok, esperado: 'sem_instrumento → em_revisao (sem CCT ignorado) → parcial → conflito; registro sem vigência/parcial/fora do escopo não vale',
           obtido: [s0, s1.estado, s1.semCCTIgnorado, s2, s3].join('/') + ' reg=' + [v1, v2, v3, v4].join(',') };
});

/* ---------------- X06 / N05 — funcionário desde 2025 com base histórica real */
function baseDez(c, o) {
  const id = c.ST.equipe[0].id;
  const T = { c: 'T', ini: '08:00', fim: '17:00', intervalo: 60 };
  return { meta: { tipo: 'ponto_eletronico', fonte: 'relatório de ponto dez/2026 (fictício)', responsavel: '', dataConferencia: '2027-01-02', obs: '' }, confirmada: false,
    pessoas: { [id]: Object.assign({ matricula: '', nome: c.ST.equipe[0].nome, escala: '5x2', tail: [{ c: 'FER' }, { c: 'DSR' }, { c: 'DSR' }, T, T, T, T], seqDias: 4, seqDomingos: 0, fcAbertos: 0 }, o || {}) } };
}
caso('X06', 'Funcionário desde 2025: sem base → P01; base real incoerente é recusada; base confirmada → sem P01/P08; fevereiro usa a revisão real de janeiro', () => {
  const c = nova(); stubUI(c, 2027, 1);
  H.setor(c, 'Escritório', { modelo: 'escritorio' });
  eq(c, [apta({ nome: 'Pessoa Antiga', admissao: '2025-01-01' })]);
  const a0 = gerarUI(c, 2027, 1), p01a = temRegra(a0, 'P01');
  c.ST.basesHist['2026-12'] = baseDez(c, { seqDias: 2 });
  const eRuim = c.confirmarBaseHist('2026-12', 'DP teste');
  c.ST.basesHist['2026-12'] = baseDez(c);
  const eBom = c.confirmarBaseHist('2026-12', 'DP teste');
  c.salvar(); recarregar(c);
  const ref = c.historicoReferencia(2026, 12);
  const a1 = gerarUI(c, 2027, 1), p01b = temRegra(a1, 'P01'), p08 = c.pendenciasGerais(2027, 1).some(p => p.regra === 'P08');
  const rev = c.marcarRevisada(a1, 'DP teste');
  const a2 = gerarUI(c, 2027, 2), ref2 = c.historicoReferencia(2027, 1);
  const ok = p01a && /dias seguidos/.test(eRuim) && eBom === '' && ref.origem === 'base_real' && !p01b && !p08 && rev === '' && ref2.origem === 'revisada' && !temRegra(a2, 'P01') && !temRegra(a2, 'P08');
  return { ok, esperado: 'P01 sem base; incoerente recusada; confirmada → origem base_real, sem P01/P08; jan revisada de verdade; fev sem P01/P08',
           obtido: 'p01SemBase=' + p01a + ' ruim="' + eRuim.slice(0, 70) + '" bom=' + JSON.stringify(eBom) + ' ref=' + ref.origem + ' P01=' + p01b + ' P08=' + p08 + ' rev=' + JSON.stringify(rev.slice ? rev.slice(0, 80) : rev) + ' fev=' + ref2.origem + '/' + temRegra(a2, 'P01') };
});
caso('X06b', 'Base de backup volta para rascunho (reconfirmar); base adulterada não vale', () => {
  const c = nova(); stubUI(c, 2027, 1);
  H.setor(c, 'Escritório', { modelo: 'escritorio' });
  eq(c, [apta({ nome: 'Pessoa Antiga', admissao: '2025-01-01' })]);
  c.ST.basesHist['2026-12'] = baseDez(c); c.confirmarBaseHist('2026-12', 'DP teste'); c.salvar();
  const v1 = recarregar(c, { backup: true }), b1 = c.ST.basesHist['2026-12'].confirmada;
  c.confirmarBaseHist('2026-12', 'DP teste'); c.salvar();
  const v2 = recarregar(c, { mexer: d => { d.basesHist['2026-12'].pessoas[Object.keys(d.basesHist['2026-12'].pessoas)[0]].tail[6].fim = '23:00'; } });
  const b2 = c.ST.basesHist['2026-12'].confirmada, ref = c.historicoReferencia(2026, 12).origem;
  const ok = !b1 && v1.erros.some(x => /backup/.test(x)) && !b2 && v2.erros.some(x => /hash/.test(x)) && ref !== 'base_real';
  return { ok, esperado: 'backup → rascunho; adulterada → rascunho e não usada', obtido: 'backup=' + b1 + ' adulterada=' + b2 + ' ref=' + ref };
});

/* ---------------- X07 / N05 — admissão no dia 1 */
caso('X07', 'Admissão em 01/02/2027 não pede mês anterior (sem P01); admitido em 2025 sem histórico pede (P01)', () => {
  const { a } = cenarioApto(2027, 2);
  const c2 = nova(); stubUI(c2, 2027, 2); H.setor(c2, 'Escritório', { modelo: 'escritorio' });
  eq(c2, [apta({ admissao: '2025-01-01' })]);
  const a2 = gerarUI(c2, 2027, 2);
  const ok = !temRegra(a, 'P01') && temRegra(a2, 'P01');
  return { ok, esperado: 'dia 1: sem P01; antiga sem histórico: P01', obtido: 'dia1=' + temRegra(a, 'P01') + ' antiga=' + temRegra(a2, 'P01') };
});

/* ---------------- X08 / N06 — 8+ revisões, recarga, backup e cota */
caso('X08', '8 revisões revisadas/substituídas na mesma competência sobrevivem à recarga e ao backup; arquivo acima do limite é recusado sem perda', () => {
  const { c } = cenarioApto(2027, 2);
  for (let i = 0; i < 8; i++) { const a = gerarUI(c, 2027, 2); const e = c.marcarRevisada(a, 'DP teste'); if (e) return { ok: false, esperado: '8 revisões', obtido: 'rev ' + (i + 1) + ': ' + e }; }
  const st0 = c.revisoesDe(2027, 2).map(r => r.status).join(',');
  recarregar(c);
  const st1 = c.revisoesDe(2027, 2).map(r => r.status).join(',');
  c.salvar(); recarregar(c, { backup: true });
  const st2 = c.revisoesDe(2027, 2).map(r => r.status).join(',');
  const nRev = st1.split(',').filter(s => s !== 'rascunho').length;
  // arquivo com 301 revisões numa competência: recusado inteiro, nada muda
  c.salvar(); const antes = c.__mem.get(chave(c));
  const d = JSON.parse(antes); const um = d.revisoes['2027-02'][0]; d.revisoes['2027-02'] = Array.from({ length: 301 }, (x, i) => Object.assign({}, um, { rev: i + 1 }));
  const v = c.validarEstado(d);
  const ok = nRev === 8 && st0 === st1 && st1 === st2 && v.estado === null && /revis/.test(v.erros.join(' ')) && c.__mem.get(chave(c)) === antes;
  return { ok, esperado: '8 confirmadas (1 revisada + 7 substituídas) iguais antes/depois da recarga e do backup; 301 → recusado sem alterar o guardado',
           obtido: 'confirmadas=' + nRev + ' igualRecarga=' + (st0 === st1) + ' igualBackup=' + (st1 === st2) + ' 301=' + (v.estado === null ? 'recusado: ' + v.erros[0] : 'aceito') };
});

/* ---------------- X09 / N07 — revisão importada */
caso('X09', 'Revisão importada de backup: marcada IMPORTADA, divulgação recusada até reconfirmar; depois da reconfirmação, divulga', () => {
  const { c, a } = cenarioApto(2027, 2);
  c.marcarRevisada(a, 'DP teste'); c.salvar(); recarregar(c, { backup: true });
  c.abrirRevisao(2027, 2, 1);
  const e1 = c.registrarDivulgacao(c.ST.atual, '2027-01-25'), marca = c.marcaVersao(c.ST.atual).join(' ');
  const e2 = c.reconfirmarImportada(c.ST.atual, 'DP teste');
  const e3 = c.registrarDivulgacao(c.ST.atual, '2027-01-25');
  recarregar(c); c.abrirRevisao(2027, 2, 1);
  const r = c.revisoesDe(2027, 2)[0];
  const ok = /importada/.test(e1) && /IMPORTADA/.test(marca) && e2 === '' && e3 === '' && r.divulgadaEm === '2027-01-25' && !r.importada && r.reconfirmadaPor === 'DP teste';
  return { ok, esperado: 'divulgação recusada (importada) + marca IMPORTADA; reconfirmada → divulgada e persistida', obtido: 'e1="' + e1.slice(0, 60) + '" marca="' + marca + '" e2=' + JSON.stringify(e2) + ' e3=' + JSON.stringify(e3) + ' div=' + r.divulgadaEm };
});

/* ---------------- X10 / N07 — desatualizada e armazenamento falhando */
caso('X10', 'Divulgação recusada com a escala desatualizada; com o armazenamento falhando, nada é registrado (rollback)', () => {
  const { c, a } = cenarioApto(2027, 2);
  c.marcarRevisada(a, 'DP teste');
  c.ST.equipe[0].hFim = '18:00';
  const e1 = c.registrarDivulgacao(c.ST.atual, '2027-01-25');
  c.ST.equipe[0].hFim = '17:00';
  const set = c.localStorage.setItem; c.localStorage.setItem = () => { throw new Error('QuotaExceededError'); };
  const e2 = c.registrarDivulgacao(c.ST.atual, '2027-01-25');
  c.localStorage.setItem = set;
  const r = c.revisoesDe(2027, 2)[0];
  const ok = /desatualizada/.test(e1) && /guardar/.test(e2) && r.divulgadaEm === '';
  return { ok, esperado: 'recusa por desatualizada; falha de armazenamento → erro e divulgadaEm vazio', obtido: 'e1="' + e1.slice(0, 50) + '" e2="' + e2.slice(0, 60) + '" div=' + JSON.stringify(r.divulgadaEm) };
});

/* ---------------- X11 / N08 — contrato e 12x36 */
caso('X11', 'Contrato 36h com dia real de 8h bloqueia (P10); 40h e 42h com 8h não; 12x36 de 8h e de 13h = P11; 12h sem intervalo = alerta', () => {
  const c = nova(); stubUI(c, 2027, 2);
  H.setor(c, 'Escritório', { modelo: 'escritorio' }); H.setor(c, 'Portaria', { modelo: 'supermercado' });
  const ad = '2027-02-01';
  eq(c, [apta({ nome: 'C36', admissao: ad, cargaSemanal: 36 }), apta({ nome: 'C40', admissao: ad, cargaSemanal: 40 }), apta({ nome: 'C42', admissao: ad, cargaSemanal: 42 }),
         { nome: 'P8', setor: 'Portaria', escala: '12x36', sexo: 'M', admissao: ad, hIni: '07:00', hFim: '15:00', intervalo: 60 },
         { nome: 'P13', setor: 'Portaria', escala: '12x36', sexo: 'M', admissao: ad, hIni: '07:00', hFim: '20:00', intervalo: 60 },
         { nome: 'P12', setor: 'Portaria', escala: '12x36', sexo: 'M', admissao: ad, hIni: '07:00', hFim: '19:00', intervalo: 0 }]);
  const a = gerarUI(c, 2027, 2);
  const g = (n, id) => a.linhas.find(l => l.nome === n).problemas.filter(p => p.regra === id);
  const ok = g('C36', 'P10').length === 1 && !g('C40', 'P10').length && !g('C42', 'P10').length && g('P8', 'P11').length === 1 && g('P13', 'P11').length === 1
    && !g('P12', 'P11').length && g('P12', 'R10').some(p => p.grau === 'al') && a.status !== 'apto';
  return { ok, esperado: 'P10 só no 36h; P11 no 8h e no 13h; 12h sem intervalo = R10 alerta', obtido: ['C36', 'C40', 'C42'].map(n => n + ':P10=' + g(n, 'P10').length).join(' ') + ' ' + ['P8', 'P13', 'P12'].map(n => n + ':P11=' + g(n, 'P11').length).join(' ') + ' P12:R10=' + JSON.stringify(g('P12', 'R10').map(p => p.grau)) };
});

/* ---------------- X12 / N09 — prazo de compensação */
caso('X12', 'Feriado compensado: prazo de 7 dias cumprido; folga 15 dias depois = vencida; sem folga no mês = aberta; mês anterior = entre competências; sem prazo = P04', () => {
  const c = nova();
  const cod = Array(31).fill('M');
  const caso1 = cod.slice(); caso1[0] = 'FER_COMP'; caso1[4] = 'FOLGA_COMP';
  const caso2 = cod.slice(); caso2[0] = 'FER_COMP'; caso2[15] = 'FOLGA_COMP';
  const caso3 = cod.slice(); caso3[24] = 'FER_COMP';
  const caso4 = cod.slice(); caso4[1] = 'FOLGA_COMP';
  const o1 = c.obrigacoesCompensacao('p1', caso1, 2027, 1, 7, []), o2 = c.obrigacoesCompensacao('p1', caso2, 2027, 1, 7, []);
  const o3 = c.obrigacoesCompensacao('p1', caso3, 2027, 1, 7, []), o4 = c.obrigacoesCompensacao('p1', caso4, 2027, 1, 30, ['2026-12-25']);
  // integração no auditor + persistência das obrigações (ID, origem, destino, prazo)
  const c2 = nova(); stubUI(c2, 2027, 1);
  H.setor(c2, 'Loja', { modelo: 'supermercado' });
  eq(c2, [{ nome: 'Pessoa F', sexo: 'M', admissao: '2027-01-01', escala: '5x2r' }]);
  const a = gerarUI(c2, 2027, 1); const l = a.linhas[0];
  l.codigos[0] = 'FER_COMP'; const k = l.codigos.findIndex((x, i) => i > 2 && i < 7 && c2.audTrab(x)); l.codigos[k] = 'FOLGA_COMP';
  const reg0 = c2.ST.enquadramento.prazoFeriado;
  const aud = prazo => { c2.ST.enquadramento.prazoFeriado = prazo ? Object.assign({}, reg0, { dias: prazo }) : null; return c2.comColetivo(2027, 1, () => c2.auditarLinha(l, 2027, 1, a.feriados, c2.CONFIG)); };
  const sem = aud(0).filter(p => p.regra === 'P04'), com = aud(7).filter(p => p.regra === 'P04');
  const h = c2.normalizarHist([c2.linhaHistorico(l)], 31, '2027-01', []);
  const ok = o1.obrig[0].status === 'compensada' && o1.obrig[0].destino === '2027-01-05' && o1.obrig[0].id === 'p1:2027-01-01'
    && o2.obrig[0].status === 'vencida' && o2.orfas.includes(16) && o3.obrig[0].status === 'aberta' && o4.obrig[0].status === 'entre_meses'
    && sem.length === 1 && /prazo/.test(sem[0].txt) && com.length === 0 && h[0].compensacoes && h[0].compensacoes[0].status === 'compensada' && h[0].compensacoes[0].prazo === '2027-01-08' && h[0].compensacoes[0].id === l.id + ':2027-01-01';
  return { ok, esperado: 'compensada (01→05, id p1:2027-01-01); vencida + FC órfã; aberta; entre_meses; sem prazo P04; com 7 dias ok; obrigação persistida',
           obtido: [o1.obrig[0].status, o1.obrig[0].destino, o2.obrig[0].status, o2.orfas, o3.obrig[0].status, o4.obrig[0].status].join('/') + ' semPrazo=' + sem.length + ' com7=' + com.length + ' persist=' + JSON.stringify(h[0].compensacoes) };
});

/* ---------------- X13 / N10 — CCT pelo formulário (validação, abrangência, versão) */
caso('X13', 'CCT manual: sem confirmação de abrangência fica em revisão; validada vale; nova versão não edita a antiga e a substitui ao validar; cláusula não suportada não valida', () => {
  const c = nova(); stubUI(c, 2027, 3);
  ['desenharRegras', 'desenharPlano'].forEach(k => (c[k] = () => {}));
  c.ST.enquadramento.semInstrumento = false;
  const x = c.novoInstrumento(cctX({ status: 'em_revisao', validador: '', escopoTotal: false, params: { prazoCompensacaoDias: 30 } }));
  c.ST.instrumentos = [x];
  c.confirm = () => false; c.prompt = () => 'DP teste';
  const I = id => c.ST.instrumentos.find(i => i.id === id);   // RC2.3.1: ações trabalham em cópia transacional — reler pelo id
  const e1 = c.acaoInstrumento('validar', x.id), s1 = I(x.id).status;
  c.confirm = () => true;
  const e2 = c.acaoInstrumento('validar', x.id), s2 = I(x.id).status, vig = c.situacaoInstrumentos(2027, 3).estado;
  c.acaoInstrumento('novaversao', x.id);
  let nv = c.ST.instrumentos.find(i => i.versaoDe === x.id);
  c.INSTR_EDIT = x.id; const eEdit = c.acaoInstrumento('remover', x.id);
  const e3 = c.acaoInstrumento('validar', nv.id); nv = I(nv.id); const xa = I(x.id);
  const ns = c.novoInstrumento(cctX({ registro: 'NS', status: 'em_revisao', validador: '', escopoTotal: false, naoSuportados: ['banco de horas'] }));
  c.ST.instrumentos.push(ns); const e4 = c.acaoInstrumento('validar', ns.id); const nsa = I(ns.id);
  const ok = /abrangência/.test(e1) && s1 === 'em_revisao' && e2 === '' && s2 === 'validado' && vig === 'vigente' && nv && nv.status === 'validado' && xa.status === 'substituido'
    && /histórico/.test(eEdit) && e3 === '' && c.ST.instrumentos.length === 3 && /não suportada/.test(e4) && nsa.status === 'em_revisao' && c.situacaoInstrumentos(2027, 3).principal.id === nv.id;
  return { ok, esperado: 'em revisão sem abrangência; validada vigente; nova versão validada → antiga substituída (não removível); cláusula não suportada não valida',
           obtido: 'e1="' + (e1 || '').slice(0, 40) + '" s2=' + s2 + ' vig=' + vig + ' antiga=' + xa.status + ' nova=' + (nv && nv.status) + ' remover="' + (eEdit || '').slice(0, 30) + '" ns="' + (e4 || '').slice(0, 40) + '"' };
});

/* ---------------- X15 / N11 — homônimos e mais de 999 pessoas na planilha pseudonimizada */
caso('X15', 'Pseudônimo pelo ID: homônimos recebem códigos distintos; acima de 999 a numeração não se repete', () => {
  const c = nova(); stubUI(c, 2027, 2);
  H.setor(c, 'Loja', { modelo: 'supermercado' });
  eq(c, [{ nome: 'Pessoa Homonima', sexo: 'M' }, { nome: 'Pessoa Homonima', sexo: 'M' }, { nome: 'Outra Pessoa', sexo: 'F' }]);
  const a = gerarUI(c, 2027, 2);
  const xml = c.montarXlsx(a, { pseudo: true }).abas.map(t => t.xml).join('');
  const cods = (xml.match(/Colaborador \d+/g) || []).filter((v, i, s) => s.indexOf(v) === i);
  const homOk = cods.includes('Colaborador 001') && cods.includes('Colaborador 002') && cods.includes('Colaborador 003') && !/Homonima/.test(xml);
  // 1.005 linhas (cópias com IDs distintos) — só a numeração é verificada
  const b = JSON.parse(JSON.stringify(a)); const base = b.linhas[0]; const letras = i => { let s = ''; i += 1; while (i) { s = String.fromCharCode(97 + (i - 1) % 26) + s; i = Math.floor((i - 1) / 26); } return s; };
  b.linhas = Array.from({ length: 1005 }, (x, i) => Object.assign({}, base, { id: 'id_big_' + i, nome: 'Nome Grande ' + letras(i), matricula: String(1001 + i) }));   // matrículas 1001… colidem com os números dos códigos
  const xml2 = c.montarXlsx(b, { pseudo: true }).abas[0].xml;
  const nums = (xml2.match(/Colaborador \d+/g) || []);
  const unicos = new Set(nums).size;
  const ok = homOk && unicos === 1005 && nums.includes('Colaborador 1000') && nums.includes('Colaborador 1005') && !/Nome Grande/.test(xml2) && !/\(mat\.\)/.test(nums.join(''));
  return { ok, esperado: 'homônimos 001/002 distintos; 1.005 códigos únicos (…1000…1005); sem nomes', obtido: 'cods=' + cods.join(',') + ' unicos=' + unicos + ' temNome=' + /Nome Grande/.test(xml2) };
});
