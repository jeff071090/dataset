/* ========================================================================
   PERSISTÊNCIA E UI
   ======================================================================== */

// Chave antiga (v1.x–v2.x): lida uma única vez para migrar e nunca apagada.
var CHAVE = 'prisma_escala_clt_v1';
// RC 2.1: dados separados por empresa. Índice + uma chave por empresa.
var CHAVE_BASE = 'ntw_escala_clt_rc2';
var CHAVE_INDICE = CHAVE_BASE + '::empresas';
var EMPRESA = { id: '', nome: '' };
function chaveEmpresa(id) { return CHAVE_BASE + '::emp::' + id; }

/** O armazenamento local pode estar bloqueado (origem opaca, modo privado,
 *  política do navegador). Melhor avisar do que falhar calado — é dele que
 *  depende a emenda dos contadores na virada do mês. */
function armazenamentoOk() {
  try {
    localStorage.setItem('__pt', '1');
    var v = localStorage.getItem('__pt') === '1';
    localStorage.removeItem('__pt');
    return v;
  } catch (e) { return false; }
}

/* ------------------------------------------------ validação de dados (schema) */
// Y08: limites ÚNICOS para gravar, ler, importar e exportar (o que a gravação aceita, a leitura reabre).
var LIM = { pessoas: 3000, meses: 360, texto: 120, ausencias: 500, feriados: 400, bytes: 25 * 1024 * 1024, instrumentos: 50, bases: 24, parciais: 200, setores: 500 };
var ESCALAS_OK = ['', '5x2', '5x2r', '6x1', '12x36'];
var CODS_OK = ['M', 'T', 'N', 'D', 'P12', 'F', 'DSR', 'FER', 'FER_COMP', 'FER_DOBRO', 'FER_59A', 'FOLGA_COMP', 'FORA', 'AUS'];
function sTxt(v, n) { return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, n || LIM.texto); }
/** W03 — validador ÚNICO de hora HH:MM (00:00–23:59). Usado por cadastro, base histórica, importação e backup. */
function sHora(v) { var t = String(v == null ? '' : v).trim(); return /^([01]?\d|2[0-3]):[0-5]\d$/.test(t) ? (t.length === 4 ? '0' + t : t) : ''; }
function horaValida(v) { return typeof v === 'string' && v.length === 5 && sHora(v) === v; }
/** W09 — validador ÚNICO de data ISO AAAA-MM-DD (mês 01–12, dia existente no mês, ano 1900–2200). */
function sData(v) { var t = String(v == null ? '' : v).trim(); if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return ''; var p = t.split('-').map(Number); if (p[1] < 1 || p[1] > 12 || p[2] < 1) return ''; var x = new Date(p[0], p[1] - 1, p[2]); return x.getFullYear() === p[0] && x.getMonth() === p[1] - 1 && x.getDate() === p[2] && p[0] >= 1900 && p[0] <= 2200 ? t : ''; }
function sNum(v, min, max, padrao) { var n = typeof v === 'number' ? v : parseFloat(v); return isFinite(n) && n >= min && n <= max ? n : padrao; }
function sId(v) { var t = String(v == null ? '' : v); return /^[A-Za-z0-9_-]{1,48}$/.test(t) ? t : ''; }
function chaveSegura(k) { return typeof k === 'string' && k !== '__proto__' && k !== 'constructor' && k !== 'prototype' && k.length <= 200; }
function ehObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }

function sanitizarFuncionario(f) {
  if (!ehObj(f)) return null;
  var o = {
    id: sId(f.id) || novoId(), matricula: sTxt(f.matricula, 20), nome: sTxt(f.nome), cargo: sTxt(f.cargo), setor: sTxt(f.setor),
    turno: ['M', 'T', 'N', 'D'].indexOf(f.turno) !== -1 ? f.turno : 'M',
    sexo: f.sexo === 'F' || f.sexo === 'M' ? f.sexo : '',
    escala: ESCALAS_OK.indexOf(f.escala) !== -1 ? f.escala : '',
    tipoFolga: f.tipoFolga === 'variavel' ? 'variavel' : 'fixa',
    hIni: sHora(f.hIni), hFim: sHora(f.hFim), hAlmoco: sHora(f.hAlmoco),
    intervalo: f.intervalo === '' || f.intervalo == null ? '' : sNum(f.intervalo, 0, 240, ''),
    carga: [4, 5, 6].indexOf(+f.carga) !== -1 ? +f.carga : '',
    cargaSemanal: f.cargaSemanal === '' || f.cargaSemanal == null ? '' : sNum(f.cargaSemanal, 1, 44, ''),
    admissao: sData(f.admissao), desligamento: sData(f.desligamento),
    superior: f.superior === true || f.superior === 'sim' ? f.superior : (f.superior ? sTxt(f.superior, 10) : ''),
    remuneracao: f.remuneracao === '' || f.remuneracao == null ? '' : sNum(numeroBR(f.remuneracao), 0, 1e7, ''),
    controleJornada: !!f.controleJornada, ausencias: sTxt(f.ausencias, LIM.ausencias)
  };
  return o;
}
function sanitizarMeses(m, erros) {
  var out = {};
  if (!ehObj(m)) return out;
  Object.keys(m).slice(0, LIM.meses).forEach(function (k) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(k) || !Array.isArray(m[k])) { erros.push('mês "' + sTxt(k, 12) + '" ignorado'); return; }
    var p = k.split('-').map(Number), dias = new Date(p[0], p[1], 0).getDate();
    if (m[k].length > LIM.pessoas) { erros.push('FATAL: histórico de ' + k + ' com mais de ' + LIM.pessoas + ' linhas'); return; }
    out[k] = normalizarHist(m[k], dias, k, erros);
  });
  return out;
}
/**
 * N01 — Esquema ÚNICO de uma linha de histórico (usado ao revisar, salvar,
 * recarregar e importar). Preserva os horários absolutos de cada dia
 * (turnos: [início, fim] em minutos a partir de 00:00 do próprio dia; o fim
 * pode passar de 1440 na virada). Turno incoerente NÃO é corrigido nem
 * inventado: a linha perde só os turnos (o auditor pede P01) e o erro é dito.
 * O hash da revisão é calculado sobre este formato normalizado.
 */
