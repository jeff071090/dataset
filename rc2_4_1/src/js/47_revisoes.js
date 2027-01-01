/* ========================================================================
   REVISÕES (SNAPSHOTS) POR COMPETÊNCIA — UX-08, UX-09, U08, U09, U12, U17
   Cada geração cria uma revisão RASCUNHO. A revisão pode ser marcada
   "Revisada" (responsável informado) só se não houver violação, pendência,
   falta de cobertura mínima, simulação ou desatualização. Ao revisar uma
   nova, a anterior revisada vira "Substituída". Revisada/substituída é
   imutável: para mudar, "copiar como rascunho". Exportação e impressão saem
   SEMPRE do snapshot aberto (ST.atual).
   ======================================================================== */
var ROTULO_REV = { rascunho: 'Rascunho', revisada: 'Revisada', substituida: 'Substituída' };
var LIM_REV_POR_MES = 6, LIM_REV_BYTES = 2500000, LIM_REV_DURO = 300;   // 6 = rascunhos retidos; revisadas/substituídas nunca são cortadas (até o limite duro, acima do qual a operação é recusada)

function chaveComp(ano, mes) { return ano + '-' + (mes < 10 ? '0' + mes : mes); }
function revisoesDe(ano, mes) { return (ST.revisoes || {})[chaveComp(ano, mes)] || []; }
function copiaJSON(o) { return JSON.parse(JSON.stringify(o)); }

/** Snapshot serializável da escala aberta (sem dados auxiliares do solver). */
function snapshotDe(a) {
  var s = copiaJSON({ ano: a.ano, mes: a.mes, dias: a.dias, feriados: a.feriados, linhas: a.linhas, regime: a.regime,
    cobertura: a.cobertura, almoco: a.almoco, setor: a.setor, status: a.status, setores: a.setores, almocoTemporal: a.almocoTemporal,
    simulacao: a.simulacao, log: a.log || [], digital: a.digital, coletivo: a.coletivo, gerais: a.gerais || [], geradoEm: a.geradoEm,
    aceiteOp: a.aceiteOp || null, base: a.base || null, cfgEfetiva: a.cfgEfetiva || null });
  return s;
}
/** Cria a revisão rascunho da escala recém-gerada. */
function novaRevisao(a, origem) {
  var k = chaveComp(a.ano, a.mes), lista = (ST.revisoes[k] = ST.revisoes[k] || []);
  // Y08/H07: o limite duro conta TODAS as revisões (rascunhos inclusive) — o mesmo da leitura. Antes de recusar,
  // descarta o rascunho mais antigo (fica contado em revPodadas); sem rascunho para descartar, recusa (null).
  while (lista.length >= LIM_REV_DURO) {
    var iR = -1; for (var j = 0; j < lista.length; j++) if (lista[j].status === 'rascunho') { iR = j; break; }
    if (iR < 0) return null;
    lista.splice(iR, 1); ST.revPodadas = ST.revPodadas || {}; ST.revPodadas[k] = (ST.revPodadas[k] || 0) + 1;
  }
  // W07: número crescente que nunca é reciclado (sequência persistente por competência), sem teto de 999
  ST.revSeq = ST.revSeq || {};
  var n = Math.max(lista.reduce(function (m, r) { return Math.max(m, r.rev); }, 0), ST.revSeq[k] || 0) + 1;
  ST.revSeq[k] = n;
  var r = { rev: n, status: 'rascunho', criadoEm: new Date().toISOString(), origem: origem || 'gerada', responsavel: '', revisadoEm: '',
            divulgadaEm: '', motivo: '', versao: VERSAO, normas: NORMAS_VERSAO, snap: snapshotDe(a), uid: novoId() };
  lista.push(r);
  a.rev = n; a.revStatus = 'rascunho';
  podarRevisoes();
  return r;
}
/** Atualiza o snapshot do rascunho aberto (edição manual). Revisada/substituída não muda. */
function atualizarRascunho(a) {
  var r = revisaoAberta(a);
  if (r && r.status === 'rascunho') r.snap = snapshotDe(a);
}
function revisaoAberta(a) {
  if (!a || !a.rev) return null;
  var l = revisoesDe(a.ano, a.mes);
  for (var i = 0; i < l.length; i++) if (l[i].rev === a.rev) return l[i];
  return null;
}
/**
 * B01 — Elegibilidade para "revisada", INDEPENDENTE do status mostrado.
 * Reaudita uma cópia da escala com as entradas atuais (não confia em status,
 * achados ou impressão digital guardados) e devolve TODOS os motivos.
 * Bloqueiam sempre: simulação, desatualização, violação, pendência (inclusive
 * as gerais), inviabilidade, setor vazio/abaixo do mínimo. Conflito de regra
 * INTERNA (O01, almoço) bloqueia até haver aceite formal registrado para
 * exatamente aquele conjunto de conflitos — nunca supera regra legal.
 */
