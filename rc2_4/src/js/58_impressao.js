/* ========================================================================
   CENTRAL DE IMPRESSÃO — 6 modelos com cabeçalho próprio e paginação
   explícita (UX-03, UX-05; seção 6 da ordem complementar).
   Nunca imprime a tela: monta páginas .pg com medidas em mm.
   ======================================================================== */
var MODELOS_IMP = [
  { k: 'mural_empresa', t: 'Mural da empresa', p: 'Todos os setores, para afixar. Sem sexo, matrícula, salário, motivos ou achados.', papel: 'a4p', publico: 'mural' },
  { k: 'mural_setor', t: 'Mural por setor', p: 'Um setor por página (ou bloco de páginas).', papel: 'a4p', publico: 'mural' },
  { k: 'semanal', t: 'Escala semanal detalhada', p: 'Uma semana por página, com entrada e saída de cada dia.', papel: 'a4l', publico: 'mural' },
  { k: 'individual', t: 'Escala individual', p: 'Uma página por pessoa: calendário do mês, horário e descansos.', papel: 'a4p', publico: 'mural' },
  { k: 'diaria', t: 'Lista diária por setor', p: 'Quem trabalha e quem descansa em cada dia do período.', papel: 'a4p', publico: 'mural' },
  { k: 'dp', t: 'Relatório restrito do DP', p: 'Achados com ID de regra, pendências, instrumento coletivo, ajustes manuais e auditoria.', papel: 'a4p', publico: 'dp' }
];
var PAPEIS = { a4p: { t: 'A4 retrato', w: 210, h: 297 }, a4l: { t: 'A4 paisagem', w: 297, h: 210 }, a3l: { t: 'A3 paisagem', w: 420, h: 297 } };
var IMP = { modelo: 'mural_empresa', papel: 'a4p', pb: false, setor: '', periodo: 'mes', pessoa: '' };
var MM_LINHA = 6.4, MM_MARGEM = 10;