function normalizarHist(linhas, dias, k, erros) {
  return linhas.map(function (r) {
    if (!ehObj(r) || !Array.isArray(r.codigos) || r.codigos.length !== dias || r.codigos.some(function (c) { return CODS_OK.indexOf(c) === -1; })) { erros.push('linha inválida no histórico de ' + k); return null; }
    var turnos = null;
    if (Array.isArray(r.turnos)) {
      var okT = r.turnos.length === dias && r.turnos.every(function (t, i) {
        var desc = ehDescanso(r.codigos[i]);
        if (t === null) return true;
        return !desc && Array.isArray(t) && t.length === 2 && Number.isInteger(t[0]) && Number.isInteger(t[1]) && t[0] >= 0 && t[0] < 1440 && t[1] > t[0] && t[1] - t[0] <= 1440;
      });
      if (okT) turnos = r.turnos.map(function (t) { return t ? [t[0], t[1]] : null; });
      else erros.push('horários incoerentes no histórico de ' + k + ' (' + sTxt(r.nome, 40) + '): descartados, sem inventar — a continuidade pede confirmação (P01)');
    }
    return { id: sId(r.id), matricula: sTxt(r.matricula, 20), nome: sTxt(r.nome), escala: ESCALAS_OK.indexOf(r.escala) !== -1 ? r.escala : '',
             folgaDiaSemana: sNum(r.folgaDiaSemana, -1, 6, null), tipoFolga: r.tipoFolga === 'variavel' ? 'variavel' : 'fixa',
             ciclosFolga: sNum(r.ciclosFolga, 0, 1e4, 0), codigos: r.codigos.slice(),
             horas: Array.isArray(r.horas) && r.horas.length === dias ? r.horas.map(function (h) { return sNum(h, 0, 24, 0); }) : null,
             turnos: turnos, carga: sNum(r.carga, 0, 24, 0), status: sTxt(r.status, 20), versao: sTxt(r.versao, 20),
             compensacoes: Array.isArray(r.compensacoes) ? r.compensacoes.slice(0, 62).map(function (o) { return ehObj(o) && sData(o.origem) ? { id: sTxt(o.id, 60), origem: sData(o.origem), destino: sData(o.destino) || '', prazo: sData(o.prazo) || '', status: ['compensada', 'aberta', 'vencida', 'entre_meses'].indexOf(o.status) !== -1 ? o.status : 'aberta', tratamento: sTxt(o.tratamento, 40) } : null; }).filter(Boolean) : null };
  }).filter(Boolean);
}
function sanitizarSetores(s) {
  var out = {};
  if (!ehObj(s)) return out;
  Object.keys(s).slice(0, 500).forEach(function (k) {
    var v = s[k]; if (!chaveSegura(k) || !ehObj(v)) return;
    var ab = Array.isArray(v.abertos) ? v.abertos.filter(function (w, i, a) { return [0, 1, 2, 3, 4, 5, 6].indexOf(w) !== -1 && a.indexOf(w) === i; }) : null;
    out[sTxt(k).toLowerCase()] = { nome: sTxt(v.nome || k, 60), modelo: modeloSetor(v.modelo) ? v.modelo : '', dias: ['todos', 'segsab', 'segsex'].indexOf(v.dias) !== -1 ? v.dias : 'todos',
      abertos: ab && ab.length ? ab : undefined, min: sNum(v.min, 0, 999, 0), intercalarAlmoco: !!v.intercalarAlmoco };
  });
  return out;
}
function sanitizarConfig(c) {
  var o = JSON.parse(JSON.stringify(PADRAO));
  if (!ehObj(c)) return o;
  var num = { maxFolgaMesmoSetor: [0, 50], limiteDiasConsecutivos: [1, 13], janelaCompensacao: [0, 120], tetoRGPS: [0, 1e6], mesesAteFase1: [0, 36], mesesAteFase2: [0, 60], girarFolgaACadaSemanas: [1, 12], limiteDomingosSeguidos: [0, 10] };
  Object.keys(num).forEach(function (k) { if (k in c) o[k] = sNum(c[k], num[k][0], num[k][1], o[k]); });
  ['regimeCompensatorioCCT', 'converter6x1', 'feriado12x36ConformeArt59A', 'modoSimulacao'].forEach(function (k) { if (k in c) o[k] = !!c[k]; });
  if (['compensar', 'dobro'].indexOf(c.politicaFeriado) !== -1) o.politicaFeriado = c.politicaFeriado;
  if (['8', '8.4'].indexOf(String(c.jornadaEtapa1)) !== -1) o.jornadaEtapa1 = String(c.jornadaEtapa1);
  if (['apontar', 'suprimir'].indexOf(c.excedente12x36) !== -1) o.excedente12x36 = c.excedente12x36;
  if (sData(c.dataPromulgacaoPEC)) o.dataPromulgacaoPEC = sData(c.dataPromulgacaoPEC);
  ['jornadaHoras', 'tetoContratualPorEscala'].forEach(function (k) {
    if (ehObj(c[k])) Object.keys(o[k]).forEach(function (e) { if (e in c[k]) o[k][e] = sNum(c[k][e], 0, k === 'jornadaHoras' ? 24 : 744, o[k][e]); });
  });
  if (ehObj(c.minDomingosFolga)) ['M', 'F'].forEach(function (e) { o.minDomingosFolga[e] = sNum(c.minDomingosFolga[e], 0, 5, o.minDomingosFolga[e]); });
  if (ehObj(c.turnos)) Object.keys(o.turnos).forEach(function (t) {
    var v = c.turnos[t]; if (!ehObj(v)) return;
    o.turnos[t] = { ini: sHora(v.ini) || o.turnos[t].ini, fim: sHora(v.fim) || o.turnos[t].fim, intervalo: sNum(v.intervalo, 0, 240, o.turnos[t].intervalo) };
  });
  // Constantes legais: fora do modo simulação, nunca mais brandas que a lei.
  if (!o.modoSimulacao) o.limiteDiasConsecutivos = Math.min(o.limiteDiasConsecutivos, LEI.maxDiasConsecutivos);
  return o;
}
/**
 * Valida um estado inteiro (backup, migração ou dado salvo) SEM tocar no
 * estado atual. Devolve { estado, erros }; estado null se não for do app.
 */
