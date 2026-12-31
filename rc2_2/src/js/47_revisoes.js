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
var LIM_REV_POR_MES = 6, LIM_REV_BYTES = 2500000;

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
  var n = lista.reduce(function (m, r) { return Math.max(m, r.rev); }, 0) + 1;
  var r = { rev: n, status: 'rascunho', criadoEm: new Date().toISOString(), origem: origem || 'gerada', responsavel: '', revisadoEm: '',
            divulgadaEm: '', motivo: '', versao: VERSAO, normas: NORMAS_VERSAO, snap: snapshotDe(a) };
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
  a.aceiteOp = { responsavel: responsavel, motivo: motivo, em: new Date().toISOString(), n: ops.length, chave: hashTxt(JSON.stringify(ops)) };
  a.log = a.log || []; a.log.push({ quando: a.aceiteOp.em, id: '', nome: '', dia: 0, de: '', para: '', motivo: 'aceite de ' + ops.length + ' conflito(s) operacional(is) por ' + responsavel + ': ' + motivo });
  atualizarRascunho(a); salvar();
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
  var antes = revisoesDe(a.ano, a.mes).map(function (x) { return x.status; });
  revisoesDe(a.ano, a.mes).forEach(function (x) { if (x.status === 'revisada') x.status = 'substituida'; });
  r.status = 'revisada'; r.responsavel = responsavel; r.revisadoEm = new Date().toISOString(); r.snap = snapshotDe(a);
  // o mês revisado passa a ser a base CONFIRMADA do mês seguinte (cópia imutável + hash)
  r.hist = a.linhas.map(linhaHistorico); r.hash = hashTxt(JSON.stringify(r.hist));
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
  r.divulgadaEm = d; salvar(); return '';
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
  ST.atual = b;
  var r = novaRevisao(b, 'copia da rev. ' + a.rev);
  salvar();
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
  if (rv && rv.hist) return { linhas: rv.hist, origem: rv.importada ? 'importada' : 'revisada', rev: rv.rev, hash: rv.hash || '' };
  var proj = ST.meses[k];
  if (proj) return { linhas: proj, origem: revs.length ? 'projecao' : 'legado', rev: 0, hash: '' };
  return { linhas: null, origem: '', rev: 0, hash: '' };
}
var ROTULO_HIST = { revisada: 'revisão confirmada', importada: 'revisão importada de backup (reconfirmar)', projecao: 'projeção de rascunho', legado: 'histórico sem revisão' };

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
  if (ks.length > 60) erros.push(ks.length + ' competências com revisões no arquivo: só as 60 primeiras foram importadas (limite)');
  ks.slice(0, 60).forEach(function (k) {
    if (!/^\d{4}-\d{2}$/.test(k) || !Array.isArray(m[k])) return;
    if (m[k].length > LIM_REV_POR_MES) erros.push(k + ': ' + m[k].length + ' revisões no arquivo, importadas ' + LIM_REV_POR_MES + ' (limite por mês)');
    var ano = +k.slice(0, 4), mes = +k.slice(5, 7), dias = diasNoMes(ano, mes);
    out[k] = m[k].slice(0, LIM_REV_POR_MES).map(function (r) {
      if (!ehObj(r) || !ehObj(r.snap) || !Array.isArray(r.snap.linhas)) return null;
      var snap = limparJSON(r.snap, 0);
      var ok = snap.linhas.every(function (l) { return l && Array.isArray(l.codigos) && l.codigos.length === dias && l.codigos.every(function (c) { return validos[c]; }); });
      if (!ok) { erros.push('revisão de ' + k + ' com códigos inválidos foi descartada'); return null; }
      snap.ano = ano; snap.mes = mes; snap.dias = dias;
      var out = { rev: sNum(r.rev, 1, 999, 1), status: ROTULO_REV[r.status] ? r.status : 'rascunho', criadoEm: sTxt(r.criadoEm, 30), origem: sTxt(r.origem, 40),
               responsavel: sTxt(r.responsavel, 80), revisadoEm: sTxt(r.revisadoEm, 30), divulgadaEm: sData(r.divulgadaEm) || '', motivo: sTxt(r.motivo, 160),
               versao: sTxt(r.versao, 30), normas: sTxt(r.normas, 60), snap: snap, importada: !!r.importada || !!IMPORTANDO_BACKUP };
      if (Array.isArray(r.hist)) {
        var hs = sanitizarMeses((function () { var o = {}; o[k] = r.hist; return o; })(), erros)[k];
        if (hs) { out.hist = hs; out.hash = sTxt(r.hash, 20); }
      }
      return out;
    }).filter(Boolean);
  });
  return out;
}
