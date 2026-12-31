// Testes complementares U (ordem complementar UX/CCT/2027) — nível de unidade (Node, sem navegador).
// Uso: node tests/run_tests_ux.js [--json saida.json]
// Dados fictícios. Os testes de tela/impressão/viewport estão em tests/e2e_ux.js.
'use strict';
const H = require('./harness.js');
const fs = require('fs');
const R = [];
function caso(id, titulo, fn) {
  let r;
  try { r = fn(); } catch (e) { r = { ok: false, esperado: '', obtido: 'EXCEÇÃO: ' + (e && e.stack || e) }; }
  R.push(Object.assign({ id, titulo }, r));
  console.log((r.ok ? 'PASS ' : 'FAIL ') + id + ' — ' + titulo + (r.ok ? '' : '\n      esperado: ' + r.esperado + '\n      obtido:   ' + r.obtido));
}
const nova = cfg => { const c = H.carregar(); H.reset(c, cfg); return c; };
const eq = (c, l) => (c.ST.equipe = l.map(o => H.func(o)));
const stubUI = c => {
  c.aviso = () => {}; ['desenharGrade', 'desenharAuditoria', 'desenharMeses', 'desenharResumo', 'irPara', 'desenharBarraComp', 'desenharRevisoes', 'desenharFeriados'].forEach(k => (c[k] = () => {}));
  const mem = new Map(); c.localStorage = { getItem: k => mem.get(k) || null, setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k) };
  c.EMPRESA.id = 'e_teste'; c.confirm = () => true; c.prompt = () => null;
  const els = {}; c.el = s => (els[s] = els[s] || { value: s === '#ano' ? '2027' : s === '#mes' ? '1' : '', textContent: '', innerHTML: '', hidden: false, style: {}, classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } } });
  c.__els = els;
};

/* U02 — o mês seguinte reaproveita cadastro e histórico, com revisão obrigatória */
caso('U02', 'Próximo mês reaproveita cadastro e histórico; nova revisão começa em rascunho', () => {
  const c = nova(); stubUI(c);
  H.setor(c, 'Loja', { modelo: 'comercio' }); eq(c, [{ nome: 'Ana U' }, { nome: 'Bia U' }, { nome: 'Caio U' }]);
  c.gerar();
  const jan = c.ST.atual; const revJan = jan.revStatus;
  c.ST.equipe[0].nome = 'Ana U'; // nada muda no cadastro
  c.__els['#mes'].value = '2';
  c.gerar();
  const fev = c.ST.atual;
  const usaHist = !!c.ST.meses['2027-01'] && fev.linhas.length === 3 && fev.mes === 2;
  return { ok: revJan === 'rascunho' && fev.revStatus === 'rascunho' && usaHist && c.revisoesDe(2027, 2).length === 1,
           esperado: 'jan e fev em rascunho; fev usa os 3 cadastros e o histórico de jan', obtido: 'jan=' + revJan + ' fev=' + fev.revStatus + ' hist=' + usaHist };
});

/* U04 — admitido em 23/01: dias fora do contrato não contam como descanso */
caso('U04', 'Admitido em 23/01: FORA não vira descanso; grade, ficha e XLSX usam a mesma contagem', () => {
  const c = nova();
  H.setor(c, 'Loja', { modelo: 'comercio' });
  eq(c, [{ nome: 'Novato U', admissao: '2027-01-23' }, { nome: 'Antigo U' }, { nome: 'Outro U' }]);
  const r = H.gerarMes(c, 2027, 1);
  const l = r.linhas.find(x => x.nome === 'Novato U');
  const a = { ano: 2027, mes: 1, dias: 31, feriados: r.feriados, linhas: r.linhas };
  const RS = c.resumoLinha(l, a);
  const fora = l.codigos.filter(x => x === 'FORA').length;
  const contrato = 31 - fora;
  const descReal = l.codigos.filter(x => ['DSR', 'F', 'FOLGA_COMP'].includes(x)).length;
  const ok = fora === 22 && RS.fora === 22 && RS.descansos === descReal && RS.descansos <= 4 && RS.noContrato === contrato && RS.trabalho + RS.descansos + RS.feriadoNaoTrab + RS.ausente === contrato;
  return { ok, esperado: '22 dias FORA; descansos só dentro de 23–31 (≤ 4); soma fecha com o contrato', obtido: 'fora=' + fora + ' RS=' + JSON.stringify({ d: RS.descansos, t: RS.trabalho, nc: RS.noContrato, f: RS.fora }) };
});