function validarEstado(d) {
  var erros = [];
  if (!ehObj(d) || (!Array.isArray(d.equipe) && !ehObj(d.meses))) return { estado: null, erros: ['o arquivo não é um backup deste app'] };
  if (Array.isArray(d.equipe) && d.equipe.length > LIM.pessoas) return { estado: null, erros: ['equipe com mais de ' + LIM.pessoas + ' pessoas'] };
  if (d.equipe != null && !Array.isArray(d.equipe)) return { estado: null, erros: ['backup adulterado ou corrompido: "equipe" não é uma lista'] };
  // nada é cortado em silêncio: acima do limite, recusa com mensagem clara
  var excede = [['feriadosExtras', LIM.feriados, 'feriados acrescentados'], ['fechamentos', LIM.feriados, 'fechamentos'], ['ferDesmarcados', LIM.feriados, 'feriados desmarcados'], ['instrumentos', LIM.instrumentos, 'instrumentos coletivos']]
    .filter(function (x) { return Array.isArray(d[x[0]]) && d[x[0]].length > x[1]; });
  [['meses', LIM.meses, 'meses de histórico'], ['basesHist', LIM.bases, 'bases históricas'], ['setores', LIM.setores, 'setores']].forEach(function (x) {
    if (ehObj(d[x[0]]) && Object.keys(d[x[0]]).length > x[1]) excede.push([x[0], x[1], x[2]]); });
  if (ehObj(d.enquadramento) && ehObj(d.enquadramento.parciais) && Object.keys(d.enquadramento.parciais).length > LIM.parciais) excede.push(['parciais', LIM.parciais, 'confirmações de competência parcial']);
  excede = excede.map(function (x) { return [x[0], x[1], x[2], Array.isArray(d[x[0]]) ? d[x[0]].length : Object.keys(x[0] === 'parciais' ? d.enquadramento.parciais : d[x[0]]).length]; });
  if (excede.length) return { estado: null, erros: excede.map(function (x) { return 'backup com mais de ' + x[1] + ' ' + x[2] + ' (' + x[3] + '): esta versão não importa parcialmente'; }) };
  var eq = (d.equipe || []).map(sanitizarFuncionario).filter(Boolean);
  var vistos = {};
  eq.forEach(function (f) { if (vistos[f.id]) f.id = novoId(); vistos[f.id] = true; });
  var est = {
    equipe: eq,
    feriadosExtras: (Array.isArray(d.feriadosExtras) ? d.feriadosExtras : []).slice(0, LIM.feriados).map(function (x) {
      return ehObj(x) && sData(x.data) ? { data: sData(x.data), desc: sTxt(x.desc), tipo: TIPO_FER[x.tipo] ? x.tipo : 'municipal', fonte: sTxt(x.fonte, 160),
                                           situacao: x.situacao === 'pendente' ? 'pendente' : 'confirmado' } : null; }).filter(Boolean),
    fechamentos: (Array.isArray(d.fechamentos) ? d.fechamentos : []).slice(0, LIM.feriados).map(function (x) {
      return ehObj(x) && sData(x.data) ? { data: sData(x.data), desc: sTxt(x.desc, 80), motivo: sTxt(x.motivo, 160) } : null; }).filter(Boolean),
    ferJustificativas: sanitizarMapaDatas(d.ferJustificativas, 160),
    local: ehObj(d.local) ? { uf: sTxt(d.local.uf, 2).toUpperCase(), municipio: sTxt(d.local.municipio, 80), cnae: sTxt(d.local.cnae, 20), atividade: sTxt(d.local.atividade, 80),
                              confirmados: sanitizarMapaDatas(d.local.confirmados, 0) } : { uf: '', municipio: '', cnae: '', atividade: '', confirmados: {} },
    instrumentos: (Array.isArray(d.instrumentos) ? d.instrumentos : []).slice(0, 50).map(sanitizarInstrumento).filter(Boolean),
    enquadramento: ehObj(d.enquadramento) ? { semInstrumento: !!d.enquadramento.semInstrumento, validador: sTxt(d.enquadramento.validador, 80),
                                              validadoEm: sData(d.enquadramento.validadoEm) || '', nota: sTxt(d.enquadramento.nota, 300),
                                              confirma8h24: sanitizarRegistroDP(d.enquadramento.confirma8h24), inst12x36: sanitizarRegistroDP(d.enquadramento.inst12x36),
                                              excFeriadoComercio: sanitizarRegistroDP(d.enquadramento.excFeriadoComercio), prazoFeriado: sanitizarRegistroDP(d.enquadramento.prazoFeriado),
                                              parciais: (function () { var o = {}, p = d.enquadramento.parciais; if (ehObj(p)) Object.keys(p).slice(0, 200).forEach(function (k) { if (/^\d{4}-\d{2}\|[\w-]{1,40}$/.test(k) && chaveSegura(k)) { var r = sanitizarRegistroDP(p[k]); if (r) o[k] = r; } }); return o; })() } : { semInstrumento: false, validador: '', validadoEm: '', nota: '' },
    cadastro: ehObj(d.cadastro) ? { cnpj: sTxt(String(d.cadastro.cnpj || '').replace(/\D/g, ''), 14), responsavel: sTxt(d.cadastro.responsavel, 80), contato: sTxt(d.cadastro.contato, 80) } : { cnpj: '', responsavel: '', contato: '' },
    revisoes: sanitizarRevisoes(d.revisoes, erros), revSeq: (function () { var o = {}; if (ehObj(d.revSeq)) Object.keys(d.revSeq).slice(0, LIM.meses).forEach(function (k) { if (/^\d{4}-\d{2}$/.test(k)) o[k] = sNum(d.revSeq[k], 0, 1e9, 0); }); return o; })(), demo: !!d.demo, revPodadas: (function () { var o = {}; if (ehObj(d.revPodadas)) Object.keys(d.revPodadas).slice(0, 400).forEach(function (k) { if (/^\d{4}-\d{2}$/.test(k)) o[k] = sNum(d.revPodadas[k], 0, 1e5, 0); }); return o; })(),
    ferDesmarcados: (Array.isArray(d.ferDesmarcados) ? d.ferDesmarcados : []).slice(0, LIM.feriados).map(sData).filter(Boolean),
    meses: sanitizarMeses(d.meses, erros), config: sanitizarConfig(d.config), setores: sanitizarSetores(d.setores), plano: {},
    basesHist: sanitizarBasesHist(d.basesHist, erros, eq)   // Y01: confere contra a equipe DO ESTADO CANDIDATO, não a da sessão
  };
  if (ehObj(d.plano)) Object.keys(d.plano).slice(0, 100).forEach(function (k) { if (chaveSegura(k) && /^[a-z0-9_]{1,30}$/.test(k)) est.plano[k] = !!d.plano[k]; });
  migrarIdsHistorico(est);
  // nada é importado pela metade: erro estrutural grave recusa o arquivo inteiro sem alterar nada
  var fatais = erros.filter(function (e) { return /^FATAL: /.test(e); });
  if (fatais.length) return { estado: null, erros: fatais.map(function (e) { return e.slice(7); }) };
  return { estado: est, erros: erros };
}
/**
 * Histórico salvo antes da RC 2.1 não tem ID. Liga cada linha à pessoa da
 * equipe SÓ quando o nome é único na equipe e no mês (homônimos ficam sem
 * ligação e o mês seguinte sai como "pendente de histórico").
 */
