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
            f.admissao, f.desligamento, f.superior, f.remuneracao, f.ausencias];
  });
  var hist = (ST.meses[kAnt] || []).map(function (r) { return [r.id, r.codigos.join(',')]; });
  // regras coletivas, calendário local e fechamentos também invalidam a escala gerada
  var col = (ST.instrumentos || []).map(function (x) { return [x.id, x.status, x.ini, x.fim, x.tipo, x.categoria, JSON.stringify(x.params)]; });
  return hashTxt(JSON.stringify([VERSAO, NORMAS_VERSAO, eq, ST.setores, CONFIG, ST.feriadosExtras, ST.ferDesmarcados, hist,
                                 col, ST.enquadramento, ST.fechamentos, ST.ferJustificativas, ST.local]));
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
function marcaVersao(a) {
  var st = statusEfetivo(a), m = [];
  if (a.simulacao) m.push('SIMULAÇÃO');
  if (st !== 'apto') m.push('RASCUNHO');
  if (st === 'desatualizado') m.push('DESATUALIZADA');
  if (a.log && a.log.length) m.push('EDITADA À MÃO (' + a.log.length + ')');
  return m;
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
    if (s.falta.length) h += '<li><b>Setor ' + esc(s.setor) + ':</b> abaixo do mínimo de ' + s.min + ' trabalhando em ' + s.falta.length + ' dia(s) (' + s.falta.map(function (x) { return x.dia; }).join(', ') + ').</li>';
    if (s.excesso.length) h += '<li><b>Setor ' + esc(s.setor) + ':</b> ' + s.excesso.length + ' dia(s) com mais de ' + s.max + ' pessoa(s) de folga ao mesmo tempo (regra interna).</li>';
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
  l.codigos[d - 1] = cod;
  recalcularHorasLinha(l);
  a.log = a.log || [];
  a.log.push({ quando: new Date().toISOString(), id: l.id, nome: l.nome, dia: d, de: de, para: cod, motivo: motivo });
  comColetivo(a.ano, a.mes, function () { auditarCompetencia(a, a.ano, a.mes, CONFIG); });
  a.gerais = a.gerais || [];
  atualizarRascunho(a);
  gravarHistorico(a);
  return '';
}
/** Guarda a competência no histórico (por ID estável, com status e log). */
function gravarHistorico(a) {
  var chave = a.ano + '-' + (a.mes < 10 ? '0' + a.mes : a.mes);
  ST.meses[chave] = a.linhas.map(function (l) {
    return { id: l.id, matricula: l.matricula, nome: l.nome, escala: l.escala,
             folgaDiaSemana: l.folgaDiaSemana, tipoFolga: l.tipoFolga,
             ciclosFolga: l.ciclosFolga, codigos: l.codigos.slice(),
             horas: horasPorDia(l), carga: l.carga || 0, status: l.status, versao: VERSAO };
  });
  salvar();
}