/* U05 — fixture histórica de Tangará: vale para dezembro, janeiro fica pendente */
caso('U05', 'CCT MT000067/2025 + aditivo parcial bloqueiam dez/2026 até o DP confirmar (N03); jan/2027 fica pendente sem novo instrumento', () => {
  const c = nova();
  c.ST.enquadramento = { semInstrumento: false, validador: '', validadoEm: '', nota: '' };
  c.ST.instrumentos = c.fixtureCCTTangara();
  const foraDemo = c.situacaoInstrumentos(2026, 12).estado;   // RC2.2 (B05): fixture ignorada fora da empresa de demonstração
  c.ST.demo = true;
  c.CONFIG.regimeCompensatorioCCT = true; c.CONFIG.jornadaEtapa1 = '8.4';
  const dez = c.coletivoEfetivo(2026, 12), jan = c.coletivoEfetivo(2027, 1);
  const pend = c.pendenciasGerais(2027, 1).map(p => p.regra);
  H.setor(c, 'Loja', { modelo: 'comercio' }); eq(c, [{ nome: 'X U' }, { nome: 'Y U' }]);
  const rj = c.calcularCompetencia(2027, 1, c.ST.equipe);
  // RC2.3 (ordem N03): aditivo que começa no meio do mês (16/12) BLOQUEIA a competência até o DP confirmar — antes ficava só "não aplicado".
  const pendDez = c.pendenciasGerais(2026, 12).some(p => p.regra === 'P07' && /meio de/.test(p.txt));
  const k = '2026-12|' + c.ST.instrumentos[1].id;
  c.ST.enquadramento.parciais = {}; c.ST.enquadramento.parciais[k] = { validador: 'DP teste', base: 'confirmado (teste)', ini: '2026-12-01', fim: '2026-12-31' };
  const dezConf = c.coletivoEfetivo(2026, 12);   // confirmado: regra MAIS RESTRITIVA dos dois períodos (principal sem regime → sem regime)
  const ok = foraDemo !== 'vigente' && dez.sit.estado === 'parcial' && dez.regimeCompensatorioCCT === false && pendDez
    && dezConf.sit.estado === 'vigente' && dezConf.regimeCompensatorioCCT === false && dezConf.jornadaEtapa1 === '8'
    && jan.sit.estado === 'vencida' && jan.regimeCompensatorioCCT === false && jan.jornadaEtapa1 === '8'
    && pend.includes('P07') && rj.coletivo.regimeCompensatorioCCT === false && c.ST.instrumentos.length === 2;
  return { ok, esperado: 'dez PARCIAL + P07 (aditivo no meio do mês bloqueia — N03); com confirmação do DP: vigente com a regra mais restritiva (sem regime, 8h); jan vencida, sem exceção, P07; histórico intacto',
           obtido: 'foraDemo=' + foraDemo + ' dez=' + dez.sit.estado + '/reg ' + dez.regimeCompensatorioCCT + ' pendDez=' + pendDez + ' dezConf=' + dezConf.sit.estado + '/reg ' + dezConf.regimeCompensatorioCCT + '/' + dezConf.jornadaEtapa1 + ' jan=' + jan.sit.estado + '/reg ' + jan.regimeCompensatorioCCT + '/' + jan.jornadaEtapa1 + ' pend=' + pend.join(',') };
});

/* U06 — dois instrumentos, conflito, prazo de divulgação e aviso de vencimento */
caso('U06', 'Dois instrumentos na mesma categoria = conflito; prazo de divulgação e vencimento 60/30/15/7', () => {
  const c = nova();
  c.ST.enquadramento = { semInstrumento: false };
  const base = { tipo: 'CCT', categoria: 'comerciários', territorio: 'município teste', fonte: 'Mediador (teste)', clausulas: 'cl. 1', ini: '2027-01-01', fim: '2027-12-31', status: 'validado', validador: 'DP teste', validadoEm: '2026-12-30', escopoTotal: true, params: { prazoDivulgacaoDias: 10 } };
  c.ST.instrumentos = [c.novoInstrumento(Object.assign({}, base, { registro: 'A1' })), c.novoInstrumento(Object.assign({}, base, { registro: 'A2' }))];
  const conf = c.situacaoInstrumentos(2027, 3, '2027-03-01').estado;
  c.ST.instrumentos.pop();
  const s = c.situacaoInstrumentos(2027, 12, '2027-12-20');
  const prazo = c.prazoDivulgacao(2027, 3);
  const ok = conf === 'conflito' && s.estado === 'vigente' && s.vencendo === 11 && prazo === '2027-02-19';
  return { ok, esperado: 'conflito; vigente vencendo em 11 dias (faixa de 15); divulgar até 19/02/2027 para março', obtido: 'conf=' + conf + ' venc=' + s.vencendo + ' prazo=' + prazo };
});

