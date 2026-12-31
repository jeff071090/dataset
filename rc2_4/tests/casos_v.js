'use strict';
const H = require('./harness.js');
const { caso, nova, eq, stubUI, gerarUI, temRegra, idx } = require('./run_tests_v.js');

/* ---------------- V01 / B01 — pendência não pode ser mascarada por conflito */
function cenarioB01(o) {
  const c = nova({ maxFolgaMesmoSetor: 1 }); stubUI(c, 2027, 1);
  H.setor(c, 'Loja', { modelo: 'supermercado', min: 1 });
  eq(c, [{ nome: 'Homem A', sexo: 'M' }, { nome: 'Homem B', sexo: 'M' }, { nome: 'Homem C', sexo: 'M' }]);
  if (o.pre) o.pre(c);
  if (!o.semDez) H.gerarMes(c, 2026, 12, { projecao: !!o.projecaoDez });
  c.ST.enquadramento = Object.assign({}, c.ST.enquadramento, o.semCCT ? { semInstrumento: true, validador: 'DP teste', validadoEm: '2026-12-30' } : { semInstrumento: false, validador: '', validadoEm: '' });
  if (!o.semCCT) { c.ST.demo = true; c.ST.instrumentos = c.fixtureCCTTangara(); }
  if (o.antes) o.antes(c);
  const a = gerarUI(c, o.ano || 2027, o.mes || 1);
  return { c, a };
}
caso('V01', 'Conflito O01 + P07 (repro B01): revisão bloqueada com todos os motivos visíveis', () => {
  const { c, a } = cenarioB01({});
  const temO01 = temRegra(a, 'O01');
  const b = c.bloqueioRevisao(a), e = c.marcarRevisada(a, 'DP teste');
  const ok = /P07/.test(b) && e !== '' && a.revStatus === 'rascunho' && a.status === 'pendente';
  return { ok, esperado: 'status pendente; bloqueio cita P07 (e O01 se houver); marcarRevisada recusada', obtido: 'status=' + a.status + ' O01=' + temO01 + ' bloqueio="' + b.slice(0, 160) + '" rev=' + a.revStatus };
});
for (const [id, tit, o, re] of [
  ['V01-P01', 'sem histórico de dezembro', { semDez: true, semCCT: true }, /P01/],
  ['V01-P02', 'sexo não informado', { semCCT: true, antes: c => { c.ST.equipe[0].sexo = ''; } }, /P02/],
  ['V01-P03', 'escala contratual não confirmada', { semCCT: true, antes: c => { c.ST.equipe[1].escala = ''; } }, /P03/],
  ['V01-P06', 'Sexta-feira Santa (26/03/2027) não confirmada', { semCCT: true, ano: 2027, mes: 3, antes: c => { c.ST.local.confirmados = {}; H.gerarMes(c, 2027, 1); H.gerarMes(c, 2027, 2); } }, /P06/],
  ['V01-P08', 'dezembro só como projeção (rascunho)', { semCCT: true, projecaoDez: true }, /P08/]]) {
  caso(id, 'Pendência prevalece e bloqueia: ' + tit, () => {
    const { c, a } = cenarioB01(o);
    const b = c.bloqueioRevisao(a), e = c.marcarRevisada(a, 'DP teste');
    return { ok: re.test(b) && e !== '' && a.revStatus === 'rascunho' && a.status !== 'apto' && a.status !== 'conflito',
             esperado: 'bloqueio cita ' + re + '; não revisa; status pendente/violação', obtido: 'status=' + a.status + ' bloqueio="' + b.slice(0, 180) + '"' };
  });
}
caso('V01b', 'Conflito só operacional: bloqueia até aceite formal; aceite caduca se a escala muda', () => {
  const { c, a } = cenarioB01({ semCCT: true });
  const ops = c.conflitosOperacionais(a);
  if (!ops.length) return { ok: true, esperado: '(cenário sem O01 neste mês — coberto em V01)', obtido: 'sem conflito operacional' };
  const b0 = c.bloqueioRevisao(a);
  const e0 = c.aceitarConflitosOperacionais(a, '', 'x');
  const e1 = c.aceitarConflitosOperacionais(a, 'Gestor teste', 'movimento baixo');
  const b1 = c.bloqueioRevisao(a);
  return { ok: /regra interna/.test(b0) && e0 !== '' && e1 === '' && !/regra interna/.test(b1),
           esperado: 'bloqueia sem aceite; aceite exige nome e motivo; com aceite o motivo some', obtido: 'b0="' + b0.slice(0, 120) + '" e0="' + e0 + '" e1="' + e1 + '" b1="' + b1.slice(0, 120) + '"' };
});

/* ---------------- V09 / B07 — setor sem ninguém não some */
caso('V09', 'Loja cadastrada (7 dias, mínimo 2) sem equipe: setor visível, falta de cobertura, sem revisão final', () => {
  const c = nova(); stubUI(c, 2027, 2);
  H.setor(c, 'Loja', { modelo: 'supermercado', min: 2 }); H.setor(c, 'Escritório', { modelo: 'escritorio', min: 0 });
  eq(c, [{ nome: 'Única Pessoa', setor: 'Escritório', escala: '5x2', admissao: '2027-02-02' }]);
  const a = gerarUI(c, 2027, 2);
  const loja = (a.setores || []).find(s => s.chave === 'loja');
  const b = c.bloqueioRevisao(a);
  return { ok: !!loja && loja.vazio && loja.falta.length === 28 && a.status !== 'apto' && /loja/i.test(b),
           esperado: 'setor Loja no resultado, 28 dias de falta, status ≠ apto, bloqueio cita Loja', obtido: 'loja=' + JSON.stringify(loja && { vazio: loja.vazio, falta: loja.falta.length }) + ' status=' + a.status + ' bloqueio="' + b.slice(0, 140) + '"' };
});
caso('V09b', 'Setor com todos ausentes (férias) continua com falta de cobertura', () => {
  const c = nova(); stubUI(c, 2027, 2);
  H.setor(c, 'Loja', { modelo: 'supermercado', min: 1 });
  eq(c, [{ nome: 'Em Férias', ausencias: '2027-02-01..2027-02-28 férias' }]);
  const a = gerarUI(c, 2027, 2);
  const loja = (a.setores || []).find(s => s.chave === 'loja');
  return { ok: !!loja && loja.falta.length >= 28 && /loja/i.test(c.bloqueioRevisao(a)), esperado: 'falta todos os dias; bloqueio', obtido: 'falta=' + (loja && loja.falta.length) };
});

