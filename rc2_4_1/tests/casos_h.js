// Matriz H (parecer CTO RC2.3 → hotfix RC2.3.1) — nível de unidade (Node VM, sem navegador).
// Dados fictícios; nenhum nome real; nenhuma chave privada (pacotes: fixtures de dados_demo/ + chave efêmera injetada só na VM).
'use strict';
const fs = require('fs'), path = require('path');
const H = require('./harness.js');
const { nova, eq, stubUI, gerarUI } = require('./run_tests_v.js');
const { assinar, payloadBase, injetarChave, fixture } = require('./pacote_teste.js');

const R = [];
const out = r => { R.push(r); console.log((r.ok ? 'PASS ' : 'FAIL ') + r.id + ' — ' + r.titulo + (r.ok ? '' : '\n      esperado: ' + r.esperado + '\n      obtido:   ' + r.obtido)); };
async function caso(id, titulo, fn) {
  let r; try { r = await fn(); } catch (e) { r = { ok: false, esperado: '', obtido: 'EXCEÇÃO: ' + String(e && e.stack || e).split('\n').slice(0, 3).join(' | ') }; }
  out(Object.assign({ id, titulo }, r));
}
function C(ano, mes) {
  const c = nova(); stubUI(c, ano || 2027, mes || 2);
  ['desenharRegras', 'desenharPlano', 'desenharEquipe', 'desenharRegime', 'desenharParams', 'desenharSetores', 'desenharEmpresas'].forEach(k => (c[k] = () => {}));
  c.confirm = () => true; c.prompt = () => 'DP fictício'; c.baixar = () => { c.__baixados = (c.__baixados || 0) + 1; }; c.Blob = c.Blob || function (p) { this.p = p; };
  c.localStorage.key = i => [...c.__mem.keys()][i]; Object.defineProperty(c.localStorage, 'length', { get: () => c.__mem.size });
  return c;
}
const chave = c => c.chaveEmpresa(c.EMPRESA.id);
const raw = c => c.__mem.get(chave(c));
const cota = c => { c.localStorage.setItem = () => { throw Object.assign(new Error('sem espaço'), { name: 'QuotaExceededError' }); }; };
const libera = (c) => { c.localStorage.setItem = (k, v) => c.__mem.set(k, v); };
function inst(c, o) {
  return c.novoInstrumento(Object.assign({ registro: 'H-1', tipo: 'CCT', categoria: 'administrativo', territorio: 'município fictício', fonte: 'Mediador (fixture)', clausulas: 'cl. 5',
    ini: '2027-01-01', fim: '2027-12-31', status: 'validado', validador: 'DP fictício', validadoEm: '2026-12-31', escopoTotal: true, params: {} }, o));
}
function pessoa(c, o, setor) {
  H.setor(c, setor || 'Escritório', { modelo: 'escritorio' });
  eq(c, [Object.assign({ nome: 'Pessoa Teste', setor: setor || 'Escritório', escala: '5x2', sexo: 'F', hIni: '08:00', hFim: '17:00', intervalo: 60, admissao: '2027-02-01' }, o)]);
}
/** Abre o estado guardado numa VM NOVA (como uma nova sessão/máquina com o mesmo perfil). */
function vmNova(txt) { const f = C(); const v = f.validarEstado(JSON.parse(txt)); if (v.estado) f.aplicarEstado(v.estado); return { f, v }; }
const T = { c: 'T', ini: '08:00', fim: '17:00', intervalo: 60 }, D = { c: 'DSR', ini: '', fim: '', intervalo: 0 };
function baseJan(c) {
  const p = c.ST.equipe[0];
  c.ST.basesHist = { '2027-01': { meta: { tipo: 'ponto_eletronico', fonte: 'ponto TESTE', responsavel: '', dataConferencia: '2027-02-01', obs: '' },
    pessoas: { [p.id]: { matricula: p.matricula, nome: p.nome, escala: '5x2', tail: [T, T, T, T, T, D, D], seqDias: 0, seqDomingos: 0, fcAbertos: 0 } }, confirmada: false } };
}