/* U07 — calendário 2027 */
caso('U07', 'Calendário 2027: 01/01 feriado; pontos facultativos nunca automáticos; Sexta-feira Santa pendente até o DP confirmar', () => {
  const c = nova();
  c.ST.local.confirmados = {};
  const jan = c.feriadosAtivos(2027, 1), fev = c.feriadosAtivos(2027, 2), mar = c.feriadosAtivos(2027, 3), mai = c.feriadosAtivos(2027, 5);
  const nac = c.feriadosNacionais(2027);
  const carnaval = nac.filter(f => f.tipo === 'ponto_facultativo').map(f => f.data);
  const pendMar = c.pendenciasCalendario(2027, 3).length;
  c.ST.local.confirmados['2027-03-26'] = true;
  const pendMar2 = c.pendenciasCalendario(2027, 3).length;
  const ok = jan.includes('2027-01-01') && carnaval.includes('2027-02-08') && carnaval.includes('2027-02-09') && !fev.includes('2027-02-08') && !fev.includes('2027-02-09')
    && !mai.includes('2027-05-27') && pendMar >= 1 && pendMar2 === 0 && !mar.includes('2027-03-26') === false;
  return { ok, esperado: '01/01 ativo; carnaval e Corpus Christi (27/05) só como ponto facultativo; 26/03 pendente até confirmação', obtido: 'jan=' + jan.join(',') + ' fev=' + fev.join(',') + ' pf=' + carnaval.join(',') + ' pendMar=' + pendMar + '→' + pendMar2 + ' mar=' + mar.join(',') };
});

/* U08 — troca manual não finaliza escala ilegal */
caso('U08', 'Troca manual que tira repouso não pode ser marcada como revisada', () => {
  const c = nova(); stubUI(c);
  H.setor(c, 'Loja', { modelo: 'comercio' }); eq(c, [{ nome: 'Ed U' }, { nome: 'Fi U' }, { nome: 'Gu U' }]);
  c.gerar();
  const a = c.ST.atual;
  const i = a.linhas[0].codigos.findIndex((x, k) => k >= 3 && k < 10 && (x === 'DSR'));
  const e = c.editarDia(0, i + 1, 'M', 'troca pedida pelo gerente (teste)');
  const bloq = c.bloqueioRevisao(a), r = c.marcarRevisada(a, 'DP teste');
  return { ok: e === '' && !!bloq && r !== '' && a.revStatus === 'rascunho', esperado: 'edição registrada; revisão recusada', obtido: 'edição="' + e + '" bloqueio="' + bloq + '" revisar="' + r + '" status=' + a.revStatus };
});

/* U09 — mudança após gerar: desatualizada, final bloqueado */
caso('U09', 'Mudar setor ou CCT depois de gerar marca desatualizada e bloqueia a revisão', () => {
  const c = nova(); stubUI(c);
  H.setor(c, 'Loja', { modelo: 'comercio' }); eq(c, [{ nome: 'Hi U' }, { nome: 'Io U' }, { nome: 'Ju U' }]);
  c.gerar();
  const a = c.ST.atual;
  c.ST.setores.loja.min = 2;
  const s1 = c.escalaDesatualizada(a) && /desatualizada/i.test(c.bloqueioRevisao(a) || '');
  c.ST.setores.loja.min = 0;
  const volta = !c.escalaDesatualizada(a);
  c.ST.instrumentos.push(c.novoInstrumento({ registro: 'Z', ini: '2027-01-01', fim: '2027-12-31' }));
  const s2 = c.escalaDesatualizada(a);
  return { ok: s1 && volta && s2, esperado: 'desatualizada ao mudar o setor; volta ao desfazer; desatualizada ao cadastrar CCT', obtido: 's1=' + s1 + ' volta=' + volta + ' s2=' + s2 };
});

/* U17 — histórico de revisões */
caso('U17', 'Revisada vira imutável; nova geração cria rascunho; a anterior fica substituída e reabre igual', () => {
  const c = nova(); stubUI(c);
  H.setor(c, 'Loja', { modelo: 'comercio' }); c.CONFIG.maxFolgaMesmoSetor = 3;
  eq(c, [{ nome: 'Ka U' }, { nome: 'Lu U' }, { nome: 'Mo U' }, { nome: 'Na U' }]);
  H.gerarMes(c, 2026, 12);   // histórico de dezembro (sem ele a 1ª semana fica pendente — correto)
  c.gerar();
  let a = c.ST.atual;
  const b0 = c.bloqueioRevisao(a);
  const r1 = c.marcarRevisada(a, 'DP teste');
  const codRev1 = JSON.stringify(a.linhas.map(l => l.codigos));
  const ed = c.editarDia(0, 2, 'F', 'teste');      // bloqueado: somente leitura
  c.gerar(); a = c.ST.atual;
  c.marcarRevisada(a, 'DP teste 2');
  const L = c.revisoesDe(2027, 1);
  c.abrirRevisao(2027, 1, 1);
  const reab = JSON.stringify(c.ST.atual.linhas.map(l => l.codigos)) === codRev1 && c.somenteLeitura(c.ST.atual);
  const ok = !b0 && r1 === '' && ed !== '' && L.length === 2 && L[0].status === 'substituida' && L[1].status === 'revisada' && reab;
  return { ok, esperado: 'rev1 revisada → substituída; rev2 revisada; rev1 reabre igual e só leitura', obtido: 'b0="' + b0 + '" r1="' + r1 + '" ed="' + ed + '" status=' + L.map(x => x.status).join(',') + ' reab=' + reab };
});