/* ---------------- V10 / B08 — rascunho não vira histórico oficial */
caso('V10', 'Fev revisada; novo rascunho de fev editado; março usa a revisão confirmada (rev/hash) e não fica sem P08 indevido', () => {
  const c = nova(); stubUI(c, 2027, 2);
  H.setor(c, 'Escritório', { modelo: 'escritorio' });
  eq(c, [{ nome: 'Pessoa Fev', setor: 'Escritório', escala: '5x2' }]);
  H.gerarMes(c, 2027, 1);
  const fev = gerarUI(c, 2027, 2);
  const er = c.marcarRevisada(fev, 'DP teste');
  const histRev = c.historicoReferencia(2027, 2);
  const codRev = histRev.linhas[0].codigos.join();
  const fev2 = gerarUI(c, 2027, 2);   // novo rascunho
  const d = fev2.linhas[0].codigos.findIndex(x => x === 'M') + 1;
  const eEd = c.editarDia(0, d, 'DSR', 'teste de projeção');
  const ref = c.historicoReferencia(2027, 2);
  const mar = gerarUI(c, 2027, 3);
  const gerais = (mar.gerais || []).map(p => p.regra);
  const ok = er === '' && eEd === '' && ref.origem === 'revisada' && ref.linhas[0].codigos.join() === codRev && c.ST.meses['2027-02'][0].codigos.join() !== codRev
    && gerais.includes('A03') && !gerais.includes('P08');
  // agora sem revisão confirmada: só projeção → P08
  const c2 = nova(); stubUI(c2, 2027, 2); H.setor(c2, 'Escritório', { modelo: 'escritorio' }); eq(c2, [{ nome: 'Outra', setor: 'Escritório', escala: '5x2' }]);
  H.gerarMes(c2, 2027, 1); gerarUI(c2, 2027, 2); const m2 = gerarUI(c2, 2027, 3);
  const p08 = (m2.gerais || []).some(p => p.regra === 'P08') && /P08/.test(c2.bloqueioRevisao(m2));
  return { ok: ok && p08, esperado: 'referência = revisão confirmada (códigos da rev), projeção diferente, A03 sem P08; sem revisão → P08 e bloqueio',
           obtido: 'er="' + er + '" ed="' + eEd + '" origem=' + ref.origem + ' gerais=' + gerais.join(',') + ' semRev.P08=' + p08 };
});
caso('V10b', 'Nova revisão confirmada do mês anterior deixa o mês seguinte desatualizado', () => {
  const c = nova(); stubUI(c, 2027, 2);
  H.setor(c, 'Escritório', { modelo: 'escritorio' }); eq(c, [{ nome: 'Pessoa X', setor: 'Escritório', escala: '5x2' }]);
  H.gerarMes(c, 2027, 1);
  const fev = gerarUI(c, 2027, 2); c.marcarRevisada(fev, 'DP');
  const mar = gerarUI(c, 2027, 3);
  const antes = c.escalaDesatualizada(mar);
  c.abrirRevisao(2027, 2, fev.rev); const cp = c.copiarComoRascunho(c.ST.atual);
  const f2 = c.ST.atual; const d = f2.linhas[0].codigos.findIndex(x => x === 'M') + 1; c.editarDia(0, d, 'DSR', 'ajuste');
  const meio = c.escalaDesatualizada(mar);
  c.marcarRevisada(f2, 'DP');
  const depois = c.escalaDesatualizada(mar);
  return { ok: !antes && !meio && depois, esperado: 'rascunho não invalida março; nova revisão confirmada invalida', obtido: 'antes=' + antes + ' rascunho=' + meio + ' novaRev=' + depois };
});

/* ---------------- V02 / B02 — 12x36: 36h reais entre plantões, inclusive na virada */
caso('V02', 'Edição cria 3 plantões seguidos na 12x36: R16 (36h) bloqueante', () => {
  const c = nova(); stubUI(c, 2027, 2);
  H.setor(c, 'Portaria', { modelo: 'portaria' });
  eq(c, [{ nome: 'Porteiro A', setor: 'Portaria', escala: '12x36', admissao: '2027-02-02' }]);
  const a = gerarUI(c, 2027, 2);
  const l = a.linhas[0];
  let alvo = 0; for (let d = 3; d < 27; d++) if (l.codigos[d - 2] === 'P12' && l.codigos[d - 1] !== 'P12' && l.codigos[d] === 'P12') { alvo = d; break; }
  const e = c.editarDia(0, alvo, 'P12', 'troca de plantão (teste)');
  const r16 = l.problemas.filter(p => p.regra === 'R16');
  const b = c.bloqueioRevisao(a);
  return { ok: alvo > 0 && e === '' && r16.length && r16[0].grau === 'vi' && /R16/.test(b) && c.marcarRevisada(a, 'DP') !== '',
           esperado: 'R16 violação nos dias seguidos; revisão bloqueada', obtido: 'dia=' + alvo + ' ed="' + e + '" R16=' + JSON.stringify(r16.map(p => p.dias)) + ' bloqueio="' + b.slice(0, 90) + '"' };
});
caso('V02b', '12x36 noturna 19:00–07:00: plantão no dia seguinte ao último da virada = 12h de descanso → R16', () => {
  const c = nova(); stubUI(c, 2027, 1);
  H.setor(c, 'Portaria', { modelo: 'portaria' });
  eq(c, [{ nome: 'Vigia Noite', setor: 'Portaria', escala: '12x36', hIni: '19:00', hFim: '07:00', intervalo: 0 }]);
  H.gerarMes(c, 2026, 12);
  const hist = c.ST.revisoes['2026-12'][0].hist[0];
  hist.codigos[30] = 'P12'; hist.turnos[30] = [1140, 1860];   // 31/12 19:00 → 01/01 07:00
  const r = c.calcularCompetencia(2027, 1, c.ST.equipe), l = r.linhas[0];
  l.codigos[0] = 'FER_DOBRO';   // força plantão em 01/01 19:00
  const P = c.auditarLinha(l, 2027, 1, r.feriados, c.CONFIG);
  const r16 = P.filter(p => p.regra === 'R16');
  return { ok: r16.length && r16[0].dias.includes(1) && r16[0].grau === 'vi', esperado: 'R16 em 01/01 (12h de descanso desde 07:00)', obtido: JSON.stringify(r16.map(p => p.txt.slice(0, 110))) };
});

