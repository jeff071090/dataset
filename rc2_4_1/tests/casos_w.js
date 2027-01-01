// Matriz W/Z (sprint consolidada RC 2.4) — asserções regressivas dos achados do Apêndice A do CTO.
// Cada caso FALHA na RC 2.3.1 e PASSA na RC 2.4. Uso: node tests/run_tests_w.js [raiz-da-RC] [--json saida.json]
// Node VM, sem navegador/Worker real (o Worker é simulado com o payload e o callback da própria aplicação).
// Dados fictícios; nenhum nome real; nenhuma chave privada.
'use strict';
const path = require('path');
const RAIZ = path.resolve(process.env.RC_RAIZ || path.join(__dirname, '..'));
const H = require(path.join(RAIZ, 'tests', 'harness.js'));
const { nova, eq, stubUI, gerarUI } = require(path.join(RAIZ, 'tests', 'run_tests_v.js'));

const R = [];
const out = r => { R.push(r); console.log((r.ok ? 'PASS ' : 'FAIL ') + r.id + ' — ' + r.titulo + (r.ok ? '' : '\n      esperado: ' + r.esperado + '\n      obtido:   ' + r.obtido)); };
function caso(id, titulo, fn) {
  let r; try { r = fn(); } catch (e) { r = { ok: false, esperado: '', obtido: 'EXCEÇÃO: ' + String(e && e.stack || e).split('\n').slice(0, 2).join(' | ') }; }
  out(Object.assign({ id, titulo }, r));
}
const cp = x => JSON.parse(JSON.stringify(x));
function C(ano, mes) {
  const c = nova(); stubUI(c, ano || 2027, mes || 2);
  ['desenharRegras', 'desenharPlano', 'desenharEquipe', 'desenharRegime', 'desenharParams', 'desenharEmpresas', 'desenharSetores', 'fecharDia', 'desenharGrade', 'desenharAuditoria', 'desenharMeses', 'desenharResumo'].forEach(k => (c[k] = () => {}));
  c.confirm = () => true; c.prompt = () => 'DP fictício';
  return c;
}
function inst(c, o) {
  return c.novoInstrumento(Object.assign({ registro: 'W-1', tipo: 'CCT', categoria: 'administrativo', territorio: 'município fictício', fonte: 'Mediador (fixture)', clausulas: 'cl. 5',
    ini: '2027-01-01', fim: '2027-12-31', status: 'validado', validador: 'DP fictício', validadoEm: '2026-12-31', escopoTotal: true, params: {} }, o));
}
function pessoa(c, o) {
  H.setor(c, 'Escritório', { modelo: 'escritorio', dias: 'segsex' });
  eq(c, [Object.assign({ nome: 'Pessoa Teste', setor: 'Escritório', escala: '5x2', sexo: 'F', hIni: '08:00', hFim: '17:00', intervalo: 60, admissao: '2027-02-01' }, o)]);
}
const raw = c => c.__mem.get(c.chaveEmpresa(c.EMPRESA.id));
/** Worker simulado: captura o payload enviado e calcula num contexto novo, como o worker real faria. */
function simWorker(c, gerarFn) {
  let payload; const w = { postMessage(m) { payload = m; }, terminate() {} };
  c.criarWorker = () => w; c.__els['#btCancelarGer'] = { focus() {} };
  (gerarFn || (() => c.gerarAssincrono(2027, 2, () => {})))();
  const d = H.carregar();
  Object.keys(payload.ST || {}).forEach(k => (d.ST[k] = cp(payload.ST[k])));
  Object.keys(d.CONFIG).forEach(k => delete d.CONFIG[k]); Object.assign(d.CONFIG, cp(payload.CONFIG || {}));
  return { d, payload, w };
}
function baseHist(c, hi, hf) {
  pessoa(c, { admissao: '2025-01-01' });
  const id = c.ST.equipe[0].id, t = { c: 'T', ini: hi, fim: hf, intervalo: 60 }, d = { c: 'DSR', ini: '', fim: '', intervalo: 0 };
  c.ST.basesHist = { '2027-01': { meta: { tipo: 'ponto_eletronico', fonte: 'ponto TESTE', responsavel: '', dataConferencia: '2027-02-01', obs: '' },
    pessoas: { [id]: { matricula: c.ST.equipe[0].matricula, nome: 'Pessoa Teste', escala: '5x2', tail: [t, t, t, t, t, d, d], seqDias: 0, seqDomingos: 0, fcAbertos: 0 } }, confirmada: false } };
}