function migrarIdsHistorico(est) {
  var porNome = {};
  est.equipe.forEach(function (f) { var k = normTxt(f.nome); porNome[k] = porNome[k] ? 'DUP' : f.id; });
  Object.keys(est.meses).forEach(function (k) {
    var cont = {};
    est.meses[k].forEach(function (r) { var n = normTxt(r.nome); cont[n] = (cont[n] || 0) + 1; });
    est.meses[k].forEach(function (r) {
      if (r.id) return;
      var n = normTxt(r.nome);
      if (cont[n] === 1 && porNome[n] && porNome[n] !== 'DUP') r.id = porNome[n];
    });
  });
}
/** Registro nominal do DP (validador, data, base). null se incompleto. */
function sanitizarRegistroDP(x) {
  if (!ehObj(x) || !sTxt(x.validador, 80)) return null;
  // N04: vigência e escopo; registro antigo sem vigência é preservado mas NÃO vale (registroDPValido exige ini/fim)
  return { validador: sTxt(x.validador, 80), validadoEm: sData(x.validadoEm) || '', base: sTxt(x.base, 200), ini: sData(x.ini) || '', fim: sData(x.fim) || '',
           setores: Array.isArray(x.setores) ? x.setores.slice(0, 50).map(function (s) { return sTxt(s, 60).toLowerCase(); }).filter(Boolean) : [],
           condicoes: sTxt(x.condicoes, 200), dias: sNum(x.dias, 0, 365, 0) };
}
/** {data: valor} — só datas válidas; valor texto (limite) ou true (limite 0). */
function sanitizarMapaDatas(m, lim) {
  var o = {};
  if (!ehObj(m)) return o;
  Object.keys(m).slice(0, 400).forEach(function (k) { var d = sData(k); if (d && chaveSegura(k)) o[d] = lim ? sTxt(m[k], lim) : !!m[k]; });
  return o;
}
function sanitizarInstrumento(x) {
  if (!ehObj(x)) return null;
  var i = novoInstrumento({
    id: sId(x.id), tipo: x.tipo, registro: sTxt(x.registro, 80), processo: sTxt(x.processo, 80), sindLaboral: sTxt(x.sindLaboral, 160), sindPatronal: sTxt(x.sindPatronal, 160),
    territorio: sTxt(x.territorio, 200), categoria: sTxt(x.categoria, 120), ini: sData(x.ini) || '', fim: sData(x.fim) || '', dataBase: sTxt(x.dataBase, 10),
    fonte: sTxt(x.fonte, 300), clausulas: sTxt(x.clausulas, 600), versao: sTxt(x.versao, 30), consultadoEm: sData(x.consultadoEm) || '',
    status: x.status, validador: sTxt(x.validador, 80), validadoEm: sData(x.validadoEm) || '', paiId: sId(x.paiId) || '', fixture: !!x.fixture,
    escopoTotal: !!x.escopoTotal, criadoEm: sTxt(x.criadoEm, 30), versaoDe: sId(x.versaoDe) || '', substituidoPor: sId(x.substituidoPor) || '',
    origem: x.origem === 'pacote' ? 'pacote' : 'manual', pacoteId: sTxt(x.pacoteId, 80),
    substituidoDesde: sData(x.substituidoDesde) || '',
    naoAplicavel: ehObj(x.naoAplicavel) && sTxt(x.naoAplicavel.validador, 80) && sTxt(x.naoAplicavel.motivo, 200) ? { validador: sTxt(x.naoAplicavel.validador, 80), motivo: sTxt(x.naoAplicavel.motivo, 200), em: sData(x.naoAplicavel.em) || '', escopo: sTxt(x.naoAplicavel.escopo, 120) } : null,
    retroativo: ehObj(x.retroativo) && sTxt(x.retroativo.motivo, 200) ? { motivo: sTxt(x.retroativo.motivo, 200), desde: sData(x.retroativo.desde) || '', por: sTxt(x.retroativo.por, 80), em: sData(x.retroativo.em) || '' } : null,
    // Y04: proveniência não se perde. Pacote sem proveniência (dado da RC 2.3) = TESTE (nunca existiu chave oficial).
    proveniencia: x.origem === 'pacote' || ehObj(x.proveniencia) ? (ehObj(x.proveniencia) ? { keyId: sTxt(x.proveniencia.keyId, 40), teste: x.proveniencia.teste !== false || !CHAVES_PACOTE[x.proveniencia.keyId] || !!CHAVES_PACOTE[x.proveniencia.keyId].teste,
        pacoteId: sTxt(x.proveniencia.pacoteId, 80), versao: sNum(x.proveniencia.versao, 0, 9999, 0), digest: sTxt(x.proveniencia.digest, 64), verificadoEm: sTxt(x.proveniencia.verificadoEm, 30), schema: sNum(x.proveniencia.schema, 0, 99, 0), legado: !!x.proveniencia.legado }
      : { keyId: 'desconhecida', teste: true, pacoteId: sTxt(x.pacoteId, 80), versao: 0, digest: '', verificadoEm: '', schema: 0, legado: true }) : null,
    naoSuportados: Array.isArray(x.naoSuportados) ? x.naoSuportados.slice(0, 20).map(function (t) { return sTxt(t, 80); }).filter(Boolean) : [],
    revoga: Array.isArray(x.revoga) ? x.revoga : [],
    params: ehObj(x.params) ? { regimeCompensatorio: !!x.params.regimeCompensatorio, jornadaDiariaMax: sNum(x.params.jornadaDiariaMax, 0, 12, 0),
      prazoDivulgacaoDias: sNum(x.params.prazoDivulgacaoDias, 0, 60, 0), domingoAutorizado: !!x.params.domingoAutorizado,
      prazoCompensacaoDias: sNum(x.params.prazoCompensacaoDias, 0, 365, 0), domingoVedado: !!x.params.domingoVedado,
      feriadoAutorizado: !!x.params.feriadoAutorizado, leiMunicipalFeriado: sTxt(x.params.leiMunicipalFeriado, 160), intervaloReduzido: !!x.params.intervaloReduzido, obs: sTxt(x.params.obs, 300) } : null
  });
  if (!i.id) i.id = novoId();
  if ((i.status === 'validado' || i.status === 'substituido') && (!i.validador || !i.ini || !i.fim)) i.status = 'em_revisao';
  if (i.status === 'nao_aplicavel' && !i.naoAplicavel) i.status = 'em_revisao';
  if (IMPORTANDO_BACKUP && i.status === 'validado' && i.origem === 'pacote' && !i.validador) i.status = 'em_revisao';   // validação exige responsável e vigência
  return i;
}
function aplicarEstado(est) {
  ST.fechamentos = est.fechamentos || []; ST.ferJustificativas = est.ferJustificativas || {}; ST.local = est.local; ST.instrumentos = est.instrumentos || [];
  ST.enquadramento = est.enquadramento; ST.revisoes = est.revisoes || {}; ST.revPodadas = est.revPodadas || {}; ST.revSeq = est.revSeq || {}; ST.demo = !!est.demo; ST.basesHist = est.basesHist || {}; ST.cadastro = est.cadastro || { cnpj: '', responsavel: '', contato: '' };
  ST.equipe = est.equipe; ST.feriadosExtras = est.feriadosExtras; ST.ferDesmarcados = est.ferDesmarcados;
  ST.meses = est.meses; ST.setores = est.setores; ST.plano = est.plano; ST.atual = null;
  Object.keys(CONFIG).forEach(function (k) { delete CONFIG[k]; });
  var c = est.config; Object.keys(c).forEach(function (k) { CONFIG[k] = c[k]; });
}

/* RC2.4.1/F04: backup VERIFICÁVEL — leva a contagem e uma soma de verificação do conteúdo. Detecta arquivo truncado,
 * corrompido ou editado (não é assinatura digital: quem altera de propósito pode recalcular). */