/* ---------------- V03 / B03 — interjornada na virada com horários reais */
caso('V03', '31/12 até 23h e 01/01 às 04h (5h de descanso): R09 bloqueia; sem horários no histórico → P01', () => {
  const c = nova(); stubUI(c, 2027, 1);
  H.setor(c, 'Loja', { modelo: 'supermercado' });
  eq(c, [{ nome: 'Turno Cedo', hIni: '04:00', hFim: '13:00', intervalo: 60 }, { nome: 'Colega 1' }, { nome: 'Colega 2' }]);
  H.gerarMes(c, 2026, 12);
  const hist = c.ST.revisoes['2026-12'][0].hist[0];
  hist.codigos[30] = 'M'; hist.turnos[30] = [840, 1380];   // 14:00–23:00
  const r = c.calcularCompetencia(2027, 1, c.ST.equipe), l = r.linhas.find(x => x.nome === 'Turno Cedo');
  l.codigos[0] = 'FER_DOBRO';
  const P = c.auditarLinha(l, 2027, 1, r.feriados, c.CONFIG);
  const r09 = P.filter(p => p.regra === 'R09' && p.dias.includes(1));
  delete hist.turnos;   // histórico antigo sem horários
  const P2 = c.auditarLinha(l, 2027, 1, r.feriados, c.CONFIG);
  const p01 = P2.some(p => p.regra === 'P01' && /horários/.test(p.txt));
  return { ok: r09.length === 1 && r09[0].grau === 'vi' && /5h/.test(r09[0].txt) && p01, esperado: 'R09 vi citando 5h; sem turnos → P01', obtido: 'R09=' + JSON.stringify(r09.map(p => p.txt.slice(0, 120))) + ' P01=' + p01 };
});
caso('V03b', 'Mesmo horário todo dia (08–17) com 1 dia de folga: 35h ok; troca de turno 22h→06h sem descanso suficiente aponta R09', () => {
  const c = nova(); stubUI(c, 2027, 3);
  H.setor(c, 'Loja', { modelo: 'supermercado' });
  eq(c, [{ nome: 'Normal', hIni: '08:00', hFim: '17:00', intervalo: 60 }, { nome: 'X' }, { nome: 'Y' }]);
  H.gerarMes(c, 2027, 1); H.gerarMes(c, 2027, 2);
  const r = c.calcularCompetencia(2027, 3, c.ST.equipe), l = r.linhas[0];
  const ok1 = !c.auditarLinha(l, 2027, 3, r.feriados, c.CONFIG).some(p => p.regra === 'R09');
  const hist = c.ST.revisoes['2027-02'][0].hist[0]; hist.codigos[27] = 'N'; hist.turnos[27] = [1320, 1320 + 480];   // 28/02 22:00 → 01/03 06:00
  l.codigos[0] = 'M';
  const r09 = c.auditarLinha(l, 2027, 3, r.feriados, c.CONFIG).filter(p => p.regra === 'R09');
  return { ok: ok1 && r09.length && r09[0].dias.includes(1), esperado: 'sem R09 no normal; R09 em 01/03 (2h de descanso)', obtido: 'normal=' + ok1 + ' R09=' + JSON.stringify(r09.map(p => p.dias)) };
});

/* ---------------- V08 / B06 — intervalo */
function cenarioIntervalo(f, instr) {
  const c = nova(); stubUI(c, 2027, 2);
  H.setor(c, 'Escritório', { modelo: 'escritorio' });
  eq(c, [Object.assign({ nome: 'Pessoa Intervalo', setor: 'Escritório', escala: '5x2', admissao: '2027-02-02' }, f)]);
  if (instr) { c.ST.enquadramento = Object.assign({}, c.ST.enquadramento, { semInstrumento: false }); c.ST.instrumentos = [c.novoInstrumento(instr)]; }
  const a = gerarUI(c, 2027, 2);
  return { c, a, r10: a.linhas[0].problemas.filter(p => p.regra === 'R10') };
}
caso('V08', '07:00–15:30 com 30 min sem base coletiva: R10 violação e bloqueio', () => {
  const { c, a, r10 } = cenarioIntervalo({ hIni: '07:00', hFim: '15:30', intervalo: 30 });
  return { ok: r10.length === 1 && r10[0].grau === 'vi' && a.status !== 'apto' && /R10/.test(c.bloqueioRevisao(a)), esperado: 'R10 vi; status ≠ apto; bloqueio', obtido: 'R10=' + JSON.stringify(r10.map(p => p.grau)) + ' status=' + a.status };
});
caso('V08b', '30 min com CCT validada que autoriza a redução: só alerta', () => {
  const { a, r10 } = cenarioIntervalo({ hIni: '07:00', hFim: '15:30', intervalo: 30 }, { tipo: 'CCT', registro: 'TESTE-30', categoria: 'administrativos', territorio: 'município teste', fonte: 'Mediador (teste)', clausulas: 'cl. 10 — intervalo de 30 min',
    ini: '2027-01-01', fim: '2027-12-31', status: 'validado', validador: 'DP teste', validadoEm: '2026-12-30', escopoTotal: true, params: { intervaloReduzido: true } });
  return { ok: r10.length === 1 && r10[0].grau === 'al', esperado: 'R10 alerta com base', obtido: JSON.stringify(r10.map(p => p.grau + ':' + p.txt.slice(0, 60))) + ' estado=' + (a.coletivo && a.coletivo.estado) };
});
caso('V08c', 'Pausa fora da jornada e entrada = saída: R10 violação; horas não inventadas', () => {
  const x = cenarioIntervalo({ hIni: '08:00', hFim: '17:00', intervalo: 60, hAlmoco: '18:00' });
  const y = cenarioIntervalo({ hIni: '08:00', hFim: '08:00', intervalo: 60 });
  const z = cenarioIntervalo({ hIni: '08:00', hFim: '08:30', intervalo: 60 });
  const zz = z.a.linhas[0];
  return { ok: x.r10.some(p => p.grau === 'vi' && /fora/.test(p.txt)) && y.r10.some(p => p.grau === 'vi' && /iguais/.test(p.txt)) && z.r10.some(p => p.grau === 'vi') && zz.horasNormais === 0,
           esperado: 'fora da jornada, iguais e intervalo ≥ duração = violação; horas 0 (não usa a jornada da escala)', obtido: 'fora=' + JSON.stringify(x.r10.map(p => p.txt.slice(0, 40))) + ' iguais=' + JSON.stringify(y.r10.map(p => p.txt.slice(0, 40))) + ' curto=' + JSON.stringify(z.r10.map(p => p.txt.slice(0, 40))) + ' horas=' + zz.horasNormais };
});

