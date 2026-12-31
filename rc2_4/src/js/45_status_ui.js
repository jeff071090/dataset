/* ========================================================================
   STATUS, RASCUNHO E EDIÇÃO MANUAL  (RC 2.1)
   - Status nunca diz "conforme": o melhor é "apto para revisão do DP".
   - Escala desatualizada: qualquer mudança de equipe, setor, parâmetro,
     feriado ou do histórico do mês anterior depois da geração.
   - Edição manual só em rascunho, com motivo, registrada e reauditada.
   ======================================================================== */

function rotuloGrau(g) { return { vi: 'Violação', pend: 'Pendência', op: 'Conflito operacional', al: 'Alerta' }[g] || 'Alerta'; }
function corGrau(g) { return { vi: 'var(--erro-tx)', pend: 'var(--pend-tx)', op: 'var(--op-tx)', al: 'var(--alerta-tx)' }[g] || 'var(--alerta-tx)'; }

/** Hash curto (FNV-1a 32 bits) — só para detectar mudança, não é segurança. */
function hashTxt(s) {
  var h = 0x811c9dc5;
  for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0; }
  return ('0000000' + h.toString(16)).slice(-8);
}
/** Impressão digital das entradas da competência. */
function impressaoDigital(ano, mes) {
  var ant = new Date(ano, mes - 2, 1), kAnt = ant.getFullYear() + '-' + ('0' + (ant.getMonth() + 1)).slice(-2);
  var eq = ST.equipe.map(function (f) {
    return [f.id, f.nome, f.cargo, f.setor, f.turno, f.sexo, f.escala, f.tipoFolga, f.hIni, f.hFim, f.hAlmoco, f.intervalo, f.carga,
            f.admissao, f.desligamento, f.superior, f.remuneracao, f.ausencias, f.cargaSemanal];
  });
  // B08: a continuidade depende da REFERÊNCIA de histórico (revisão confirmada ou projeção), com origem e hash
  var ref = historicoReferencia(ant.getFullYear(), ant.getMonth() + 1);
  var hist = [ref.origem, ref.rev || 0, ref.hash || '', (ref.linhas || []).map(function (r) { return [r.id, r.codigos.join(','), JSON.stringify(r.turnos || null), JSON.stringify(r.horas || null), r.seqDias, r.seqDomingos, r.fcAbertos, JSON.stringify(r.compensacoes || null)]; })];
  // regras coletivas, calendário local e fechamentos também invalidam a escala gerada
  // Y02/H02: só os instrumentos que ALCANÇAM esta competência entram na impressão digital — registrar uma
  // renovação futura não deixa desatualizadas as escalas de meses que ela não alcança.
  var cIni = fmtData(ano, mes, 1), cFim = fmtData(ano, mes, diasNoMes(ano, mes));
  var col = (ST.instrumentos || []).filter(function (x) { return sobrepoe(x, cIni, cFim); }).map(function (x) {
    return [x.id, x.status, x.ini, x.fim, x.tipo, x.categoria, JSON.stringify(x.params), x.paiId, x.escopoTotal, JSON.stringify(x.revoga || []), JSON.stringify(x.naoSuportados || []), x.substituidoDesde || '', !!(x.proveniencia && x.proveniencia.teste)]; });
  // setores pela MESMA normalização da gravação: o estado antes e depois de salvar/recarregar dá a mesma impressão digital
  var setC = sanitizarSetores(JSON.parse(JSON.stringify(ST.setores || {})));
  return hashTxt(jsonCanonico([VERSAO, NORMAS_VERSAO, eq, setC, CONFIG, ST.feriadosExtras, ST.ferDesmarcados, hist,
                                 col, ST.enquadramento, ST.fechamentos, ST.ferJustificativas, ST.local]));
}
/**
 * JSON estável para a impressão digital: chaves em ordem e valores vazios
 * (undefined, null, '', 0, false, [], {}) omitidos — o mesmo estado dá o
 * mesmo hash antes e depois de salvar/recarregar (o sanitizador completa
 * campos ausentes com o valor vazio), sem esconder mudança de conteúdo.
 */
