// Matriz de aceite RC 2.1 — T01 a T19 (motor/auditor) + T21/T22 em nível de unidade.
// Uso: node tests/run_tests.js [--json saida.json]
// Os nomes são fictícios. O verificador INDEPENDENTE (abaixo) não usa o auditor do app:
// recalcula as regras a partir dos códigos finais e do histórico por ID.
'use strict';
const H = require('./harness.js');
const fs = require('fs');

const RESULTADOS = [];
function caso(id, titulo, fn) {
  let r;
  try { r = fn(); } catch (e) { r = { ok: false, entrada: '', esperado: '', obtido: 'EXCEÇÃO: ' + (e && e.stack || e) }; }
  RESULTADOS.push(Object.assign({ id, titulo }, r));
  console.log((r.ok ? 'PASS ' : 'FAIL ') + id + ' — ' + titulo + (r.ok ? '' : '\n      esperado: ' + r.esperado + '\n      obtido:   ' + r.obtido));
}

/* ----------------------------------------------------- verificador independente */
const REPOUSO = c => c === 'DSR' || c === 'F';
const FORA = c => c === 'FORA' || c === 'AUS';
const TRAB = H.TRAB;
const iso = (a, m, d) => { const x = new Date(a, m - 1, d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
const fase = dt => dt >= new Date(2027, 11, 16) ? 2 : dt >= new Date(2026, 11, 16) ? 1 : 0;
/** Sequência de dias {data, cod} da pessoa: mês anterior guardado (por ID) + mês atual. */
function linhaDoTempo(ctx, l, ano, mes) {
  const out = [], ant = new Date(ano, mes - 2, 1), kA = ant.getFullYear() + '-' + String(ant.getMonth() + 1).padStart(2, '0');
  const h = (ctx.ST.meses[kA] || []).find(r => r.id && r.id === l.id);
  if (h) h.codigos.forEach((c, i) => out.push({ dt: new Date(ant.getFullYear(), ant.getMonth(), i + 1), cod: c, atual: false }));
  l.codigos.forEach((c, i) => out.push({ dt: new Date(ano, mes - 1, i + 1), cod: c, atual: true }));
  return { dias: out, temHist: !!h };
}
/** Devolve lista de falhas legais (strings) para uma linha. perfil: mulher|comercio|demais. */
function verificar(ctx, l, ano, mes, feriados, perfil) {
  const f = [], { dias } = linhaDoTempo(ctx, l, ano, mes);
  // dias seguidos (≤ 6), inclusive na virada
  let run = 0;
  dias.forEach(x => { run = TRAB(x.cod) ? run + 1 : 0; if (run > 6 && x.atual) f.push('7+ dias seguidos até ' + x.dt.toLocaleDateString('pt-BR')); });
  // repousos por semana seg–dom (semanas inteiras conhecidas)
  if (l.escala !== '12x36') {
    for (let i = 0; i < dias.length; i++) {
      if (dias[i].dt.getDay() !== 1 || i + 6 >= dias.length) continue;
      const sem = dias.slice(i, i + 7);
      if (!sem.some(x => x.atual) || sem.some(x => FORA(x.cod))) continue;
      const exig = fase(sem[6].dt) >= 1 ? 2 : 1, tem = sem.filter(x => REPOUSO(x.cod)).length;
      if (tem < exig) f.push('semana ' + sem[0].dt.toLocaleDateString('pt-BR') + ': ' + tem + ' repouso(s), exige ' + exig);
    }
  }
  // domingos por perfil (janela contínua)
  const max = { mulher: 1, comercio: 2, demais: 3 }[perfil];
  if (max && l.escala !== '12x36') {
    let seq = 0;
    dias.filter(x => x.dt.getDay() === 0).forEach(x => {
      if (FORA(x.cod)) { seq = 0; return; }
      seq = TRAB(x.cod) ? seq + 1 : 0;
      if (seq > max && x.atual) f.push(perfil + ': ' + seq + ' domingos seguidos trabalhados até ' + x.dt.toLocaleDateString('pt-BR'));
    });
  }
  // feriado trabalhado sem tratamento
  l.codigos.forEach((c, i) => { if (feriados.indexOf(iso(ano, mes, i + 1)) !== -1 && ['M', 'T', 'N', 'D', 'P12'].includes(c)) f.push('feriado ' + (i + 1) + ' trabalhado sem tratamento'); });
  return f;
}
const grausDe = l => l.problemas.map(p => p.regra + ':' + p.grau);
const temRegra = (l, r, g) => l.problemas.some(p => p.regra === r && (!g || p.grau === g));
const nova = cfg => { const c = H.carregar(); H.reset(c, cfg); return c; };
function equipe(ctx, lista) { ctx.ST.equipe = lista.map(o => H.func(o)); return ctx.ST.equipe; }
function gerarSeq(ctx, meses) { return meses.map(([a, m]) => ({ a, m, r: H.gerarMes(ctx, a, m) })); }

/* ================================================================ T01 */
caso('T01', 'Datas de vigência da EC 141 e semana de transição', () => {
  const c = nova();
  const d = c.datasPEC(c.CONFIG);
  const f = (a, m, dd) => c.faseNaData(a, m, dd, c.CONFIG);
  const obt = [c.audIso(d.fase1.getFullYear(), d.fase1.getMonth() + 1, d.fase1.getDate()), c.audIso(d.fase2.getFullYear(), d.fase2.getMonth() + 1, d.fase2.getDate()),
    f(2026, 12, 15), f(2026, 12, 16), f(2027, 12, 15), f(2027, 12, 16),
    c.repousosLegaisSemana(2026, 12, 13, c.CONFIG), c.repousosLegaisSemana(2026, 12, 20, c.CONFIG)].join(' ');
  const esp = '2026-12-16 2027-12-16 0 1 1 2 1 2';
  return { ok: obt === esp, entrada: 'LEI; semanas 07–13/12 e 14–20/12/2026', esperado: esp, obtido: obt };
});

/* ================================================================ T02 */
caso('T02', 'Mulher no comércio: nunca 2 domingos seguidos trabalhados (dez/26–fev/27, inclusive bordas)', () => {
  const c = nova();
  H.setor(c, 'Loja', { modelo: 'comercio', min: 0 });
  c.CONFIG.maxFolgaMesmoSetor = 3;
  equipe(c, [{ nome: 'Ana Teste', sexo: 'F' }, { nome: 'Bia Teste', sexo: 'F' }, { nome: 'Caio Teste', sexo: 'M' }, { nome: 'Davi Teste', sexo: 'M' }]);
  const seq = gerarSeq(c, [[2026, 12], [2027, 1], [2027, 2]]);
  const falhas = [];
  seq.forEach(({ a, m, r }) => r.linhas.filter(l => l.sexo === 'F').forEach(l => verificar(c, l, a, m, r.feriados, 'mulher').forEach(x => falhas.push(m + '/' + a + ' ' + l.nome + ': ' + x))));
  const viol = seq.flatMap(({ r }) => r.linhas.flatMap(l => l.problemas.filter(p => p.grau === 'vi').map(p => p.regra)));
  return { ok: !falhas.length && !viol.length, entrada: '2 mulheres + 2 homens, comércio 7 dias, 3 meses seguidos', esperado: '0 falhas independentes, 0 violações', obtido: falhas.length + ' falha(s) ' + falhas.slice(0, 3).join('; ') + ' | violações: ' + viol.join(',') };
});

/* ================================================================ T03 */
caso('T03', 'Homem no comércio: 1 domingo de repouso a cada 3 semanas (jan–fev/2027)', () => {
  const c = nova();
  H.setor(c, 'Loja', { modelo: 'comercio' });
  c.CONFIG.maxFolgaMesmoSetor = 2;
  equipe(c, [{ nome: 'Edu Teste' }, { nome: 'Fabio Teste' }, { nome: 'Gil Teste' }]);
  const seq = gerarSeq(c, [[2026, 12], [2027, 1], [2027, 2]]).slice(1);
  const falhas = [];
  seq.forEach(({ a, m, r }) => r.linhas.forEach(l => verificar(c, l, a, m, r.feriados, 'comercio').forEach(x => falhas.push(m + '/' + a + ' ' + l.nome + ': ' + x))));
  return { ok: !falhas.length, entrada: '3 homens, comércio', esperado: 'nenhuma janela de 3 domingos sem repouso', obtido: falhas.length ? falhas.join('; ') : 'ok' };
});

/* ================================================================ T04 */
caso('T04', 'Demais atividades: preferencialmente 1 domingo a cada 4 semanas, como alerta (R06)', () => {
  const c = nova();
  H.setor(c, 'Curral', { modelo: 'gado' });
  equipe(c, [{ nome: 'Hugo Teste', setor: 'Curral' }, { nome: 'Ivo Teste', setor: 'Curral' }, { nome: 'Jair Teste', setor: 'Curral' }]);
  const seq = gerarSeq(c, [[2026, 12], [2027, 1], [2027, 2]]).slice(1);
  const falhas = [], sev = c.regra('R06').sev;
  seq.forEach(({ a, m, r }) => r.linhas.forEach(l => verificar(c, l, a, m, r.feriados, 'demais').forEach(x => falhas.push(l.nome + ': ' + x))));
  const perfis = seq[0].r.linhas.map(l => l.perfil).join(',');
  return { ok: !falhas.length && sev === 'al' && perfis === 'demais,demais,demais', entrada: '3 homens, gado', esperado: 'perfil demais, R06 = alerta, 0 falhas', obtido: 'perfis=' + perfis + ' sev=' + sev + ' falhas=' + falhas.join('; ') };
});

/* ================================================================ T05 */
caso('T05', '2 mulheres, mínimo 1 trabalhando, máximo 1 de folga', () => {
  const c = nova();
  H.setor(c, 'Caixa', { modelo: 'supermercado', min: 1 });
  c.CONFIG.maxFolgaMesmoSetor = 1;
  equipe(c, [{ nome: 'Kel Teste', sexo: 'F', setor: 'Caixa' }, { nome: 'Lia Teste', sexo: 'F', setor: 'Caixa' }]);
  const seq = gerarSeq(c, [[2026, 12], [2027, 1], [2027, 2]]);
  const prob = [];
  seq.slice(1).forEach(({ a, m, r }) => {
    for (let d = 1; d <= r.dias; d++) {
      const tr = r.linhas.filter(l => TRAB(l.codigos[d - 1])).length;
      if (tr < 1) prob.push(m + '/' + d + ' ninguém trabalhando');
    }
    r.linhas.forEach(l => verificar(c, l, a, m, r.feriados, 'mulher').forEach(x => prob.push(l.nome + ': ' + x)));
    if (r.status === 'inviavel' || r.status === 'violacao') prob.push('status ' + r.status);
  });
  return { ok: !prob.length, entrada: '2 mulheres, 7 dias, min 1/max 1', esperado: 'viável, sempre 1 trabalhando, quinzenal ok', obtido: prob.length ? prob.slice(0, 5).join('; ') : 'ok (' + seq.slice(1).map(x => x.r.status).join(',') + ')' };
});

/* ================================================================ T06 */
caso('T06', '3 mulheres, máximo 1 domingo de folga: inviabilidade explícita', () => {
  const c = nova();
  H.setor(c, 'Caixa', { modelo: 'supermercado', min: 0 });
  c.CONFIG.maxFolgaMesmoSetor = 1;
  equipe(c, [1, 2, 3].map(i => ({ nome: 'Mulher ' + i, sexo: 'F', setor: 'Caixa' })));
  const r = H.gerarMes(c, 2027, 1);
  const s = r.setores[0], dom = s.pre.some(p => p.tipo === 'domingo');
  return { ok: r.status === 'inviavel' && dom, entrada: '3 mulheres, máx. 1 de folga por dia', esperado: 'status inviavel com pré-checagem dominical', obtido: r.status + ' / ' + s.pre.map(p => p.tipo + ': ' + p.txt).join(' | ') };
});

/* ================================================================ T07 */
function cenarioT07() {
  const c = nova();
  H.setor(c, 'Loja', { modelo: 'comercio', min: 1 });
  c.CONFIG.maxFolgaMesmoSetor = 1;
  equipe(c, [{ nome: 'Nei Teste' }, { nome: 'Otto Teste' }, { nome: 'Paulo Teste' }]);
  return { c, seq: gerarSeq(c, [[2026, 12], [2027, 1], [2027, 2], [2027, 3], [2027, 4]]) };
}
caso('T07', '3 homens no comércio, mínimo 1 e máximo 1 (fev–abr/2027, com histórico)', () => {
  const { c, seq } = cenarioT07();
  const prob = [];
  seq.slice(2).forEach(({ a, m, r }) => {
    r.linhas.forEach(l => verificar(c, l, a, m, r.feriados, 'comercio').forEach(x => prob.push(l.nome + ': ' + x)));
    for (let d = 1; d <= r.dias; d++) { const fol = r.linhas.filter(l => !TRAB(l.codigos[d - 1])).length; if (fol > 1) prob.push(m + '/' + d + ': ' + fol + ' de folga'); }
    if (r.status !== 'apto') prob.push(m + '/' + a + ' status ' + r.status);
  });
  return { ok: !prob.length, entrada: '3 homens comércio, min 1, máx 1', esperado: 'apto, ≤1 de folga/dia, 1 domingo a cada 3', obtido: prob.length ? prob.slice(0, 6).join('; ') : 'ok (' + seq.slice(2).map(x => x.r.status).join(',') + ')' };
});
caso('T07b', 'Mesma equipe, semana que cruza dez→jan com feriado em 01/01: conflito tem de ser APONTADO (limitação conhecida)', () => {
  const { c, seq } = cenarioT07();
  const { a, m, r } = seq[1];
  const dias = []; for (let d = 1; d <= r.dias; d++) if (r.linhas.filter(l => !TRAB(l.codigos[d - 1])).length > 1) dias.push(d);
  const apontados = [...new Set(r.linhas.flatMap(l => l.problemas.filter(p => p.regra === 'O01').flatMap(p => p.dias)))].sort((x, y) => x - y);
  const legais = r.linhas.flatMap(l => verificar(c, l, a, m, r.feriados, 'comercio'));
  const ok = JSON.stringify(dias) === JSON.stringify(apontados) && !legais.length && (dias.length === 0 || r.status === 'conflito');
  return { ok, entrada: 'jan/2027 gerado depois de dez/2026', esperado: 'todo dia com 2 de folga aparece como O01 e o status é "conflito"; zero falha legal', obtido: 'dias com excesso=' + JSON.stringify(dias) + ' apontados=' + JSON.stringify(apontados) + ' status=' + r.status + ' falhas legais=' + legais.length };
});

/* ================================================================ T08 */
caso('T08', '4 pessoas, setor 7 dias, máximo 1 de folga: inviável', () => {
  const c = nova();
  H.setor(c, 'Loja', { modelo: 'supermercado' });
  c.CONFIG.maxFolgaMesmoSetor = 1;
  equipe(c, [1, 2, 3, 4].map(i => ({ nome: 'Pessoa ' + i })));
  const r = H.gerarMes(c, 2027, 1);
  const pre = r.setores[0].pre;
  const legais = r.linhas.flatMap(l => l.problemas.filter(p => p.grau === 'vi').map(p => p.regra));
  return { ok: r.status === 'inviavel' && pre.some(p => p.tipo === 'folgas') && !legais.length, entrada: '4×2 repousos = 8 > 7 vagas', esperado: 'inviavel (folgas), sem sacrificar regra legal', obtido: r.status + ' / ' + pre.map(p => p.tipo).join(',') + ' / violações legais: ' + (legais.join(',') || 'nenhuma') };
});

/* ================================================================ T09 */
caso('T09', 'Setor seg–sáb: conversão da 6x1 e feriado nunca trabalhado', () => {
  const c = nova();
  H.setor(c, 'Oficina', { modelo: 'industria', abertos: [1, 2, 3, 4, 5, 6] });
  equipe(c, [{ nome: 'Quim Teste', setor: 'Oficina', escala: '6x1' }, { nome: 'Rui Teste', setor: 'Oficina', escala: '6x1' }]);
  const r = H.gerarMes(c, 2027, 1);
  const prob = [];
  r.linhas.forEach(l => {
    if (l.escala !== '5x2r' && l.escala !== '5x2') prob.push(l.nome + ' escala ' + l.escala);
    H.domingos(2027, 1).forEach(d => { if (TRAB(l.codigos[d - 1])) prob.push(l.nome + ' trabalha domingo ' + d); });
    if (TRAB(l.codigos[0])) prob.push(l.nome + ' trabalha no feriado 01/01');
    if (temRegra(l, 'R15', 'vi')) prob.push('R15');
    verificar(c, l, 2027, 1, r.feriados, 'demais').forEach(x => prob.push(l.nome + ': ' + x));
  });
  return { ok: !prob.length, entrada: '6x1 em setor seg–sáb, jan/2027', esperado: 'convertida, domingo e 01/01 de folga', obtido: prob.join('; ') || 'ok (' + r.linhas.map(l => l.escala + ' 01/01=' + l.codigos[0]).join(', ') + ')' };
});

/* ================================================================ T10 */
caso('T10', 'Setor seg–sex: folgas coincidentes no fim de semana são aceitas', () => {
  const c = nova();
  H.setor(c, 'Escritório', { modelo: 'escritorio', abertos: [1, 2, 3, 4, 5] });
  equipe(c, [1, 2, 3].map(i => ({ nome: 'Adm ' + i, setor: 'Escritório', escala: '5x2' })));
  const r = H.gerarMes(c, 2027, 1);
  const o01 = r.linhas.filter(l => temRegra(l, 'O01')).length, viol = r.linhas.filter(l => l.status === 'violacao').length;
  const fimSemanaJuntos = [2, 3, 9, 10].every(d => r.linhas.every(l => !TRAB(l.codigos[d - 1])));
  return { ok: !o01 && !viol && fimSemanaJuntos, entrada: '3 pessoas 5x2 seg–sex', esperado: 'sem O01 nem violação; todos folgam sáb/dom', obtido: 'O01=' + o01 + ' violações=' + viol + ' fimSemanaJuntos=' + fimSemanaJuntos + ' status=' + r.status };
});

/* ================================================================ T11 */
caso('T11', '07:00–17:00 com 60 min = 9h/dia, 45h/semana (acima de 42h)', () => {
  const c = nova();
  equipe(c, [{ nome: 'Sol Teste', setor: '', escala: '5x2', hIni: '07:00', hFim: '17:00', intervalo: '60' }]);
  const r = H.gerarMes(c, 2027, 1), l = r.linhas[0];
  const semana = l.codigos.slice(3, 10).filter(TRAB).length * l.horasDia[4];
  const r07 = l.problemas.find(p => p.regra === 'R07');
  const mesH = l.horasDia.reduce((s, h, i) => s + (TRAB(l.codigos[i]) ? h : 0), 0);
  return { ok: l.horasDia[4] === 9 && semana === 45 && !!r07 && r07.grau === 'vi' && temRegra(l, 'R08', 'al'), entrada: '07–17, 60 min, 5x2, jan/2027', esperado: '9h/dia, 45h/semana, R07 violação, R08 alerta (1h extra/dia)', obtido: l.horasDia[4] + 'h/dia, ' + semana + 'h/semana (seg 04–dom 10), ' + mesH + 'h no mês; ' + grausDe(l).join(',') };
});

/* ================================================================ T12 */
caso('T12', 'Contratos 40h/42h (8h24) e tempo parcial 4h/5h/6h', () => {
  const c = nova();
  equipe(c, [{ nome: 'Oito', setor: '', escala: '5x2', hIni: '08:00', hFim: '17:00', intervalo: '60' },
             { nome: 'OitoVinte', setor: '', escala: '5x2', hIni: '08:00', hFim: '17:24', intervalo: '60' },
             { nome: 'P4', setor: '', escala: '5x2', carga: 4, hIni: '08:00', hFim: '12:00', intervalo: '0' },
             { nome: 'P5', setor: '', escala: '5x2', carga: 5, hIni: '08:00', hFim: '13:15', intervalo: '15' },
             { nome: 'P6', setor: '', escala: '5x2', carga: 6, hIni: '08:00', hFim: '14:15', intervalo: '15' }]);
  c.CONFIG.jornadaEtapa1 = '8.4';
  const r = H.gerarMes(c, 2027, 2);
  const hs = r.linhas.map(l => l.nome + '=' + l.horasDia[0] + (temRegra(l, 'R07') ? '(R07)' : '')).join(' ');
  const ok1 = r.linhas.every(l => !temRegra(l, 'R07', 'vi')) && r.linhas[1].horasDia[0] === 8.4 && r.linhas[2].horasDia[0] === 4 && r.linhas[4].horasDia[0] === 6;
  // 6h em 6x1 antes da EC: 36h > 30h do tempo parcial
  const c2 = nova(); equipe(c2, [{ nome: 'P6x1', setor: '', escala: '6x1', carga: 6, hIni: '08:00', hFim: '14:15', intervalo: '15' }]);
  const r2 = H.gerarMes(c2, 2026, 11), l2 = r2.linhas[0];
  const ok2 = temRegra(l2, 'R07', 'vi');
  return { ok: ok1 && ok2, entrada: '40h, 42h(8h24), parcial 4/5/6h em fev/2027; parcial 6h em 6x1 nov/2026', esperado: 'sem R07 nos 5; R07 no parcial 36h', obtido: hs + ' | 6x1 parcial: ' + grausDe(l2).join(',') };
});

/* ================================================================ T13 */
caso('T13', '12x36: jan/2027 192h x 186h; jan/2028 limite 177,14h', () => {
  const c = nova();
  equipe(c, [{ nome: 'Porteiro A', setor: '', escala: '12x36', turno: 'D' }]);
  const r = H.gerarMes(c, 2027, 1), l = r.linhas[0];
  const plant = l.codigos.filter(x => TRAB(x)).length, horas = plant * 12;
  const r11 = l.problemas.find(p => p.regra === 'R11');
  const c2 = nova(); equipe(c2, [{ nome: 'Porteiro B', setor: '', escala: '12x36', turno: 'D' }]);
  const l2 = H.gerarMes(c2, 2028, 1).linhas[0];
  const r11b = l2.problemas.find(p => p.regra === 'R11');
  const lim27 = 42 * 31 / 7, lim28 = 40 * 31 / 7;
  const ok = horas === 192 && Math.abs(lim27 - 186) < 1e-9 && !!r11 && /186/.test(r11.txt) && !!r11b && /177,14|177\.14/.test(r11b.txt);
  return { ok, entrada: '12x36 dia sim/dia não, sem supressão', esperado: '16 plantões=192h; R11 cita 186h (2027) e 177,14h (2028)', obtido: plant + ' plantões=' + horas + 'h; R11 2027: ' + (r11 ? r11.txt : '—') + ' | 2028: ' + (r11b ? r11b.txt : '—') };
});

/* ================================================================ T14 */
caso('T14', 'Regime compensatório CCT com 8 repousos no mês: falha (mínimo 9)', () => {
  const c = nova({ regimeCompensatorioCCT: true });
  equipe(c, [{ nome: 'Cct Teste', setor: '', escala: '5x2r' }]);
  const r = H.calcularCompetenciaSafe ? null : c.calcularCompetencia(2027, 1, c.ST.equipe);
  const l = r.linhas[0];
  const rep = [3, 6, 10, 13, 17, 20, 24, 31];
  l.codigos = l.codigos.map((x, i) => rep.includes(i + 1) ? 'DSR' : 'M');
  c.auditarCompetencia(r, 2027, 1, c.CONFIG);
  const r02 = l.problemas.find(p => p.regra === 'R02');
  return { ok: c.minimoRepousosCCT(31) === 9 && !!r02 && r02.grau === 'vi' && /9/.test(r02.txt), entrada: '8 repousos em jan/2027 (31 dias), ≥1 por semana, ≤6 seguidos', esperado: '⌈2×31÷7⌉ = 9 → R02 violação', obtido: 'mínimo=' + c.minimoRepousosCCT(31) + ' R02=' + (r02 ? r02.grau + ' ' + r02.txt : 'ausente') };
});

/* ================================================================ T15 */
caso('T15', 'Feriados: tratamento obrigatório (compensar ou dobro); trabalho sem tratamento é violação', () => {
  const c = nova({ politicaFeriado: 'dobro' });
  H.setor(c, 'Loja', { modelo: 'supermercado' });
  c.CONFIG.maxFolgaMesmoSetor = 2;
  equipe(c, [{ nome: 'Fer A' }, { nome: 'Fer B' }, { nome: 'Fer C' }]);
  H.gerarMes(c, 2026, 11);
  const r = H.gerarMes(c, 2026, 12);
  const falhas = [];
  r.linhas.forEach(l => verificar(c, l, 2026, 12, r.feriados, 'comercio').filter(x => /feriado/.test(x)).forEach(x => falhas.push(l.nome + ' ' + x)));
  const c25 = r.linhas.map(l => l.codigos[24]).join(',');
  const okCod = r.linhas.every(l => ['FER', 'FER_DOBRO', 'FER_COMP', 'DSR', 'F'].includes(l.codigos[24])) && r.linhas.some(l => l.codigos[24] === 'FER_DOBRO');
  // sabotagem: feriado com código de trabalho comum → R13 violação
  const l0 = r.linhas.find(l => l.codigos[24] !== 'FER') || r.linhas[0];
  l0.codigos[24] = 'M';
  c.auditarCompetencia(r, 2026, 12, c.CONFIG);
  return { ok: !falhas.length && okCod && temRegra(l0, 'R13', 'vi'), entrada: '25/12/2026, política "dobro"', esperado: 'trabalhado = FER_DOBRO; não trabalhado = FER/DSR/F; ao forçar "M" → R13', obtido: '25/12=' + c25 + ' falhas=' + falhas.join(';') + ' após sabotagem: ' + grausDe(l0).filter(x => /R13/.test(x)).join(',') };
});

/* ================================================================ T16 */
caso('T16', 'Histórico por ID estável e homônimos', () => {
  const c = nova();
  H.setor(c, 'Loja', { modelo: 'comercio' });
  c.CONFIG.maxFolgaMesmoSetor = 2;
  const eq = equipe(c, [{ nome: 'Maria Silva', sexo: 'F' }, { nome: 'Maria Silva', sexo: 'F' }, { nome: 'João Lima' }]);
  const dez = H.gerarMes(c, 2026, 12);
  const jan = H.gerarMes(c, 2027, 1);
  const okHist = jan.linhas.every(l => { const h = c.audHistorico(l.id, 2027, 1); return h && h.row.id === l.id && h.row.codigos.join() === c.ST.meses['2026-12'].find(x => x.id === l.id).codigos.join(); });
  const semP01 = jan.linhas.every(l => !temRegra(l, 'P01'));
  // renomear não quebra a continuidade
  eq[2].nome = 'João Lima Souza';
  const fev = H.gerarMes(c, 2027, 2);
  const okRen = !temRegra(fev.linhas[2], 'P01');
  // migração de histórico antigo sem ID: homônimos ficam sem ligação
  const est = c.validarEstado({ equipe: eq.map(f => Object.assign({}, f)), meses: { '2027-01': jan.linhas.map(l => ({ nome: l.nome, codigos: l.codigos })) } }).estado;
  const ids = est.meses['2027-01'].map(r => r.id);
  const okMig = !ids[0] && !ids[1] && ids[2] === '' /* nome mudou → sem ligação */;
  const est2 = c.validarEstado({ equipe: [{ id: 'x1', nome: 'Único Nome' }], meses: { '2027-01': [{ nome: 'Único Nome', codigos: jan.linhas[0].codigos }] } }).estado;
  const okUnico = est2.meses['2027-01'][0].id === 'x1';
  return { ok: okHist && semP01 && okRen && okMig && okUnico, entrada: '2 "Maria Silva" + renomeação + migração sem ID', esperado: 'histórico por ID; homônimos nunca misturados; nome único migra', obtido: 'hist=' + okHist + ' semP01=' + semP01 + ' renomear=' + okRen + ' migração homônimos=' + JSON.stringify(ids) + ' único=' + okUnico };
});

/* ================================================================ T17 */
caso('T17', 'Admissão em 23/01/2027 e sexo vazio', () => {
  const c = nova();
  equipe(c, [{ nome: 'Nova Teste', setor: '', escala: '5x2r', sexo: '', admissao: '2027-01-23' }]);
  const r = H.gerarMes(c, 2027, 1), l = r.linhas[0];
  const antes = l.codigos.slice(0, 22).every(x => x === 'FORA'), depois = l.codigos.slice(22).some(TRAB);
  const ok = antes && depois && l.perfil === '' && temRegra(l, 'P02', 'pend') && l.status === 'pendente' && l.sexo === '';
  return { ok, entrada: 'admissão 23/01, sexo ""', esperado: 'dias 1–22 FORA; perfil ""; P02 pendente; nunca vira M', obtido: 'FORA 1–22=' + antes + ' trabalha depois=' + depois + ' perfil="' + l.perfil + '" sexo="' + l.sexo + '" status=' + l.status + ' ' + grausDe(l).join(',') };
});

/* ================================================================ T18 */
caso('T18', 'Almoço, ausência, funcionário único e setor sem ativos', () => {
  const c = nova();
  H.setor(c, 'Balcão', { modelo: 'comercio', intercalarAlmoco: true });
  H.setor(c, 'Vazio', { modelo: 'comercio', min: 1 });
  equipe(c, [{ nome: 'Única Teste', sexo: 'F', setor: 'Balcão', hIni: '08:00', hFim: '17:00', hAlmoco: '12:00', intervalo: '60', ausencias: '2027-01-11..2027-01-15 ferias' },
             { nome: 'Futuro Teste', setor: 'Vazio', admissao: '2027-03-01' }]);
  const r = H.gerarMes(c, 2027, 1);
  const l = r.linhas.find(x => x.nome === 'Única Teste');
  const aus = [11, 12, 13, 14, 15].every(d => l.codigos[d - 1] === 'AUS');
  const alm = (r.almocoTemporal || []).find(x => x.setor === 'Balcão');
  const temVazio = alm && alm.vazios.some(v => v.janela === '12:00–13:00');
  const unico = r.setores.find(s => s.setor === 'Balcão').pre.some(p => p.tipo === 'unico');
  const semFuturo = !r.linhas.some(x => x.nome === 'Futuro Teste');
  return { ok: aus && temVazio && unico && semFuturo, entrada: '1 pessoa em setor 7 dias com almoço intercalado; férias 11–15/01; setor só com admitido em março', esperado: 'AUS 11–15; vazio 12:00–13:00; alerta de pessoa única; setor vazio sem erro', obtido: 'AUS=' + aus + ' almoço=' + JSON.stringify(alm && alm.vazios.slice(0, 1)) + ' único=' + unico + ' sem admitido futuro=' + semFuturo };
});

/* ================================================================ T19 */
caso('T19', 'Importações e backups inválidos ou maliciosos', () => {
  const c = nova();
  const ruim = JSON.parse('{"equipe":[{"nome":"<img src=x onerror=alert(1)>","__proto__":{"poluido":1},"sexo":"X","escala":"9x9","hIni":"99:99","intervalo":"1e9","ausencias":"' + 'A'.repeat(5000) + '"}],'
    + '"meses":{"2027-01":[{"nome":"a","codigos":["<script>"]}],"constructor":[{"x":1}]},"setores":{"__proto__":{"min":1},"loja":{"min":"5e3","abertos":[9,1,1]}},'
    + '"config":{"maxFolgaMesmoSetor":"1;alert(1)","limiteDiasConsecutivos":12,"modoSimulacao":false,"turnos":{"M":{"ini":"<x>","fim":"18:00","intervalo":60}}},"plano":{"__proto__":true,"p1":1}}');
  const v = c.validarEstado(ruim), e = v.estado, f0 = e.equipe[0];
  const checks = {
    semPoluicao: ({}).poluido === undefined && ({}).min === undefined,
    sexoVazio: f0.sexo === '', escalaVazia: f0.escala === '', horaVazia: f0.hIni === '', intervaloLimitado: f0.intervalo === '',
    ausLimitada: f0.ausencias.length <= 500, codigoRejeitado: !e.meses['2027-01'].length, mesInvalidoIgnorado: !('constructor' in e.meses) || !Array.isArray(e.meses.constructor),
    setorLimpo: e.setores.loja.min === 0 /* fora do intervalo → padrão */ && JSON.stringify(e.setores.loja.abertos) === '[1]', maxFolga: e.config.maxFolgaMesmoSetor === 1,
    consecutivosTravados: e.config.limiteDiasConsecutivos === 6, turnoLimpo: e.config.turnos.M.ini === c.PADRAO.turnos.M.ini
  };
  // aplicarBackup inválido não muda nada
  c.ST.equipe = [H.func({ nome: 'Fica' })];
  c.aviso = () => {};
  const okNaoMuda = c.aplicarBackup('{isto não é json') === false && c.aplicarBackup('{"foo":1}') === false && c.ST.equipe.length === 1 && c.ST.equipe[0].nome === 'Fica';
  // importação: 3000 linhas no máximo, sexo desconhecido nunca vira M
  const linhas = [['Nome', 'Sexo']].concat(Array.from({ length: 3500 }, (_, i) => ['Pessoa ' + i, i % 2 ? 'x' : 'feminino']));
  const prep = c.prepararImportacao(linhas);
  const okImp = prep.lista.length === 3000 && prep.lista.filter(f => f.sexo === 'M').length === 0 && prep.msgs.some(m => /3000/.test(m));
  // ZIP gigante é recusado antes de abrir
  let okZip = false; try { c.lerZip(new ArrayBuffer(11 * 1024 * 1024)); } catch (er) { okZip = /10 MB/.test(er.message); }
  const tudo = Object.values(checks).every(Boolean) && okNaoMuda && okImp && okZip;
  return { ok: tudo, entrada: 'JSON com __proto__, XSS, códigos e horários inválidos; backup quebrado; 3500 linhas; ZIP de 11 MB', esperado: 'tudo saneado ou recusado, sem mutação', obtido: JSON.stringify(checks) + ' naoMuda=' + okNaoMuda + ' import=' + okImp + ' zip=' + okZip };
});

/* ================================================================ T21 (unidade) */
caso('T21u', 'Multiempresa: dados separados e migração da chave antiga intacta (localStorage simulado)', () => {
  const mem = new Map();
  const ls = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
  const antigo = JSON.stringify({ equipe: [{ nome: 'Legado Um', sexo: 'M' }], meses: {} });
  mem.set('prisma_escala_clt_v1', antigo);
  const c = H.carregar(); c.localStorage = ls;
  c.carregar();
  const e1 = c.EMPRESA.id, migrou = c.ST.equipe.length === 1 && c.ST.equipe[0].nome === 'Legado Um' && !!c.ST.equipe[0].id;
  const e2 = c.novaEmpresa('Empresa Dois');
  c.ST.equipe.push(H.func({ nome: 'Só Na Dois' })); c.salvar();
  c.carregar(e1);
  const isolada = c.ST.equipe.length === 1 && c.ST.equipe[0].nome === 'Legado Um';
  c.carregar(e2.id);
  const dois = c.ST.equipe.length === 1 && c.ST.equipe[0].nome === 'Só Na Dois';
  const intacta = mem.get('prisma_escala_clt_v1') === antigo;
  return { ok: migrou && isolada && dois && intacta, entrada: 'chave v1 + 2 empresas', esperado: 'migra sem apagar a v1; empresas isoladas', obtido: 'migrou=' + migrou + ' isolada=' + isolada + ' dois=' + dois + ' v1 intacta=' + intacta };
});

/* ================================================================ T22 (unidade) */
caso('T22u', 'Desatualização e edição manual em rascunho', () => {
  const c = nova();
  c.aviso = () => {}; c.desenharGrade = () => {}; c.desenharAuditoria = () => {}; c.desenharMeses = () => {}; c.desenharResumo = () => {}; c.irPara = () => {};
  const mem = new Map(); c.localStorage = { getItem: k => mem.get(k) || null, setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k) };
  H.setor(c, 'Loja', { modelo: 'comercio' }); c.CONFIG.maxFolgaMesmoSetor = 2;
  equipe(c, [{ nome: 'Ed Um' }, { nome: 'Ed Dois' }, { nome: 'Ed Tres' }]);
  c.EMPRESA.id = 'e_teste';
  const els = {}; c.el = s => (els[s] = els[s] || { value: s === '#ano' ? '2027' : s === '#mes' ? '1' : '', textContent: '', innerHTML: '', hidden: false, style: {}, classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } } });
  c.gerar();
  const a = c.ST.atual, fresca = !c.escalaDesatualizada(a);
  const semMotivo = c.editarDia(0, 5, 'DSR', '');
  const idx = a.linhas[0].codigos.findIndex((x, i) => TRAB(x) && i < 6);
  const errOk = c.editarDia(0, idx + 1, 'AUS', 'atestado médico');
  const log = a.log.length === 1 && a.log[0].motivo === 'atestado médico' && a.linhas[0].codigos[idx] === 'AUS' && c.ST.meses['2027-01'][0].codigos[idx] === 'AUS';
  c.ST.equipe[1].hIni = '09:00';
  const stale = c.escalaDesatualizada(a) && c.statusEfetivo(a) === 'desatualizado';
  const bloqueia = c.editarDia(0, 3, 'DSR', 'teste') !== '';
  return { ok: fresca && semMotivo !== '' && errOk === '' && log && stale && bloqueia, entrada: 'gerar jan/2027; editar sem motivo; editar com motivo; mudar horário', esperado: 'fresca; recusa sem motivo; registra e reaudita; vira desatualizada e bloqueia edição', obtido: 'fresca=' + fresca + ' semMotivo="' + semMotivo + '" edição="' + errOk + '" log=' + log + ' stale=' + stale + ' bloqueia=' + bloqueia };
});