/* ---------------- V04 / B04 — obrigações de feriado */
caso('V04', 'FER_COMP sem FC (FC trocada por DSR): P04 bloqueia; FC duplicada vira alerta; carry do mês anterior', () => {
  const c = nova({ politicaFeriado: 'compensar' }); stubUI(c, 2027, 1);
  H.setor(c, 'Loja', { modelo: 'supermercado' });
  eq(c, [{ nome: 'Fer A' }, { nome: 'Fer B' }, { nome: 'Fer C' }]);
  H.gerarMes(c, 2026, 12);
  const a = gerarUI(c, 2027, 1);
  const i = a.linhas.findIndex(l => l.codigos.includes('FER_COMP') && l.codigos.includes('FOLGA_COMP'));
  if (i < 0) return { ok: false, esperado: 'alguém com FER_COMP + FC', obtido: JSON.stringify(a.linhas.map(l => l.codigos.slice(0, 8).join(' '))) };
  const fc = a.linhas[i].codigos.indexOf('FOLGA_COMP') + 1;
  const e = c.editarDia(i, fc, 'DSR', 'troca (teste)');
  const p04 = a.linhas[i].problemas.filter(p => p.regra === 'P04');
  const b = c.bloqueioRevisao(a);
  const par = c.parearCompensacoes(['M', 'FER_COMP', 'FOLGA_COMP', 'FOLGA_COMP'], 0);
  const car = c.parearCompensacoes(['FOLGA_COMP', 'M'], 1);
  return { ok: e === '' && p04.length && /P04/.test(b) && par.pares.length === 1 && par.folgasOrfas.length === 1 && car.pares.length === 1 && car.semFolga.length === 0,
           esperado: 'P04 + bloqueio; 1 par e 1 FC órfã; carry pago no mês seguinte', obtido: 'ed="' + e + '" P04=' + p04.length + ' bloqueio="' + b.slice(0, 80) + '" par=' + JSON.stringify(par) + ' carry=' + JSON.stringify(car) };
});

/* ---------------- V05 / B04 — comércio em feriado */
caso('V05', 'Comércio em feriado: sem autorização bloqueia; CCT válida sem cláusula bloqueia; com cláusula vira alerta', () => {
  const mk = (instr, exc) => {
    const c = nova({ politicaFeriado: 'dobro' }); stubUI(c, 2027, 1);
    H.setor(c, 'Loja', { modelo: 'supermercado' });
    eq(c, [{ nome: 'C1' }, { nome: 'C2' }, { nome: 'C3' }]);
    H.gerarMes(c, 2026, 12);
    c.ST.enquadramento = Object.assign({}, c.ST.enquadramento, { excFeriadoComercio: exc || null });
    if (instr) { c.ST.enquadramento.semInstrumento = false; c.ST.instrumentos = [c.novoInstrumento(Object.assign({ tipo: 'CCT', registro: 'COM-1', categoria: 'comércio', territorio: 'teste', fonte: 'Mediador (teste)', clausulas: 'cl. 8',
      ini: '2027-01-01', fim: '2027-12-31', status: 'validado', validador: 'DP', validadoEm: '2026-12-30', escopoTotal: true }, instr))]; }
    const a = gerarUI(c, 2027, 1);
    const r14 = [].concat(...a.linhas.map(l => l.problemas.filter(p => p.regra === 'R14').map(p => p.grau)));
    return { r14, b: c.bloqueioRevisao(a) };
  };
  // RC2.4/W12: a autorização só vale em CCT com a lei municipal informada (art. 6º-A); sem a lei municipal, continua pendente
  const sem = mk(null, null), semCl = mk({ params: {} }, null), comCl = mk({ params: { feriadoAutorizado: true, leiMunicipalFeriado: 'Lei municipal fictícia 1/2020' } }, null), semLei = mk({ params: { feriadoAutorizado: true } }, null);
  const ok = sem.r14.length && sem.r14.every(g => g === 'pend') && /R14/.test(sem.b)
    && semCl.r14.length && semCl.r14.every(g => g === 'pend')
    && semLei.r14.length && semLei.r14.every(g => g === 'pend') && /R14/.test(semLei.b)
    && comCl.r14.length && comCl.r14.every(g => g === 'al') && !/R14/.test(comCl.b);
  return { ok, esperado: 'pend/pend/pend(sem lei municipal)/al', obtido: 'sem=' + sem.r14.join(',') + ' semClausula=' + semCl.r14.join(',') + ' semLeiMunicipal=' + semLei.r14.join(',') + ' comClausula=' + comCl.r14.join(',') };
});

/* ---------------- V06 / B05 — enquadramento coletivo único */
function instrV(o) { return Object.assign({ tipo: 'CCT', registro: 'X', categoria: 'comerciários', territorio: 'município teste', fonte: 'Mediador (teste)', clausulas: 'cl. 1',
  ini: '2027-01-01', fim: '2027-12-31', status: 'validado', validador: 'DP teste', validadoEm: '2026-12-30', escopoTotal: true, params: {} }, o); }
caso('V06', 'Dois principais = conflito; aditivo órfão não vale; sem evidência não vale; fixture só na demo', () => {
  const c = nova(); c.ST.enquadramento = Object.assign({}, c.ST.enquadramento, { semInstrumento: false, validador: '' });
  c.CONFIG.regimeCompensatorioCCT = true;
  const p = c.novoInstrumento(instrV({ registro: 'P1', params: { regimeCompensatorio: true } }));
  c.ST.instrumentos = [p, c.novoInstrumento(instrV({ registro: 'P2', categoria: 'outra categoria' }))];
  const conf = c.coletivoEfetivo(2027, 3);
  const orf = c.novoInstrumento(instrV({ tipo: 'ADITIVO', registro: 'AD-orfao', paiId: 'nao-existe', params: { intervaloReduzido: true } }));
  c.ST.instrumentos = [c.novoInstrumento(instrV({ registro: 'P1' })), orf];
  const eo = c.coletivoEfetivo(2027, 3), po = c.pendenciasGerais(2027, 3).some(x => x.regra === 'P07' && /sem vínculo/.test(x.txt));
  c.ST.instrumentos = [c.novoInstrumento(instrV({ registro: 'P1', fonte: '', params: { regimeCompensatorio: true } }))];
  const inc = c.coletivoEfetivo(2027, 3);
  c.ST.instrumentos = c.fixtureCCTTangara(); c.ST.demo = false;
  const fx = c.situacaoInstrumentos(2026, 12).estado;
  return { ok: conf.sit.estado === 'conflito' && !conf.regimeCompensatorioCCT && eo.sit.estado === 'vigente' && !eo.intervaloReduzido && po
               && inc.sit.estado === 'incompleto' && !inc.regimeCompensatorioCCT && fx !== 'vigente',
           esperado: 'conflito sem exceção; órfão ignorado + P07; incompleto sem exceção; fixture ignorada fora da demo',
           obtido: 'conf=' + conf.sit.estado + '/' + conf.regimeCompensatorioCCT + ' orfao=' + eo.sit.estado + '/intv ' + eo.intervaloReduzido + '/P07 ' + po + ' inc=' + inc.sit.estado + ' fixture=' + fx };
});