function jsonCanonico(v) {
  var vazio = function (x) { return x === undefined || x === null || x === '' || x === 0 || x === false || (Array.isArray(x) && !x.length) || (typeof x === 'object' && !Array.isArray(x) && !Object.keys(x).length); };
  var norm = function (x) {
    if (Array.isArray(x)) return x.map(function (y) { var n = norm(y); return vazio(n) ? null : n; });   // posição mantida; vazio = null
    if (x && typeof x === 'object') { var o = {}, ks = Object.keys(x).sort(); ks.forEach(function (k) { var n = norm(x[k]); if (!vazio(n)) o[k] = n; }); return o; }
    return typeof x === 'function' ? undefined : x;
  };
  return JSON.stringify(norm(v));
}
function escalaDesatualizada(a) { return !!a && !!a.digital && a.digital !== impressaoDigital(a.ano, a.mes); }
/** Status mostrado: desatualizada vence tudo; simulação nunca é "apto". */
function statusEfetivo(a) {
  if (!a) return '';
  if (escalaDesatualizada(a)) return 'desatualizado';
  if (a.simulacao && a.status === 'apto') return 'pendente';
  return a.status || 'pendente';
}
function contarGraus(a) {
  var n = { vi: 0, pend: 0, op: 0, al: 0 };
  a.linhas.forEach(function (l) { l.problemas.forEach(function (p) { n[p.grau] = (n[p.grau] || 0) + 1; }); });
  return n;
}
/**
 * B10 — Marca de estado ÚNICA para todas as saídas (tela, impressão, XLSX,
 * nome de arquivo). A primeira marca é a que vai na marca-d'água.
 * SIMULAÇÃO > SUBSTITUÍDA > DESATUALIZADA > RASCUNHO; revisada sai como
 * REVISADA (não divulgada) ou DIVULGADA (com a data registrada).
 */
function marcaVersao(a) {
  var st = statusEfetivo(a), m = [];
  if (ST.demo || a.demo) m.push('DEMONSTRAÇÃO — DADOS FICTÍCIOS');
  if (a.simulacao) m.push('SIMULAÇÃO');
  if (a.revStatus === 'substituida') m.push('SUBSTITUÍDA');
  if (st === 'desatualizado') m.push('DESATUALIZADA');
  if (a.revStatus !== 'revisada' && a.revStatus !== 'substituida') m.push('RASCUNHO');
  var rA = typeof revisaoAberta === 'function' ? revisaoAberta(a) : null;
  if (rA && rA.importada) m.push('IMPORTADA — NÃO RECONFIRMADA');
  if (rA && rA.hashInvalido) m.push('HASH DIVERGENTE');
  if (a.log && a.log.length) m.push('EDITADA À MÃO (' + a.log.length + ')');
  return m;
}
/** Marca-d'água (null = revisada, vigente e não simulada). */
function marcaPrincipal(a) {
  var m = marcaVersao(a).filter(function (x) { return x.indexOf('EDITADA') !== 0; });
  return m.length ? m[0] : null;
}
/** "REVISADA — não divulgada" / "DIVULGADA em dd/mm/aaaa" / estado de rascunho. */
function rotuloDivulgacao(a) {
  var r = revisaoAberta(a);
  if (a.revStatus === 'revisada' && marcaPrincipal(a)) return marcaPrincipal(a) + (r && r.divulgadaEm ? ' (divulgação registrada em ' + brIso(r.divulgadaEm) + ')' : '');
  if (a.revStatus === 'revisada') return r && r.divulgadaEm ? 'DIVULGADA em ' + brIso(r.divulgadaEm) : 'REVISADA — ainda não divulgada';
  return marcaPrincipal(a) || 'RASCUNHO';
}

