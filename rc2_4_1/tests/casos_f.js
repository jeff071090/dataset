// Aceitação F01–F04 (parecer do CTO sobre a RC 2.4). Cada caso FALHA na RC 2.4 e PASSA na RC 2.4.1.
// Uso: node tests/run_tests_f.js [raiz-da-RC] [--json saida.json]. Node VM, nomes fictícios, sem chave privada.
'use strict';
const path = require('path');
const RAIZ = path.resolve(process.env.RC_RAIZ || path.join(__dirname, '..'));
const H = require(path.join(RAIZ, 'tests', 'harness.js'));
const { nova, stubUI, gerarUI } = require(path.join(RAIZ, 'tests', 'run_tests_v.js'));
const R = [];
function caso(id, titulo, fn) {
  let r; try { r = fn(); } catch (e) { r = { ok: false, esperado: '', obtido: 'EXCEÇÃO: ' + String(e && e.message || e).slice(0, 200) }; }
  R.push(Object.assign({ id, titulo }, r));
  console.log((r.ok ? 'PASS ' : 'FAIL ') + id + ' — ' + titulo + (r.ok ? '' : '\n      esperado: ' + r.esperado + '\n      obtido:   ' + r.obtido));
}
const cp = x => JSON.parse(JSON.stringify(x));
function C(ano, mes) { const c = nova(); stubUI(c, ano || 2027, mes || 1); c.confirm = () => true; c.prompt = () => null; return c; }
const eqp = (c, l) => (c.ST.equipe = l.map(o => H.func(o)));
const raw = c => c.__mem.get(c.chaveEmpresa(c.EMPRESA.id));
const reabrir = c => { const d = C(); const v = d.validarEstado(JSON.parse(raw(c))); return v.estado; };
const ids = c => c.ST.equipe.map(f => f.id).join(',');