function motivosBloqueio(a) {
  if (!a) return [{ tipo: 'estado', txt: 'nenhuma escala aberta' }];
  var chave = [a.ano, a.mes, a.rev, impressaoDigital(a.ano, a.mes), a.digital, (a.log || []).length, a.aceiteOp ? a.aceiteOp.chave : '', a.simulacao].join('|');
  if (a._mb && a._mb.k === chave) return a._mb.v.slice();
  var v = motivosBloqueioCalc(a);
  try { Object.defineProperty(a, '_mb', { value: { k: chave, v: v }, enumerable: false, configurable: true, writable: true }); } catch (e) {}
  return v.slice();
}
function motivosBloqueioCalc(a) {
  var m = [];
  if (a.simulacao) m.push({ tipo: 'estado', txt: 'escala de simulação (constantes legais alteradas)' });
  if (escalaDesatualizada(a)) m.push({ tipo: 'estado', txt: 'escala desatualizada — gere de novo' });
  var b = copiaJSON(snapshotDe(a));
  try { comColetivo(a.ano, a.mes, function () { auditarCompetencia(b, a.ano, a.mes, CONFIG); }); }
  catch (e) { m.push({ tipo: 'estado', txt: 'não foi possível reauditar a escala: ' + (e && e.message) }); return m; }
  var porGrau = { vi: {}, pend: {}, op: {} };
  b.linhas.forEach(function (l) { l.problemas.forEach(function (p) { if (porGrau[p.grau]) (porGrau[p.grau][p.regra] = porGrau[p.grau][p.regra] || []).push(l.nome); }); });
  Object.keys(porGrau.vi).forEach(function (r) { m.push({ tipo: 'legal', regra: r, txt: 'violação ' + r + ' (' + rotuloRegra(r) + ') — ' + porGrau.vi[r].length + ' ocorrência(s)' }); });
  Object.keys(porGrau.pend).forEach(function (r) { m.push({ tipo: 'pend', regra: r, txt: 'pendência ' + r + ' (' + rotuloRegra(r) + ') — ' + porGrau.pend[r].length + ' ocorrência(s)' }); });
  (b.gerais || []).forEach(function (p) { if (p.grau === 'pend' || p.grau === 'vi') m.push({ tipo: 'pend', regra: p.regra, txt: 'pendência geral ' + p.regra + ': ' + p.txt }); });
  (b.setores || []).forEach(function (s) {
    if (s.inviavel) m.push({ tipo: 'legal', regra: 'INV', txt: 'setor "' + s.setor + '": combinação inviável com as regras atuais' });
    if (s.vazio && s.min) m.push({ tipo: 'cobertura', txt: 'setor "' + s.setor + '" cadastrado sem ninguém ativo (mínimo ' + s.min + ')' });
    if (s.falta && s.falta.length) m.push({ tipo: 'cobertura', txt: 'setor "' + s.setor + '" abaixo do mínimo de ' + s.min + ' em ' + s.falta.length + ' dia(s)' });
  });
  var ops = conflitosOperacionais(b);
  if (ops.length && !aceiteOperacionalValido(a, ops))
    m.push({ tipo: 'op', txt: ops.length + ' conflito(s) de regra interna (folgas simultâneas/almoço) sem aceite formal — corrija ou registre o aceite (DP/gestor, motivo)' });
  return m;
}
function rotuloRegra(id) { var r = regra(id); return r ? r.t : id; }
/** Conflitos de regra INTERNA da empresa (não legais), em forma canônica. */
function conflitosOperacionais(b) {
  var o = [];
  b.linhas.forEach(function (l) { l.problemas.forEach(function (p) { if (p.grau === 'op') o.push(l.id + ':' + p.regra + ':' + (p.dias || []).join(',')); }); });
  (b.almocoTemporal || []).forEach(function (x) { x.vazios.forEach(function (v) { o.push('almoco:' + chaveSetor(x.setor) + ':' + v.janela + ':' + v.dias.join(',')); }); });
  return o.sort();
}
function aceiteOperacionalValido(a, ops) { return !!(a.aceiteOp && a.aceiteOp.chave === hashTxt(JSON.stringify(ops)) && a.aceiteOp.responsavel && a.aceiteOp.motivo); }
/** Aceite formal de exceção operacional (regra interna), com responsável, motivo e escopo exato. */
function aceitarConflitosOperacionais(a, responsavel, motivo) {
  if (!a) return 'sem escala';
  if (somenteLeitura(a)) return 'revisão imutável';
  responsavel = sTxt(String(responsavel || '').trim(), 80); motivo = sTxt(String(motivo || '').trim(), 160);
  if (!responsavel || !motivo) return 'informe responsável e motivo';
  var b = copiaJSON(snapshotDe(a)); comColetivo(a.ano, a.mes, function () { auditarCompetencia(b, a.ano, a.mes, CONFIG); });
  var ops = conflitosOperacionais(b);
  if (!ops.length) return 'não há conflito operacional';
  var nLog = (a.log || []).length, acAntes = a.aceiteOp;
  a.aceiteOp = { responsavel: responsavel, motivo: motivo, em: new Date().toISOString(), n: ops.length, chave: hashTxt(JSON.stringify(ops)) };
  a.log = a.log || []; a.log.push({ quando: a.aceiteOp.em, id: '', nome: '', dia: 0, de: '', para: '', motivo: 'aceite de ' + ops.length + ' conflito(s) operacional(is) por ' + responsavel + ': ' + motivo });
  var e = transacao(function () { atualizarRascunho(a); return ''; }, 'o aceite', true);
  if (e) { a.aceiteOp = acAntes; a.log.length = nLog; return e; }
  return '';
}
/** Por que esta revisão não pode ser marcada como revisada ('' = pode). Todos os motivos, separados por "; ". */
function bloqueioRevisao(a) {
  return motivosBloqueio(a).map(function (x) { return x.txt; }).join('; ');
}
function marcarRevisada(a, responsavel) {
  var r = revisaoAberta(a); if (!r) return 'revisão não encontrada';
  if (r.status !== 'rascunho') return 'esta revisão já está ' + ROTULO_REV[r.status].toLowerCase();
  responsavel = sTxt(String(responsavel || '').trim(), 80);
  if (!responsavel) return 'informe o responsável pela revisão';
  var b = bloqueioRevisao(a); if (b) return b;
  if (revisoesDe(a.ano, a.mes).filter(function (x) { return x.status !== 'rascunho'; }).length >= LIM_REV_DURO) return 'limite de ' + LIM_REV_DURO + ' revisões confirmadas nesta competência: salve um backup em arquivo antes (nada foi alterado)';
  var antes = revisoesDe(a.ano, a.mes).map(function (x) { return x.status; });
  revisoesDe(a.ano, a.mes).forEach(function (x) { if (x.status === 'revisada') x.status = 'substituida'; });
  r.status = 'revisada'; r.responsavel = responsavel; r.revisadoEm = new Date().toISOString(); r.snap = snapshotDe(a);
  // o mês revisado passa a ser a base CONFIRMADA do mês seguinte (cópia imutável + hash)
  var errH = []; r.hist = normalizarHist(a.linhas.map(linhaHistorico), a.dias, chaveComp(a.ano, a.mes), errH); r.hash = hashHist(r.hist); r.hashSnap = hashSnapRev(r.snap);
  a.revStatus = 'revisada';
  var kMes = chaveComp(a.ano, a.mes), mesAntes = ST.meses[kMes];
  ST.meses[kMes] = copiaJSON(r.hist);
  if (salvar() === false) {   // não afirmar "revisada" se não foi possível guardar
    if (mesAntes === undefined) delete ST.meses[kMes]; else ST.meses[kMes] = mesAntes;
    revisoesDe(a.ano, a.mes).forEach(function (x, i) { x.status = antes[i]; });
    r.responsavel = ''; r.revisadoEm = ''; delete r.hist; delete r.hash; a.revStatus = 'rascunho';
    return 'não foi possível guardar no navegador — salve um backup e tente de novo';
  }
  return '';
}
function registrarDivulgacao(a, data) {
  var r = revisaoAberta(a); if (!r) return 'revisão não encontrada';
  if (r.status !== 'revisada') return 'só a revisão revisada pode ser divulgada';
  var d = sData(data); if (!d) return 'data inválida';
  // N07 — divulgar é afirmar que a escala vigente foi comunicada: recalcula a elegibilidade
  if (r.importada) return 'revisão importada de backup: reconfirme a revisão (DP) antes de registrar uma nova divulgação';
  if (r.hashInvalido) return 'o histórico desta revisão não confere com o hash guardado: gere e revise de novo';
  if (a.simulacao) return 'escala de simulação não pode ser divulgada';
  if (ST.demo) return 'empresa exemplo (demonstração, dados fictícios): a escala não pode ser registrada como divulgada';
  if (statusEfetivo(a) === 'desatualizado') return 'a escala está desatualizada (algo mudou depois da revisão): gere e revise de novo antes de divulgar';
  var mb = motivosBloqueio(a); if (mb.length) return 'a escala tem bloqueios: ' + mb.map(function (x) { return x.txt; }).join('; ');
  var antes = r.divulgadaEm;
  r.divulgadaEm = d;
  if (salvar() === false) { r.divulgadaEm = antes; return 'não foi possível guardar no navegador: a divulgação NÃO foi registrada'; }
  return '';
}
/** W05: hash canônico do retrato revisado (pessoas, códigos, horas, setor, status). Não é assinatura: detecta divergência, não prova autoria. */
function hashSnapRev(snap) {
  return hashTxt(JSON.stringify({ ano: snap.ano, mes: snap.mes, linhas: (snap.linhas || []).map(function (l) { return [l.id, l.matricula, l.nome, l.setor, l.escala, (l.codigos || []).join(','), (l.horasDia || []).join(','), l.status]; }) }));
}
/** W05: retrato e histórico da revisão contam a mesma escala? '' = sim; senão o motivo. */
function coerenciaSnapHist(snap, hist) {
  var L = snap.linhas || [];
  if (L.length !== hist.length) return 'retrato com ' + L.length + ' pessoa(s) e histórico com ' + hist.length;
  var ids = {};
  for (var i = 0; i < L.length; i++) {
    if (!L[i].id || ids[L[i].id]) return 'pessoa sem identificador ou repetida no retrato';
    ids[L[i].id] = 1;
    var h = hist.filter(function (x) { return x.id === L[i].id; })[0];
    if (!h) return 'pessoa do retrato ausente no histórico';
    if ((L[i].codigos || []).join(',') !== (h.codigos || []).join(',')) return 'dias de ' + (L[i].nome || 'uma pessoa') + ' diferentes entre retrato e histórico';
  }
  return '';
}
/** Hash do histórico normalizado (N01): o mesmo cálculo ao revisar e ao reabrir. */
function hashHist(h) { return hashTxt(JSON.stringify(h)); }
/**
 * N07 — Revisão importada de backup só vale como referência depois de o DP
 * reconfirmar AQUI (nome registrado; não é assinatura), com a escala sem bloqueios.
 */