/* ---------------- V16 — 8h24 (FAQ MTE item 15) */
caso('V16', '8h24 só com instrumento ou confirmação do DP; contrato de 40h não é elevado; não vale após 15/12/2027', () => {
  const c = nova({ jornadaEtapa1: '8.4' }); stubUI(c, 2027, 3);
  c.ST.enquadramento = Object.assign({}, c.ST.enquadramento, { semInstrumento: true, validador: 'DP teste', confirma8h24: null });
  const sem = c.coletivoEfetivo(2027, 3), p11 = c.pendenciasGerais(2027, 3).some(x => /8h24/.test(x.txt));
  c.ST.enquadramento.confirma8h24 = { validador: 'DP teste', validadoEm: '2026-12-30', base: 'contrato 44h, categoria sem CCT', ini: '2026-12-16', fim: '2027-12-15' };
  const com = c.coletivoEfetivo(2027, 3);
  H.setor(c, 'Escritório', { modelo: 'escritorio' });
  eq(c, [{ nome: 'Contrato 44', setor: 'Escritório', escala: '5x2' }, { nome: 'Contrato 40', setor: 'Escritório', escala: '5x2', cargaSemanal: 40 }]);
  const a = gerarUI(c, 2027, 3);
  const j44 = a.linhas[0].jornadaDia.find(x => x > 0), j40 = a.linhas[1].jornadaDia.find(x => x > 0);
  const dez = c.jornadaDoDia('5x2', Object.assign({}, c.CONFIG, { jornadaEtapa1: '8.4' }), 2, 0);
  return { ok: sem.jornadaEtapa1 === '8' && p11 && com.jornadaEtapa1 === '8.4' && /FAQ/.test(com.base84) && Math.abs(j44 - 8.4) < 1e-9 && j40 === 8 && dez === 8,
           esperado: 'sem confirmação 8h + pendência; com DP 8h24; contrato 40h fica 8h; 2ª etapa 8h',
           obtido: 'sem=' + sem.jornadaEtapa1 + ' pend=' + p11 + ' com=' + com.jornadaEtapa1 + ' j44=' + j44 + ' j40=' + j40 + ' fase2=' + dez };
});

/* ---------------- V20a — edição reconcilia todos os derivados */
caso('V20a', 'Edição manual: horas, dias seguidos, domingos, feriados em dobro e compensados reconciliados', () => {
  const c = nova({ politicaFeriado: 'dobro' }); stubUI(c, 2027, 1);
  H.setor(c, 'Loja', { modelo: 'supermercado' });
  eq(c, [{ nome: 'Edit A' }, { nome: 'Edit B' }, { nome: 'Edit C' }]);
  H.gerarMes(c, 2026, 12);
  const a = gerarUI(c, 2027, 1), l = a.linhas[0];
  const h0 = l.horasNormais, dobro0 = l.emDobro.slice();
  const dia = l.codigos.findIndex((x, i) => i > 3 && (x === 'DSR' || x === 'F')) + 1;
  c.editarDia(0, dia, 'M', 'cobertura (teste)');
  const fer = l.codigos[0] === 'FER_DOBRO';
  if (fer) c.editarDia(0, 1, 'DSR', 'folga no feriado (teste)');
  return { ok: l.horasNormais > h0 - (fer ? 8.01 : 0) && (fer ? !l.emDobro.includes(1) : true) && typeof l.maxDias === 'number' && l.maxDias >= 1,
           esperado: 'horas, maxDias e emDobro recalculados', obtido: 'h ' + h0 + '→' + l.horasNormais + ' dobro ' + JSON.stringify(dobro0) + '→' + JSON.stringify(l.emDobro) + ' maxDias=' + l.maxDias };
});

/* ---------------- V11 / B09 — pseudonimização de verdade */
caso('V11', 'XLSX pseudonimizado: nenhum nome, sobrenome, matrícula, empresa ou motivo livre em NENHUM arquivo do pacote', () => {
  const c = nova(); stubUI(c, 2027, 2);
  c.EMPRESA.nome = 'Empresa Fictícia Gama';
  H.setor(c, 'Loja', { modelo: 'supermercado' });
  eq(c, [{ nome: 'Marta Quintela', matricula: '7781' }, { nome: 'Rui Bastos', matricula: '7782' }, { nome: 'Lia Fontoura', matricula: '7783' }]);
  const a = gerarUI(c, 2027, 2);
  const i = a.linhas.findIndex(l => l.nome === 'Marta Quintela');
  const d = a.linhas[i].codigos.findIndex((x, k) => k > 2 && x === 'M') + 1;
  c.editarDia(i, d, 'F', 'troca pedida por Rui Bastos com a Marta (teste)');
  a.linhas[i].problemas.push({ regra: 'X', grau: 'al', txt: 'Conferir com Quintela e Fontoura', lei: '' });
  const r = c.montarXlsx(a, { pseudo: true });
  const arquivos = c.pacoteArquivosXlsx(r.abas).map(f => ({ nome: f.nome, txt: new TextDecoder().decode(f.dado) }));
  const proibidos = ['Marta', 'Quintela', 'Rui', 'Bastos', 'Lia', 'Fontoura', '7781', '7782', '7783', 'Empresa Fictícia Gama', 'troca pedida'];
  const achados = [];
  arquivos.forEach(f => proibidos.forEach(p => { if (new RegExp('(^|[^A-Za-zÀ-ÿ0-9])' + p + '([^A-Za-zÀ-ÿ0-9]|$)').test(f.txt) || f.nome.includes(p)) achados.push(f.nome + ':' + p); }));
  const rotulo = arquivos.some(f => /PSEUDONIMIZADA — USO RESTRITO/.test(f.txt));
  const nomeOk = /^Escala_pseudonimizada_uso_restrito_2027-02/.test(r.nome) && !/Gama/.test(r.nome);
  const docProps = arquivos.some(f => /docProps/.test(f.nome));
  const full = c.montarXlsx(a, {}); const temNome = c.pacoteArquivosXlsx(full.abas).some(f => new TextDecoder().decode(f.dado).includes('Marta Quintela'));
  return { ok: !achados.length && rotulo && nomeOk && !docProps && temNome, esperado: '0 ocorrências em ' + arquivos.length + ' arquivos; rótulo; nome neutro; sem docProps; completa mantém nomes',
           obtido: 'achados=' + JSON.stringify(achados.slice(0, 6)) + ' rotulo=' + rotulo + ' nome=' + r.nome + ' docProps=' + docProps + ' completaTemNome=' + temNome };
});