function desenharCentralImpressao() {
  var e = el('#centralImpressao'); if (!e) return;
  var a = ST.atual;
  if (!a) { e.innerHTML = '<p class="vazio">Gere ou abra uma escala para imprimir.</p>'; return; }
  var setores = {}; a.linhas.forEach(function (l) { setores[l.setor || '(sem setor)'] = true; });
  var sem = semanasDoMes(a);
  var h = '<div class="cartoes-acao">' + MODELOS_IMP.map(function (m) {
    return '<label class="cartao-acao" style="cursor:pointer"><span><input type="radio" name="impModelo" value="' + m.k + '"' + (IMP.modelo === m.k ? ' checked' : '') + '> <b>' + esc(m.t) + '</b></span>'
      + '<p>' + esc(m.p) + '</p>' + (m.publico === 'dp' ? '<span class="pill pill-al">restrito</span>' : '<span class="pill pill-neutro">trabalhador / mural</span>') + '</label>';
  }).join('') + '</div>'
    + '<div class="filtros" style="margin-top:12px">'
    + '<label>Papel <select id="impPapel">' + Object.keys(PAPEIS).map(function (k) { return '<option value="' + k + '"' + (IMP.papel === k ? ' selected' : '') + '>' + PAPEIS[k].t + '</option>'; }).join('') + '</select></label>'
    + '<label>Setor <select id="impSetor"><option value="">todos</option>' + Object.keys(setores).sort().map(function (s) { return '<option' + (IMP.setor === s ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select></label>'
    + '<label>Período <select id="impPeriodo"><option value="mes">mês inteiro</option>' + sem.map(function (s, i) { return '<option value="s' + i + '"' + (IMP.periodo === 's' + i ? ' selected' : '') + '>semana ' + (i + 1) + ' (' + s.ini + '–' + s.fim + ')</option>'; }).join('')
    + '</select></label>'
    + (IMP.modelo === 'individual' ? '<label>Pessoa <select id="impPessoa"><option value="">todas do filtro</option>' + ordenarPorSetor(a.linhas).filter(function (l) { return !IMP.setor || (l.setor || '(sem setor)') === IMP.setor; }).map(function (l) { return '<option value="' + esc(l.id) + '"' + (IMP.pessoa === l.id ? ' selected' : '') + '>' + esc(l.nome) + (l.matricula ? ' (' + esc(l.matricula) + ')' : '') + '</option>'; }).join('') + '</select></label>' : '')
    + '<label style="flex-direction:row;align-items:center;gap:6px"><input type="checkbox" id="impPB"' + (IMP.pb ? ' checked' : '') + '> Preto e branco</label>'
    + '<button class="bt linha2" data-imprimir="previa">Pré-visualizar</button><button class="bt ambar" data-imprimir="imprimir">Imprimir / salvar PDF</button></div>'
    + '<p class="mini-txt">Estado da revisão aberta: <b>' + esc(rotuloDivulgacao(a)) + '</b>. Rascunho, simulação, escala desatualizada ou substituída saem com a marca-d\'água correspondente em todas as páginas; a revisada mostra no cabeçalho se já foi divulgada. Na janela de impressão, deixe a escala em 100% e escolha o mesmo papel.</p>'
    + '<div id="previaImp" class="previa-imp"></div>';
  e.innerHTML = h;
  e.onchange = function (ev) {
    var t = ev.target;
    if (t.name === 'impModelo') { IMP.modelo = t.value; IMP.papel = MODELOS_IMP.filter(function (m) { return m.k === t.value; })[0].papel; desenharCentralImpressao(); return; }
    if (t.id === 'impPapel') IMP.papel = t.value;
    if (t.id === 'impSetor') { IMP.setor = t.value; IMP.pessoa = ''; if (IMP.modelo === 'individual') desenharCentralImpressao(); }
    if (t.id === 'impPessoa') IMP.pessoa = t.value;
    if (t.id === 'impPeriodo') IMP.periodo = t.value;
    if (t.id === 'impPB') IMP.pb = t.checked;
  };
}

/* ----------------------------------------------------- utilidades */
/**
 * B11 — Códigos do mural. Descansos têm siglas de 2+ letras que NUNCA colidem
 * com horários: horário trabalhado = H01, H02… (inclusive plantão 12x36).
 * Feriado trabalhado = o mesmo código de horário com "FT" acima (null aqui).
 */
function codMural(c) {
  return { DSR: 'DSR', F: 'FG', FER: 'FE', FOLGA_COMP: 'FC', FORA: '—', AUS: 'AF' }[c] || null;
}
function ehFeriadoTrab(c) { return c === COD.FER_COMP || c === COD.FER_DOBRO || c === COD.FER_59A; }
var LEGENDA_MURAL = [['DSR', 'descanso semanal remunerado'], ['FG', 'folga da escala'], ['FC', 'folga compensatória de feriado'], ['FE', 'feriado sem trabalho'],
                     ['FT', 'feriado trabalhado (embaixo, o horário)'], ['AF', 'ausente (férias/afastamento)'], ['—', 'fora do período do contrato'], ['★', 'dia de feriado (no cabeçalho)']];
/** Códigos H01, H02… para os horários distintos. */
function mapaHorarios(linhas) {
  var m = {}, ordem = [];
  linhas.forEach(function (l) {
    var k = horarioChave(l); if (!k || m[k]) return;
    m[k] = 'H' + ('0' + (ordem.length + 1)).slice(-2);
    ordem.push(k);
  });
  return { letra: m, ordem: ordem };
}
function horarioChave(l) {
  if (l.escala === '12x36') return l.horario && l.horario.ini ? 'Plantão ' + l.horario.ini + '–' + fimComDia(l.horario) : 'Plantão de 12h';
  if (!l.horario || !l.horario.ini) return 'Turno ' + (TURNOS[l.turno] || l.turno);
  return l.horario.ini + '–' + fimComDia(l.horario) + (l.horario.almoco ? ' (intervalo ' + l.horario.almoco + ')' : ' (sem intervalo)');
}
function celulaMural(l, d, mh) {
  var c = l.codigos[d - 1], x = codMural(c);
  if (x) return esc(x);
  var hc = esc(mh.letra[horarioChave(l)] || 'H??');
  return ehFeriadoTrab(c) ? '<span class="pg-ft">FT</span>' + hc : hc;
}
function nomeMural(n) { return esc(String(n || '').trim()); }
function janelaImp(a) {
  if (IMP.periodo === 'mes') return { ini: 1, fim: a.dias };
  var s = semanasDoMes(a)[+IMP.periodo.slice(1)];
  return s ? { ini: s.dIni, fim: s.dFim } : { ini: 1, fim: a.dias };
}
function linhasImp(a) { return a.linhas.filter(function (l) { return (!IMP.setor || (l.setor || '(sem setor)') === IMP.setor) && (IMP.modelo !== 'individual' || !IMP.pessoa || l.id === IMP.pessoa); }); }
function ordenarPorSetor(ls) { return ls.slice().sort(function (x, y) { return (x.setor || '').localeCompare(y.setor || '', 'pt-BR') || x.nome.localeCompare(y.nome, 'pt-BR'); }); }
function emissao() { var d = new Date(); return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear() + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }

/** Cabeçalho comum de todas as páginas. */
function cabImp(a, titulo, setor, publico) {
  var rev = a.rev ? 'rev. ' + a.rev + ' · ' + (ROTULO_REV[a.revStatus] || 'Rascunho') : 'sem revisão';
  return '<div class="pg-cab"><div class="pg-marca">NTW</div><div class="pg-tit"><b>' + esc(titulo) + '</b>'
    + '<span>' + esc(EMPRESA.nome || '') + (ST.demo ? ' — DEMONSTRAÇÃO, dados fictícios' : '') + ' · Competência ' + MESES[a.mes - 1] + '/' + a.ano + (setor ? ' · Setor: ' + esc(setor) : '') + '</span></div>'
    + '<div class="pg-meta">' + esc(rev) + '<br><b>' + esc(rotuloDivulgacao(a)) + '</b><br>Emitido em ' + emissao() + (publico === 'dp' ? '<br><b>RESTRITO — uso do DP</b>' : '') + '</div></div>';
}
function rodImp(a, i, n, publico) {
  return '<div class="pg-rod"><span>' + (publico === 'dp' ? 'Relatório de verificação preventiva — não é parecer jurídico nem certificado de conformidade.' : 'Escala planejada para divulgação. Não é registro de ponto. Dúvidas: procure o RH/DP.')
    + (publico === 'dp' ? ' Situação: ' + esc(STATUS_ROTULO[statusEfetivo(a)] || '') + '.' : '') + ' id ' + esc(String(a.digital || '').slice(0, 8)) + '</span><span style="white-space:nowrap">Página ' + i + '/' + n + '</span></div>';
}
function legendaMuralHtml(mh) {
  return '<div class="pg-leg"><b>Legenda:</b> ' + mh.ordem.map(function (k) { return '<span><b>' + mh.letra[k] + '</b> = ' + esc(k) + '</span>'; }).join('')
    + LEGENDA_MURAL.map(function (x) { return '<span><b>' + x[0] + '</b> = ' + x[1] + '</span>'; }).join('') + '</div>';
}
function dimensoes() { var p = PAPEIS[IMP.papel]; return { w: p.w, h: p.h, uw: p.w - 2 * MM_MARGEM, uh: p.h - 2 * MM_MARGEM }; }

/* ----------------------------------------------------- tabelas de mural */
function tabelaMural(a, ls, dIni, dFim, mh, comSetor) {
  var nc = dFim - dIni + 2;
  var h = '<table class="pg-tab"><thead><tr><th class="pg-nome">Nome</th>';
  for (var d = dIni; d <= dFim; d++) {
    var w = diaSemana(a.ano, a.mes, d), fer = a.feriados.indexOf(fmtData(a.ano, a.mes, d)) !== -1;
    h += '<th class="' + (w === 0 ? 'pg-dom' : '') + (fer ? ' pg-fer' : '') + (w === 1 && d > dIni ? ' pg-seg' : '') + '"' + (fer ? ' title="' + esc(descricaoFeriado(fmtData(a.ano, a.mes, d))) + '"' : '') + '>'
      + (fer ? '★' : '') + d + '<br><span class="pg-ds">' + DS_CURTO[w] + '</span></th>';
  }
  h += '</tr></thead><tbody>';
  var setorAtual = null;
  ls.forEach(function (l) {
    if (l.__sep) { h += '<tr class="pg-sep"><td colspan="' + nc + '">Setor: ' + esc(l.__sep) + (l.__cont ? ' (continuação)' : '') + '</td></tr>'; return; }
    h += '<tr><td class="pg-nome">' + nomeMural(l.nome) + '</td>';
    for (var d = dIni; d <= dFim; d++) {
      var c = l.codigos[d - 1], w = diaSemana(a.ano, a.mes, d);
      h += '<td class="' + (ehDescanso(c) ? 'pg-desc' : '') + (w === 0 ? ' pg-dom' : '') + (w === 1 && d > dIni ? ' pg-seg' : '') + '">' + celulaMural(l, d, mh) + '</td>';
    }
    h += '</tr>';
  });
  return h + '</tbody></table>';
}
/** Quebra pessoas em páginas pelo espaço útil e divide o mês em quinzenas no A4 retrato. */
function paginasMural(a, ls, titulo, setor, comSep) {
  var dm = dimensoes(), j = janelaImp(a), blocos = [];
  var cols = j.fim - j.ini + 1, porPag = Math.floor((dm.uw - 38) / 7.2);   // ≥ 7,2 mm por dia com fonte 10pt
  if (cols > porPag) { var meio = j.ini + Math.ceil(cols / 2) - 1; blocos.push([j.ini, meio]); blocos.push([meio + 1, j.fim]); }
  else blocos.push([j.ini, j.fim]);
  var mh = mapaHorarios(ls), linhasLeg = Math.ceil((mh.ordem.length + LEGENDA_MURAL.length) / (IMP.papel === 'a4p' ? 3 : 5));
  var cap = dm.uh - 26 - 10 - linhasLeg * 5 - 10 - MM_LINHA * 1.6;   // cabeçalho, rodapé, legenda e linha de títulos
  var pgs = [];
  blocos.forEach(function (b) {
    // nomes longos quebram em mais de uma linha: a página fecha pela altura somada, nunca cortando pessoas
    var temFT = function (l) { for (var d = b[0]; d <= b[1]; d++) if (ehFeriadoTrab(l.codigos[d - 1])) return true; return false; };
    var altDe = function (l) { return MM_LINHA * Math.max(temFT(l) ? 2 : 1, Math.ceil(String(l.nome).length * 2.05 / 34)); };
    var total = 0; ls.forEach(function (l) { total += altDe(l) + (comSep ? 0 : 0); });
    // páginas equilibradas: descobre quantas páginas são necessárias e reparte a altura por igual
    var nPg = Math.max(1, Math.ceil((total + (comSep ? MM_LINHA * 8 : 0)) / cap)), alvo = Math.min(cap, Math.ceil(total / nPg) + MM_LINHA * 2);
    var pedacos = [[]], usado = 0, setorAnt = null;
    ls.forEach(function (l) {
      var alt = altDe(l), novoSetor = comSep && (l.setor || '(sem setor)') !== setorAnt;
      var precisa = alt + (novoSetor ? MM_LINHA : 0);
      if (usado + precisa > alvo && pedacos[pedacos.length - 1].length) { pedacos.push([]); usado = 0; }
      var pg = pedacos[pedacos.length - 1];
      if (comSep && (novoSetor || !pg.length)) { pg.push({ __sep: l.setor || '(sem setor)', __cont: !novoSetor }); usado += MM_LINHA; }
      pg.push(l); usado += alt; setorAnt = l.setor || '(sem setor)';
    });
    pedacos.forEach(function (pedaco) {
      pgs.push({ titulo: titulo + (blocos.length > 1 ? ' — dias ' + b[0] + ' a ' + b[1] : ''), setor: setor, corpo: tabelaMural(a, pedaco, b[0], b[1], mh) + legendaMuralHtml(mh) });
    });
  });
  return pgs;
}

/* ----------------------------------------------------- modelos */
function pgsMuralEmpresa(a) { return paginasMural(a, ordenarPorSetor(linhasImp(a)), 'Escala do mês', IMP.setor, !IMP.setor); }
function pgsMuralSetor(a) {
  var grupos = {}, ordem = [];
  ordenarPorSetor(linhasImp(a)).forEach(function (l) { var k = l.setor || '(sem setor)'; if (!grupos[k]) { grupos[k] = []; ordem.push(k); } grupos[k].push(l); });
  var out = []; ordem.forEach(function (k) { out = out.concat(paginasMural(a, grupos[k], 'Escala do setor', k)); });
  return out;
}
function pgsSemanal(a) {
  var ls = ordenarPorSetor(linhasImp(a)), sem = semanasDoMes(a), j = janelaImp(a), dm = dimensoes(), out = [];
  var rows = Math.max(4, Math.floor((dm.uh - 26 - 10 - 16) / (MM_LINHA * 1.6)));
  sem.forEach(function (s) {
    if (s.dFim < j.ini || s.dIni > j.fim) return;
    for (var i = 0; i < ls.length || i === 0; i += rows) {
      var h = '<table class="pg-tab pg-sem"><thead><tr><th class="pg-nome">Nome</th>';
      for (var d = s.dIni; d <= s.dFim; d++) { var w = diaSemana(a.ano, a.mes, d); h += '<th class="' + (w === 0 ? 'pg-dom' : '') + '">' + DIAS_SEMANA[w].slice(0, 3) + ' ' + ddmm(dataDoDia(a, d)) + '</th>'; }
      h += '</tr></thead><tbody>';
      ls.slice(i, i + rows).forEach(function (l) {
        h += '<tr><td class="pg-nome">' + nomeMural(l.nome) + (IMP.setor ? '' : '<br><small>' + esc(l.setor || '') + '</small>') + '</td>';
        for (var d = s.dIni; d <= s.dFim; d++) {
          var c = l.codigos[d - 1], x = codMural(c);
          h += '<td class="' + (ehDescanso(c) ? 'pg-desc' : '') + '">' + (x ? esc((ROTULO_COD[c] || [x])[0])
            : (ehFeriadoTrab(c) ? '<b>Feriado trabalhado</b><br>' : '') + esc(l.horario && l.horario.ini ? l.horario.ini + '–' + l.horario.fim : (l.escala === '12x36' ? 'Plantão 12h' : TURNOS[l.turno] || 'Trabalho'))
              + (l.horario && l.horario.almoco ? '<br><small>intervalo ' + esc(l.horario.almoco) + '</small>' : (l.horario && l.horario.ini ? '<br><small>sem intervalo</small>' : ''))) + '</td>';
        }
        h += '</tr>';
      });
      out.push({ titulo: 'Escala semanal — ' + s.ini + ' a ' + s.fim, setor: IMP.setor, corpo: h + '</tbody></table><div class="pg-leg">Em cada dia de trabalho aparecem a entrada, a saída e o intervalo efetivo da pessoa. Dias com nome (DSR, Folga, Feriado) são descanso.</div>' });
      if (!ls.length) break;
    }
  });
  return out;
}
function pgsIndividual(a) {
  return ordenarPorSetor(linhasImp(a)).map(function (l) {
    var RS = resumoLinha(l, a), primeiro = diaSemana(a.ano, a.mes, 1), off = (primeiro + 6) % 7;
    var h = '<div class="pg-ind-topo"><div><b style="font-size:15pt">' + nomeMural(l.nome) + '</b><br>' + esc(l.cargo || '') + (l.setor ? ' · setor ' + esc(l.setor) : '') + '</div>'
      + '<div>Horário: <b>' + esc(horarioChave(l)) + '</b><br>Escala: ' + esc(rotuloEscalaLinha(l)) + '</div></div>'
      + '<table class="pg-cal"><thead><tr>' + ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map(function (x) { return '<th>' + x + '</th>'; }).join('') + '</tr></thead><tbody><tr>';
    for (var k = 0; k < off; k++) h += '<td class="pg-vazio"></td>';
    for (var d = 1; d <= a.dias; d++) {
      var c = l.codigos[d - 1], fer = a.feriados.indexOf(fmtData(a.ano, a.mes, d)) !== -1;
      if ((off + d - 1) % 7 === 0 && d > 1) h += '</tr><tr>';
      h += '<td class="' + (ehDescanso(c) ? 'pg-desc' : '') + '"><span class="pg-num">' + d + '</span>'
        + '<span class="pg-cod">' + esc(ehDescanso(c) || codMural(c) ? (ROTULO_COD[c] || [c])[0] : (ehFeriadoTrab(c) ? 'Trabalho (feriado)' : 'Trabalho')) + '</span>'
        + (fer ? '<span class="pg-fer-n">★ ' + esc(descricaoFeriado(fmtData(a.ano, a.mes, d))) + '</span>' : '') + '</td>';
    }
    var resto = (7 - ((off + a.dias) % 7)) % 7; for (k = 0; k < resto; k++) h += '<td class="pg-vazio"></td>';
    h += '</tr></tbody></table><div class="pg-ind-res">Dias de trabalho: <b>' + RS.trabalho + '</b> · DSR: <b>' + RS.dsr + '</b> · Folgas: <b>' + RS.folga + '</b> · Folgas compensatórias: <b>' + RS.folgaComp
      + '</b> · Domingos de folga: <b>' + RS.domingosFolga + '</b></div>'
      + '<div class="pg-leg">DSR = descanso semanal remunerado. Folga = descanso da escala. A semana vai de segunda a domingo. Esta é a escala planejada; alterações são comunicadas pelo RH/DP.</div>';
    return { titulo: 'Escala individual', setor: l.setor, corpo: h };
  });
}
function pgsDiaria(a) {
  var j = janelaImp(a), out = [];
  for (var d = j.ini; d <= j.fim; d++) {
    var dataIso = fmtData(a.ano, a.mes, d), grupos = {}, ordem = [];
    linhasImp(a).forEach(function (l) { var k = l.setor || '(sem setor)'; if (!grupos[k]) { grupos[k] = []; ordem.push(k); } grupos[k].push(l); });
    var h = '<h3 class="pg-dia">' + DIAS_SEMANA[diaSemana(a.ano, a.mes, d)] + ', ' + ddmm(dataDoDia(a, d)) + '/' + a.ano + (a.feriados.indexOf(dataIso) !== -1 ? ' — ' + esc(descricaoFeriado(dataIso)) : '') + '</h3>';
    ordem.sort().forEach(function (k) {
      var tr = [], ds = [];
      grupos[k].forEach(function (l) { var c = l.codigos[d - 1]; if (c === COD.FORA) return; if (ehDescanso(c)) ds.push(nomeMural(l.nome)); else tr.push(nomeMural(l.nome) + ' — ' + esc(l.horario && l.horario.ini ? l.horario.ini + '–' + l.horario.fim : TURNOS[l.turno] || '')); });
      var cs = configDoSetor(k), min = cs ? +cs.min || 0 : 0;
      h += '<div class="pg-bloco"><b>' + esc(k) + '</b> · ' + tr.length + ' trabalhando' + (min ? ' (mínimo ' + min + ')' : '')
        + '<div class="pg-2col"><div><u>Trabalham</u><br>' + (tr.join('<br>') || '—') + '</div><div><u>Descansam</u><br>' + (ds.join('<br>') || '—') + '</div></div></div>';
    });
    out.push({ titulo: 'Lista diária', setor: IMP.setor, corpo: h });
  }
  return out;
}
function pgsDP(a) {
  var ls = ordenarPorSetor(linhasImp(a)), g = contarGraus(a), sit = a.coletivo || {};
  var capa = '<div class="pg-bloco"><b>Situação:</b> ' + esc(STATUS_ROTULO[statusEfetivo(a)] || '') + ' · ' + g.vi + ' violação(ões), ' + g.pend + ' pendência(s), ' + g.op + ' conflito(s), ' + g.al + ' alerta(s)'
    + '<br><b>Regime:</b> ' + esc(a.regime || '') + '<br><b>Instrumento coletivo:</b> ' + esc(sit.texto || 'não informado') + (sit.instrumento ? ' (' + esc(sit.instrumento) + ')' : '')
    + '<br><b>Base normativa:</b> ' + esc(NORMAS_VERSAO) + '<br><b>Revisão:</b> ' + (a.rev || '—') + ' · ' + esc(ROTULO_REV[a.revStatus] || 'Rascunho')
    + (a.simulacao ? '<br><b>MODO SIMULAÇÃO</b> — sem uso real.' : '') + '</div>';
  var gerais = (a.gerais || []).map(function (p) { return '<li>[' + esc(p.regra) + '] ' + esc(p.txt) + '</li>'; }).join('');
  if (gerais) capa += '<div class="pg-bloco"><b>Pendências gerais</b><ul>' + gerais + '</ul></div>';
  var logs = (a.log || []).filter(function (x) { return x.dia; });
  if (logs.length) capa += '<div class="pg-bloco"><b>Ajustes manuais</b><ul>' + logs.map(function (x) { return '<li>' + esc(x.nome) + ', dia ' + x.dia + ': ' + esc(x.de) + ' → ' + esc(x.para) + ' — ' + esc(x.motivo) + '</li>'; }).join('') + '</ul></div>';
  var itens = [];
  ls.forEach(function (l) {
    var RS = resumoLinha(l, a);
    itens.push('<div class="pg-bloco"><b>' + nomeMural(l.nome) + '</b>' + (l.matricula ? ' · mat. ' + esc(String(l.matricula)) : '') + ' · ' + esc(l.cargo || '') + ' · ' + esc(l.setor || '') + ' · ' + esc(rotuloEscalaLinha(l)) + ' · sexo ' + esc(l.sexo || '')
      + '<br>Horário: ' + esc(horarioChave(l)) + ' · trabalho ' + RS.trabalho + ' dia(s), ' + n2(RS.horasNormais) + ' h normais' + (RS.horasDobro ? ', ' + n2(RS.horasDobro) + ' h em dobro' : '') + ' · DSR ' + RS.dsr + ' · folgas ' + RS.folga + ' · compensatórias ' + RS.folgaComp + ' · domingos de folga ' + RS.domingosFolga
      + (l.problemas.length ? '<ul>' + l.problemas.map(function (p) { return '<li>' + esc(rotuloGrau(p.grau)) + ' [' + esc(p.regra || '') + '] ' + esc(p.txt) + (p.lei ? ' <i>(' + esc(p.lei) + ')</i>' : '') + '</li>'; }).join('') + '</ul>' : '<br>Sem achados.') + '</div>');
  });
  // paginação pelo tamanho estimado de cada bloco
  var dm = dimensoes(), cap = dm.uh - 36, out = [], atual = capa, usado = estimarMM(capa, dm.uw);
  itens.forEach(function (b) {
    var mm = estimarMM(b, dm.uw);
    if (usado + mm > cap && atual) { out.push(atual); atual = ''; usado = 0; }
    atual += b; usado += mm;
  });
  if (atual) out.push(atual);
  return out.map(function (c) { return { titulo: 'Relatório restrito do DP', setor: IMP.setor, corpo: c }; });
}
/** Altura aproximada (mm) de um bloco de texto em 10pt na largura útil. */
function estimarMM(html, larg) {
  var txt = html.replace(/<br>|<li>|<\/div>/g, '\n').replace(/<[^>]+>/g, '');
  var porLinha = Math.floor(larg / 1.9), linhas = 0;
  txt.split('\n').forEach(function (p) { linhas += Math.max(1, Math.ceil(p.length / porLinha)); });
  return linhas * 4.6 + 6;
}

/* ----------------------------------------------------- montagem e impressão */
function montarPaginas() {
  var a = ST.atual; if (!a) return [];
  var m = MODELOS_IMP.filter(function (x) { return x.k === IMP.modelo; })[0];
  var f = { mural_empresa: pgsMuralEmpresa, mural_setor: pgsMuralSetor, semanal: pgsSemanal, individual: pgsIndividual, diaria: pgsDiaria, dp: pgsDP }[IMP.modelo];
  var pgs = f(a), n = pgs.length, dm = dimensoes(), marca = marcaPrincipal(a);
  var html = pgs.map(function (p, i) {
    return '<section class="pg' + (IMP.pb ? ' pb' : '') + '" style="width:' + dm.w + 'mm;height:' + dm.h + 'mm;padding:' + MM_MARGEM + 'mm" aria-label="Página ' + (i + 1) + ' de ' + n + '">'
      + (marca ? '<div class="pg-marca-agua">' + esc(marca) + '</div>' : '')
      + cabImp(a, p.titulo, p.setor, m.publico) + '<div class="pg-corpo">' + p.corpo + '</div>' + rodImp(a, i + 1, n, m.publico) + '</section>';
  }).join('');
  return { html: html, n: n, dm: dm };
}
function imprimirModelo(acao) {
  if (!ST.atual) { aviso('Gere ou abra uma escala antes.', 'err'); return; }
  var r = montarPaginas();
  if (acao === 'previa') {
    el('#previaImp').innerHTML = '<p class="mini-txt">' + r.n + ' página(s) · ' + PAPEIS[IMP.papel].t + '</p><div class="previa-folhas">' + r.html + '</div>';
    return;
  }
  var st = el('#estiloPagina');
  if (!st) { st = document.createElement('style'); st.id = 'estiloPagina'; document.head.appendChild(st); }
  st.textContent = '@page{size:' + r.dm.w + 'mm ' + r.dm.h + 'mm;margin:0}';
  el('#areaImpressao').innerHTML = r.html;
  document.body.classList.add('imprimindo');
  window.print();
}
function limparImpressao() {
  if (!document.body.classList.contains('imprimindo')) return;
  document.body.classList.remove('imprimindo'); el('#areaImpressao').innerHTML = '';
  var st = el('#estiloPagina'); if (st) st.textContent = '';
}