function somaBackup(d) { var c = Object.assign({}, d); delete c.integridade; var t = JSON.stringify(c); return { alg: 'fnv1a32+len', valor: hashTxt(t) + '-' + t.length }; }
function montarBackup() {
  var d = montarBackupBruto();
  var nRev = 0; Object.keys(d.revisoes || {}).forEach(function (k) { nRev += (d.revisoes[k] || []).length; });
  d.conteudo = { pessoas: d.equipe.length, meses: Object.keys(d.meses || {}).length, revisoes: nRev, instrumentos: (d.instrumentos || []).length };
  d.integridade = somaBackup(d);
  return d;
}
/** Confere um backup SEM alterar nada. Devolve { ok, erros, resumo }. */
function verificarBackupTexto(texto) {
  var d; try { d = JSON.parse(texto); } catch (e) { return { ok: false, erros: ['não é JSON (arquivo truncado ou de outro tipo)'] }; }
  var er = [];
  if (d && d.integridade) { var s = somaBackup(d); if (s.valor !== d.integridade.valor) er.push('soma de verificação NÃO confere: o arquivo foi alterado ou corrompido depois de salvo'); }
  var v = validarEstado(d); if (!v.estado) er = er.concat(v.erros || ['não é um backup deste app']);
  var nRev = 0; if (v.estado) Object.keys(v.estado.revisoes || {}).forEach(function (k) { nRev += v.estado.revisoes[k].length; });
  if (v.estado && d.conteudo && (d.conteudo.pessoas !== v.estado.equipe.length || d.conteudo.revisoes !== nRev)) er.push('contagem não confere (declarado ' + d.conteudo.pessoas + ' pessoas/' + d.conteudo.revisoes + ' revisões; lido ' + v.estado.equipe.length + '/' + nRev + ')');
  return { ok: !er.length, erros: er, legado: !(d && d.integridade), resumo: v.estado ? ('empresa "' + sTxt(d.empresa, 60) + '", versão ' + sTxt(d.versao, 20) + ', salvo em ' + sTxt(d.exportadoEm, 30) + ': ' + v.estado.equipe.length + ' pessoa(s), ' + Object.keys(v.estado.meses).length + ' mês(es), ' + nRev + ' revisão(ões), ' + v.estado.instrumentos.length + ' instrumento(s)') : '' };
}
function montarBackupBruto() {
  return {
    app: 'Escala CLT — NTW', versao: VERSAO, empresa: EMPRESA.nome,
    exportadoEm: new Date().toISOString(),
    equipe: ST.equipe, feriadosExtras: ST.feriadosExtras,
    ferDesmarcados: ST.ferDesmarcados, meses: ST.meses, config: CONFIG,
    setores: ST.setores, plano: ST.plano, fechamentos: ST.fechamentos, ferJustificativas: ST.ferJustificativas, local: ST.local,
    instrumentos: ST.instrumentos, enquadramento: ST.enquadramento, revisoes: ST.revisoes, revPodadas: ST.revPodadas || {}, revSeq: ST.revSeq || {}, demo: !!ST.demo, basesHist: ST.basesHist || {}, cadastro: ST.cadastro || {}
  };
}
function baixarBackup() {
  var blob = new Blob([JSON.stringify(montarBackup(), null, 2)], { type: 'application/json' });
  baixar(blob, 'Escala_CLT_backup_' + (normTxt(EMPRESA.nome).replace(/[^a-z0-9]+/g, '_') || 'empresa') + '_' + new Date().toISOString().slice(0, 10) + '.json');
  aviso('Backup salvo. Atenção: o arquivo contém dados pessoais — guarde em local protegido.', 'ok');
}
/** Restaura um backup: valida tudo ANTES; se falhar, nada do estado atual muda. */
function aplicarBackup(texto) {
  if (String(texto).length > LIM.bytes) { aviso('Arquivo grande demais para um backup (limite de 25 MB). Nada foi alterado.', 'err'); return false; }
  var d;
  try { d = JSON.parse(texto); } catch (e) { aviso('Arquivo inválido — não é um backup deste app. Nada foi alterado.', 'err'); return false; }
  if (d && d.integridade && somaBackup(d).valor !== d.integridade.valor) { aviso('Backup recusado: a soma de verificação não confere (arquivo alterado ou corrompido depois de salvo). Nada foi alterado.', 'err'); return false; }
  IMPORTANDO_BACKUP = true;
  var v; try { v = validarEstado(d); } finally { IMPORTANDO_BACKUP = false; }
  if (!v.estado) { aviso('Backup recusado: ' + v.erros.join('; ') + '. Nada foi alterado.', 'err'); return false; }
  if (!!v.estado.demo !== !!ST.demo) { aviso('Backup recusado: ' + (v.estado.demo ? 'o arquivo é da EMPRESA EXEMPLO (dados fictícios) e não pode virar uma empresa comum. Para ver o exemplo, use "Ver empresa exemplo".' : 'a empresa aberta é a EMPRESA EXEMPLO (demonstração); restaure o backup numa empresa comum.') + ' Nada foi alterado.', 'err'); return false; }
  // Y07: prévia com origem e destino; confirmação sempre que houver dado a substituir
  var nRevB = 0; Object.keys(v.estado.revisoes).forEach(function (k) { nRevB += v.estado.revisoes[k].length; });
  var origem = sTxt(d.empresa, 60) || '(sem nome)';
  var temDado = ST.equipe.length || Object.keys(ST.meses || {}).length || (ST.instrumentos || []).length || SOMENTE_LEITURA;
  if (temDado && !confirm('Restaurar backup da empresa "' + origem + '" (versão ' + sTxt(d.versao, 20) + ') NA empresa aberta "' + EMPRESA.nome + '"?\n\n'
      + v.estado.equipe.length + ' pessoa(s), ' + Object.keys(v.estado.meses).length + ' mês(es), ' + nRevB + ' revisão(ões), ' + v.estado.instrumentos.length + ' instrumento(s).\n'
      + 'Os dados atuais desta empresa serão substituídos. Revisões e bases do arquivo entram para RECONFIRMAÇÃO do DP.'
      + (function () { var dg = duplicatasEquipe(v.estado.equipe); return dg.length ? '\n\nCADASTRO AMBÍGUO no arquivo (aparecerá na aba Equipe para correção): ' + dg.map(function (g) { return g.txt; }).join(' · ') : ''; })()
      + (SOMENTE_LEITURA && RAW_ILEGIVEL != null ? '\n\nO dado ilegível guardado será substituído: uma cópia dele será baixada antes.' : ''))) return false;
  if (SOMENTE_LEITURA && RAW_ILEGIVEL != null) {
    // o dado ilegível só é substituído se houver uma cópia dele: baixada agora OU já preservada no armazenamento
    var baixou = false; try { baixar(new Blob([RAW_ILEGIVEL], { type: 'application/json' }), 'Escala_CLT_dado_ilegivel_' + EMPRESA.id + '.json'); baixou = true; } catch (x) {}
    var temCopia = false; try { for (var q = 0; q < localStorage.length; q++) { var kq = localStorage.key(q); if (kq && kq.indexOf(SOMENTE_LEITURA + '_recuperacao_') === 0 && localStorage.getItem(kq) === RAW_ILEGIVEL) temCopia = true; } } catch (x) {}
    if (!baixou && !temCopia) { aviso('Backup NÃO restaurado: não foi possível baixar nem preservar uma cópia do dado ilegível guardado. Nada foi alterado.', 'err'); return false; }
  }
  var roAntes = SOMENTE_LEITURA;
  SOMENTE_LEITURA = '';   // restaurar é a recuperação explícita
  if (MODO_MEMORIA) aplicarEstado(v.estado);
  else {
    var er = transacao(function () { aplicarEstado(v.estado); return ''; }, 'a restauração do backup');
    if (er) {
      SOMENTE_LEITURA = roAntes;
      aviso('Backup NÃO restaurado: ' + er + '. Os dados continuam exatamente como estavam; o arquivo de backup não foi alterado.', 'err');
      return false;
    }
  }
  desenharEquipe(); desenharFeriados(); desenharRegime(); desenharParams(); desenharMeses(); desenharPlano(); desenharResumo();
  aviso((MODO_MEMORIA ? 'Backup carregado SÓ NESTA SESSÃO (o navegador não permite guardar — salve backup antes de fechar): ' : 'Backup carregado: ') + ST.equipe.length + ' funcionário(s) e ' + Object.keys(ST.meses).length + ' mês(es) de histórico. Revisões do arquivo ficam marcadas como IMPORTADAS: o status do arquivo não vale como aprovação.'
    + (v.erros.length ? ' Itens ignorados: ' + v.erros.length + ' (' + v.erros.slice(0, 3).join('; ') + ').' : ''), v.erros.length ? '' : 'ok');
  irPara('equipe');
  return true;
}

function lerIndice() {
  try { var i = JSON.parse(localStorage.getItem(CHAVE_INDICE) || 'null'); if (ehObj(i) && Array.isArray(i.lista)) return i; } catch (e) {}
  return null;
}
function gravarIndice(i) { try { localStorage.setItem(CHAVE_INDICE, JSON.stringify(i)); return true; } catch (e) { return false; } }
/* ------------------------------------------------ gravação transacional (Y06/Y07/Y08)
   A memória nunca fica diferente do que está gravado:
   - antes de gravar, o estado serializado é RELIDO pelo mesmo validador da
     abertura; se não reabriria (limite, perda de dado confirmado), a gravação
     é recusada;
   - se a gravação falha (cota, armazenamento bloqueado, dado ilegível
     protegido), a memória volta EXATAMENTE ao último estado gravado e a tela
     é redesenhada; quem chamou recebe false e não anuncia sucesso.
   - armazenamento indisponível desde a abertura (MODO_MEMORIA): o app
     trabalha só nesta sessão (o caminho é o backup em arquivo) e nenhuma
     ação final (revisar, divulgar, validar instrumento) é aceita. */