/* ================================================================ carga / calendário */
caso('CAL', 'Cobertura de calendário 2026–2028 (40 pessoas, 8 setores): zero falha legal independente', () => {
  const c = nova();
  const mods = ['comercio', 'supermercado', 'restaurante', 'gado', 'leite', 'industria', 'escritorio', 'cafe'];
  mods.forEach((m, i) => H.setor(c, 'S' + i, { modelo: m, min: 0, abertos: m === 'escritorio' ? [1, 2, 3, 4, 5] : m === 'cafe' ? [1, 2, 3, 4, 5, 6] : undefined }));
  c.CONFIG.maxFolgaMesmoSetor = 3;
  const lista = [];
  for (let i = 0; i < 40; i++) lista.push({ nome: 'Carga ' + i, sexo: i % 3 === 0 ? 'F' : 'M', setor: 'S' + (i % 8), turno: i % 5 === 0 ? 'N' : 'M', escala: i % 13 === 0 ? '12x36' : '' });
  equipe(c, lista);
  const falhas = [], t0 = Date.now(); let meses = 0;
  for (let a = 2026; a <= 2028; a++) for (let m = (a === 2026 ? 10 : 1); m <= 12; m++) {
    const r = H.gerarMes(c, a, m); meses++;
    r.linhas.forEach(l => {
      const perf = l.perfil || 'mulher';
      verificar(c, l, a, m, r.feriados, perf === 'demais' ? 'demais' : perf).forEach(x => falhas.push(m + '/' + a + ' ' + l.nome + ': ' + x));
    });
  }
  return { ok: !falhas.length, entrada: 'out/2026–dez/2028 (fev bissexto 2028, viradas de ano, turnos noturnos)', esperado: '0 falhas', obtido: falhas.length + ' falha(s) em ' + meses + ' meses, ' + (Date.now() - t0) + ' ms' + (falhas.length ? ': ' + falhas.slice(0, 5).join('; ') : '') };
});

const pass = RESULTADOS.filter(r => r.ok).length;
console.log('\n' + pass + ' de ' + RESULTADOS.length + ' casos passaram.');
const iJ = process.argv.indexOf('--json');
if (iJ !== -1) fs.writeFileSync(process.argv[iJ + 1], JSON.stringify({ quando: new Date().toISOString(), node: process.version, resultados: RESULTADOS }, null, 2));
process.exitCode = pass === RESULTADOS.length ? 0 : 1;