async function casos() {
/* ---------------- H01 / Y01 — base confirmada sobrevive a reabrir e a trocar de empresa; backup exige reconfirmação */
await caso('H01', 'Base histórica confirmada: reabre confirmada em VM nova e após trocar de empresa A↔B; pessoa fora do período recusa; backup restaurado exige reconfirmação', () => {
  const c = C(); pessoa(c, { admissao: '2025-01-01' }); baseJan(c);
  c.gravarIndice({ atual: 'e_teste', lista: [{ id: 'e_teste', nome: 'Empresa A (fictícia)' }] });
  const conf = c.confirmarBaseHist('2027-01', 'DP fictício');
  const { f, v } = vmNova(raw(c));
  const a = gerarUI(f, 2027, 2);
  const semP08 = !a.gerais.some(g => g.regra === 'P08');
  // troca de empresa A → B → A no MESMO perfil (mesmo armazenamento)
  const idA = c.EMPRESA.id; const b = c.novaEmpresa('Empresa B (fictícia)');
  const emB = c.EMPRESA.id === b.id && !Object.keys(c.ST.basesHist || {}).length;
  c.salvar(); c.carregar(idA);
  const volta = c.ST.basesHist['2027-01'] && c.ST.basesHist['2027-01'].confirmada, refVolta = c.historicoReferencia(2027, 1).origem;
  // pessoa admitida DEPOIS do mês da base: incoerente
  const c2 = C(); pessoa(c2, { admissao: '2027-03-01' }); baseJan(c2);
  const e2 = c2.confirmarBaseHist('2027-01', 'DP fictício');
  // backup restaurado: base volta como NÃO confirmada (precisa de reconfirmação)
  const c3 = C(); pessoa(c3, { admissao: '2025-01-01' }); baseJan(c3); c3.confirmarBaseHist('2027-01', 'DP fictício');
  const bak = JSON.stringify(c3.montarBackup()); const c4 = C(); c4.aplicarBackup(bak);
  const bakConf = c4.ST.basesHist['2027-01'] ? c4.ST.basesHist['2027-01'].confirmada : 'ausente';
  const ok = conf === '' && f.ST.basesHist['2027-01'].confirmada === true && !v.erros.length && f.historicoReferencia(2027, 1).origem === 'base_real' && semP08
    && emB && volta === true && refVolta === 'base_real' && /admi|período|periodo/i.test(e2) && bakConf === false;
  return { ok, esperado: 'confirmada na VM nova (base_real, sem P08); B vazia; volta a A confirmada; admissão posterior recusada; backup → não confirmada',
    obtido: 'conf="' + conf + '" vmNova=' + f.ST.basesHist['2027-01'].confirmada + ' erros=' + v.erros.length + ' P08=' + !semP08 + ' B=' + emB + ' volta=' + volta + '/' + refVolta + ' admPosterior="' + String(e2).slice(0, 80) + '" backup=' + bakConf };
});

/* ---------------- H02 / Y02 — renovação não apaga o passado; retroativa só com decisão; digital por competência */
await caso('H02', 'Renovação CCT 6h jan–jun → 8h jul–dez: fev 6h, jul 8h, aditivo da anterior segue válido; retroativa só com decisão do DP a partir da data; versão futura não desatualiza fev; lacuna → P07', () => {
  const c = C(); pessoa(c); c.ST.enquadramento.semInstrumento = false;
  const p = inst(c, { fim: '2027-06-30', params: { jornadaDiariaMax: 6 } });
  const ad = inst(c, { registro: 'H-AD', tipo: 'ADITIVO', paiId: p.id, ini: '2027-02-01', fim: '2027-06-30', params: { prazoCompensacaoDias: 20 } });
  c.ST.instrumentos = [p, ad]; c.salvar();
  const fevA = gerarUI(c, 2027, 2); const dig = fevA.digital;
  // registrar a renovação (em revisão) não desatualiza fevereiro (ela não alcança fevereiro)
  const n = inst(c, { registro: 'H-2', ini: '2027-07-01', status: 'em_revisao', validador: '', versaoDe: p.id, params: { jornadaDiariaMax: 8 } });
  c.ST.instrumentos.push(n); c.salvar();
  const desatFev = c.escalaDesatualizada(fevA);
  const eV = c.acaoInstrumento('validar', n.id);
  const P = id => c.ST.instrumentos.find(i => i.id === id);
  const fev = c.coletivoEfetivo(2027, 2), jul = c.coletivoEfetivo(2027, 7);
  const renov = eV === '' && P(p.id).status === 'validado' && fev.jornadaMaxCCT === 6 && fev.prazoCompensacao === 20 && !(fev.sit.orfaos || []).length && jul.jornadaMaxCCT === 8 && jul.sit.estado === 'vigente';
  // substituição RETROATIVA (nova começa em abril dentro da vigência jan–dez): recusada sem confirmação; com decisão, só a partir de abril
  const r = C(); pessoa(r); r.ST.enquadramento.semInstrumento = false;
  const q = inst(r, { params: { jornadaDiariaMax: 6 } }), m = inst(r, { registro: 'H-3', ini: '2027-04-01', status: 'em_revisao', validador: '', versaoDe: q.id, params: { jornadaDiariaMax: 8 } });
  r.ST.instrumentos = [q, m];
  r.confirm = t => !/RETROATIVA/.test(String(t)); const eNao = r.acaoInstrumento('validar', m.id);   // confirma a abrangência, recusa a substituição retroativa
  const naoMudou = r.ST.instrumentos.find(i => i.id === q.id).status === 'validado' && r.ST.instrumentos.find(i => i.id === m.id).status === 'em_revisao';
  r.confirm = () => true; r.prompt = () => 'correção do registro (fictício)';
  const eSim = r.acaoInstrumento('validar', m.id); const Q = r.ST.instrumentos.find(i => i.id === q.id), M = r.ST.instrumentos.find(i => i.id === m.id);
  const retro = /retroativa/.test(eNao) && naoMudou && eSim === '' && Q.status === 'substituido' && Q.substituidoDesde === '2027-04-01' && M.retroativo && M.retroativo.desde === '2027-04-01'
    && r.coletivoEfetivo(2027, 2).jornadaMaxCCT === 6 && r.coletivoEfetivo(2027, 3).jornadaMaxCCT === 6 && r.coletivoEfetivo(2027, 5).jornadaMaxCCT === 8;
  // substituição sobrevive à releitura
  const { f } = vmNova(raw(r)); const relido = f.coletivoEfetivo(2027, 2).jornadaMaxCCT === 6 && f.coletivoEfetivo(2027, 5).jornadaMaxCCT === 8;
  // lacuna (renovação começa em julho, anterior acaba em maio): junho sem instrumento → P07
  const g = C(); pessoa(g); g.ST.enquadramento.semInstrumento = false;
  g.ST.instrumentos = [inst(g, { fim: '2027-05-31' }), inst(g, { registro: 'H-4', ini: '2027-07-01' })];
  const jun = g.pendenciasGerais(2027, 6).some(x => x.regra === 'P07');
  const ok = renov && desatFev === false && retro && relido && jun;
  return { ok, esperado: 'renovação: anterior validada, fev 6h/prazo 20, jul 8h; versão futura não desatualiza fev; retroativa recusada sem confirmação e, confirmada, só desde 01/04; sobrevive à releitura; junho em lacuna → P07',
    obtido: 'eV="' + eV + '" pai=' + P(p.id).status + ' fev=' + fev.jornadaMaxCCT + '/' + fev.prazoCompensacao + ' orf=' + (fev.sit.orfaos || []).length + ' jul=' + jul.jornadaMaxCCT + ' desatFev=' + desatFev
      + ' | retro: nao="' + String(eNao).slice(0, 40) + '" mantido=' + naoMudou + ' sim="' + eSim + '" Q=' + Q.status + '/' + Q.substituidoDesde + ' fev/mar/mai=' + [2, 3, 5].map(x => r.coletivoEfetivo(2027, x).jornadaMaxCCT).join('/') + ' relido=' + relido + ' | junP07=' + jun };
});

/* ---------------- H03 / Y03 — candidato em revisão sobre principal válido */
await caso('H03', 'Principal válido + aditivo/CCT candidato em revisão no mês → P07 e revisão bloqueada; DP declara "não aplicável" com justificativa; rascunho futuro não bloqueia meses anteriores', () => {
  const c = C(); pessoa(c); c.ST.enquadramento.semInstrumento = false;
  const p = inst(c, {});
  const ad = inst(c, { registro: 'H-AD', tipo: 'ADITIVO', paiId: p.id, ini: '2027-02-01', status: 'em_revisao', validador: '', params: { jornadaDiariaMax: 6 } });
  c.ST.instrumentos = [p, ad];
  const a = gerarUI(c, 2027, 2);
  const bloq = a.gerais.some(g => g.regra === 'P07' && /em revisão/.test(g.txt)) && a.status !== 'apto';
  const eRev = c.marcarRevisada(a, 'DP fictício');
  c.prompt = () => ''; const eSemMotivo = c.acaoInstrumento('naoaplicavel', ad.id);
  let k = 0; c.prompt = () => (k++ === 0 ? 'categoria diferente (conferido no Mediador, fictício)' : 'DP fictício');
  const eNA = c.acaoInstrumento('naoaplicavel', ad.id), A = c.ST.instrumentos.find(i => i.id === ad.id);
  const b = gerarUI(c, 2027, 2);
  const liberado = !b.gerais.some(g => g.regra === 'P07') && A.status === 'nao_aplicavel' && A.naoAplicavel && A.naoAplicavel.motivo && A.naoAplicavel.escopo;
  // rascunho de nova CCT só para julho não bloqueia fevereiro
  const f = C(); pessoa(f); f.ST.enquadramento.semInstrumento = false;
  f.ST.instrumentos = [inst(f, {}), inst(f, { registro: 'H-JUL', ini: '2027-07-01', status: 'em_revisao', validador: '' })];
  const fevF = gerarUI(f, 2027, 2), julP07 = f.pendenciasGerais(2027, 7).some(x => x.regra === 'P07');
  const ok = bloq && /P07|pend/i.test(eRev) && /justificativa/.test(eSemMotivo) && eNA === '' && liberado && !fevF.gerais.some(g => g.regra === 'P07') && julP07;
  return { ok, esperado: 'P07 + revisão recusada; sem justificativa recusa; não aplicável registrado → P07 some; futuro não bloqueia fev mas bloqueia jul',
    obtido: 'bloq=' + bloq + ' status=' + a.status + ' rev="' + String(eRev).slice(0, 50) + '" semMotivo="' + eSemMotivo.slice(0, 40) + '" NA="' + eNA + '" liberado=' + liberado + ' fevFuturo=' + fevF.gerais.map(g => g.regra) + ' julP07=' + julP07 };
});

/* ---------------- H04 / Y04 — pacote de TESTE só na demonstração; proveniência persistente */
await caso('H04', 'Pacote de TESTE: recusado em empresa comum mesmo no modo simulação; importa só na demonstração com proveniência (chave, teste, digest, esquema) que edição, nova versão e backup preservam; fora da demo não vale, não valida e bloqueia (inclusive dado antigo); adulterado recusado', async () => {
  const c = C(); pessoa(c); c.ST.enquadramento.semInstrumento = false;
  const r = await c.verificarPacote(fixture('valido'));
  const e1 = c.importarPacoteVerificado(r); c.CONFIG.modoSimulacao = true; const e2 = c.importarPacoteVerificado(r); c.CONFIG.modoSimulacao = false;
  const recusaComum = /demonstração/.test(e1) && /demonstração/.test(e2) && c.ST.instrumentos.length === 0;
  c.ST.demo = true; const e3 = c.importarPacoteVerificado(r);
  let x = c.ST.instrumentos[0]; const pv = x && x.proveniencia;
  const provOk = e3 === '' && pv && pv.keyId === 'NTW-TESTE-2026' && pv.teste === true && /^[0-9a-f]{64}$/.test(pv.digest) && pv.schema >= 1 && pv.pacoteId;
  // edição e nova versão mantêm a proveniência
  c.acaoInstrumento('novaversao', x.id);
  const nv = c.ST.instrumentos.find(i => i.versaoDe === x.id);
  const nvProv = !!(nv && nv.proveniencia && nv.proveniencia.teste && nv.proveniencia.digest === pv.digest);
  // backup → outra empresa COMUM: proveniência vem junto e o instrumento não vale lá
  const bak = c.montarBackup(); bak.demo = false; bak.integridade = c.somaBackup(bak); /* RC2.4.1: o adulterador RECALCULA a soma de verificação do backup (ela detecta corrupção, não é assinatura) para exercitar a defesa interna */
  const d = C(); pessoa(d); d.aplicarBackup(JSON.stringify(bak));
  const xd = d.ST.instrumentos.find(i => i.id === x.id);
  const naoVale = xd && xd.proveniencia && xd.proveniencia.teste && !d.ST.demo && d.situacaoInstrumentos(2027, 2).principal == null
    && d.pendenciasGerais(2027, 2).some(g => g.regra === 'P07' && /TESTE/.test(g.txt));
  const eVal = d.acaoInstrumento('validar', x.id);
  const aD = gerarUI(d, 2027, 2), eRevD = d.marcarRevisada(aD, 'DP fictício');
  // dado antigo (RC2.3) com origem "pacote" sem proveniência → tratado como TESTE/legado
  const bak2 = JSON.parse(JSON.stringify(bak)); bak2.instrumentos.forEach(i => { delete i.proveniencia; i.status = 'validado'; i.validador = 'DP fictício'; i.validadoEm = '2026-12-30'; i.escopoTotal = true; }); bak2.integridade = c.somaBackup(bak2);
  const e = C(); pessoa(e); e.aplicarBackup(JSON.stringify(bak2));
  const leg = e.ST.instrumentos.every(i => i.proveniencia && i.proveniencia.teste && i.proveniencia.legado) && e.pendenciasGerais(2027, 2).some(g => g.regra === 'P07' && /TESTE/.test(g.txt));
  const adult = await c.verificarPacote(fixture('adulterado'));
  // chave efêmera (teste) também só entra na demonstração
  const z = C(); pessoa(z); await injetarChave(z); const rz = await z.verificarPacote(await assinar(payloadBase()));
  const eZ = z.importarPacoteVerificado(rz);
  const ok = r.ok && recusaComum && provOk && nvProv && naoVale && /TESTE/.test(eVal) && /P07|pend/i.test(eRevD) && leg && adult.ok === false && rz.ok && /demonstração/.test(eZ);
  return { ok, esperado: 'recusa comum (com e sem simulação); demo importa com proveniência; nova versão herda; backup em empresa comum: não vale, P07, não valida, não revisa; legado = teste; adulterado recusado',
    obtido: 'e1="' + String(e1).slice(0, 40) + '" e2="' + String(e2).slice(0, 40) + '" demo="' + e3 + '" prov=' + JSON.stringify(pv || {}).slice(0, 120) + ' nv=' + nvProv + ' naoVale=' + naoVale + ' val="' + String(eVal).slice(0, 40) + '" rev="' + String(eRevD).slice(0, 40) + '" legado=' + leg + ' adult=' + adult.ok + ' efemera="' + String(eZ).slice(0, 30) + '"' };
});

/* ---------------- H05 / Y05 — 8h24 com registro do DP limitado a setor */
await caso('H05', '8h24: registro do DP só da portaria NÃO se aplica ao escritório (nem a ninguém — MVP: só empresa inteira) e bloqueia; registro para a empresa inteira aplica 8h24; demais registros respeitam o setor', () => {
  const c = C(); pessoa(c, { hIni: '08:00', hFim: '17:24', cargaSemanal: 42 }); c.CONFIG.jornadaEtapa1 = '8.4';
  const reg = { validador: 'DP fictício', base: 'registro só portaria (fictício)', ini: '2027-01-01', fim: '2027-12-31', setores: ['portaria'] };
  c.ST.enquadramento.confirma8h24 = reg;
  const a = gerarUI(c, 2027, 2), ef = c.coletivoEfetivo(2027, 2);
  const naoAplica = ef.jornadaEtapa1 === '8' && a.gerais.some(g => g.regra === 'P07' && /8h24/.test(g.txt) && /setores/.test(g.txt)) && a.status !== 'apto';
  const eRev = c.marcarRevisada(a, 'DP fictício');
  c.ST.enquadramento.confirma8h24 = Object.assign({}, reg, { setores: [] });
  const b = gerarUI(c, 2027, 2), ef2 = c.coletivoEfetivo(2027, 2);
  const aplica = ef2.jornadaEtapa1 === '8.4' && !b.gerais.some(g => g.regra === 'P07' && /8h24/.test(g.txt));
  const setorOutros = c.registroDPValido(reg, 2027, 2, 'escritório') === false && c.registroDPValido(reg, 2027, 2, 'portaria') === true;
  const ok = naoAplica && /P07|pend/i.test(eRev) && aplica && setorOutros;
  return { ok, esperado: 'setorial: 8h, P07, não revisa; empresa inteira: 8h24; registroDPValido respeita setor',
    obtido: 'ef=' + ef.jornadaEtapa1 + ' gerais=' + a.gerais.map(g => g.regra) + ' status=' + a.status + ' rev="' + String(eRev).slice(0, 40) + '" ef2=' + ef2.jornadaEtapa1 + ' outros=' + setorOutros };
});

/* ---------------- H06 / Y06 / Y07 — falha de gravação em TODOS os caminhos de escrita */
await caso('H06', 'Cota esgotada em cada caminho de escrita: retorno de falha, memória igual à de antes, armazenamento intacto; reabrir = estado anterior; dado ilegível protegido mesmo sem cópia de recuperação', async () => {
  const falhas = [];
  async function prova(nome, prep, acao, falhou) {
    const c = C(); pessoa(c, { admissao: '2025-01-01' }); c.ST.enquadramento.semInstrumento = false;
    await prep(c); if (c.salvar() === false) { falhas.push(nome + ': preparo não gravou'); return; }
    const antesMem = c.serializarEstado(), antesRaw = raw(c), antesAtual = JSON.stringify(c.ST.atual);
    cota(c); let ret; try { ret = await acao(c); } catch (e) { ret = 'EXC ' + e.message; }
    const depMem = c.serializarEstado(), depRaw = raw(c);
    const igual = depMem === antesMem && depRaw === antesRaw, retOk = falhou(ret), atualOk = JSON.stringify(c.ST.atual) === antesAtual;
    libera(c); const { f } = vmNova(raw(c)); const reaberto = f.serializarEstado() === vmNova(antesMem).f.serializarEstado();   // compara com o estado anterior já normalizado pelo validador
    if (!(igual && retOk && atualOk && reaberto)) falhas.push(nome + ': igual=' + igual + ' ret=' + JSON.stringify(ret).slice(0, 60) + ' atual=' + atualOk + ' reaberto=' + reaberto);
  }
  const msg = r => typeof r === 'string' && /NÃO|não foi possível|guardar/i.test(r);
  const instEmRev = c => { const i = inst(c, { status: 'em_revisao', validador: '' }); c.ST.instrumentos = [i]; c.__i = i.id; };
  const gerado = c => { gerarUI(c, 2027, 2); };
  const revisado = c => { c.ST.equipe[0].admissao = '2027-02-01'; c.ST.enquadramento.semInstrumento = true; gerarUI(c, 2027, 2); c.__rev = c.marcarRevisada(c.ST.atual, 'DP fictício'); if (c.__rev) throw new Error('preparo: ' + c.__rev); };
  await prova('validar instrumento', instEmRev, c => c.acaoInstrumento('validar', c.__i), msg);
  await prova('remover rascunho de instrumento', instEmRev, c => c.acaoInstrumento('remover', c.__i), msg);
  await prova('nova versão de instrumento', c => { c.ST.instrumentos = [inst(c, {})]; c.__i = c.ST.instrumentos[0].id; }, c => c.acaoInstrumento('novaversao', c.__i), msg);
  await prova('criar setor', () => {}, c => c.criarSetor('Setor Novo'), msg);
  await prova('remover setor', c => { c.ST.setores[c.chaveSetor('Vazio')] = { nome: 'Vazio', modelo: '', abertos: [1, 2, 3, 4, 5], min: 0 }; }, c => c.removerSetor(c.chaveSetor('Vazio')), msg);
  await prova('gerar escala', () => {}, c => { gerarUI(c, 2027, 2); return c.ST.atual == null ? 'não gerada (NÃO guardou)' : 'gerada'; }, msg);
  await prova('editar dia', gerado, c => { const l = c.ST.atual.linhas[0], d = l.codigos.indexOf('M') + 1; return c.editarDia(0, d, 'F', 'teste de cota'); }, msg);
  await prova('marcar revisada', gerado, c => c.marcarRevisada(c.ST.atual, 'DP fictício'), msg);
  await prova('registrar divulgação', revisado, c => c.registrarDivulgacao(c.ST.atual, '2027-01-25'), msg);
  await prova('copiar como rascunho', revisado, c => { const r = c.copiarComoRascunho(c.ST.atual); return r ? 'copiou' : 'NÃO copiou'; }, msg);
  await prova('confirmar base histórica', c => baseJan(c), c => c.confirmarBaseHist('2027-01', 'DP fictício'), msg);
  await prova('restaurar backup', () => {}, c => { const b = JSON.parse(JSON.stringify(c.montarBackup())); b.equipe[0].nome = 'Pessoa Outra'; b.integridade = c.somaBackup(b); return c.aplicarBackup(JSON.stringify(b)); }, r => r === false);
  await prova('importar pacote (demo)', c => { c.ST.demo = true; }, async c => c.importarPacoteVerificado(await c.verificarPacote(fixture('valido'))), msg);
  await prova('começar do zero', gerado, c => { c.comecarDoZero(); return c.ST.equipe.length ? 'NÃO apagou' : 'apagou'; }, msg);
  // dado guardado ilegível: protegido (sem cópia possível por falta de espaço), nada grava por cima, recuperação só explícita
  const c = C(); c.gravarIndice({ atual: 'e_teste', lista: [{ id: 'e_teste', nome: 'Empresa A (fictícia)' }] });
  c.__mem.set(c.chaveEmpresa('e_teste'), '{"equipe": [ ilegível');
  cota(c); c.carregar('e_teste');
  const ro = c.SOMENTE_LEITURA === c.chaveEmpresa('e_teste'), semCopia = ![...c.__mem.keys()].some(k => /_recuperacao_/.test(k));
  c.ST.equipe.push(H.func({ nome: 'Pessoa Nova' })); const g1 = c.salvar();
  const intacto = c.__mem.get(c.chaveEmpresa('e_teste')) === '{"equipe": [ ilegível';
  libera(c); c.carregar('e_teste');
  const comCopia = [...c.__mem.keys()].some(k => /_recuperacao_/.test(k)) && c.SOMENTE_LEITURA !== '';
  const bkp = C(); pessoa(bkp); const txt = JSON.stringify(bkp.montarBackup());
  const rec = c.aplicarBackup(txt);
  const recuperou = rec !== false && c.SOMENTE_LEITURA === '' && c.__baixados >= 1 && JSON.parse(c.__mem.get(c.chaveEmpresa('e_teste'))).equipe.length === 1;
  // sem download possível E sem cópia preservada: a restauração é recusada e o ilegível fica intacto
  const z = C(); z.gravarIndice({ atual: 'e_teste', lista: [{ id: 'e_teste', nome: 'Empresa A (fictícia)' }] });
  z.__mem.set(z.chaveEmpresa('e_teste'), '{"equipe": [ ilegível'); cota(z); z.carregar('e_teste'); libera(z);
  z.baixar = () => { throw new Error('download bloqueado'); };
  const rz = z.aplicarBackup(txt), protegeu = rz === false && z.__mem.get(z.chaveEmpresa('e_teste')) === '{"equipe": [ ilegível' && z.SOMENTE_LEITURA !== '';
  const ok = !falhas.length && ro && semCopia && g1 === false && intacto && comCopia && recuperou && protegeu;
  return { ok, esperado: '14 caminhos: falha devolvida, memória e armazenamento intactos, reabre igual; ilegível: somente leitura, sem cópia ainda protegido, salvar recusa, original intacto; com espaço: cópia; backup = recuperação explícita (baixa o ilegível antes)',
    obtido: (falhas.length ? 'falhas: ' + falhas.join(' | ') : '14 caminhos ok') + ' ro=' + ro + ' semCopia=' + semCopia + ' salvar=' + g1 + ' intacto=' + intacto + ' copia=' + comCopia + ' recuperou=' + recuperou + ' semDownloadNemCopia=' + protegeu };
});

/* ---------------- H07 / Y08 — limites iguais na gravação e na leitura; capacidade medida */
await caso('H07', 'Limites coerentes: 49/50 instrumentos gravam e reabrem, 51 é recusado antes de gravar; 299/300 revisões (rascunhos contam) gravam e reabrem, a 301ª é recusada; nada gravado fica impossível de reabrir', () => {
  const linha = [];
  const c = C(); pessoa(c);
  const n49 = Array.from({ length: 49 }, (_, i) => inst(c, { registro: 'H' + i, status: 'retirado' }));
  c.ST.instrumentos = n49.slice(); const s49 = c.salvar(), r49 = !!vmNova(raw(c)).v.estado;
  c.ST.instrumentos.push(inst(c, { registro: 'H49', status: 'em_revisao', validador: '' })); const s50 = c.salvar(), r50 = vmNova(raw(c)).f.ST.instrumentos.length === 50;
  const antes = raw(c);
  const e51 = c.acaoInstrumento('novaversao', c.ST.instrumentos[0].id);
  c.ST.instrumentos.push(inst(c, { registro: 'H50', status: 'retirado' })); const s51 = c.salvar();
  const ok51 = /limite/.test(e51) && s51 === false && raw(c) === antes && c.ST.instrumentos.length === 50;
  linha.push('49:' + s49 + '/' + r49, '50:' + s50 + '/' + r50, '51:' + JSON.stringify(e51).slice(0, 30) + '/' + s51 + '/ficou=' + c.ST.instrumentos.length);
  // revisões: uma revisada real, clonada até 299 confirmadas; +1 rascunho = 300; a seguinte recusada
  const v = C(); pessoa(v, { admissao: '2027-02-01' }); gerarUI(v, 2027, 2);
  const eR = v.marcarRevisada(v.ST.atual, 'DP fictício'); const k = '2027-02', base = v.ST.revisoes[k].find(r => r.status === 'revisada');
  const L = []; for (let i = 1; i <= 299; i++) L.push(Object.assign(JSON.parse(JSON.stringify(base)), { rev: i, status: i === 299 ? 'revisada' : 'substituida' }));
  v.ST.revisoes[k] = L; v.ST.atual = null; const s299 = v.salvar(), r299 = vmNova(raw(v)).f.ST.revisoes[k].length === 299;
  const g300 = gerarUI(v, 2027, 2), s300 = v.ST.revisoes[k].length === 300, r300 = vmNova(raw(v)).f.ST.revisoes[k].length === 300;
  // a 301ª: com rascunho existente, gerar de novo SUBSTITUI o rascunho (continua 300); marcar o rascunho e gerar outra = recusa
  gerarUI(v, 2027, 2); const ainda300 = v.ST.revisoes[k].length === 300;
  const eMarca = v.marcarRevisada(v.ST.atual, 'DP fictício');
  const antesV = raw(v); v.ST.atual = null; gerarUI(v, 2027, 2);
  const recusa301 = v.ST.revisoes[k].length === 300 && raw(v) === antesV;
  linha.push('rev299:' + s299 + '/' + r299, '300:' + s300 + '/' + r300 + ' (gerou=' + !!g300 + ')', 'regerar:' + ainda300, 'marca300="' + String(eMarca).slice(0, 50) + '"', '301 recusada:' + recusa301);
  const ok = eR === '' && s49 && r49 && s50 && r50 && ok51 && s299 && r299 && s300 && r300 && ainda300 && recusa301;
  return { ok, esperado: '49/50 gravam e reabrem; 51 recusado sem gravar; 299/300 revisões gravam e reabrem; a 301ª recusada sem gravar', obtido: linha.join(' · ') };
});

await caso('H07b', 'Capacidade medida (não prometida): 30/100/150 pessoas × 12 competências geradas e revisadas — bytes guardados, tempo e reabertura', () => {
  const med = [];
  let todosReabrem = true;
  for (const n of [30, 100, 150]) {
    // setores de 6 pessoas com mínimo de 2 trabalhando (cenário viável, para medir COM revisões confirmadas);
    // admissão em 01/01/2027: janeiro começa sem histórico e cada mês seguinte usa o anterior REVISADO (continuidade real)
    const c = C(2027, 1); c.CONFIG.maxFolgaMesmoSetor = 0;   /* RC2.4: 0 = sem limite (99 ficava fora do intervalo gravável 0–50 e não sobrevivia à releitura) */ const ns = Math.floor(n / 6);   // todo setor com 6 ou mais pessoas
    for (let k = 0; k < ns; k++) H.setor(c, 'Loja ' + k, { modelo: 'supermercado', min: 2 });
    eq(c, Array.from({ length: n }, (_, i) => ({ nome: 'Pessoa ' + String(i + 1).padStart(3, '0'), sexo: i % 2 ? 'F' : 'M', setor: 'Loja ' + (i % ns), escala: '5x2r', admissao: '2027-01-01', hIni: '08:00', hFim: '17:00', intervalo: 60 })));
    const t0 = Date.now(); let revOk = 0, motivo = '';
    for (let m = 1; m <= 12; m++) { const a = gerarUI(c, 2027, m); const e = c.marcarRevisada(a, 'DP fictício'); if (e === '') revOk++; else if (!motivo) motivo = m + ': ' + String(e).slice(0, 90); }
    const ms = Date.now() - t0, bytes = Buffer.byteLength(raw(c) || '', 'utf8'), chars = (raw(c) || '').length;
    const reab = vmNova(raw(c)); const reabre = !!reab.v.estado && reab.f.ST.equipe.length === n && Object.keys(reab.f.ST.revisoes).length === 12;
    todosReabrem = todosReabrem && reabre;
    med.push({ pessoas: n, competencias: 12, revisadas: revOk, primeiroMotivoNaoRevisada: motivo, bytes, caracteres: chars, cabeEm5MiChars: chars < 5 * 1024 * 1024, segundos: Math.round(ms / 100) / 10, reabre });
  }
  fs.writeFileSync(path.join(__dirname, '..', 'evidencias', 'H07_capacidade.json'), JSON.stringify({ ambiente: 'Node ' + process.version + ' (VM, sem navegador)', medicoes: med,
    nota: 'localStorage típico do Chrome/Edge: ~5 Mi caracteres por origem. Medição de unidade; a capacidade no Windows 11 precisa ser confirmada (H10).' }, null, 2));
  return { ok: todosReabrem && med.every(x => x.revisadas === 12), esperado: '12 competências revisadas por tamanho; mede e reabre (resultado registrado em evidencias/H07_capacidade.json)', obtido: med.map(x => x.pessoas + 'p: ' + (x.bytes / 1e6).toFixed(2) + ' MB, ' + x.revisadas + ' revisadas' + (x.primeiroMotivoNaoRevisada ? ' (' + x.primeiroMotivoNaoRevisada + ')' : '') + ', ' + x.segundos + ' s, cabe5Mi=' + x.cabeEm5MiChars + ', reabre=' + x.reabre).join(' · ') };
});

/* ---------------- Apêndice A do parecer convertido em asserções (Y01–Y08 agora PASSAM) */
await caso('H09-Y', 'Apêndice A do parecer (Y01–Y08) executado contra a RC2.3.1: todas as provas mostram o comportamento correto', () => {
  const { execFileSync } = require('child_process');
  const txt = execFileSync(process.execPath, [path.join(__dirname, 'apendice_cto_y_isolado.js')], { cwd: path.join(__dirname, '..'), encoding: 'utf8' });
  fs.writeFileSync(path.join(__dirname, '..', 'evidencias', 'Y_depois_RC2_3_1.log'), txt);
  const L = {}; txt.split('\n').forEach(l => { const m = /^(Y0\d|FIXTURE)[^{]*(\{.*\})$/.exec(l); if (m) L[m[1]] = JSON.parse(m[2]); });
  const exc = (txt.match(/EXCEÇÃO NA PROVA/g) || []).length;
  const y = {
    Y01: L.Y01 && L.Y01.depois === true && L.Y01.ref === 'base_real',
    Y02: L.Y02 && L.Y02.statusPai === 'validado' && L.Y02.depois === 'vigente' && L.Y02.max === 6 && L.Y02.julho === 'vigente',
    Y03: L.Y03 && L.Y03.status !== 'apto' && L.Y03.pend.includes('P07') && L.Y03.confirm !== '',
    // Y04: a importação no modo simulação é RECUSADA → o apêndice não encontra instrumento (exceção esperada na linha seguinte)
    Y04: !L.Y04 && /EXCEÇÃO NA PROVA[^\n]*reading 'id'/.test(txt),
    FIX: L.FIXTURE && L.FIXTURE.ok === false,
    Y05: L.Y05 && L.Y05.jornada === '8' && L.Y05.revisao !== '',
    Y06: L.Y06 && L.Y06.retorno !== '' && L.Y06.status === 'em_revisao',
    Y07: L.Y07 && L.Y07.retorno === false && L.Y07.nome === 'Pessoa Teste',
    // Y08: com 51 instrumentos a gravação é RECUSADA → nada gravado para reler (exceção esperada ao ler o armazenamento vazio)
    Y08: !L.Y08 && /EXCEÇÃO NA PROVA[^\n]*not valid JSON/.test(txt)
  };
  const ok = Object.keys(y).every(k => y[k]) && exc === 2;
  return { ok, esperado: 'Y01–Y08 corretos (Y04 e Y08: recusa impede a continuação da prova — 2 exceções esperadas)', obtido: Object.keys(y).map(k => k + '=' + y[k]).join(' ') + ' exceções=' + exc };
});
}
module.exports = { casos, R };