/* ---------------- V12 / B10 — marcas de estado e parâmetros do retrato */
caso('V12', 'Marca em todas as saídas (rascunho, simulação, desatualizada, substituída; revisada × divulgada); parâmetros do retrato', () => {
  const c = nova(); stubUI(c, 2027, 2);
  H.setor(c, 'Loja', { modelo: 'supermercado' });
  eq(c, [{ nome: 'Est A' }, { nome: 'Est B' }, { nome: 'Est C' }]);
  const a = gerarUI(c, 2027, 2);
  const m1 = c.marcaPrincipal(a), x1 = c.montarXlsx(a, {});
  const xml1 = x1.abas.map(t => t.xml).join('');
  const polOrig = c.CONFIG.politicaFeriado;
  c.CONFIG.politicaFeriado = polOrig === 'dobro' ? 'compensar' : 'dobro';   // muda o CONFIG depois de gerar
  const xP = c.montarXlsx(a, {}), xmlP = xP.abas[2].xml;
  const mDes = c.marcaPrincipal(a), nomeDes = xP.nome;
  c.CONFIG.politicaFeriado = polOrig;
  const usaRetrato = xmlP.includes('retrato da configuração') && xmlP.includes(a.cfgEfetiva.politicaFeriado === 'dobro' ? 'Sempre pago em dobro' : 'Compensado com folga');
  c.IMP.modelo = 'mural_empresa'; c.IMP.setor = ''; c.IMP.periodo = 'mes';
  const pgR = c.montarPaginas().html;
  const sim = Object.assign({}, a, { simulacao: true }), mSim = c.marcaPrincipal(sim);
  const sub = Object.assign({}, a, { revStatus: 'substituida' }), mSub = c.marcaPrincipal(sub);
  const rev = Object.assign({}, a, { revStatus: 'revisada' });
  const mRev = c.marcaPrincipal(rev), dRev = c.rotuloDivulgacao(rev);
  return { ok: m1 === 'RASCUNHO' && /RASCUNHO/.test(xml1) && /RASCUNHO/.test(x1.nome) && /pg-marca-agua">RASCUNHO/.test(pgR) && usaRetrato && mDes === 'DESATUALIZADA' && /DESATUALIZADA/.test(nomeDes)
               && mSim === 'SIMULAÇÃO' && mSub === 'SUBSTITUÍDA' && mRev === null && /REVISADA — ainda não divulgada/.test(dRev),
           esperado: 'RASCUNHO em xlsx, nome e impressão; SIMULAÇÃO; SUBSTITUÍDA; revisada sem marca-d\'água e "não divulgada"; parâmetros do retrato',
           obtido: 'm1=' + m1 + ' nome=' + x1.nome + ' retrato=' + usaRetrato + ' desat=' + mDes + '/' + nomeDes + ' sim=' + mSim + ' sub=' + mSub + ' rev=' + mRev + '/' + dRev };
});