var ultimoErroSalvar = '';
var ULTIMO_SALVO = null;        // texto exatamente como está gravado (ou carregado) — ponto de retorno
var MODO_MEMORIA = false;       // armazenamento indisponível desde a abertura
var SESSAO_OBSOLETA = false, ULTIMO_RAW = null, RAW_CONHECIDO = false;   // Z03: controle de concorrência entre abas
var SOMENTE_LEITURA = '';       // chave com dado ilegível protegida: não sobrescrever até recuperação explícita
var RAW_ILEGIVEL = null;        // cópia em memória do dado ilegível (para baixar antes de restaurar)
function serializarEstado() { var d = montarBackupBruto(); delete d.app; delete d.exportadoEm; return JSON.stringify(d); }
/** Y08: o estado reabriria sem perder nada? '' = sim; senão o motivo. */
function conferirReabrivel(txt) {
  if (txt.length > LIM.bytes) return 'acima de 25 MB';
  var v, imp = IMPORTANDO_BACKUP; IMPORTANDO_BACKUP = false;
  try { v = validarEstado(JSON.parse(txt)); } finally { IMPORTANDO_BACKUP = imp; }
  if (!v.estado) return v.erros.join('; ');
  var e = v.estado, perdas = [];
  var nRev = function (R) { var n = 0; Object.keys(R || {}).forEach(function (k) { (R[k] || []).forEach(function (r) { if (r.status === 'revisada' || r.status === 'substituida') n++; }); }); return n; };
  if (e.equipe.length !== ST.equipe.length) perdas.push('equipe');
  if (e.instrumentos.length !== (ST.instrumentos || []).length) perdas.push('instrumentos coletivos');
  if (Object.keys(e.meses).length !== Object.keys(ST.meses || {}).length) perdas.push('meses de histórico');
  if (nRev(e.revisoes) !== nRev(ST.revisoes)) perdas.push('revisões confirmadas');
  var bc = function (B) { return Object.keys(B || {}).filter(function (k) { return B[k] && B[k].confirmada; }).length; };
  if (bc(e.basesHist) !== bc(ST.basesHist)) perdas.push('bases históricas confirmadas');
  return perdas.length ? 'a releitura perderia: ' + perdas.join(', ') : '';
}
/* Y08: capacidade MEDIDA, não prometida (evidencias/H07_capacidade.json): ~5 Mi caracteres por endereço no Chrome/Edge. */
var CAP_NAVEGADOR = 5 * 1024 * 1024;
/* RC2.4.1/F04: o limite é por ORIGEM — todas as empresas do navegador dividem o mesmo espaço. Mede o total do app
 * (todas as chaves) e o da empresa aberta. Sem arquivamento nesta versão: limite formal do piloto no README. */
var LIMITE_PILOTO = { pessoas: 40, competencias: 12, empresas: 1 };
function usoArmazenamento() {
  var emp = (ULTIMO_SALVO || '').length, tot = 0, ok = false;
  try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i), v = localStorage.getItem(k); tot += String(k).length + String(v == null ? '' : v).length; } ok = true; } catch (x) {}
  if (!ok || tot < emp) tot = emp;
  return { chars: tot, empresa: emp, pct: Math.round(tot / CAP_NAVEGADOR * 100), pctEmpresa: Math.round(emp / CAP_NAVEGADOR * 100) };
}
function textoLimitePiloto() { return 'Limite do piloto controlado: ' + LIMITE_PILOTO.empresas + ' empresa real por navegador, até ' + LIMITE_PILOTO.pessoas + ' pessoas e até ' + LIMITE_PILOTO.competencias + ' competências revisadas (medido: ~34% do espaço). Esta versão NÃO tem arquivamento: apagar meses guardados libera pouco espaço, porque as revisões confirmadas continuam guardadas (como devem).'; }
function mostrarUsoArmazenamento() {
  var u = usoArmazenamento(), e = el('#usoArmaz'); if (!e) return;
  e.innerHTML = 'Espaço usado no navegador (todas as empresas): <b>' + (u.chars / 1e6).toFixed(2) + ' milhões de caracteres (~' + u.pct + '% do limite típico)</b>; esta empresa: ~' + u.pctEmpresa + '%. '
    + (u.pct >= 70 ? '<b style="color:var(--erro-tx)">Perto do limite: salve e verifique um backup agora e não cadastre mais pessoas, empresas ou competências neste navegador. Acima do limite nada é gravado (o app desfaz e avisa).</b> '
      : u.pct >= 50 ? '<b>Metade do espaço usado: salve e verifique um backup e planeje — esta versão não arquiva competências.</b> ' : '')
    + '<br><span class="mini-txt">' + esc(textoLimitePiloto()) + '</span>';
}
function falhaSalvar(tipo, msg) {
  ultimoErroSalvar = tipo;
  try { aviso(msg, 'err'); } catch (x) {}
  if (!MODO_MEMORIA && ULTIMO_SALVO != null) restaurarUltimoSalvo();
  return false;
}
/** Volta a memória ao último estado gravado (a tela é redesenhada). */
function restaurarUltimoSalvo() {
  var atual = ST.atual;
  aplicarEstado(JSON.parse(ULTIMO_SALVO));
  ST.atual = atual;   // a escala aberta é só leitura do que foi gerado; quem gerou trata a própria falha
  try { if (typeof desenharTudoAposRestaurar === 'function') desenharTudoAposRestaurar(); } catch (x) {}
}
/**
 * Executa uma alteração como TRANSAÇÃO: fn() altera o estado e devolve ''
 * (ok) ou o motivo da recusa. Se fn recusar, ou se a gravação falhar, o
 * estado volta exatamente ao de antes (inclusive sem ponto de retorno
 * anterior) e a função devolve o motivo — nunca um sucesso falso.
 */