function htmlStatusFaixa(a) {
  if (!a) return '';
  var st = statusEfetivo(a), n = contarGraus(a), marcas = marcaVersao(a);
  var h = '<div class="status-faixa ' + st + '" role="status"><b class="st">' + esc(STATUS_ROTULO[st] || st) + '</b>'
    + marcas.map(function (m) { return '<span class="marca-rascunho">' + esc(m) + '</span>'; }).join('')
    + '<div style="margin-top:4px">' + n.vi + ' violação(ões) · ' + n.pend + ' pendência(s) · ' + n.op + ' conflito(s) operacional(is) · ' + n.al + ' alerta(s)'
    + ' · ' + a.linhas.filter(function (l) { return l.status === 'apto'; }).length + ' de ' + a.linhas.length + ' pessoa(s) sem achados</div><ul>';
  if (st === 'desatualizado') h += '<li><b>A equipe, um setor, um parâmetro, um feriado ou o mês anterior mudou depois desta geração.</b> Gere a escala de novo antes de exportar.</li>';
  if (a.simulacao) h += '<li>Gerada em <b>modo simulação</b> (constantes legais alteradas): não serve para uso real.</li>';
  (a.setores || []).forEach(function (s) {
    s.pre.forEach(function (p) { h += '<li style="color:' + corGrau(p.grau === 'al' ? 'al' : 'vi') + '"><b>Setor ' + esc(s.setor) + ':</b> ' + esc(p.txt) + '</li>'; });
    if (s.inviavel || s.vazio || s.falta.length) h += '<li class="alternativas"><b>O que dá para fazer no setor ' + esc(s.setor) + ':</b> ' + alternativasSetor(s).map(esc).join(' · ') + '</li>';
    if (s.falta.length) h += '<li><b>Setor ' + esc(s.setor) + ':</b> abaixo do mínimo de ' + s.min + ' trabalhando em ' + s.falta.length + ' dia(s) (' + s.falta.map(function (x) { return x.dia; }).join(', ') + ').</li>';
    if (s.excesso.length) h += '<li><b>Setor ' + esc(s.setor) + ':</b> ' + s.excesso.length + ' dia(s) com mais de ' + rotuloLimiteFolga(s.max) + ' pessoa(s) de folga ao mesmo tempo (regra interna).</li>';
  });
  (a.almocoTemporal || []).forEach(function (x) {
    if (x.vazios.length) h += '<li><b>Setor ' + esc(x.setor) + ':</b> fica vazio no almoço — ' + x.vazios.map(function (v) { return v.janela + ' (dias ' + v.dias.join(', ') + ')'; }).join('; ') + '.</li>';
  });
  if (st === 'apto') h += '<li>O auditor não encontrou achados. Isto <b>não é certificação de conformidade</b>: o DP revisa e aprova antes de publicar.</li>';
  if (a.log && a.log.length) h += '<li>Edições manuais: ' + a.log.map(function (e) { return esc(e.nome) + ' dia ' + e.dia + ' ' + esc(e.de) + '→' + esc(e.para) + ' (' + esc(e.motivo) + ')'; }).join('; ') + '.</li>';
  return h + '</ul></div>';
}