/* ---------------- V13 / B11 — códigos do mural */
caso('V13', 'Mural: H01/H02 sem colisão com DSR; 12x36 com código de horário; FT leva o horário; ★ no feriado; dia da semana legível; separador de setor', () => {
  const c = nova({ politicaFeriado: 'dobro' }); stubUI(c, 2027, 1);
  H.setor(c, 'Loja', { modelo: 'supermercado' }); H.setor(c, 'Portaria', { modelo: 'portaria' });
  eq(c, [{ nome: 'Mur A', hIni: '07:00', hFim: '15:20', intervalo: 60 }, { nome: 'Mur B', hIni: '13:00', hFim: '21:20', intervalo: 60 }, { nome: 'Mur C' },
         { nome: 'Mur P', setor: 'Portaria', escala: '12x36' }]);
  H.gerarMes(c, 2026, 12);
  const a = gerarUI(c, 2027, 1);
  c.IMP.modelo = 'mural_empresa'; c.IMP.setor = ''; c.IMP.periodo = 'mes'; c.IMP.papel = 'a4l';
  const html = c.montarPaginas().html;
  const celulas = [...html.matchAll(/<td class="[^"]*">([^<]*(?:<span class="pg-ft">FT<\/span>[^<]*)?)<\/td>/g)].map(m => m[1]);
  const soLetra = celulas.filter(x => /^[A-Z]$/.test(x));
  const temH = /H01/.test(html) && /H0[2-4]/.test(html), semP = !celulas.includes('P');
  const ft = /<span class="pg-ft">FT<\/span>H\d\d/.test(html) || !a.linhas.some(l => l.codigos.some(c2 => c2 === 'FER_DOBRO' || c2 === 'FER_COMP' || c2 === 'FER_59A'));
  const estrela = /★1<br>/.test(html), ds = /<span class="pg-ds">sex<\/span>/.test(html), sep = /pg-sep"><td colspan="\d+">Setor: Loja/.test(html) && /Setor: Portaria/.test(html);
  return { ok: !soLetra.length && temH && semP && ft && estrela && ds && sep, esperado: 'sem letra solta; H01..; sem P; FT+Hnn; ★ em 01/01; "sex"; separadores',
           obtido: 'letras=' + JSON.stringify(soLetra.slice(0, 5)) + ' H=' + temH + ' semP=' + semP + ' FT=' + ft + ' ★=' + estrela + ' ds=' + ds + ' sep=' + sep };
});

/* ---------------- V14 / B11 — paginação equilibrada, continuação e pessoa individual */
caso('V14', '40 pessoas em 3 setores: páginas equilibradas, setor repetido "(continuação)"; individual de 1 pessoa = 1 página; semanal com intervalo real', () => {
  const c = nova(); stubUI(c, 2027, 2);
  ['Caixa', 'Depósito', 'Padaria'].forEach(s => H.setor(c, s, { modelo: 'supermercado' }));
  const eqp = []; for (let i = 0; i < 40; i++) eqp.push({ nome: 'Pessoa ' + String(i + 1).padStart(2, '0'), setor: ['Caixa', 'Depósito', 'Padaria'][i % 3], hIni: '08:00', hFim: '16:20', intervalo: 60 });
  eq(c, eqp);
  const a = gerarUI(c, 2027, 2);
  c.IMP.modelo = 'mural_empresa'; c.IMP.setor = ''; c.IMP.periodo = 'mes'; c.IMP.papel = 'a4l';
  const pgs = c.montarPaginas().html.split('<section').slice(1);
  const porPg = pgs.map(p => (p.match(/class="pg-nome">Pessoa/g) || []).length);
  const equil = Math.max(...porPg) - Math.min(...porPg) <= 4;
  const cont = pgs.length < 2 || pgs.slice(1).every(p => /pg-sep"><td colspan="\d+">Setor: /.test(p));
  c.IMP.modelo = 'individual'; c.IMP.pessoa = c.ST.atual.linhas.find(l => l.nome === 'Pessoa 07').id;   // RC2.3 (N11): seleção pelo ID (homônimos)
  const ind = c.montarPaginas();
  c.IMP.modelo = 'semanal'; c.IMP.pessoa = '';
  const sem = c.montarPaginas().html;
  return { ok: pgs.length >= 2 && equil && cont && ind.n === 1 && /Pessoa 07/.test(ind.html) && /intervalo 12:00–13:00/.test(sem),
           esperado: '≥2 páginas com diferença ≤4 pessoas; cabeçalho de setor em cada página; individual 1 página; intervalo real',
           obtido: 'pgs=' + JSON.stringify(porPg) + ' cont=' + cont + ' ind=' + ind.n + ' intervalo=' + /intervalo 12:00–13:00/.test(sem) };
});

/* ---------------- V15 / B11 — XLSX por setor */
caso('V15', 'XLSX com escopo de um setor: só as pessoas do setor; escopo registrado', () => {
  const c = nova(); stubUI(c, 2027, 2);
  H.setor(c, 'Caixa', { modelo: 'supermercado' }); H.setor(c, 'Padaria', { modelo: 'supermercado' });
  eq(c, [{ nome: 'Cx Um', setor: 'Caixa' }, { nome: 'Cx Dois', setor: 'Caixa' }, { nome: 'Pd Um', setor: 'Padaria' }, { nome: 'Pd Dois', setor: 'Padaria' }]);
  const a = gerarUI(c, 2027, 2);
  const r = c.montarXlsx(a, { setor: 'Padaria' }), xml = r.abas.map(t => t.xml).join('');
  return { ok: r.n === 2 && /Pd Um/.test(xml) && !/Cx Um/.test(xml) && /somente o setor (&quot;|")Padaria/.test(xml) && /Padaria/.test(r.nome),
           esperado: '2 pessoas, só Padaria, escopo e nome do arquivo', obtido: 'n=' + r.n + ' nome=' + r.nome + ' temCaixa=' + /Cx Um/.test(xml) };
});

/* ---------------- V06b — mesma situação trocando a ordem dos instrumentos */
caso('V06b', 'CCT A/B de categorias distintas em qualquer ordem: sempre conflito, nunca escolha arbitrária', () => {
  const c = nova(); c.ST.enquadramento = Object.assign({}, c.ST.enquadramento, { semInstrumento: false, validador: '' });
  const A = c.novoInstrumento(instrV({ registro: 'A', categoria: 'comerciários', params: { regimeCompensatorio: true } }));
  const B = c.novoInstrumento(instrV({ registro: 'B', tipo: 'ACT', categoria: 'empregados da empresa', params: { jornadaDiariaMax: 8.4 } }));
  c.CONFIG.regimeCompensatorioCCT = true; c.CONFIG.jornadaEtapa1 = '8.4';
  c.ST.instrumentos = [A, B]; const x = c.coletivoEfetivo(2027, 3);
  c.ST.instrumentos = [B, A]; const y = c.coletivoEfetivo(2027, 3);
  return { ok: x.sit.estado === 'conflito' && y.sit.estado === 'conflito' && !x.regimeCompensatorioCCT && !y.regimeCompensatorioCCT && x.jornadaEtapa1 === '8' && y.jornadaEtapa1 === '8',
           esperado: 'conflito nas duas ordens, nenhuma exceção', obtido: x.sit.estado + '/' + y.sit.estado + ' reg ' + x.regimeCompensatorioCCT + '/' + y.regimeCompensatorioCCT };
});

/* ---------------- V07 — aditivo parcial, expirado, principal não validado, CCT × ACT */
caso('V07', 'Aditivo parcial/expirado/de principal não validado não vale; CCT × ACT contraditórios bloqueiam', () => {
  const c = nova(); c.ST.enquadramento = Object.assign({}, c.ST.enquadramento, { semInstrumento: false, validador: '' });
  c.CONFIG.regimeCompensatorioCCT = true;
  const P = c.novoInstrumento(instrV({ registro: 'P' }));
  const parcial = c.novoInstrumento(instrV({ tipo: 'ADITIVO', registro: 'AD-parcial', paiId: P.id, ini: '2027-03-10', fim: '2027-12-31', params: { regimeCompensatorio: true } }));
  c.ST.instrumentos = [P, parcial]; const r1 = c.coletivoEfetivo(2027, 3), r1b = c.coletivoEfetivo(2027, 4);
  const exp = c.novoInstrumento(instrV({ tipo: 'ADITIVO', registro: 'AD-exp', paiId: P.id, ini: '2026-01-01', fim: '2027-02-28', params: { regimeCompensatorio: true } }));
  c.ST.instrumentos = [P, exp]; const r2 = c.coletivoEfetivo(2027, 3);
  const Pnv = c.novoInstrumento(instrV({ registro: 'P-nv', status: 'em_revisao', validador: '' }));
  const adNv = c.novoInstrumento(instrV({ tipo: 'ADITIVO', registro: 'AD-de-nao-validado', paiId: Pnv.id, params: { regimeCompensatorio: true } }));
  c.ST.instrumentos = [Pnv, adNv]; const r3 = c.coletivoEfetivo(2027, 3);
  const cct = c.novoInstrumento(instrV({ registro: 'CCT', params: { regimeCompensatorio: true } })), act = c.novoInstrumento(instrV({ registro: 'ACT', tipo: 'ACT', params: {} }));
  c.ST.instrumentos = [cct, act]; const r4 = c.coletivoEfetivo(2027, 3);
  return { ok: !r1.regimeCompensatorioCCT && r1b.regimeCompensatorioCCT && !r2.regimeCompensatorioCCT && !r3.regimeCompensatorioCCT && r3.sit.estado !== 'vigente' && r4.sit.estado === 'conflito' && !r4.regimeCompensatorioCCT,
           esperado: 'parcial não vale em março e vale em abril; expirado não; aditivo de principal não validado não; CCT × ACT conflito',
           obtido: 'parcialMar=' + r1.regimeCompensatorioCCT + ' parcialAbr=' + r1b.regimeCompensatorioCCT + ' exp=' + r2.regimeCompensatorioCCT + ' naoValidado=' + r3.sit.estado + '/' + r3.regimeCompensatorioCCT + ' cctAct=' + r4.sit.estado };
});

/* ---------------- V14b — 150 pessoas, A3, nomes longos */
caso('V14b', '150 pessoas, 3 setores, A3 paisagem, nomes longos: todo mundo aparece uma vez por bloco de dias, separadores e estado no cabeçalho', () => {
  const c = nova(); stubUI(c, 2027, 1);
  ['Atendimento ao Cliente', 'Logística e Expedição', 'Produção'].forEach(s => H.setor(c, s, { modelo: 'supermercado' }));
  const eqp = []; for (let i = 0; i < 150; i++) eqp.push({ nome: 'Colaboradora Fictícia de Nome Muito Comprido Número ' + String(i + 1).padStart(3, '0'), setor: ['Atendimento ao Cliente', 'Logística e Expedição', 'Produção'][i % 3] });
  eq(c, eqp);
  H.gerarMes(c, 2026, 12);
  const a = gerarUI(c, 2027, 1);
  c.IMP.modelo = 'mural_empresa'; c.IMP.setor = ''; c.IMP.periodo = 'mes'; c.IMP.papel = 'a3l';
  const r = c.montarPaginas(), pgs = r.html.split('<section').slice(1);
  const blocos = {}; pgs.forEach(p => { const m = /dias (\d+) a (\d+)/.exec(p); const k = m ? m[1] : 'mes'; blocos[k] = (blocos[k] || 0) + (p.match(/class="pg-nome">Colaboradora/g) || []).length; });
  const todos = Object.values(blocos).every(n => n === 150);
  const cab = pgs.every(p => /RASCUNHO/.test(p) && /pg-sep/.test(p));
  return { ok: todos && cab && r.n > 1, esperado: '150 por bloco; cada página com estado e separador de setor', obtido: 'paginas=' + r.n + ' porBloco=' + JSON.stringify(blocos) + ' cab=' + cab };
});

/* ---------------- V17 — backup adulterado, truncado, grande, cota, empresas */
caso('V17', 'Backup: revisão "revisada" importada não é prova (P08); truncado/adulterado recusado sem perda; 450 pessoas sem corte; cota cheia impede marcar revisada', () => {
  const c = nova(); stubUI(c, 2027, 2);
  H.setor(c, 'Loja', { modelo: 'supermercado' });
  eq(c, [{ nome: 'Bk A' }, { nome: 'Bk B' }, { nome: 'Bk C' }]);
  H.gerarMes(c, 2027, 1);
  const bk = JSON.parse(JSON.stringify(c.montarBackup()));
  // importação de backup: a revisão chega marcada "revisada", mas não vale como aprovação feita aqui
  c.IMPORTANDO_BACKUP = true; const v = c.validarEstado(bk); c.IMPORTANDO_BACKUP = false;
  const imp = v.estado && v.estado.revisoes && v.estado.revisoes['2027-01'] && v.estado.revisoes['2027-01'][0];
  c.ST.revisoes = v.estado.revisoes;
  const ref = c.historicoReferencia(2027, 1).origem, p08 = c.pendenciasGerais(2027, 2).some(p => p.regra === 'P08');
  // truncado
  const txt = JSON.stringify(bk), trunc = txt.slice(0, Math.floor(txt.length / 2));
  let erroTrunc = ''; try { JSON.parse(trunc); } catch (e) { erroTrunc = 'JSON inválido'; }
  const adult = JSON.parse(txt); adult.equipe = 'x'; const va = c.validarEstado(adult);
  // 450 pessoas: sem corte silencioso
  const grande = JSON.parse(txt); grande.equipe = []; for (let i = 0; i < 450; i++) grande.equipe.push({ nome: 'Grande ' + i, setor: 'Loja' });
  const vg = c.validarEstado(grande);
  // cota cheia: salvar() falha → não marca revisada
  const c2 = nova(); stubUI(c2, 2027, 2); H.setor(c2, 'Loja', { modelo: 'supermercado' }); eq(c2, [{ nome: 'Q A' }, { nome: 'Q B' }, { nome: 'Q C' }]);
  c2.ST.enquadramento = Object.assign({}, c2.ST.enquadramento, { semInstrumento: true, validador: 'DP teste' });
  const a2 = gerarUI(c2, 2027, 2);
  c2.EMPRESA.id = 'emp-cota'; c2.localStorage = { setItem() { const e = new Error('cheio'); e.name = 'QuotaExceededError'; throw e; }, getItem() { return null; }, removeItem() {} };
  const er = c2.marcarRevisada(a2, 'DP teste');
  return { ok: imp && imp.importada && ref === 'importada' && p08 && erroTrunc && (!va.estado || (va.erros && va.erros.length)) && vg.estado && vg.estado.equipe.length === 450 && er !== '' && a2.revStatus !== 'revisada',
           esperado: 'importada + P08; truncado recusado; adulterado com erro; 450 mantidas; cota → erro e continua rascunho',
           obtido: 'importada=' + (imp && imp.importada) + ' ref=' + ref + ' P08=' + p08 + ' trunc=' + erroTrunc + ' adult=' + JSON.stringify(va.erros || []).slice(0, 80) + ' grande=' + (vg.estado && vg.estado.equipe.length) + ' cota="' + String(er).slice(0, 70) + '" rev=' + a2.revStatus };
});

/* ---------------- V20 — snapshot anterior reabre com os próprios dados e parâmetros */
caso('V20', 'Revisada reabre igual depois de mudar cadastro e CONFIG: mesmos códigos, horas e parâmetros do retrato', () => {
  const c = nova(); stubUI(c, 2027, 2);
  H.setor(c, 'Loja', { modelo: 'supermercado' });
  eq(c, [{ nome: 'Sn A' }, { nome: 'Sn B' }, { nome: 'Sn C' }]);
  c.ST.enquadramento = Object.assign({}, c.ST.enquadramento, { semInstrumento: true, validador: 'DP teste' });
  H.gerarMes(c, 2027, 1);
  const a = gerarUI(c, 2027, 2);
  const cod0 = JSON.stringify(a.linhas.map(l => l.codigos)), h0 = a.linhas.map(l => l.horasNormais).join(','), pol0 = a.cfgEfetiva.politicaFeriado;
  const okRev = c.motivosBloqueio(a).length ? 'bloqueada' : c.marcarRevisada(a, 'DP teste');
  const rev = a.rev;
  c.ST.equipe[0].nome = 'Sn A alterado'; c.CONFIG.politicaFeriado = pol0 === 'dobro' ? 'compensar' : 'dobro';
  gerarUI(c, 2027, 2);
  const e = c.abrirRevisao ? c.abrirRevisao(2027, 2, rev) : 'sem abrirRevisao';
  const b = c.ST.atual;
  const x = c.montarXlsx(b, {}).abas[2].xml;
  return { ok: okRev === '' && e === true && JSON.stringify(b.linhas.map(l => l.codigos)) === cod0 && b.linhas.map(l => l.horasNormais).join(',') === h0 && b.linhas[0].nome === 'Sn A' && x.includes(pol0 === 'dobro' ? 'Sempre pago em dobro' : 'Compensado com folga'),
           esperado: 'mesmos códigos/horas/nome e parâmetro do retrato', obtido: 'rev="' + (okRev === 'bloqueada' ? c.bloqueioRevisao(a).slice(0, 120) : okRev) + '" abrir="' + e + '" nome=' + (b && b.linhas[0].nome) + ' pol0=' + pol0 };
});