function casos() {
  caso('F01', 'Homônimos sem matrícula no lote (com uma pessoa já cadastrada): bloqueio, prévia mostra, NADA muda', () => {
    const c = C(); eqp(c, [{ nome: 'Ana Silva', matricula: '', sexo: 'F' }]); c.salvar(); const antes = raw(c), id0 = ids(c);
    const p = c.prepararImportacao([['Nome', 'Matrícula', 'Sexo'], ['Ana Silva', '', 'F'], ['Ana Silva', '', 'F']]);
    const n = c.aplicarImportacao(p, false, { limpar: false }), n2 = c.aplicarImportacao(p, true, { limpar: false });
    const prev = c.textoPreviaImportacao(p);
    const ok = p.bloqueios === 2 && n === 0 && n2 === 0 && ids(c) === id0 && c.ST.equipe.length === 1 && /BLOQUEIO/.test(prev) && raw(c) === antes;
    return { ok, esperado: '2 bloqueios; 0 aplicadas (acrescentar e substituir); 1 pessoa com o mesmo id; prévia lista o bloqueio', obtido: 'bloqueios=' + p.bloqueios + ' aplicadas=' + n + '/' + n2 + ' equipe=' + c.ST.equipe.length + ' mesmoId=' + (ids(c) === id0) };
  });
  caso('F01b', 'Dois homônimos com matrículas diferentes entram como pessoas distintas; homônimo já duplicado no cadastro é detectado e bloqueia linha sem matrícula', () => {
    const c = C(); eqp(c, []);
    let p = c.prepararImportacao([['Nome', 'Matrícula', 'Sexo'], ['Ana Silva', '001', 'F'], ['Ana Silva', '002', 'F']]); c.aplicarImportacao(p, false, { limpar: false });
    const dist = c.ST.equipe.length === 2 && c.ST.equipe[0].id !== c.ST.equipe[1].id && c.ST.equipe.map(f => f.matricula).join() === '001,002';
    const d = C(); eqp(d, [{ nome: 'Bia Souza', matricula: '', sexo: 'F' }, { nome: 'Bia Souza', matricula: '', sexo: 'F' }]);
    const dup = d.duplicatasEquipe(d.ST.equipe); p = d.prepararImportacao([['Nome', 'Sexo'], ['Bia Souza', 'F']]);
    return { ok: dist && dup.length === 1 && p.bloqueios === 1, esperado: '2 pessoas distintas (001/002); cadastro duplicado detectado; linha sem matrícula bloqueada', obtido: 'distintas=' + dist + ' duplicatas=' + dup.length + ' bloqueios=' + p.bloqueios };
  });
  caso('F02', 'Pessoa sem matrícula recebe matrícula pela planilha: conflito; sem decisão nada muda; "mesma" mantém id e histórico; "nova" cria outro vínculo', () => {
    const mk = () => { const c = C(); eqp(c, [{ nome: 'Ana Silva', matricula: '', sexo: 'F', setor: 'Loja', escala: '5x2r', admissao: '2026-01-01' }]); H.setor(c, 'Loja'); c.salvar(); return c; };
    const L = [['Nome', 'Matrícula', 'Sexo'], ['Ana Silva', '123', 'F']];
    let c = mk(); const id0 = c.ST.equipe[0].id; let p = c.prepararImportacao(L); const sem = c.aplicarImportacao(p, false) === 0 && c.ST.equipe.length === 1 && !c.ST.equipe[0].matricula;
    const tipo = p.itens[0].tipo;
    c.aplicarImportacao(p, false, { linhas: { 'linha 2': 'mesma' } }); const mesma = c.ST.equipe.length === 1 && c.ST.equipe[0].id === id0 && c.ST.equipe[0].matricula === '123';
    c = mk(); const id1 = c.ST.equipe[0].id; p = c.prepararImportacao(L); c.aplicarImportacao(p, false, { linhas: { 'linha 2': 'nova' } }); const novaV = c.ST.equipe.length === 2 && c.ST.equipe[0].id === id1 && !c.ST.equipe[0].matricula && c.ST.equipe[1].matricula === '123';
    return { ok: tipo === 'vincular' && p.conflitos === 1 && sem && mesma && novaV, esperado: 'conflito vincular; nada sem decisão; mesma = 1 pessoa, mesmo id, matrícula 123; nova = 2 pessoas, original intacta', obtido: 'tipo=' + tipo + ' semDecisao=' + sem + ' mesma=' + mesma + ' nova=' + novaV };
  });
  caso('F03', 'Matrícula reaproveitada após desligamento: conflito de vínculo; "nova" cria id novo e NÃO toca o vínculo antigo nem a revisão dele; volta de ex-funcionário também é vínculo novo', () => {
    const mk = () => { const c = C(2026, 12); H.setor(c, 'Loja');
      eqp(c, [{ nome: 'Ana Silva', matricula: '123', sexo: 'F', setor: 'Loja', escala: '5x2r', hIni: '08:00', hFim: '17:00', intervalo: 60, admissao: '2025-01-01', desligamento: '2026-12-31' }]);
      H.gerarMes(c, 2026, 12); c.salvar(); return c; };
    const L = [['Nome', 'Matrícula', 'Admissão', 'Desligamento'], ['Maria Lopes', '123', '2027-01-01', '']];
    let c = mk(); const velho = cp(c.ST.equipe[0]), revAntes = JSON.stringify(c.ST.revisoes['2026-12']);
    let p = c.prepararImportacao(L); const tipo = p.itens[0].tipo, sem = c.aplicarImportacao(p, false) === 0 && c.ST.equipe[0].nome === 'Ana Silva';
    c.aplicarImportacao(p, false, { linhas: { 'linha 2': 'nova' }, limpar: false });
    const v = c.ST.equipe.find(f => f.id === velho.id), m = c.ST.equipe.find(f => f.id !== velho.id);
    const novaOk = c.ST.equipe.length === 2 && v.nome === 'Ana Silva' && v.admissao === '2025-01-01' && v.desligamento === '2026-12-31' && m && m.nome === 'Maria Lopes' && m.admissao === '2027-01-01' && JSON.stringify(c.ST.revisoes['2026-12']) === revAntes;
    // a competência seguinte usa o vínculo certo: Maria sem histórico herdado (admitida em 01/01), Ana fora do contrato
    c.el('#ano').value = '2027'; c.el('#mes').value = '1'; const a = gerarUI(c, 2027, 1);
    const la = a.linhas.find(l => l.id === velho.id), lm = a.linhas.find(l => l.id === m.id);
    const cont = (!la || la.codigos.every(x => x === 'FORA')) && lm && !lm.problemas.some(x => x.regra === 'P01');
    // volta de ex-funcionário (mesmo nome, mesma matrícula, admissão após o desligamento): novo vínculo; "mesma" não é oferecida
    const readm = [['Nome', 'Matrícula', 'Admissão'], ['Ana Silva', '123', '2027-03-01']];
    c = mk(); const vid = c.ST.equipe[0].id; p = c.prepararImportacao(readm);
    const semMesma = p.itens[0].tipo === 'vinculo' && p.itens[0].opcoes.indexOf('mesma') === -1 && c.aplicarImportacao(p, false, { linhas: { 'linha 2': 'mesma' } }) === 0;
    c.aplicarImportacao(p, false, { linhas: { 'linha 2': 'nova' }, limpar: false });
    const volta = semMesma && c.ST.equipe.length === 2 && c.ST.equipe.find(f => f.id === vid).desligamento === '2026-12-31' && c.ST.equipe.some(f => f.id !== vid && f.admissao === '2027-03-01' && !f.desligamento);
    return { ok: tipo === 'vinculo' && sem && novaOk && cont && volta, esperado: 'conflito vinculo; nada sem decisão; nova: antigo e revisão intactos, id novo; jan/2027 sem herança; volta de ex-funcionário = novo vínculo (sem opção "mesma")', obtido: 'tipo=' + tipo + ' semDecisao=' + sem + ' nova=' + novaOk + ' continuidade=' + cont + ' voltaExFuncionario=' + volta };
  });
  caso('F03b', 'Admissão diferente na mesma matrícula ativa também exige decisão; mudança legítima de nome só com decisão', () => {
    const c = C(); eqp(c, [{ nome: 'Caio Lima', matricula: '77', sexo: 'M', admissao: '2026-01-01' }]);
    const p = c.prepararImportacao([['Nome', 'Matrícula', 'Admissão'], ['Caio Lima', '77', '2026-02-01']]);
    const p2 = c.prepararImportacao([['Nome', 'Matrícula'], ['Caio Lima Souza', '77']]);
    return { ok: p.itens[0].tipo === 'vinculo' && p2.itens[0].tipo === 'nome_alterado' && c.aplicarImportacao(p2, false) === 0, esperado: 'vinculo; nome_alterado; nada sem decisão', obtido: p.itens[0].tipo + ' / ' + p2.itens[0].tipo };
  });
  caso('F03c', 'Planilha parcial e campos: coluna ausente não mexe; valor inválido NÃO limpa; campo crítico em branco exige decisão; zeros à esquerda preservados', () => {
    const mk = () => { const c = C(); eqp(c, [{ nome: 'Dora Reis', matricula: '00123', sexo: 'F', setor: 'Loja', hIni: '08:00', hFim: '17:00', intervalo: 60, admissao: '2026-01-01', cargaSemanal: 40 }]); return c; };
    let c = mk(); let p = c.prepararImportacao([['Matrícula', 'Nome', 'Setor'], ['00123', 'Dora Reis', 'Caixa']]); c.aplicarImportacao(p, false, { limpar: false });
    const parcial = p.atualizados === 1 && c.ST.equipe[0].setor === 'Caixa' && c.ST.equipe[0].hIni === '08:00' && c.ST.equipe[0].admissao === '2026-01-01' && c.ST.equipe[0].matricula === '00123';
    c = mk(); p = c.prepararImportacao([['Matrícula', 'Nome', 'Entrada', 'Carga semanal (h)'], ['00123', 'Dora Reis', '25:00', '99']]); c.aplicarImportacao(p, false, { limpar: true });
    const inval = c.ST.equipe[0].hIni === '08:00' && +c.ST.equipe[0].cargaSemanal === 40;
    c = mk(); p = c.prepararImportacao([['Matrícula', 'Nome', 'Admissão'], ['00123', 'Dora Reis', '']]);
    const exige = p.limpezasCriticas === 1 && c.aplicarImportacao(p, false) === 0 && c.ST.equipe[0].admissao === '2026-01-01';
    c.aplicarImportacao(p, false, { limpar: false }); const mant = c.ST.equipe[0].admissao === '2026-01-01';
    c.aplicarImportacao(p, false, { limpar: true }); const limpa = c.ST.equipe[0].admissao === '';
    return { ok: parcial && inval && exige && mant && limpa, esperado: 'parcial só muda setor; 25:00 e 99h não limpam; admissão em branco exige decisão; manter/limpar conforme decisão; 00123 preservado', obtido: 'parcial=' + parcial + ' invalidoNaoLimpa=' + inval + ' exige=' + exige + ' manter=' + mant + ' limpar=' + limpa };
  });
  caso('F03d', 'Falta de espaço durante a importação: nada muda; sucesso persiste e reabre com os mesmos ids; substituir preserva o id de quem é a mesma pessoa', () => {
    const c = C(); eqp(c, [{ nome: 'Eva Prado', matricula: '9', sexo: 'F' }]); c.salvar(); const antes = raw(c), id0 = c.ST.equipe[0].id;
    const p = c.prepararImportacao([['Nome', 'Matrícula', 'Sexo'], ['Eva Prado', '9', 'F'], ['Flor Dias', '10', 'F']]);
    const orig = c.localStorage.setItem; c.localStorage.setItem = () => { throw Object.assign(new Error('sem espaço'), { name: 'QuotaExceededError' }); };
    const e = c.transacao(() => { c.aplicarImportacao(p, true, { limpar: false }); return p.erro || ''; }, 'a importação');
    const semMudar = !!e && c.ST.equipe.length === 1 && c.ST.equipe[0].id === id0 && raw(c) === antes;
    c.localStorage.setItem = orig;
    const e2 = c.transacao(() => { c.aplicarImportacao(p, true, { limpar: false }); return p.erro || ''; }, 'a importação');
    const est = reabrir(c);
    const ok2 = !e2 && est.equipe.length === 2 && est.equipe.some(f => f.id === id0 && f.matricula === '9');
    return { ok: semMudar && ok2, esperado: 'sem espaço: erro e nada muda; com espaço: 2 pessoas, a existente com o mesmo id, reabre igual', obtido: 'semEspaco=' + semMudar + ' (' + String(e).slice(0, 50) + ') depois=' + ok2 };
  });
  caso('F04', 'Espaço e backup: uso soma TODAS as empresas; remover mês não apaga revisão; backup verificável detecta alteração; restauração confere a soma', () => {
    const c = C(); H.setor(c, 'Loja'); eqp(c, Array.from({ length: 6 }, (_, i) => ({ nome: 'Pessoa ' + i, sexo: i % 2 ? 'F' : 'M', setor: 'Loja', escala: '5x2r', hIni: '08:00', hFim: '17:00', intervalo: 60, admissao: '2027-01-01' })));
    for (let m = 1; m <= 3; m++) { const a = gerarUI(c, 2027, m); c.marcarRevisada(a, 'DP fictício'); }
    c.localStorage.length = 0; c.localStorage.key = () => null; // a VM do harness não tem .length: simula a origem com 2 empresas
    const outra = 'x'.repeat(400000); c.__mem.set('escala_clt_ntw_empresa_outra', outra);
    c.localStorage = Object.assign(c.localStorage, { get length() { return c.__mem.size; }, key: i => Array.from(c.__mem.keys())[i] });
    const u = c.usoArmazenamento(); const somaTudo = u.chars >= u.empresa + 400000;
    const revAntes = JSON.stringify(c.ST.revisoes['2027-01']), tamAntes = raw(c).length;
    delete c.ST.meses['2027-01']; c.salvar(); const revIntacta = JSON.stringify(c.ST.revisoes['2027-01']) === revAntes, libera = 1 - raw(c).length / tamAntes;
    const txt = JSON.stringify(c.montarBackup()), v = c.verificarBackupTexto(txt);
    const alt = JSON.parse(txt); alt.equipe[0].nome = 'Pessoa Alterada'; const v2 = c.verificarBackupTexto(JSON.stringify(alt));
    const d = C(); const recusa = d.aplicarBackup(JSON.stringify(alt)) === false && d.ST.equipe.length === 0;
    const trunc = c.verificarBackupTexto(txt.slice(0, txt.length - 50));
    const rest = C(); const okRest = rest.aplicarBackup(txt) !== false && rest.ST.equipe.length === 6 && Object.keys(rest.ST.revisoes).length === 3;
    const legado = JSON.parse(txt); delete legado.integridade; delete legado.conteudo; const vl = c.verificarBackupTexto(JSON.stringify(legado));
    const texto = c.textoLimitePiloto();
    return { ok: somaTudo && revIntacta && v.ok && !v2.ok && recusa && !trunc.ok && okRest && vl.ok && vl.legado && /NÃO tem arquivamento/.test(texto),
      esperado: 'uso inclui a outra empresa; revisão intacta ao remover o mês; backup verificado; alterado e truncado recusados; restauração íntegra com 3 revisões; legado aceito como legado; texto do limite honesto',
      obtido: 'somaTudo=' + somaTudo + ' revIntacta=' + revIntacta + ' liberou=' + Math.round(libera * 100) + '% verif=' + v.ok + ' alterado=' + !v2.ok + ' recusaRestaurar=' + recusa + ' truncado=' + !trunc.ok + ' restaura=' + okRest + ' legado=' + (vl.ok && vl.legado) };
  });
  caso('F05', 'CCT (item 4 do parecer): vigência começando e terminando no meio do mês = "parcial" (sem aplicação silenciosa); fora dela = vencida; sem instrumento = não informada; "sem CCT" do DP = só regras legais', () => {
    const c = C(); c.ST.enquadramento = {};
    const inst = o => c.novoInstrumento(Object.assign({ registro: 'F-1', tipo: 'CCT', categoria: 'comércio (fictícia)', territorio: 'município fictício', fonte: 'Mediador (fixture)', clausulas: 'cl. 1',
      ini: '2027-01-15', fim: '2027-03-15', status: 'validado', validador: 'DP fictício', validadoEm: '2026-12-31', escopoTotal: true, params: {} }, o));
    const vazio = c.situacaoInstrumentos(2027, 1).estado;
    c.ST.instrumentos = [inst()];
    const e = m => c.situacaoInstrumentos(2027, m).estado;
    const r = { vazio, jan: e(1), fev: e(2), mar: e(3), abr: e(4) };
    const pendJan = c.pendenciasGerais(2027, 1).some(g => g.regra === 'P07');
    c.ST.instrumentos = []; c.ST.enquadramento = { semInstrumento: true, validador: 'DP fictício', validadoEm: '2026-12-31' };
    r.semCCT = c.situacaoInstrumentos(2027, 1).estado;
    return { ok: r.vazio === 'nao_informada' && r.jan === 'parcial' && r.fev === 'vigente' && r.mar === 'parcial' && r.abr === 'vencida' && pendJan && r.semCCT === 'sem_instrumento',
      esperado: 'sem nada = nao_informada; 15/01–15/03: jan parcial (P07), fev vigente, mar parcial, abr vencida; sem CCT confirmado = sem_instrumento', obtido: JSON.stringify(r) + ' P07jan=' + pendJan };
  });
}
module.exports = { casos, R };