/** A recusa de transacao() foi só por estar em modo memória (a alteração ficou nesta sessão)? */
function soMemoria(e) { return /^o navegador não permite guardar/.test(String(e || '')); }
function transacao(fn, oQue, final) {
  // Z02: ato FINAL (validar CCT, confirmar base/registro do DP, aceite, retirar/declarar não aplicável) nunca fica só na memória
  if (final && (MODO_MEMORIA || SOMENTE_LEITURA || SESSAO_OBSOLETA)) return (MODO_MEMORIA ? 'o navegador não permite guardar (modo só desta sessão)' : SESSAO_OBSOLETA ? 'os dados desta empresa foram alterados em outra aba ou janela' : 'os dados guardados estão protegidos (somente leitura)') + ': ' + (oQue || 'o ato') + ' NÃO foi registrado(a) e nada mudou — abra o arquivo num navegador que permita guardar' + (SESSAO_OBSOLETA ? ' (recarregue a página)' : '');
  var antes = serializarEstado(), atual = ST.atual, r;
  var desfaz = function () { aplicarEstado(JSON.parse(antes)); ST.atual = atual; };
  try { r = fn(); } catch (e) { desfaz(); throw e; }
  if (r) { desfaz(); return r; }
  var g = salvar();
  if (g === false && ultimoErroSalvar !== 'MEMORIA') { desfaz(); return 'não foi possível guardar no navegador (' + (ultimoErroSalvar === 'LIMITE' ? 'limite de dados' : ultimoErroSalvar === 'ILEGIVEL' ? 'dados guardados ilegíveis e protegidos' : 'armazenamento indisponível ou cheio') + '): ' + (oQue || 'a alteração') + ' NÃO foi registrada e nada mudou'; }
  if (g === false) return 'o navegador não permite guardar (modo só desta sessão): ' + (oQue || 'a alteração') + ' não pode ser registrada como definitiva — salve um backup e abra o arquivo num navegador que permita guardar';
  return '';
}
function salvar() {
  if (!EMPRESA.id) return;
  var txt;
  try { txt = serializarEstado(); } catch (e) { return falhaSalvar('SERIALIZAR', 'Não foi possível montar os dados para guardar. Nada foi alterado.'); }
  var prob = conferirReabrivel(txt);
  if (prob) return falhaSalvar('LIMITE', 'Operação recusada: os dados ficariam impossíveis de reabrir (' + prob + '). Nada foi gravado e a alteração foi desfeita. Salve um backup; esta versão não arquiva revisões — veja o limite do piloto em Parâmetros → Backup.');
  if (SOMENTE_LEITURA === chaveEmpresa(EMPRESA.id)) return falhaSalvar('ILEGIVEL', 'Os dados guardados desta empresa estão ilegíveis e protegidos: nada é gravado por cima até você restaurar um backup (recuperação explícita).');
  if (MODO_MEMORIA) { ultimoErroSalvar = 'MEMORIA'; ULTIMO_SALVO = txt; return false; }
  // Z03: outra aba/janela gravou esta empresa depois que esta sessão leu? Esta sessão fica obsoleta e não grava por cima.
  var agora = null; try { agora = localStorage.getItem(chaveEmpresa(EMPRESA.id)); } catch (x) {}
  var base = RAW_CONHECIDO ? ULTIMO_RAW : ULTIMO_SALVO;
  if (SESSAO_OBSOLETA || agora !== base) { SESSAO_OBSOLETA = true; try { mostrarSalvo(); } catch (x) {}
    return falhaSalvar('CONFLITO', 'Os dados desta empresa foram alterados em OUTRA aba ou janela depois que esta foi aberta. Para não apagar o que foi feito lá, esta aba NÃO grava: a última alteração foi desfeita. Feche esta aba e recarregue a outra (ou recarregue esta página).'); }
  try {
    localStorage.setItem(chaveEmpresa(EMPRESA.id), txt);
    ultimoErroSalvar = ''; ULTIMO_SALVO = txt; ULTIMO_RAW = txt; RAW_CONHECIDO = true; SALVO_EM = new Date();
    try { mostrarUsoArmazenamento(); } catch (x) {}
    try { mostrarSalvo(); } catch (x) {}
    return true;
  } catch (e) {
    return falhaSalvar(String(e && e.name || 'ERRO'), 'Não foi possível guardar no navegador (' + (e && e.name === 'QuotaExceededError' ? 'espaço esgotado' : 'armazenamento indisponível')
      + '). A última alteração foi DESFEITA — os dados continuam como estavam. Salve um backup em arquivo e libere espaço.');
  }
}
/** Config gravada pela v1.0 não tem a escala 5x2r nos objetos aninhados. */
function completarConfig(salvo) {
  ['jornadaHoras', 'tetoContratualPorEscala'].forEach(function (k) {
    CONFIG[k] = CONFIG[k] || {};
    Object.keys(PADRAO[k]).forEach(function (e) { if (!(e in CONFIG[k])) CONFIG[k][e] = PADRAO[k][e]; });
  });
}
/** Abre a empresa id (ou a atual do índice). Migra a chave antiga na 1ª vez. */
function carregar(id) {
  MODO_MEMORIA = !armazenamentoOk(); SOMENTE_LEITURA = ''; RAW_ILEGIVEL = null; SESSAO_OBSOLETA = false; ULTIMO_RAW = null; RAW_CONHECIDO = false;
  try { cancelarOperacoesPendentes(); } catch (x) {}
  var ind = lerIndice();
  if (!ind) {
    ind = { atual: '', lista: [] };
    var antigo = null;
    try { antigo = JSON.parse(localStorage.getItem(CHAVE) || 'null'); } catch (e) {}
    // RC 2.3.2: o app começa SEM empresa preenchida; o nome vem do cadastro (dados da migração antiga mantêm 'Empresa 1')
    var novo = { id: 'e_' + novoId().slice(2, 14), nome: '' };
    ind.lista.push(novo); ind.atual = novo.id;
    if (antigo) {
      novo.nome = 'Empresa 1';
      var v = validarEstado(antigo);
      if (v.estado) { try { localStorage.setItem(chaveEmpresa(novo.id), JSON.stringify(v.estado)); } catch (e) {} }
    }
    gravarIndice(ind);
  }
  if (id && ind.lista.some(function (e) { return e.id === id; })) ind.atual = id;
  var emp = ind.lista.filter(function (e) { return e.id === ind.atual; })[0] || ind.lista[0];
  EMPRESA = { id: emp.id, nome: emp.nome };
  ind.atual = emp.id; gravarIndice(ind);
  var est = null;
  var raw = null, vr = null;
  try { raw = localStorage.getItem(chaveEmpresa(emp.id)); ULTIMO_RAW = raw; RAW_CONHECIDO = true; if (raw) { vr = validarEstado(JSON.parse(raw)); est = vr.estado; } } catch (e) { est = null; }
  if (raw && !est) {
    // dado guardado ilegível: NUNCA sobrescrever. Tenta copiar para recuperação; com ou sem cópia, a chave original
    // fica PROTEGIDA (somente leitura) até o usuário restaurar um backup — recuperação explícita.
    var copiou = false;
    try { localStorage.setItem(chaveEmpresa(emp.id) + '_recuperacao_' + Date.now(), raw); copiou = true; } catch (e) {}
    SOMENTE_LEITURA = chaveEmpresa(emp.id); RAW_ILEGIVEL = raw;
    try { aviso('Os dados guardados desta empresa não puderam ser lidos (' + ((vr && vr.erros) || ['formato inválido']).join('; ') + '). '
      + (copiou ? 'Uma cópia foi preservada para recuperação. ' : 'NÃO foi possível criar uma cópia de recuperação (sem espaço): o original continua intacto e protegido. ')
      + 'Nada será gravado por cima até você restaurar um backup.', 'err'); } catch (e) {}
  } else if (vr && vr.erros && vr.erros.length) {
    try { aviso('Ao reabrir, ' + vr.erros.length + ' item(ns) do armazenamento precisaram de atenção: ' + vr.erros.slice(0, 3).join('; ') + '.', 'err'); } catch (e) {}
  }
  aplicarEstado(est || validarEstado({ equipe: [], meses: {} }).estado);
  ULTIMO_SALVO = serializarEstado();   // ponto de retorno = o que foi lido
}
function listaEmpresas() { var i = lerIndice(); return i ? i.lista : [EMPRESA]; }
function novaEmpresa(nome) {
  var ind = lerIndice() || { atual: '', lista: [] };
  var e = { id: 'e_' + novoId().slice(2, 14), nome: sTxt(nome, 60) };
  ind.lista.push(e); ind.atual = e.id; gravarIndice(ind);
  carregar(e.id); salvar();
  return e;
}
function renomearEmpresa(nome) {
  var ind = lerIndice(); if (!ind) return;
  ind.lista.forEach(function (e) { if (e.id === EMPRESA.id) e.nome = sTxt(nome, 60) || e.nome; });
  gravarIndice(ind); EMPRESA.nome = sTxt(nome, 60) || EMPRESA.nome;
}