function reconfirmarImportada(a, responsavel) {
  var r = revisaoAberta(a); if (!r) return 'revisão não encontrada';
  if (!r.importada) return 'esta revisão não veio de backup';
  if (r.status !== 'revisada') return 'só a revisão vigente (revisada) pode ser reconfirmada; as substituídas ficam como registro histórico';
  responsavel = sTxt(String(responsavel || '').trim(), 80); if (!responsavel) return 'informe o responsável do DP';
  if (r.hashInvalido) return 'o histórico não confere com o hash: não é possível reconfirmar';
  if (statusEfetivo(a) === 'desatualizado') return 'a escala está desatualizada em relação ao cadastro atual: gere e revise de novo';
  var mb = motivosBloqueio(a); if (mb.length) return 'a escala tem bloqueios: ' + mb.map(function (x) { return x.txt; }).join('; ');
  var bk = { importada: r.importada, por: r.reconfirmadaPor, em: r.reconfirmadaEm };
  r.importada = false; r.reconfirmadaPor = responsavel; r.reconfirmadaEm = new Date().toISOString();
  if (salvar() === false) { r.importada = bk.importada; r.reconfirmadaPor = bk.por; r.reconfirmadaEm = bk.em; return 'não foi possível guardar: a reconfirmação NÃO foi registrada'; }
  return '';
}
/** Abre uma revisão guardada como escala atual (somente leitura se não for rascunho). */
function abrirRevisao(ano, mes, rev) {
  var r = revisoesDe(ano, mes).filter(function (x) { return x.rev === rev; })[0];
  if (!r) return false;
  var a = copiaJSON(r.snap);
  a.geradoEm = new Date(a.geradoEm || r.criadoEm);
  a.rev = r.rev; a.revStatus = r.status;
  ST.atual = a;
  return true;
}
/** Copia a revisão aberta como novo rascunho (para ajustar uma revisada). */
function copiarComoRascunho(a) {
  if (!a) return null;
  var b = copiaJSON(snapshotDe(a)); b.geradoEm = new Date(); b.log = (b.log || []).concat([{ quando: new Date().toISOString(), id: '', nome: '', dia: 0, de: '', para: '', motivo: 'cópia da revisão ' + a.rev }]);
  var r = null;
  var e = transacao(function () { ST.atual = b; r = novaRevisao(b, 'copia da rev. ' + a.rev); return r ? '' : 'limite de ' + LIM_REV_DURO + ' revisões nesta competência'; }, 'a cópia como rascunho');
  if (e) { ST.atual = a; aviso('Cópia não criada: ' + e + '.', 'err'); return null; }
  return r;
}
/**
 * B08 — referência de histórico do mês (ano, mes) para emendar o mês seguinte:
 *   'revisada'  revisão confirmada pelo DP neste navegador (cópia imutável r.hist)
 *   'importada' revisão revisada que veio de backup (precisa ser reconfirmada)
 *   'projecao'  última geração/edição (rascunho) — P08 no mês seguinte
 *   'legado'    histórico sem nenhuma revisão (app antigo) — P08 no mês seguinte
 */
