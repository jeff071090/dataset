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
    simulacao: a.simulacao, log: a.log || [], digital: a.digital, coletivo: a.coletivo, gerais: a.gerais || [], geradoEm: a.geradoEm });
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
/** Por que esta revisão não pode ser marcada como revisada ('' = pode). */
function bloqueioRevisao(a) {
  if (!a) return 'nenhuma escala aberta';
  if (a.simulacao) return 'escala de simulação';
  if (escalaDesatualizada(a)) return 'escala desatualizada — gere de novo';
  var st = a.status;
  if (st === 'violacao') return 'há violação';
  if (st === 'inviavel') return 'escala inviável com as regras atuais';
  if (st === 'pendente') return 'há pendência de informação (histórico, sexo, escala, calendário ou CCT)';
  if ((a.setores || []).some(function (s) { return s.falta && s.falta.length; })) return 'falta cobertura mínima em algum setor';
  return '';
}
function marcarRevisada(a, responsavel) {
  var r = revisaoAberta(a); if (!r) return 'revisão não encontrada';
  if (r.status !== 'rascunho') return 'esta revisão já está ' + ROTULO_REV[r.status].toLowerCase();
  responsavel = sTxt(String(responsavel || '').trim(), 80);
  if (!responsavel) return 'informe o responsável pela revisão';
  var b = bloqueioRevisao(a); if (b) return b;
  revisoesDe(a.ano, a.mes).forEach(function (x) { if (x.status === 'revisada') x.status = 'substituida'; });
  r.status = 'revisada'; r.responsavel = responsavel; r.revisadoEm = new Date().toISOString(); r.snap = snapshotDe(a);
  a.revStatus = 'revisada';
  // o mês revisado passa a ser a base do mês seguinte (emenda de semanas e dias seguidos)
  if (typeof gravarHistorico === 'function') gravarHistorico(a);
  salvar();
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
function somenteLeitura(a) { return !!a && (a.revStatus === 'revisada' || a.revStatus === 'substituida'); }

/** Mantém o histórico de revisões dentro do limite: apaga rascunhos/substituídas mais antigas. */
function podarRevisoes() {
  Object.keys(ST.revisoes).forEach(function (k) {
    var l = ST.revisoes[k];
    while (l.length > LIM_REV_POR_MES) {
      var i = -1;
      for (var j = 0; j < l.length; j++) if (l[j].status !== 'revisada') { i = j; break; }
      if (i < 0) break;
      l.splice(i, 1);
    }
  });
  var tam = JSON.stringify(ST.revisoes).length;
  var ks = Object.keys(ST.revisoes).sort();
  for (var q = 0; q < ks.length && tam > LIM_REV_BYTES; q++) {
    var lst = ST.revisoes[ks[q]];
    for (var z = lst.length - 1; z >= 0 && tam > LIM_REV_BYTES; z--) {
      var last = z === lst.length - 1;
      if (lst[z].status === 'revisada' || (last && ks[q] === ks[ks.length - 1])) continue;
      lst.splice(z, 1); tam = JSON.stringify(ST.revisoes).length;
    }
  }
}

/* ---------- validação de backup das revisões (sem confiar no arquivo) */
function limparJSON(v, prof) {
  if (prof > 8) return null;
  if (v === null || typeof v === 'number' || typeof v === 'boolean') return typeof v === 'number' && !isFinite(v) ? 0 : v;
  if (typeof v === 'string') return v.slice(0, 2000);
  if (Array.isArray(v)) return v.slice(0, 400).map(function (x) { return limparJSON(x, prof + 1); });
  if (typeof v === 'object') {
    var o = {};
    Object.keys(v).slice(0, 120).forEach(function (k) { if (chaveSegura(k) && /^[A-Za-z0-9_]{1,40}$/.test(k)) o[k] = limparJSON(v[k], prof + 1); });
    return o;
  }
  return null;
}
function sanitizarRevisoes(m, erros) {
  var out = {};
  if (!ehObj(m)) return out;
  var validos = {}; Object.keys(COD).forEach(function (k) { validos[COD[k]] = true; }); ['M', 'T', 'N', 'D'].forEach(function (c) { validos[c] = true; });
  Object.keys(m).slice(0, 60).forEach(function (k) {
    if (!/^\d{4}-\d{2}$/.test(k) || !Array.isArray(m[k])) return;
    var ano = +k.slice(0, 4), mes = +k.slice(5, 7), dias = diasNoMes(ano, mes);
    out[k] = m[k].slice(0, LIM_REV_POR_MES).map(function (r) {
      if (!ehObj(r) || !ehObj(r.snap) || !Array.isArray(r.snap.linhas)) return null;
      var snap = limparJSON(r.snap, 0);
      var ok = snap.linhas.every(function (l) { return l && Array.isArray(l.codigos) && l.codigos.length === dias && l.codigos.every(function (c) { return validos[c]; }); });
      if (!ok) { erros.push('revisão de ' + k + ' com códigos inválidos foi descartada'); return null; }
      snap.ano = ano; snap.mes = mes; snap.dias = dias;
      return { rev: sNum(r.rev, 1, 999, 1), status: ROTULO_REV[r.status] ? r.status : 'rascunho', criadoEm: sTxt(r.criadoEm, 30), origem: sTxt(r.origem, 40),
               responsavel: sTxt(r.responsavel, 80), revisadoEm: sTxt(r.revisadoEm, 30), divulgadaEm: sData(r.divulgadaEm) || '', motivo: sTxt(r.motivo, 160),
               versao: sTxt(r.versao, 30), normas: sTxt(r.normas, 60), snap: snap };
    }).filter(Boolean);
  });
  return out;
}