/** Códigos que o usuário pode pôr num dia, conforme a linha e o dia. */
function opcoesEdicao(l, a, d) {
  var ehFer = a.feriados.indexOf(fmtData(a.ano, a.mes, d)) !== -1;
  var trab = l.escalaDia && l.escalaDia[d - 1] === '12x36' ? COD.PLANTAO : (l.turno || 'M');
  var o = [[trab, 'Trabalho'], [COD.DSR, 'DSR'], [COD.FOLGA_ESCALA, 'Folga (F)'], [COD.FOLGA_COMP, 'Folga compensatória'], [COD.AUSENTE, 'Ausência (férias/afastamento)']];
  if (ehFer) o.push([COD.FER, 'Feriado não trabalhado'], [COD.FER_COMP, 'Feriado trabalhado — compensado'], [COD.FER_DOBRO, 'Feriado trabalhado — em dobro']);
  return o;
}
function htmlEdicaoDia(idx, d) {
  var a = ST.atual; if (!a) return '';
  var l = a.linhas[idx], c = l.codigos[d - 1];
  if (c === COD.FORA) return '';
  if (escalaDesatualizada(a)) return '<div class="pd-sec edicao-dia"><h3>Ajuste manual</h3><p>Esta escala está desatualizada: gere de novo antes de editar.</p></div>';
  return '<div class="pd-sec edicao-dia"><h3>Ajuste manual (rascunho)</h3>'
    + '<p style="font-size:12px;margin:0 0 6px">A troca fica registrada com o motivo, a escala é reauditada na hora e volta a ser rascunho.</p>'
    + '<select id="edCod" aria-label="Novo código">' + opcoesEdicao(l, a, d).map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === c ? ' selected' : '') + '>' + esc(o[1]) + ' (' + esc(o[0]) + ')</option>'; }).join('') + '</select>'
    + '<input id="edMotivo" maxlength="120" placeholder="Motivo da troca (obrigatório)" aria-label="Motivo">'
    + '<button class="bt ambar" data-editar-dia="' + idx + '|' + d + '">Aplicar e reauditar</button></div>';
}
/** Aplica a edição manual: valida, registra, reaudita e guarda. */
function editarDia(idx, d, cod, motivo) {
  var a = ST.atual;
  if (!a || !a.linhas[idx]) return 'sem escala';
  var l = a.linhas[idx];
  motivo = sTxt(String(motivo || '').trim(), 120);
  if (!motivo) return 'informe o motivo';
  if (escalaDesatualizada(a)) return 'escala desatualizada — gere de novo';
  if (somenteLeitura(a)) return 'revisão ' + ROTULO_REV[a.revStatus].toLowerCase() + ' é imutável — copie como rascunho para ajustar';
  if (!opcoesEdicao(l, a, d).some(function (o) { return o[0] === cod; })) return 'código não permitido neste dia';
  var de = l.codigos[d - 1];
  if (de === cod) return 'nada mudou';
  var bkA = copiaJSON(a), gerA = a.geradoEm;
  l.codigos[d - 1] = cod;
  recalcularHorasLinha(l, a);
  a.log = a.log || [];
  a.log.push({ quando: new Date().toISOString(), id: l.id, nome: l.nome, dia: d, de: de, para: cod, motivo: motivo });
  comColetivo(a.ano, a.mes, function () { auditarCompetencia(a, a.ano, a.mes, CONFIG); });
  a.gerais = a.gerais || [];
  var e = transacao(function () { atualizarRascunho(a); gravarHistorico(a); return ''; }, 'o ajuste manual');
  if (e) { bkA.geradoEm = gerA; ST.atual = bkA; return e; }   // a escala aberta volta exatamente ao que era
  return '';
}
/** Início e fim reais (minutos desde 00:00 do próprio dia; fim > 1440 = termina no dia seguinte) de cada dia trabalhado. */
function turnosPorDia(l) {
  var h = l.horario;
  return l.codigos.map(function (c) {
    if (!h || ehDescanso(c)) return null;
    var i = minutosDe(h.ini);
    return [i, i + Math.round((h.span || 0) * 60)];
  });
}
/** Linha de histórico (o que o mês seguinte precisa para emendar), com horários absolutos. */
function linhaHistorico(l) {
  return { id: l.id, matricula: l.matricula, nome: l.nome, escala: l.escala,
           folgaDiaSemana: l.folgaDiaSemana, tipoFolga: l.tipoFolga,
           ciclosFolga: l.ciclosFolga, codigos: l.codigos.slice(),
           horas: l.horasDia ? l.horasDia.slice() : horasPorDia(l), turnos: turnosPorDia(l),
           compensacoes: (l.compensacoes || []).map(function (o) { return { id: o.id, origem: o.origem, destino: o.destino, prazo: o.prazo, status: o.status, tratamento: o.tratamento }; }),
           carga: l.carga || 0, status: l.status, versao: VERSAO };
}
/**
 * Guarda a competência como PROJEÇÃO de histórico (última geração/edição).
 * A continuidade oficial do mês seguinte usa a revisão REVISADA, quando há
 * (historicoReferencia); a projeção só vale marcada, com pendência P08.
 */
function gravarHistorico(a) {
  var chave = a.ano + '-' + (a.mes < 10 ? '0' + a.mes : a.mes);
  ST.meses[chave] = a.linhas.map(linhaHistorico);   // só memória: quem chama grava dentro de uma transação
}

/** Seção 5 — alternativas práticas quando o setor não fecha (nunca altera nada sozinho). */
function alternativasSetor(s) {
  var o = [], n = s.n != null ? s.n : (s.pessoas || 0), cs = configDoSetor(s.setor) || {};
  if (s.vazio) o.push('cadastre ou mova pessoas para o setor (aba Equipe) ou remova o mínimo do setor');
  if (s.min) o.push('veja na Cobertura quantas contratações fecham a escala (simulação de +1 a +8)');
  if (s.min > 1) o.push('reduzir o mínimo diário de ' + s.min + ' para ' + (s.min - 1) + ' (decisão da empresa)');
  if (s.max && s.max < 2) o.push('permitir 2 pessoas de folga no mesmo dia (regra interna)');
  o.push('desmarcar um dia de funcionamento do setor (ex.: domingo), se a operação permitir');
  o.push('mudar a escala de parte do setor (ex.: 12x36 ou 5x2 fixa), com contrato e base coletiva');
  return o;
}