function historicoReferencia(ano, mes) {
  var k = chaveComp(ano, mes), revs = revisoesDe(ano, mes), rv = null;
  for (var i = 0; i < revs.length; i++) if (revs[i].status === 'revisada') rv = revs[i];
  if (rv && rv.hist) return { linhas: rv.hist, origem: rv.hashInvalido ? 'hash_divergente' : rv.importada ? 'importada' : 'revisada', rev: rv.rev, hash: rv.hash || '' };
  // N05: base histórica REAL confirmada pelo DP vale antes de qualquer projeção não revisada
  var bh = typeof linhasDeBase === 'function' ? linhasDeBase(k) : null;
  if (bh) return { linhas: bh, origem: 'base_real', rev: 0, hash: (ST.basesHist[k] || {}).hash || '' };
  var proj = ST.meses[k];
  if (proj) return { linhas: proj, origem: revs.length ? 'projecao' : 'legado', rev: 0, hash: '' };
  return { linhas: null, origem: '', rev: 0, hash: '' };
}
var ROTULO_HIST = { revisada: 'revisão confirmada', importada: 'revisão importada de backup (reconfirmar)', projecao: 'projeção de rascunho', legado: 'histórico sem revisão', hash_divergente: 'revisão com hash divergente (não confiável)', base_real: 'base histórica real informada pelo DP' };