function casos() {
  /* ---------------- Z01 */
  caso('Z01', 'Pacote legado de TESTE declarado "não aplicável" ou retirado deixa de gerar P07 (fica só na trilha)', () => {
    let c = C(); pessoa(c);
    const x = inst(c, { registro: 'LEGADO', origem: 'pacote', pacoteId: 'LEGADO', proveniencia: { keyId: 'desconhecida', teste: true, legado: true } });
    c.ST.instrumentos = [x];
    const antes = gerarUI(c, 2027, 2).gerais.some(p => p.regra === 'P07');
    const e1 = c.acaoInstrumento('naoaplicavel', x.id), a = gerarUI(c, 2027, 2), pA = a.gerais.some(p => p.regra === 'P07');
    c = C(); pessoa(c); const y = inst(c, { registro: 'LEGADO2', origem: 'pacote', pacoteId: 'L2', proveniencia: { keyId: 'x', teste: true } }); c.ST.instrumentos = [y];
    const e2 = c.acaoInstrumento('retirar', y.id), b = gerarUI(c, 2027, 2), pB = b.gerais.some(p => p.regra === 'P07');
    return { ok: antes && e1 === '' && !pA && e2 === '' && !pB, esperado: 'P07 antes; depois de não aplicável/retirado, sem P07', obtido: 'antes=' + antes + ' naoAplic="' + e1 + '" P07=' + pA + ' retirar="' + e2 + '" P07=' + pB };
  });

  /* ---------------- Z02 */
  caso('Z02', 'Modo memória: validar CCT é recusado SEM mudar o estado; backup continua "em revisão"', () => {
    const c = C(); pessoa(c); c.ST.enquadramento.semInstrumento = false;
    const x = inst(c, { status: 'em_revisao', validador: '', escopoTotal: false }); c.ST.instrumentos = [x];
    c.MODO_MEMORIA = true;
    const er = c.acaoInstrumento('validar', x.id), st = c.ST.instrumentos[0].status, bk = c.montarBackup().instrumentos[0].status;
    const er2 = c.acaoInstrumento('naoaplicavel', x.id), st2 = c.ST.instrumentos[0].status;
    return { ok: !!er && st === 'em_revisao' && bk === 'em_revisao' && !!er2 && st2 === 'em_revisao', esperado: 'erro e em_revisao (estado e backup) para validar e não aplicável', obtido: 'erro="' + String(er).slice(0, 60) + '" estado=' + st + ' backup=' + bk + ' naoAplic=' + st2 };
  });

  /* ---------------- Z03 */
  caso('Z03', 'Duas abas da mesma empresa: a aba desatualizada não sobrescreve o que a outra gravou', () => {
    const c = C(); pessoa(c); c.salvar();
    const d = C(); d.localStorage = c.localStorage; d.__mem = c.__mem; d.EMPRESA.id = c.EMPRESA.id;
    d.aplicarEstado(d.validarEstado(JSON.parse(raw(c))).estado); d.ULTIMO_SALVO = c.ULTIMO_SALVO; d.ULTIMO_RAW = raw(c); d.RAW_CONHECIDO = true;
    c.ST.equipe[0].nome = 'Primeira aba'; c.salvar();
    d.ST.equipe[0].cargo = 'Segunda aba'; const sd = d.salvar();
    const g = JSON.parse(raw(c)).equipe[0];
    // a primeira aba continua gravando normalmente
    c.ST.equipe[0].cargo = 'Cargo A'; const sc = c.salvar(), g2 = JSON.parse(raw(c)).equipe[0];
    return { ok: sd === false && g.nome === 'Primeira aba' && g.cargo !== 'Segunda aba' && sc !== false && g2.cargo === 'Cargo A', esperado: 'segunda aba recusada; nome da primeira preservado; primeira segue gravando', obtido: 'salvouSegunda=' + sd + ' nome=' + g.nome + ' cargo=' + g.cargo + ' primeiraDepois=' + g2.cargo };
  });

  /* ---------------- W01 */
  caso('W01', 'Worker recebe o retrato completo (basesHist): mesmo resultado do caminho direto', () => {
    const c = C(); baseHist(c, '08:00', '17:00');
    const cn = c.confirmarBaseHist('2027-01', 'DP teste');
    const dir = c.calcularCompetencia(2027, 2, c.ST.equipe).linhas[0].problemas.map(p => p.regra).sort().join(',');
    const { d, payload } = simWorker(c);
    const wk = d.calcularCompetencia(2027, 2, d.ST.equipe).linhas[0].problemas.map(p => p.regra).sort().join(',');
    return { ok: cn === '' && 'basesHist' in payload.ST && dir === wk && d.historicoReferencia(2027, 1).origem === 'base_real', esperado: 'basesHist no payload; regras iguais; referência base_real', obtido: 'confirmou="' + cn + '" base=' + ('basesHist' in (payload.ST || {})) + ' direto=[' + dir + '] worker=[' + wk + ']' };
  });

  /* ---------------- W02 */
  caso('W02', 'Worker recebe ST.demo: a fixture de demonstração vale igual no Worker e no caminho direto', () => {
    const c = C(); pessoa(c); c.ST.demo = true; c.ST.enquadramento.semInstrumento = false;
    c.ST.instrumentos = [inst(c, { fixture: true, params: { jornadaDiariaMax: 6 } })];
    const a = c.coletivoEfetivo(2027, 2), { d, payload } = simWorker(c), b = d.coletivoEfetivo(2027, 2);
    return { ok: payload.ST && payload.ST.demo === true && a.sit.estado === b.sit.estado && a.jornadaMaxCCT === b.jornadaMaxCCT, esperado: 'demo no payload; situação e limite iguais', obtido: 'demo=' + (payload.ST && payload.ST.demo) + ' direto=' + a.sit.estado + '/' + a.jornadaMaxCCT + ' worker=' + b.sit.estado + '/' + b.jornadaMaxCCT };
  });

  /* ---------------- W03 */
  caso('W03', 'Hora fora de 00:00–23:59 na base histórica e na importação é recusada (validador único)', () => {
    const c = C(); baseHist(c, '25:00', '27:00');
    const e = c.confirmarBaseHist('2027-01', 'DP teste'), conf = c.ST.basesHist['2027-01'].confirmada, val = c.validarBaseHist('2027-01', c.ST.basesHist['2027-01']).length;
    const nh = [c.normHora('25:00'), c.normHora('7:00abc'), c.normHora('23:59'), c.normHora('7h30'), c.sHora('99:00')];
    return { ok: !!e && !conf && val > 0 && nh[0] === '' && nh[1] === '' && nh[2] === '23:59' && nh[3] === '07:30' && nh[4] === '', esperado: 'confirmação recusada; 25:00 e lixo recusados; 23:59 e 7h30 aceitos', obtido: 'erro=' + !!e + ' confirmada=' + conf + ' erros=' + val + ' normHora=' + JSON.stringify(nh) };
  });

  /* ---------------- W04 */
  caso('W04', 'Reimportar a mesma matrícula atualiza sem duplicar; mudança de nome mantém o ID SÓ com decisão explícita (RC2.4.1/F03); matrícula repetida na planilha BLOQUEIA tudo (sem importação parcial)', () => {
    // RC2.4.1: o parecer do CTO exige decisão para alteração de identidade na mesma matrícula e proíbe importação parcial
    // silenciosa. Antes: nome trocado era aplicado sozinho e a linha repetida era descartada. Agora é mais rígido.
    const h = [['Matrícula', 'Nome', 'Setor', 'Sexo', 'Escala'], ['123', 'Pessoa Teste', 'Escritório', 'F', '5x2']];
    let c = C(); pessoa(c); c.ST.equipe[0].matricula = '123'; const id = c.ST.equipe[0].id;
    let p = c.prepararImportacao(h); c.aplicarImportacao(p, false); const n1 = c.ST.equipe.length, id1 = c.ST.equipe[0].id;
    c = C(); pessoa(c); c.ST.equipe[0].matricula = '123'; const id2 = c.ST.equipe[0].id;
    const h2 = cp(h); h2[1][1] = 'Pessoa Corrigida'; p = c.prepararImportacao(h2);
    const semDecisao = c.aplicarImportacao(p, false) === 0 && c.ST.equipe[0].nome === 'Pessoa Teste' && !!p.erro;
    c.aplicarImportacao(p, false, { linhas: { 'linha 2': 'mesma' } });
    const ok2 = semDecisao && p.itens[0].tipo === 'nome_alterado' && c.ST.equipe.length === 1 && c.ST.equipe[0].id === id2 && c.ST.equipe[0].nome === 'Pessoa Corrigida';
    const h3 = h.concat([['123', 'Outra Pessoa', 'Escritório', 'M', '5x2']]); c = C(); pessoa(c); p = c.prepararImportacao(h3);
    const n3 = c.aplicarImportacao(p, false, { limpar: false });
    const ok3 = p.bloqueios === 2 && n3 === 0 && c.ST.equipe.length === 1;
    return { ok: n1 === 1 && id1 === id && ok2 && ok3, esperado: '1 pessoa (mesmo ID); nome alterado só com decisão "mesma", mantendo o ID; matrícula repetida = bloqueio de todas as linhas, nada importado', obtido: 'n=' + n1 + ' mesmoId=' + (id1 === id) + ' nomeComDecisao=' + ok2 + ' repetida: bloqueios=' + p.bloqueios + ' aplicadas=' + n3 };
  });

  /* ---------------- W05 */
  caso('W05', 'Backup com retrato da revisão divergente do histórico: marcado não confiável; reconfirmação e divulgação recusadas', () => {
    const c = C(); pessoa(c); c.ST.equipe.push(H.func({ nome: 'Pessoa Dois', setor: 'Escritório', escala: '5x2', sexo: 'M', hIni: '08:00', hFim: '17:00', intervalo: 60, admissao: '2027-02-01' }));
    const a = gerarUI(c, 2027, 2), rev = c.marcarRevisada(a, 'DP teste'), bk = cp(c.montarBackup()), r = bk.revisoes['2027-02'][0];
    r.snap.linhas.pop(); bk.integridade = c.somaBackup(bk); /* RC2.4.1: o adulterador RECALCULA a soma de verificação do backup (ela detecta corrupção, não é assinatura) para exercitar a defesa interna */
    const cc = C(); cc.aplicarBackup(JSON.stringify(bk)); cc.abrirRevisao(2027, 2, r.rev);
    const rr = cc.revisaoAberta(cc.ST.atual), rec = cc.reconfirmarImportada(cc.ST.atual, 'DP teste'), div = cc.registrarDivulgacao(cc.ST.atual, '2027-02-01');
    return { ok: rev === '' && !!rr.hashInvalido && rec !== '' && div !== '', esperado: 'hashInvalido; reconfirmação e divulgação recusadas', obtido: 'rev="' + rev + '" hashInvalido=' + !!rr.hashInvalido + ' rec="' + String(rec).slice(0, 50) + '" div="' + String(div).slice(0, 50) + '"' };
  });

  /* ---------------- W06 */
  caso('W06', 'Folga simultânea em setor aberto conta também a 5x2 fixa (com mínimo 0); "sem limite" e dia fechado de verdade não acusam', () => {
    const mk = (dias, max) => {
      const c = C(); if (max != null) c.CONFIG.maxFolgaMesmoSetor = max;
      H.setor(c, 'Loja', { modelo: 'supermercado', dias, min: 0 });
      const P = n => ({ nome: n, setor: 'Loja', sexo: 'M', hIni: '08:00', hFim: '17:00', intervalo: 60, admissao: '2027-02-01' });
      eq(c, [Object.assign(P('Fixo A'), { escala: '5x2' }), Object.assign(P('Fixo B'), { escala: '5x2' }), Object.assign(P('Rodizio'), { escala: '5x2r' })]);
      const a = gerarUI(c, 2027, 2);
      return { st: a.status, o6: a.linhas.filter(l => l.problemas.some(p => p.regra === 'O01' && p.dias.includes(6))).map(l => l.nome), exc: a.setores[0].excesso.length, bl: c.bloqueioRevisao(a) };
    };
    const aberto = mk('todos'), semLim = mk('todos', 0), fechaFds = mk('segsex');
    const ok = aberto.st !== 'apto' && aberto.o6.includes('Fixo A') && aberto.o6.includes('Fixo B') && aberto.exc > 0 && /conflito/.test(aberto.bl)
      && semLim.exc === 0 && fechaFds.o6.length === 0;
    return { ok, esperado: 'aberto: O01 nos dois fixos e bloqueio sem aceite; sem limite: 0; setor fechado no fim de semana: sem O01', obtido: JSON.stringify({ aberto, semLim: semLim.exc, fechaFds: fechaFds.o6 }).slice(0, 300) };
  });

  /* ---------------- W07 */
  caso('W07', 'Revisão 1000+ não é truncada e o número nunca é reciclado', () => {
    const c = C(); pessoa(c); const a = gerarUI(c, 2027, 2), r1 = c.revisaoAberta(a); r1.rev = 999; a.rev = 999; c.salvar();
    const r2 = c.copiarComoRascunho(a), j = JSON.parse(raw(c)), vr = c.validarEstado(j).estado.revisoes['2027-02'].map(r => r.rev);
    // descarta o rascunho 1000 e cria outro: não pode voltar a ser 1000
    c.ST.revisoes['2027-02'] = c.ST.revisoes['2027-02'].filter(r => r.rev !== 1000); const r3 = c.copiarComoRascunho(c.ST.atual);
    return { ok: r2 && r2.rev === 1000 && vr.join(',') === '999,1000' && r3 && r3.rev === 1001, esperado: '1000 criada e relida como 1000; depois 1001', obtido: 'criada=' + (r2 && r2.rev) + ' relida=' + vr + ' próxima=' + (r3 && r3.rev) };
  });

  /* ---------------- W08 */
  caso('W08', 'Carga semanal (h) da planilha é importada, validada e auditada (36h com 8h/dia → pendência)', () => {
    const c = C(); H.setor(c, 'Escritório', { modelo: 'escritorio', dias: 'segsex' });
    const cab = ['Nome', 'Matrícula', 'Setor', 'Sexo', 'Escala', 'Entrada', 'Saída', 'Intervalo', 'Carga semanal (h)', 'Admissão'];
    const p = c.prepararImportacao([cab, ['Pessoa', '1', 'Escritório', 'F', '5x2', '08:00', '17:00', 60, 36, '01/02/2027'], ['Outra', '2', 'Escritório', 'F', '5x2', '08:00', '17:00', 60, 50, '01/02/2027']]);
    c.aplicarImportacao(p, true);
    const a = gerarUI(c, 2027, 2), l = a.linhas.find(x => x.nome === 'Pessoa'), o = c.ST.equipe.find(x => x.nome === 'Outra');
    const reaberto = c.validarEstado(JSON.parse(c.serializarEstado())).estado.equipe.find(x => x.nome === 'Pessoa').cargaSemanal;
    return { ok: c.ST.equipe.find(x => x.nome === 'Pessoa').cargaSemanal === 36 && reaberto === 36 && l.problemas.some(x => x.regra === 'P10') && a.status !== 'apto' && !o.cargaSemanal && p.msgs.some(m => /carga semanal/.test(m)),
      esperado: '36 importado e relido; P10; 50h recusado com aviso', obtido: 'carga=' + c.ST.equipe.find(x => x.nome === 'Pessoa').cargaSemanal + ' relida=' + reaberto + ' status=' + a.status + ' regras=' + l.problemas.map(x => x.regra) + ' outra=' + o.cargaSemanal };
  });

  /* ---------------- W09 */
  caso('W09', 'Datas inválidas (mês 13/00, 30/02, série Excel absurda) são recusadas por um validador único', () => {
    const c = C();
    const inval = [c.sData('2027-13-01'), c.sData('2027-00-01'), c.sData('2027-02-30'), c.normData('31/02/2027'), c.normData('15/13/2027'), c.normData('2027-13-01'), c.normData(9999999)];
    const val = [c.sData('2028-02-29'), c.normData('15/03/2027'), c.normData('2027-03-15'), c.normData(46447)];
    return { ok: inval.every(x => x === '') && val[0] === '2028-02-29' && val[1] === '2027-03-15' && val[2] === '2027-03-15' && /^2027-/.test(val[3]), esperado: 'inválidas vazias; válidas normalizadas', obtido: JSON.stringify({ inval, val }) };
  });

  /* ---------------- W10 */
  caso('W10', 'Resultado atrasado do Worker depois de trocar de empresa (ou mudar dados) é descartado; resultado em dia é aceito', () => {
    const run = (mudar) => {
      const c = C(); pessoa(c, { nome: 'Pessoa A' }); c.EMPRESA.nome = 'Empresa A';
      const { d, payload, w } = simWorker(c, () => c.gerar());
      const res = d.calcularCompetencia(payload.ano, payload.mes, d.ST.equipe);
      const cob = d.analisarCobertura(res, payload.ano, payload.mes), alm = d.analisarAlmoco(res, payload.ano, payload.mes);
      mudar(c);
      w.onmessage({ data: { ok: true, res: cp(res), cobertura: cp(cob), almoco: cp(alm) } });
      return c;
    };
    const b = run(c => { pessoa(c, { nome: 'Pessoa B' }); c.EMPRESA.id = 'empresa_b'; c.EMPRESA.nome = 'Empresa B'; });
    const salvoB = JSON.parse(b.__mem.get(b.chaveEmpresa('empresa_b')) || 'null');
    const m = run(c => { c.ST.equipe[0].cargo = 'Mudou durante a geração'; });
    const okRun = run(() => {});
    return { ok: !b.ST.atual && !(salvoB && salvoB.meses && salvoB.meses['2027-02']) && !m.ST.atual && !!okRun.ST.atual && okRun.ST.atual.linhas[0].nome === 'Pessoa A',
      esperado: 'troca de empresa e dados mudados: descartado; sem mudança: aceito', obtido: 'atualB=' + !!b.ST.atual + ' gravouB=' + !!(salvoB && salvoB.meses && salvoB.meses['2027-02']) + ' mudou=' + !!m.ST.atual + ' normal=' + !!okRun.ST.atual };
  });

  /* ---------------- W11 */
  caso('W11', 'Empresa exemplo (demo) renomeada: não divulga, todas as saídas marcadas DEMONSTRAÇÃO, backup demo não vira empresa comum', () => {
    const c = C(); pessoa(c); c.ST.demo = true; c.EMPRESA.nome = 'Empresa Demo Renomeada';
    const a = gerarUI(c, 2027, 2), rv = c.marcarRevisada(a, 'DP teste'), div = c.registrarDivulgacao(a, '2027-02-01'), xl = c.montarXlsx(a, {});
    const marca = c.marcaPrincipal(a), bk = JSON.stringify(c.montarBackup());
    const n = C(); pessoa(n); const aceitou = n.aplicarBackup(bk);
    return { ok: !!div && /DEMONSTRA/.test(marca || '') && xl.abas.some(s => /DEMONSTRA/.test(s.xml)) && /DEMONSTRACAO/.test(xl.nome) && aceitou === false && !n.ST.demo,
      esperado: 'divulgação recusada; marca e XLSX DEMONSTRAÇÃO; backup demo recusado em empresa comum', obtido: 'rev="' + rv + '" div="' + String(div).slice(0, 40) + '" marca=' + marca + ' xls=' + xl.nome + ' restaurou=' + aceitou };
  });

  /* ---------------- W12 */
  caso('W12', 'Feriado no comércio: ACT não basta; CCT sem lei municipal pendente; CCT + lei municipal vira alerta', () => {
    const mk = (tipo, params) => {
      const c = nova(); stubUI(c, 2027, 1);
      c.ST.enquadramento.semInstrumento = false; c.ST.enquadramento.excFeriadoComercio = null; c.CONFIG.politicaFeriado = 'dobro';
      H.setor(c, 'Loja', { modelo: 'supermercado', dias: 'todos', min: 0 });
      eq(c, [{ nome: 'Pessoa', setor: 'Loja', sexo: 'M', escala: '5x2r', hIni: '08:00', hFim: '17:00', intervalo: 60, admissao: '2027-01-01' }]);
      c.ST.instrumentos = [c.novoInstrumento({ registro: tipo + '-TESTE', tipo, categoria: 'comércio', territorio: 'município fictício', fonte: 'Mediador fictício', clausulas: 'cl. 5', ini: '2027-01-01', fim: '2027-12-31', status: 'validado', validador: 'DP teste', validadoEm: '2026-12-31', escopoTotal: true, params })];
      const a = gerarUI(c, 2027, 1), l = a.linhas[0]; l.codigos[0] = 'FER_DOBRO';
      const p = c.comColetivo(2027, 1, () => c.auditarLinha(l, 2027, 1, a.feriados, c.CONFIG));
      return p.filter(x => x.regra === 'R14').map(x => x.grau).join(',');
    };
    const act = mk('ACT', { feriadoAutorizado: true }), semLei = mk('CCT', { feriadoAutorizado: true }), ok = mk('CCT', { feriadoAutorizado: true, leiMunicipalFeriado: 'Lei municipal fictícia 1/2020' });
    return { ok: act === 'pend' && semLei === 'pend' && ok === 'al', esperado: 'ACT=pend; CCT sem lei=pend; CCT+lei=al', obtido: 'ACT=' + act + ' CCTsemLei=' + semLei + ' CCT+lei=' + ok };
  });
}
module.exports = { casos, R };