/* ------------------------------------------------ RC 2.3.2: cadastro, salvar e excluir empresa */
var SALVO_EM = null;
function mostrarSalvo() {
  var x = (typeof document !== 'undefined') && document.querySelector('#statusSalvo'); if (!x) return;
  if (MODO_MEMORIA) { x.textContent = 'não salvo (navegador bloqueia) — use o backup'; x.className = 'salvo-st nao'; return; }
  if (SESSAO_OBSOLETA) { x.textContent = 'alterada em outra aba — recarregue'; x.className = 'salvo-st nao'; return; }
  if (SOMENTE_LEITURA) { x.textContent = 'dados protegidos (somente leitura)'; x.className = 'salvo-st nao'; return; }
  x.textContent = SALVO_EM ? 'salvo às ' + ('0' + SALVO_EM.getHours()).slice(-2) + ':' + ('0' + SALVO_EM.getMinutes()).slice(-2) : '';
  x.className = 'salvo-st';
}
/** CNPJ: vazio é aceito; preenchido precisa ter 14 dígitos e dígitos verificadores válidos. */
function cnpjValido(v) {
  var d = String(v || '').replace(/\D/g, ''); if (!d) return true;
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  var calc = function (n) { var p = n === 12 ? [5,4,3,2,9,8,7,6,5,4,3,2] : [6,5,4,3,2,9,8,7,6,5,4,3,2], s = 0;
    for (var i = 0; i < n; i++) s += +d[i] * p[i]; var r = s % 11; return r < 2 ? 0 : 11 - r; };
  return calc(12) === +d[12] && calc(13) === +d[13];
}
function formatarCnpj(v) { var d = String(v || '').replace(/\D/g, ''); return d.length === 14 ? d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5') : d; }
/** Valida os dados do formulário da empresa. Devolve '' ou o motivo. */
function validarDadosEmpresa(dd) {
  if (!String(dd.nome || '').trim()) return 'informe o nome da empresa';
  if (!cnpjValido(dd.cnpj)) return 'CNPJ inválido (confira os 14 números)';
  if (dd.uf && !/^[A-Za-z]{2}$/.test(String(dd.uf).trim())) return 'UF deve ter 2 letras (ex.: MT)';
  var outra = listaEmpresas().filter(function (e) { return e.id !== dd.id && normTxt(e.nome) === normTxt(dd.nome); })[0];
  if (outra) return 'já existe uma empresa com esse nome';
  return '';
}
/** Grava os dados da empresa aberta (nome no índice; o resto no estado). Devolve '' ou o motivo. */
function salvarDadosEmpresa(dd) {
  dd = Object.assign({}, dd, { id: EMPRESA.id });
  var p = validarDadosEmpresa(dd); if (p) return p;
  var e = transacao(function () {
    ST.local = ST.local || { uf: '', municipio: '', cnae: '', atividade: '', confirmados: {} };
    ST.local.uf = sTxt(dd.uf, 2).toUpperCase(); ST.local.municipio = sTxt(dd.cidade, 80);
    ST.cadastro = { cnpj: String(dd.cnpj || '').replace(/\D/g, '').slice(0, 14), responsavel: sTxt(dd.responsavel, 80), contato: sTxt(dd.contato, 80) };
    return '';
  }, 'os dados da empresa');
  if (e && !soMemoria(e)) return e;
  var ind = lerIndice() || { atual: EMPRESA.id, lista: [{ id: EMPRESA.id, nome: EMPRESA.nome }] };
  ind.lista.forEach(function (x) { if (x.id === EMPRESA.id) x.nome = sTxt(dd.nome, 60); });
  if (!gravarIndice(ind) && !MODO_MEMORIA) return 'os dados foram guardados, mas o nome NÃO pôde ser gravado (armazenamento cheio)';
  EMPRESA.nome = sTxt(dd.nome, 60);
  return '';
}
/** Cria uma empresa nova já com os dados e abre. Devolve { erro } ou { empresa }. */
function criarEmpresaComDados(dd) {
  var p = validarDadosEmpresa(Object.assign({}, dd, { id: '' })); if (p) return { erro: p };
  // RC2.4: a empresa em branco do primeiro uso (sem nome e sem NENHUM dado) é preenchida em vez de sobrar na lista
  var vazia = EMPRESA.id && !String(EMPRESA.nome || '').trim() && !ST.equipe.length && !Object.keys(ST.meses || {}).length && !Object.keys(ST.setores || {}).length
    && !(ST.instrumentos || []).length && !Object.keys(ST.revisoes || {}).length && !Object.keys(ST.basesHist || {}).length && !ST.demo;
  if (vazia) { var r0 = salvarDadosEmpresa(dd); return r0 ? { erro: r0 } : { empresa: { id: EMPRESA.id, nome: EMPRESA.nome } }; }
  if (EMPRESA.id) salvar();
  var e = novaEmpresa(dd.nome);
  var r = salvarDadosEmpresa(dd);
  return r ? { erro: r, empresa: e } : { empresa: e };
}
/** Exclui DEFINITIVAMENTE a empresa id e todos os dados dela (inclusive cópias de recuperação).
 *  O índice é gravado ANTES de apagar: se ele não puder ser gravado, nada é apagado. Devolve '' ou o motivo. */
function excluirEmpresa(id) {
  var ind = lerIndice(); if (!ind || !ind.lista.some(function (e) { return e.id === id; })) return 'empresa não encontrada';
  var resto = ind.lista.filter(function (e) { return e.id !== id; });
  var nova = null;
  if (!resto.length) { nova = { id: 'e_' + novoId().slice(2, 14), nome: '' }; resto = [nova]; }
  var proxima = ind.atual === id ? resto[0].id : ind.atual;
  if (!gravarIndice({ atual: proxima, lista: resto })) return 'não foi possível gravar a lista de empresas: NADA foi excluído';
  var pre = chaveEmpresa(id), apagar = [];
  try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k === pre || (k && k.indexOf(pre + '_recuperacao_') === 0)) apagar.push(k); } } catch (x) {}
  if (apagar.indexOf(pre) === -1) apagar.push(pre);
  apagar.forEach(function (k) { try { localStorage.removeItem(k); } catch (x) {} });
  if (EMPRESA.id === id) { EMPRESA = { id: '', nome: '' }; carregar(proxima); }
  return '';
}

/* Z03: outra aba gravou esta empresa → esta fica obsoleta (aviso) e não grava mais */
if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('storage', function (ev) {
  if (!EMPRESA || !EMPRESA.id || ev.key !== chaveEmpresa(EMPRESA.id) || ev.newValue === ULTIMO_RAW) return;
  SESSAO_OBSOLETA = true; try { mostrarSalvo(); aviso('Esta empresa foi alterada em outra aba ou janela. Esta aba não grava mais: recarregue a página para ver os dados atuais.', 'err'); } catch (x) {}
});

function el(s) { return document.querySelector(s); }
function els(s) { return Array.prototype.slice.call(document.querySelectorAll(s)); }

var tToast = null;
function aviso(msg, tipo) {
  var t = el('#toast');
  t.textContent = msg;
  t.className = 'ver ' + (tipo || '');
  clearTimeout(tToast);
  tToast = setTimeout(function () { t.className = tipo || ''; }, 5200);
}
function irPara(nome) {
  els('nav button').forEach(function (b) { b.classList.toggle('on', b.dataset.aba === nome); });
  els('.aba').forEach(function (s) { s.classList.toggle('on', s.id === 'aba-' + nome); });
  // A faixa de status é recalculada ao abrir a aba: mostra "desatualizada" na hora.
  if (ST.atual && (nome === 'escala' || nome === 'auditoria') && el('#statusEscala')) {
    el('#statusEscala').innerHTML = htmlStatusFaixa(ST.atual);
    if (nome === 'auditoria') desenharAuditoria();
  }
  if (nome === 'regras') { desenharRegras(); desenharPlano(); }
  if (nome === 'relatorios') { desenharRevisoes(); desenharCentralImpressao(); }
  if (nome === 'setores') desenharSetores();
  if (nome === 'equipe') desenharBaseHist();
  if (nome === 'resumo') desenharResumo();
  desenharBarraComp();
  var sec = el('#aba-' + nome), h2 = sec && sec.querySelector('h2');
  if (h2) { h2.setAttribute('tabindex', '-1'); }
}

function proximaMatricula() {
  var max = 1000;
  ST.equipe.forEach(function (f) { if (f.matricula > max) max = f.matricula; });
  return max + 1;
}
function addFuncionario(nome, cargo, turno, sexo, tipoFolga, setor) {
  ST.equipe.push({
    matricula: proximaMatricula(), nome: nome || '', cargo: cargo || '', setor: setor || '',
    id: novoId(), turno: turno || 'M', sexo: sexo === 'F' || sexo === 'M' ? sexo : '', escala: '',
    tipoFolga: tipoFolga === 'variavel' ? 'variavel' : 'fixa'
  });
}