function somenteLeitura(a) { return !!a && (a.revStatus === 'revisada' || a.revStatus === 'substituida'); }

/**
 * Retenção visível: revisões REVISADAS e SUBSTITUÍDAS nunca são apagadas em
 * silêncio. Acima do limite por mês (ou de tamanho), saem só os RASCUNHOS
 * mais antigos que não são o aberto, e a contagem fica registrada
 * (ST.revPodadas) para aparecer no histórico.
 */
function podarRevisoes() {
  ST.revPodadas = ST.revPodadas || {};
  var tira = function (k, i) { ST.revisoes[k].splice(i, 1); ST.revPodadas[k] = (ST.revPodadas[k] || 0) + 1; };
  var aberto = function (k, r) { return ST.atual && chaveComp(ST.atual.ano, ST.atual.mes) === k && ST.atual.rev === r.rev; };
  Object.keys(ST.revisoes).forEach(function (k) {
    var l = ST.revisoes[k];
    while (l.length > LIM_REV_POR_MES) {
      var i = -1;
      for (var j = 0; j < l.length - 1; j++) if (l[j].status === 'rascunho' && !aberto(k, l[j])) { i = j; break; }
      if (i < 0) break;
      tira(k, i);
    }
  });
  var tam = JSON.stringify(ST.revisoes).length, ks = Object.keys(ST.revisoes).sort();
  for (var q = 0; q < ks.length && tam > LIM_REV_BYTES; q++) {
    var lst = ST.revisoes[ks[q]];
    for (var z = 0; z < lst.length - 1 && tam > LIM_REV_BYTES; z++) {
      if (lst[z].status !== 'rascunho' || aberto(ks[q], lst[z])) continue;
      tira(ks[q], z); z--; tam = JSON.stringify(ST.revisoes).length;
    }
  }
  if (tam > LIM_REV_BYTES && typeof aviso === 'function') try { aviso('O histórico de revisões passou de ' + Math.round(LIM_REV_BYTES / 1e6 * 10) / 10 + ' MB. Nenhuma revisão revisada foi apagada: salve um backup em arquivo.', 'err'); } catch (e) {}
}