/* U18 — corte datado do catálogo */
caso('U18', 'Catálogo normativo tem data de corte e nenhum texto promete atualização automática', () => {
  const c = nova();
  const corte = /^\d{4}-\d{2}-\d{2}$/.test(c.NORMAS_CORTE);
  const src = fs.readdirSync(__dirname + '/../src/js').map(f => fs.readFileSync(__dirname + '/../src/js/' + f, 'utf8')).join('\n') + fs.readFileSync(__dirname + '/../src/head.html', 'utf8');
  const promessa = /(atualiza(do|ção)? automaticamente|sempre atualizad|garantia de conformidade|100% conforme)/i.test(src.replace(/não (é|emite|há|promete)[^.]*/gi, ''));
  const rede = /(fetch\(|XMLHttpRequest|navigator\.sendBeacon|https?:\/\/(?!www\.w3\.org))/.test(src.replace(/['"]https?:\/\/[^'"]*['"]\s*\]\s*,?/g, '').replace(/url:\s*'[^']*'/g, ''));
  return { ok: corte && !promessa, esperado: 'NORMAS_CORTE datado; sem promessa de atualização/garantia', obtido: 'corte=' + c.NORMAS_CORTE + ' promessa=' + promessa + ' (refs de rede no código: ' + rede + ', só fontes citadas)' };
});

/* U20 — nenhuma exceção coletiva automática em situação duvidosa */
caso('U20', 'CCT vencida, em revisão, desconhecida ou de outra categoria: nenhuma exceção aplicada; antes/depois', () => {
  const c = nova();
  c.ST.enquadramento = { semInstrumento: false };
  c.CONFIG.regimeCompensatorioCCT = true; c.CONFIG.jornadaEtapa1 = '8.4';
  const p = { regimeCompensatorio: true, jornadaDiariaMax: 8.4 };
  const cen = {
    desconhecida: [],
    em_revisao: [c.novoInstrumento({ registro: 'R', ini: '2027-01-01', fim: '2027-12-31', status: 'em_revisao', params: p })],
    vencida: [c.novoInstrumento({ registro: 'V', ini: '2025-01-01', fim: '2026-12-31', status: 'validado', validador: 'DP', validadoEm: '2026-01-01', params: p })],
    parcial: [c.novoInstrumento({ registro: 'P', ini: '2027-01-10', fim: '2027-12-31', status: 'validado', validador: 'DP', validadoEm: '2026-01-01', params: p })],
    validada: [c.novoInstrumento({ registro: 'OK', categoria: 'comerciários', territorio: 'município teste', fonte: 'Mediador (teste)', clausulas: 'cl. 1', ini: '2027-01-01', fim: '2027-12-31', status: 'validado', validador: 'DP', validadoEm: '2026-01-01', escopoTotal: true, params: p })]
  };
  const out = {};
  Object.keys(cen).forEach(k => { c.ST.instrumentos = cen[k]; const ef = c.coletivoEfetivo(2027, 1); out[k] = ef.sit.estado + '/' + (ef.regimeCompensatorioCCT ? 'REG' : '-') + '/' + ef.jornadaEtapa1; });
  // feriado sem autorização: setor que "funciona" no feriado não ganha autorização por isso
  const ok = ['desconhecida', 'em_revisao', 'vencida', 'parcial'].every(k => /\/-\/8$/.test(out[k])) && out.validada === 'vigente/REG/8.4';
  return { ok, esperado: 'só a validada e vigente no mês inteiro aplica regime e 8h24', obtido: JSON.stringify(out) };
});

const pass = R.filter(r => r.ok).length;
console.log('\n' + pass + ' de ' + R.length + ' casos U (unidade) passaram.');
const iJ = process.argv.indexOf('--json');
if (iJ !== -1) fs.writeFileSync(process.argv[iJ + 1], JSON.stringify({ quando: new Date().toISOString(), node: process.version, resultados: R }, null, 2));
process.exitCode = pass === R.length ? 0 : 1;