/* ---------- validação de backup das revisões (sem confiar no arquivo) */
function limparJSON(v, prof) {
  if (prof > 8) return null;
  if (v === null || typeof v === 'number' || typeof v === 'boolean') return typeof v === 'number' && !isFinite(v) ? 0 : v;
  if (typeof v === 'string') return v.slice(0, 2000);
  if (Array.isArray(v)) return v.slice(0, LIM.pessoas + 10).map(function (x) { return limparJSON(x, prof + 1); });
  if (typeof v === 'object') {
    var o = {};
    Object.keys(v).slice(0, 120).forEach(function (k) { if (chaveSegura(k) && /^[A-Za-z0-9_]{1,40}$/.test(k)) o[k] = limparJSON(v[k], prof + 1); });
    return o;
  }
  return null;
}
var IMPORTANDO_BACKUP = false;   // true só ao restaurar um arquivo de backup: revisões viram "importadas"
function sanitizarRevisoes(m, erros) {
  var out = {};
  if (!ehObj(m)) return out;
  var validos = {}; Object.keys(COD).forEach(function (k) { validos[COD[k]] = true; }); ['M', 'T', 'N', 'D'].forEach(function (c) { validos[c] = true; });
  var ks = Object.keys(m);
  // N06 — nada de corte silencioso: acima dos limites duros o arquivo é RECUSADO inteiro (validarEstado), sem alterar dados
  if (ks.length > LIM.meses) { erros.push('FATAL: ' + ks.length + ' competências com revisões (limite ' + LIM.meses + ')'); return out; }
  ks.forEach(function (k) {
    if (!/^\d{4}-\d{2}$/.test(k) || !Array.isArray(m[k])) return;
    if (m[k].length > LIM_REV_DURO) { erros.push('FATAL: ' + k + ' com ' + m[k].length + ' revisões (limite ' + LIM_REV_DURO + ')'); return; }
    var ano = +k.slice(0, 4), mes = +k.slice(5, 7), dias = diasNoMes(ano, mes);
    out[k] = m[k].map(function (r) {
      if (!ehObj(r) || !ehObj(r.snap) || !Array.isArray(r.snap.linhas)) return null;
      var snap = limparJSON(r.snap, 0);
      var ok = snap.linhas.every(function (l) { return l && Array.isArray(l.codigos) && l.codigos.length === dias && l.codigos.every(function (c) { return validos[c]; }); });
      if (!ok) { erros.push('revisão de ' + k + ' com códigos inválidos foi descartada'); return null; }
      snap.ano = ano; snap.mes = mes; snap.dias = dias;
      var out = { rev: sNum(r.rev, 1, 1e9, 0), uid: sId(r.uid) || '', hashSnap: sTxt(r.hashSnap, 40), status: ROTULO_REV[r.status] ? r.status : 'rascunho', criadoEm: sTxt(r.criadoEm, 30), origem: sTxt(r.origem, 40),
               responsavel: sTxt(r.responsavel, 80), revisadoEm: sTxt(r.revisadoEm, 30), divulgadaEm: sData(r.divulgadaEm) || '', motivo: sTxt(r.motivo, 160),
               versao: sTxt(r.versao, 30), normas: sTxt(r.normas, 60), snap: snap, importada: !!r.importada || !!IMPORTANDO_BACKUP };
      if (r.reconfirmadaPor) { out.reconfirmadaPor = sTxt(r.reconfirmadaPor, 80); out.reconfirmadaEm = sTxt(r.reconfirmadaEm, 30); }
      if (out.rev < 1) { erros.push('FATAL: revisão sem número válido em ' + k); return null; }
      if (Array.isArray(r.hist)) {
        var nErr = erros.length, hs = normalizarHist(r.hist, dias, k, erros);
        out.hist = hs; out.hash = sTxt(r.hash, 40);
        // o hash é conferido sobre o histórico normalizado: divergência (adulteração, perda de campo) = não confiável
        if (erros.length !== nErr || hs.length !== r.hist.length || hashHist(hs) !== out.hash) {
          out.hashInvalido = true;
          if (out.status === 'revisada') erros.push('revisão ' + out.rev + ' de ' + k + ': histórico não confere com o hash — não será usada como base confirmada');
        }
      }
      // W05: o retrato (snap) e o histórico (hist) precisam contar a MESMA escala; o hash do retrato também confere
      if (out.status !== 'rascunho' && out.hist) {
        var inc = coerenciaSnapHist(snap, out.hist) || (out.hashSnap && hashSnapRev(snap) !== out.hashSnap ? 'retrato da escala não confere com o hash guardado' : '');
        if (inc) { out.hashInvalido = true; out.incoerente = inc; erros.push('revisão ' + out.rev + ' de ' + k + ': ' + inc + ' — não confiável (não reconfirma nem divulga)'); }
      }
      return out;
    }).filter(Boolean);
    var vistos = {}; out[k].forEach(function (r) { if (vistos[r.rev]) erros.push('FATAL: revisão ' + r.rev + ' de ' + k + ' duplicada'); vistos[r.rev] = 1; });
  });
  return out;
}
