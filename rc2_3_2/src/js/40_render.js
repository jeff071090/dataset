/* ========================================================================
   RENDERIZAÇÃO
   ======================================================================== */

function classeCod(c) {
  if (c === COD.FORA) return 'c-fora';
  if (c === COD.AUSENTE) return 'c-fora cel-AUS';
  if (c === COD.DSR) return 'c-dsr';
  if (c === COD.FOLGA_ESCALA) return 'c-f';
  if (c === COD.FER) return 'c-fer';
  if (c === COD.FER_COMP) return 'c-fercomp';
  if (c === COD.FER_DOBRO) return 'c-ferdobro';
  if (c === COD.FER_59A) return 'c-fer59';
  if (c === COD.FOLGA_COMP) return 'c-folgacomp';
  return 'c-trab';
}
/** Dias marcados pelos avisos da auditoria: {dia: {grau, txt[]}} (violação vence atenção). */
function diasComProblema(l) {
  var m = {};
  (l.problemas || []).forEach(function (p) {
    (p.dias || []).forEach(function (d) {
      if (!m[d]) m[d] = { grau: p.grau, txt: [] };
      var ord = { vi: 4, pend: 3, op: 2, al: 1 };
      if ((ord[p.grau] || 0) > (ord[m[d].grau] || 0)) m[d].grau = p.grau;
      m[d].txt.push(rotuloGrau(p.grau).toUpperCase() + ' [' + (p.regra || '') + ']: ' + p.txt);
    });
  });
  return m;
}
function htmlDiasDoAviso(p, a) {
  if (!p.dias || !p.dias.length) return '';
  return '<div class="dias-aviso">Dias considerados: ' + p.dias.slice().sort(function (x, y) { return x - y; }).map(function (d) {
    return '<span class="dchip ' + p.grau + '">' + diaCurto(a.ano, a.mes, d) + '</span>';
  }).join('') + '</div>';
}

function rotuloEscalaLinha(l) {
  var r = ROTULO_ESCALA[l.escala] || l.escala;
  if (l.escala === '5x2r' && l.folgasFixas && l.folgasFixas.length) {
    r = '5x2 · folga fixa ' + l.folgasFixas.map(function (w) { return DS_CURTO[w]; }).join('/');
  }
  if (l.conversaoDia > 1) r = '6x1 → ' + r + ' (dia ' + l.conversaoDia + ')';
  else if (l.conversaoDia === 1) r += ' (era 6x1)';
  return r;
}
function rotuloFolgaLinha(l) {
  if (l.escala === '5x2r') return 'rodízio';
  if (l.escala !== '6x1') return '—';
  return l.tipoFolga === 'variavel' ? 'variável' : DIAS_SEMANA[l.folgaDiaSemana];
}
function n2(v) { return (Math.round(v * 100) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function desenharGrade() {
  var a = ST.atual;
  if (!a) return;
  el('#tituloEscala').textContent = 'Escala de ' + MESES[a.mes - 1] + '/' + a.ano;
  el('#statusEscala').innerHTML = htmlStatusFaixa(a);
  var esx = el('#xlsxEscopo');
  if (esx) { var sv = esx.value, ss = {}; a.linhas.forEach(function (l) { ss[l.setor || '(sem setor)'] = 1; });
    esx.innerHTML = '<option value="">empresa inteira</option>' + Object.keys(ss).sort().map(function (k) { return '<option' + (k === sv ? ' selected' : '') + '>' + esc(k) + '</option>'; }).join(''); }
  el('#regimeEscala').textContent = 'Regime: ' + (a.regime || '');

  preencherFiltros(a);
  var dp = FILTRO.visao === 'dp', jan = diasDoFiltro(a);
  var vis = a.linhas.map(function (l, i) { return linhaPassaFiltro(l) ? i : -1; }).filter(function (i) { return i >= 0; });
  if (el('#fResumo')) el('#fResumo').textContent = 'Mostrando ' + vis.length + ' de ' + a.linhas.length + ' pessoa(s)' + (FILTRO.periodo !== 'mes' ? ', dias ' + jan.ini + ' a ' + jan.fim : '') + '.';
  var h = htmlGlossario(true) + '<div class="rolagem"><table><caption class="sr-only">Escala de ' + MESES[a.mes - 1] + '/' + a.ano + '. Use Tab para chegar aos dias e Enter para ver o motivo.</caption><thead><tr>';
  h += '<th class="fx" scope="col">Funcionário</th><th scope="col">Escala</th>' + (dp ? '<th scope="col">Sexo</th>' : '') + '<th scope="col">Folga semanal</th>';
  for (var d = jan.ini; d <= jan.fim; d++) {
    var w = diaSemana(a.ano, a.mes, d);
    var ehFer = a.feriados.indexOf(fmtData(a.ano, a.mes, d)) !== -1;
    var cls = (w === 0 ? 'dom' : '') + (ehFer ? ' fer' : '');
    var tit = DS_CURTO[w] + (ehFer ? ' — ' + descricaoFeriado(fmtData(a.ano, a.mes, d)) : '');
    if (w === 1 && d > 1) cls += ' seg-ini';
    h += '<th scope="col" class="' + cls + '" title="' + esc(tit) + (w === 1 ? ' — começa uma nova semana (seg a dom)' : '') + ' — clique para ver o dia por setor"><button type="button" class="lnk-dia" data-dia-setor="' + d + '" aria-label="' + esc(DIAS_SEMANA[w] + ' ' + d + ': ver quem trabalha por setor') + '">' + d + '<br><span style="font-weight:400;font-size:10px;opacity:.8">' + DS_CURTO[w] + '</span></button></th>';
  }
  h += '<th>Horas<br>normais</th>' + (dp ? '<th>Horas<br>dobro</th>' : '') + '<th>DSR</th><th>Folgas</th>'
     + (dp ? '<th>Máx.<br>dias</th>' : '') + '<th>Dom. de<br>folga</th><th>' + (dp ? 'Status CLT / Compliance' : 'Situação') + '</th></tr></thead><tbody>';

  if (!vis.length) h += '<tr><td colspan="40" class="vazio">Nenhuma pessoa com esses filtros.</td></tr>';
  vis.forEach(function (idx) { var l = a.linhas[idx];
    h += '<tr><td class="fx"><button type="button" class="lnk-func" data-func="' + idx + '" title="Ver calendário e motivo das folgas">'
       + esc(l.nome) + '<span class="dica naoimprime">ver calendário &rsaquo;</span></button><span style="font-size:10.5px;color:var(--tinta-fraca)">'
       + esc(l.cargo || '') + (l.setor ? ' &middot; setor ' + esc(l.setor) : '') + '</span></td>';
    h += '<td>' + esc(rotuloEscalaLinha(l)) + '</td>';
    if (dp) h += '<td title="' + SEXOS[l.sexo] + '">' + l.sexo + '</td>';
    h += '<td>' + rotuloFolgaLinha(l) + '</td>';
    var dcp = diasComProblema(l);
    for (var d2 = jan.ini - 1; d2 < jan.fim; d2++) {
      var w2 = diaSemana(a.ano, a.mes, d2 + 1);
      var pbD = dcp[d2 + 1];
      h += '<td tabindex="0" aria-label="' + esc(l.nome + ', dia ' + (d2 + 1) + ': ' + ((ROTULO_COD[l.codigos[d2]] || [l.codigos[d2]])[0])) + '" data-lin="' + idx + '" data-dia="' + (d2 + 1) + '" class="' + (w2 === 0 ? 'dom' : '') + (w2 === 1 && d2 > 0 ? ' seg-ini' : '') + '" title="' + esc((pbD ? pbD.txt.join('\n') + '\n\n' : '') + motivoDoDia(l, d2, a)) + '"><span class="cod ' + classeCod(l.codigos[d2]) + (pbD ? ' prob-' + pbD.grau : '') + '">'
         + (l.codigos[d2] === COD.FORA ? '—' : l.codigos[d2]) + '</span></td>';
    }
    var RSg = resumoLinha(l, a);
    h += '<td class="tot">' + n2(RSg.horasNormais) + '</td>';
    if (dp) h += '<td class="tot">' + (RSg.horasDobro ? n2(RSg.horasDobro) : '—') + '</td>';
    // Na 12x36 o descanso semanal está embutido nas 36h (art. 59-A, p. único,
    // da CLT) e as folgas são marcadas como F — mostrar "DSR 0" aqui daria a
    // impressão falsa de que a pessoa ficou sem repouso semanal.
    h += '<td class="tot"' + (l.escala === '12x36'
        ? ' title="Na 12x36 o repouso semanal está embutido nas 36h de descanso — ver coluna Folgas">&mdash;'
        : '>' + RSg.dsr) + '</td>';
    h += '<td class="tot">' + RSg.descansos + '</td>';
    if (dp) h += '<td class="tot">' + l.maxDias + '</td>';
    h += '<td class="tot" title="maior sequência de domingos trabalhados: ' + RSg.maxDomSeq + '">' + RSg.domingosFolga + '</td>';

    var grau = 'ok', txt = 'OK — nenhuma violação detectada';
    if (l.problemas.length) {
      grau = { violacao: 'vi', pendente: 'pend', conflito: 'op' }[l.status] || 'al';
      txt = dp ? l.problemas.map(function (p) { return rotuloGrau(p.grau).toUpperCase() + ' [' + (p.regra || '') + ']: ' + p.txt; }).join(' ')
               : l.problemas.length + ' item(ns) para o DP revisar — veja Pendências';
    }
    h += '<td class="status st-' + grau + '">' + esc(txt) + '</td></tr>';
  });
  h += '</tbody></table></div>';
  el('#grade').innerHTML = h;

  var leg = [
    ['c-trab', 'M / T / N', 'turno trabalhado'],
    ['c-trab', 'P12', 'plantão de 12h'],
    ['c-f', 'F', 'folga da escala (não é DSR)'],
    ['c-dsr', 'DSR', 'descanso semanal remunerado (2 por semana na EC 141)'],
    ['c-fer', 'FER', 'feriado não trabalhado'],
    ['c-fercomp', 'FER_COMP', 'feriado trabalhado e compensado (pago simples)'],
    ['c-ferdobro', 'FER_DOBRO', 'feriado trabalhado sem compensação — pagar em dobro'],
    ['c-fer59', 'FER_59A', 'feriado em 12x36 já coberto pelo salário mensal (art. 59-A)'],
    ['c-folgacomp', 'FOLGA_COMP', 'folga compensatória de feriado'],
    ['c-fora', '—', 'fora do contrato (antes da admissão ou depois do desligamento)']
  ];
  el('#legenda').innerHTML = leg.map(function (x) {
    return '<span><b class="' + x[0] + '">' + x[1] + '</b>' + x[2] + '</span>';
  }).join('');
  el('#legenda').hidden = false;
  el('#notaEscala').hidden = false;
  desenharExplicacao(a);
  var hc = htmlCobertura(a);
  el('#coberturaEscala').innerHTML = hc ? '<div class="cartao" style="margin:16px 0 0;box-shadow:none;border:1px solid var(--linha)">'
    + '<h2 style="margin-top:0">Cobertura dos setores — precisa contratar?</h2>' + hc + '</div>' : '';
  // o cartão só aparece se houver o que mostrar
  el('#coberturaEscala').hidden = !hc;
  desenharBarraRev();
  desenharListaMobile();
}

/* ----------------------------------------- explicação das folgas e do DSR */

function dataDoDia(a, d) { return new Date(a.ano, a.mes - 1, d); }
function ddmm(dt) { return (dt.getDate() < 10 ? '0' : '') + dt.getDate() + '/' + (dt.getMonth() < 9 ? '0' : '') + (dt.getMonth() + 1); }
/** Segunda-feira e domingo da semana (seg–dom) que contém o dia d. */
function semanaDoDia(a, d) {
  var w = diaSemana(a.ano, a.mes, d), desdeSeg = (w + 6) % 7;
  return { seg: new Date(a.ano, a.mes - 1, d - desdeSeg), dom: new Date(a.ano, a.mes - 1, d - desdeSeg + 6), iniDia: d - desdeSeg };
}
/** Repousos exigidos na semana: 2 na vigência da EC 141 (pela segunda-feira), 1 antes. */
function repousosExigidos(l, iniDia) {
  var i = Math.max(0, iniDia - 1), dom = Math.min(l.fases.length, iniDia + 6) - 1;
  if (l.escalaDia[i] === '12x36') return null;
  return l.fases[dom] >= 1 ? (regimeCompAtivo() ? 1 : 2) : 1;
}

/** Por que este dia tem este código — texto para o usuário (tooltip e explicação). */
function motivoDoDia(l, i, a) {
  var d = i + 1, c = l.codigos[i], esc2 = l.escalaDia ? l.escalaDia[i] : l.escala;
  var fase = l.fases ? l.fases[i] : 0, w = diaSemana(a.ano, a.mes, d);
  var dataTxt = DIAS_SEMANA[w] + ', ' + ddmm(dataDoDia(a, d)) + ': ';
  var fer = descricaoFeriado(fmtData(a.ano, a.mes, d));
  var comp = (l.compensados || []).filter(function (x) { return x.folga === d || x.feriado === d; })[0];
  var mov = (l.folgasMovidas || []).filter(function (m) { return m.para === d; })[0];
  if (c === COD.FORA) return dataTxt + 'fora do contrato — ' + (l.contrato && d < l.contrato.ini ? 'admissão em ' + diaCurto(a.ano, a.mes, l.contrato.ini) : 'desligamento em ' + diaCurto(a.ano, a.mes, l.contrato ? l.contrato.fim : d)) + '. Não conta como trabalho nem folga.';
  if (c === COD.FOLGA_COMP) return dataTxt + 'folga compensatória do feriado do dia ' + (comp ? comp.feriado : '?') + ', que foi trabalhado e por isso é pago simples.' + (mov ? ' Deslocada do dia ' + mov.de + ' para não coincidir com colega do setor.' : '');
  if (c === COD.FER) return dataTxt + 'feriado (' + fer + ') não trabalhado — dia remunerado.';
  if (c === COD.FER_COMP) return dataTxt + 'feriado (' + fer + ') trabalhado; a folga compensatória é no dia ' + (comp ? comp.folga : '?') + ', então o dia é pago simples.';
  if (c === COD.FER_DOBRO) return dataTxt + 'feriado (' + fer + ') trabalhado ' + (CONFIG.politicaFeriado === 'dobro'
    ? 'e pago em dobro, porque a empresa escolheu, na aba Parâmetros, pagar sempre em dobro em vez de dar folga compensatória'
    : 'sem dia livre para compensar no mês — pagar em dobro') + ' (art. 9º da Lei 605/1949).';
  if (c === COD.FER_59A) return dataTxt + 'feriado (' + fer + ') em plantão 12x36 — já coberto pelo salário mensal (art. 59-A, p. único, da CLT).';
  if (!ehDescanso(c)) {
    var tn = l.horario;
    return dataTxt + 'dia trabalhado — ' + fmtHoras(jornadaDoDia(esc2, CONFIG, fase, l.carga)) + (l.carga ? ' (meio período, ' : ' (') + (ROTULO_ESCALA[esc2] || esc2) + ')'
      + (tn && esc2 !== '12x36' ? ', das ' + tn.ini + ' às ' + tn.fim + (tn.almoco ? (tn.intervalo >= 30 ? ', almoço ' : ', pausa ') + tn.almoco : '') : '') + '.';
  }
  var por = '';
  if (esc2 === '12x36') por = 'descanso de 36h depois do plantão de 12h.';
  else if (esc2 === '5x2') {
    if (w === 0) por = 'domingo — repouso semanal remunerado da semana.';
    else if (w === 6) por = c === COD.DSR ? 'sábado — 2º dia de repouso semanal remunerado (art. 7º, XV, na redação da EC 141/2026).'
                                      : 'sábado — folga de compensação: as 44h da semana já foram cumpridas de segunda a sexta, por isso não é DSR.';
    else por = 'folga.';
  } else if (w === 0) {
    por = 'domingo de folga do rodízio — ' + textoRegraDominical(l) + '.';
  } else if (esc2 === '5x2r' && l.folgasFixas && l.folgasFixas.indexOf(w) !== -1) {
    por = 'folga fixa do setor — o setor ' + l.setor + ' não funciona às ' + DIAS_SEMANA[w] + 's.';
  } else if (esc2 === '5x2r' && l.folgaRot === w) {
    por = 'folga desta pessoa no rodízio (' + DIAS_SEMANA[w] + '), além da folga fixa do setor; colegas folgam em outros dias.';
  } else if (esc2 === '5x2r' && l.parFolga && l.parFolga.indexOf(w) !== -1) {
    por = 'dia de folga desta pessoa no rodízio (' + DIAS_SEMANA[l.parFolga[0]] + ' e ' + DIAS_SEMANA[l.parFolga[1]]
        + '); colegas folgam em outros dias para a operação não parar.';
  } else if (esc2 === '6x1') {
    por = 'folga semanal da 6x1 (' + (l.tipoFolga === 'variavel' ? 'variável' : 'dia fixo') + ') — 1 dia de repouso a cada 6 trabalhados (art. 67 da CLT).';
  } else {
    por = 'folga para a semana não passar de 5 dias trabalhados (semana em que a escala mudou ou ajuste de cobertura).';
  }
  if (mov) por += ' Deslocada do dia ' + mov.de + ' para não coincidir com colega do setor ' + l.setor + '.';
  var sem = semanaDoDia(a, d);
  var tipo = c === COD.DSR ? ' Conta como DSR (remunerado) da semana ' + ddmm(sem.seg) + ' a ' + ddmm(sem.dom) + '.'
                           : ' Folga da escala — não é DSR.';
  return dataTxt + por + (esc2 === '12x36' ? '' : tipo);
}

function desenharExplicacao(a) {
  var temAntes = false, temDepois = false;
  a.linhas.forEach(function (l) { (l.fases || []).forEach(function (f) { if (f >= 1) temDepois = true; else temAntes = true; }); });
  var dP = datasPEC(CONFIG);
  var h = '<div class="cartao" style="margin:16px 0 0;box-shadow:none;border:1px solid var(--linha)">'
    + '<h2 style="margin-top:0">Entenda as folgas e o DSR desta escala</h2>'
    + '<p class="sub"><b>Clique no nome de um funcionário</b> na grade para abrir a ficha dele com o calendário do mês e o motivo de cada folga. Passe o mouse sobre qualquer dia da grade para ver o motivo daquele código. Dia contornado em vermelho ou laranja é dia apontado pela auditoria.</p>'
    + '<div style="font-size:13px;line-height:1.6;max-width:1000px">';
  h += '<p><b>A semana vai de segunda a domingo.</b> É assim que o app conta os repousos: cada semana precisa ter os seus. '
     + 'O DSR (descanso semanal remunerado) é um direito por semana — a lei fixa o mínimo de cada semana, não proíbe que dois repousos fiquem lado a lado.</p>';
  if (temAntes) {
    h += '<p><b>Antes da EC 141/2026</b>' + (dP ? ' (até ' + ddmm(new Date(dP.fase1.getTime() - 864e5)) + '/' + dP.fase1.getFullYear() + ')' : '')
       + ': a lei garante <b>1 DSR por semana</b> (art. 7º, XV, da CF, art. 67 da CLT e Lei 605/1949), de preferência no domingo. '
       + 'Na 5x2, o segundo dia livre — normalmente o sábado — é <b>folga de compensação</b> (código F): as 44h da semana já cabem de segunda a sexta, então esse dia não é DSR.</p>';
  }
  if (temDepois) {
    h += '<p><b>Na vigência da EC 141/2026</b>' + (dP ? ' (a partir de ' + fmtBR(dP.fase1) + ')' : '')
       + ': o art. 7º, XV, passa a garantir <b>2 dias de repouso semanal remunerado</b>, um deles preferencialmente no domingo. '
       + '<b>Os dois são DSR</b> — por isso aparecem com o mesmo código. Eles <b>não precisam ser seguidos</b>. '
       + 'A jornada cai para até 42h semanais (40h a partir de ' + (dP ? fmtBR(dP.fase2) : '—') + '): 5 dias de 8h = 40h, dentro dos dois limites. '
       + (temAntes && dP ? 'Na semana em que a emenda começa a valer (' + ddmm(semanaDoDia({ ano: dP.fase1.getFullYear(), mes: dP.fase1.getMonth() + 1 }, dP.fase1.getDate()).seg)
          + ' a ' + ddmm(semanaDoDia({ ano: dP.fase1.getFullYear(), mes: dP.fase1.getMonth() + 1 }, dP.fase1.getDate()).dom)
          + ') o app já exige os 2 dias de repouso remunerado, porque a semana termina na vigência — é a leitura mais segura. ' : '')
       + (regimeCompAtivo() ? 'Como você marcou <b>regime compensatório por CCT/ACT</b> (§ 2º), basta 1 repouso em cada semana, desde que a média do mês seja de 2 por semana.' : '')
       + '</p>';
  }
  h += '<p><b>Por que aparecem dois DSR seguidos (ou até três dias de folga em sequência)?</b> Acontece quando o domingo de folga '
     + 'fecha uma semana e o dia de folga do rodízio da pessoa é a segunda-feira (e a terça) da semana seguinte. '
     + 'O domingo é repouso da semana que termina; a segunda é repouso da semana que começa. '
     + 'Cada semana continua com o número certo de repousos — a pessoa só ganha um descanso mais longo. Não é erro nem irregularidade. '
     + 'Pelo mesmo motivo, depois desse bloco de folgas vêm 5 dias de trabalho, nunca mais que 6 seguidos (art. 67 da CLT).</p>';
  h += '<p><b>Por que cada pessoa folga em dias diferentes?</b> Na 5x2 com rodízio e na 6x1 a operação abre todos os dias. '
     + 'Cada funcionário recebe um par fixo de dias de folga (por exemplo segunda e terça), diferente dos colegas — principalmente dos colegas do mesmo <b>setor</b>, que não podem folgar juntos. '
     + 'O domingo de folga também gira: no mínimo 2 por mês para mulheres (art. 386 da CLT) e o mínimo dos homens definido em Parâmetros. '
     + 'Na semana em que a pessoa folga no domingo, o domingo ocupa o lugar de um dos dias do par.</p>';
  h += '<p><b>Feriados.</b> Feriado trabalhado vira <b>FER_COMP</b> e ganha uma <b>FOLGA_COMP</b> em outro dia do mês (pago simples). '
     + 'Se não houver dia livre para compensar, vira <b>FER_DOBRO</b> (pagar em dobro). A folga compensatória não conta como DSR: ela paga o feriado, não o descanso da semana.</p>';
  h += '</div></div>';
  var hExplica = h;

  // Leitura semana a semana, por funcionário — vem antes da explicação geral
  h = '<div class="cartao" style="margin:16px 0 0;box-shadow:none;border:1px solid var(--linha)">'
    + '<h2 style="margin-top:0">Leitura semana a semana</h2>'
    + '<p class="sub">Para cada funcionário: dias trabalhados, horas e folgas de cada semana (segunda a domingo) e se o repouso da semana está certo. Clique no nome para abrir.</p>';
  a.linhas.forEach(function (l) {
    var semanas = [], vistos = {};
    for (var d = 1; d <= a.dias; d++) {
      var sm = semanaDoDia(a, d);
      if (vistos[sm.iniDia]) continue;
      vistos[sm.iniDia] = true;
      semanas.push(sm);
    }
    var falhas = 0;
    var linhasTab = semanas.map(function (sm) {
      var ini = Math.max(1, sm.iniDia), fim = Math.min(a.dias, sm.iniDia + 6);
      var trab = 0, horas = 0, rep = [], dsr = 0;
      for (var x = ini; x <= fim; x++) {
        var c = l.codigos[x - 1];
        if (!ehDescanso(c)) { trab++; horas += jornadaDoDia(l.escalaDia[x - 1], CONFIG, l.fases[x - 1], l.carga); }
        else {
          if (c === COD.DSR) dsr++;
          rep.push('<b>' + DS_CURTO[diaSemana(a.ano, a.mes, x)] + ' ' + x + '</b> ' + c);
        }
      }
      var parcial = (sm.iniDia < 1 || sm.iniDia + 6 > a.dias);
      var exig = repousosExigidos(l, ini);
      var sit;
      if (exig === null) sit = '12x36 — descanso de 36h a cada plantão';
      else if (parcial) sit = 'semana dividida com o mês ' + (sm.iniDia < 1 ? 'anterior' : 'seguinte') + ' — confira com ele';
      else if (dsr >= exig) sit = '<span style="color:var(--ok-tx)">OK — ' + dsr + ' DSR (mínimo ' + exig + ')</span>';
      else { sit = '<span style="color:var(--erro-tx)">' + dsr + ' DSR — mínimo ' + exig + '</span>'; falhas++; }
      return '<tr><td>' + ddmm(sm.seg) + ' a ' + ddmm(sm.dom) + '</td><td class="tot">' + trab + '</td><td class="tot">' + n2(horas)
        + '</td><td style="text-align:left">' + (rep.join(' · ') || '—') + '</td><td style="text-align:left">' + sit + '</td></tr>';
    }).join('');
    h += '<details style="margin:0 0 8px;border:1px solid var(--linha);border-radius:8px;padding:8px 12px">'
       + '<summary style="cursor:pointer"><b>' + esc(l.nome) + '</b> <span style="color:var(--tinta-fraca);font-size:12px">— '
       + esc(rotuloEscalaLinha(l)) + (l.setor ? ' · setor ' + esc(l.setor) : '')
       + (l.escala === '5x2r' && l.parFolga ? ' · folgas do rodízio: ' + DIAS_SEMANA[l.parFolga[0]] + ' e ' + DIAS_SEMANA[l.parFolga[1]] : '')
       + (l.escala === '5x2r' && l.folgasFixas && l.folgasFixas.length ? ' · folga fixa: ' + listaDias(l.folgasFixas) + (l.folgaRot != null ? ' · folga que gira: ' + DIAS_SEMANA[l.folgaRot] : '') : '')
       + (falhas ? ' · <b style="color:var(--erro-tx)">' + falhas + ' semana(s) abaixo do mínimo</b>' : '') + '</span></summary>'
       + '<div class="rolagem" style="max-height:none;margin-top:8px"><table><thead><tr><th>Semana (seg–dom)</th><th>Dias trab.</th><th>Horas</th>'
       + '<th>Dias de folga no mês</th><th>Repouso da semana</th></tr></thead><tbody>' + linhasTab + '</tbody></table></div></details>';
  });
  h += '</div>';
  el('#explicaEscala').innerHTML = h + hExplica;
  el('#explicaEscala').hidden = false;
}

/* ----------------------------------------- ficha do funcionário (calendário) */

var ROTULO_COD = {
  DSR: ['DSR', 'descanso semanal remunerado'],
  F: ['Folga', 'folga da escala (não é DSR)'],
  FER: ['Feriado', 'não trabalhado'],
  FER_COMP: ['Feriado trabalhado', 'compensado — pago simples'],
  FER_DOBRO: ['Feriado trabalhado', 'pagar em dobro'],
  FER_59A: ['Plantão no feriado', 'coberto pelo salário (12x36)'],
  FOLGA_COMP: ['Folga compensatória', 'do feriado trabalhado'],
  P12: ['Plantão 12h', ''],
  FORA: ['Fora do contrato', 'antes da admissão ou após o desligamento'],
  AUS: ['Ausência', 'férias, afastamento ou licença informados']
};
var CURTO_COD = { AUS: 'Aus', FORA: '—', DSR: 'DSR', F: 'F', FER: 'Fer', FER_COMP: 'Fer.T', FER_DOBRO: '2x', FER_59A: '12h', FOLGA_COMP: 'F.C', P12: '12h' };
var fichaAtual = -1, diaSelFicha = 0;
function minutosDe(hhmm) { var p = String(hhmm || '0:0').split(':'); return (+p[0] || 0) * 60 + (+p[1] || 0); }
/** Horas de trabalho do turno: fim − início − intervalo (vira a meia-noite se o fim for menor). */
function horasLiquidasTurno(t) {
  var ini = minutosDe(t.ini), fim = minutosDe(t.fim);
  if (fim <= ini) fim += 1440;
  return Math.max(0, fim - ini - (+t.intervalo || 0)) / 60;
}
function hhmm(min) { min = ((min % 1440) + 1440) % 1440; var h = Math.floor(min / 60), m = min % 60; return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m; }

/** Horário do funcionário: o dele, se preenchido; senão o do turno. */
function horarioBase(f) {
  var t = CONFIG.turnos[f.turno || 'M'] || CONFIG.turnos.M, carga = cargaDe(f);
  var temIntv = (f.intervalo !== '' && f.intervalo != null && !isNaN(+f.intervalo));
  // Meio período: sem almoço. Até 4h não há intervalo; acima de 4h (até 6h),
  // pausa de 15 min (art. 71, § 1º, da CLT). A saída sai da entrada + carga.
  var intv = temIntv ? +f.intervalo : carga ? (carga > 4 ? 15 : 0) : (+t.intervalo || 0);
  var ini = f.hIni || t.ini, fim = f.hFim;
  if (!fim) fim = carga ? hhmm(minutosDe(ini) + carga * 60 + intv) : t.fim;
  return { ini: ini, fim: fim, intervalo: intv, proprio: !!(f.hIni || f.hFim), parcial: !!carga, carga: carga };
}

/**
 * Horário de cada pessoa da equipe, com o início do almoço. Sem almoço
 * informado, ele começa 4h depois da entrada (ou no meio do expediente, se
 * for curto). Em setor que NÃO FECHA NO ALMOÇO, quem não informou o almoço
 * recebe horários em sequência (11h, 12h, 13h…), para o setor não ficar vazio.
 */
function horariosDaEquipe(equipe) {
  var pos = {};
  return equipe.map(function (f) {
    var h = horarioBase(f), ini = minutosDe(h.ini), fim = minutosDe(h.fim);
    if (fim <= ini) fim += 1440;
    var span = fim - ini;
    h.liq = Math.max(0, span - h.intervalo) / 60;
    h.span = span / 60;
    var almoco;
    if (f.hAlmoco) { almoco = minutosDe(f.hAlmoco); if (almoco < ini) almoco += 1440; h.almocoAuto = false; }
    else {
      almoco = ini + (span >= 8 * 60 ? 4 * 60 : Math.floor(span / 2 / 30) * 30);
      var c = configDoSetor(f.setor), k = chaveSetor(f.setor);
      if (c && c.intercalarAlmoco && h.intervalo > 0) {
        var n = pos[k] = (pos[k] || 0) + 1;
        var cand = almoco + (n - 1) * h.intervalo;
        if (cand + h.intervalo <= fim - 60) almoco = cand;
      }
      h.almocoAuto = true;
    }
    h.almocoIni = almoco; h.almocoFim = almoco + h.intervalo;
    h.almoco = h.intervalo > 0 ? hhmm(almoco) + '–' + hhmm(almoco + h.intervalo) : '';
    return h;
  });
}
/** "22:00–06:00 (+1 dia)": a saída cai no dia seguinte (UX: sempre explícito no noturno). */
function fimComDia(h) { return h.fim + (h.ini && h.fim && minutosDe(h.fim) <= minutosDe(h.ini) ? ' (+1 dia)' : ''); }
function textoHorario(h) {
  if (!h) return '';
  var curto = h.liq != null && h.liq <= 6, rotIntv = h.intervalo >= 30 ? ' · almoço ' : ' · pausa ';
  if (h.parcial || curto) return h.ini + '–' + fimComDia(h) + ' · ' + fmtHoras(h.liq != null ? h.liq : h.carga) + '/dia'
    + (h.almoco ? rotIntv + h.almoco : ' · sem almoço');
  return h.ini + '–' + fimComDia(h) + (h.liq != null ? ' · ' + fmtHoras(h.liq) + '/dia' : '') + (h.almoco ? ' · almoço ' + h.almoco : '');
}

/** 7.333 -> "7h20" */
function fmtHoras(v) {
  var m = Math.round(v * 60), hh = Math.floor(m / 60), mm = m % 60;
  return hh + 'h' + (mm ? (mm < 10 ? '0' : '') + mm : '');
}

/** Texto "por que a escala ficou assim", próprio de cada funcionário. */
function porqueDaEscala(l, a) {
  var it = [], dP = datasPEC(CONFIG);
  var domFolga = [];
  for (var d = 1; d <= a.dias; d++) if (diaSemana(a.ano, a.mes, d) === 0 && ehDescanso(l.codigos[d - 1])) domFolga.push(d);
  if (l.conversaoDia) {
    it.push('<b>Mudança de escala:</b> estava na 6x1 e passou para a 5x2 com rodízio ' + (l.conversaoDia > 1 ? 'a partir do dia ' + l.conversaoDia : 'desde o início do mês')
      + ', porque a EC 141/2026 exige 2 dias de repouso remunerado por semana' + (dP ? ' desde ' + fmtBR(dP.fase1) : '') + '.');
  }
  if (l.escala === '5x2') {
    it.push('<b>Escala 5x2 fixa:</b> trabalha de segunda a sexta, 8h por dia. Sábado e domingo são os dias de descanso — '
      + 'antes da EC 141 o domingo é o DSR e o sábado é folga de compensação (F); na vigência, os dois são DSR.');
  } else if (l.escala === '5x2r') {
    if (l.folgasFixas && l.folgasFixas.length) {
      it.push('<b>Escala 5x2 com folga fixa:</b> o setor ' + esc(l.setor) + ' não funciona ' + (l.folgasFixas.length > 1 ? 'nos dias ' : 'no dia ') + '<b>' + listaDias(l.folgasFixas)
        + '</b>, que ' + (l.folgasFixas.length > 1 ? 'são folgas fixas' : 'é folga fixa') + ' de todos.'
        + (l.folgaRot != null ? ' A 2ª folga da semana gira entre os colegas: a dele(a) é <b>' + DIAS_SEMANA[l.folgaRot] + '</b>.' : ''));
    } else {
      it.push('<b>Escala 5x2 com rodízio:</b> trabalha 5 dias e descansa 2 por semana, 8h por dia (40h semanais). '
        + 'Os dias de folga dele(a) no rodízio são <b>' + DIAS_SEMANA[l.parFolga[0]] + ' e ' + DIAS_SEMANA[l.parFolga[1]] + '</b>'
        + (l.setor ? ', escolhidos para não coincidir com os colegas do setor <b>' + esc(l.setor) + '</b>' : '') + '.');
    }
    it.push('<b>Domingo de folga:</b> na semana em que folga no domingo, o domingo ocupa o lugar de um dos dias do par — por isso, às vezes, aparecem dois repousos seguidos (domingo e segunda): cada um pertence a uma semana diferente.');
  } else if (l.escala === '6x1') {
    it.push('<b>Escala 6x1:</b> trabalha 6 dias e descansa 1 (art. 67 da CLT), com folga '
      + (l.tipoFolga === 'variavel' ? 'variável, que anda um dia para trás a cada ' + CONFIG.girarFolgaACadaSemanas + ' semanas' : 'fixa na <b>' + DIAS_SEMANA[l.folgaDiaSemana] + '</b>')
      + '. Só é permitida antes da vigência da EC 141' + (dP ? ' (até ' + fmtBR(new Date(dP.fase1.getTime() - 864e5)) + ')' : '') + '.');
  } else if (l.escala === '12x36') {
    it.push('<b>Escala 12x36:</b> plantão de 12h seguido de 36h de descanso — dia sim, dia não. Teto de '
      + CONFIG.tetoContratualPorEscala['12x36'] + 'h no mês (' + Math.floor(CONFIG.tetoContratualPorEscala['12x36'] / 12) + ' plantões).'
      + (l.plantoesSuprimidos && l.plantoesSuprimidos.length ? ' Plantão retirado no(s) dia(s) ' + l.plantoesSuprimidos.join(', ') + ' para não passar do teto.' : ''));
  }
  if (l.escala !== '5x2' && l.escala !== '12x36') {
    it.push('<b>Domingos de folga:</b> ' + (domFolga.length ? 'dia(s) ' + domFolga.join(', ') : 'nenhum') + ' — ' + textoRegraDominical(l)
      + '. A sequência é conferida junto com os domingos do mês anterior.');
  }
  if (l.compensados && l.compensados.length) {
    it.push('<b>Feriados trabalhados e compensados:</b> ' + l.compensados.map(function (c) { return 'dia ' + c.feriado + ' → folga no dia ' + c.folga; }).join('; ') + ' (pago simples).');
  }
  if (l.emDobro && l.emDobro.length) {
    it.push('<b>Feriado a pagar em dobro:</b> ' + faixasTxt(a.ano, a.mes, l.emDobro) + ' — ' + (CONFIG.politicaFeriado === 'dobro'
      ? 'a empresa escolheu, em Parâmetros, pagar sempre em dobro o feriado trabalhado, em vez de dar folga compensatória'
      : 'não houve dia livre no mês para compensar') + ' (art. 9º da Lei 605/1949).');
  }
  if (l.folgasMovidas && l.folgasMovidas.length) {
    it.push('<b>Ajuste por setor:</b> ' + l.folgasMovidas.map(function (m) { return 'folga do dia ' + m.de + ' passou para o dia ' + m.para; }).join('; ')
      + ', para não folgar junto com colega do setor ' + esc(l.setor) + '.');
  }
  var temDepois = (l.fases || []).some(function (f) { return f >= 1; }), temAntes = (l.fases || []).some(function (f) { return f < 1; });
  if (l.escala !== '12x36') {
    if (l.art8) {
      it.push('<b>Exceção do art. 8º da EC 141:</b> nível superior e remuneração de pelo menos 2,5 vezes o teto do RGPS. Os limites de horas e o controle de jornada não se aplicam (salvo liberalidade do empregador ou norma coletiva), mas os 2 dias de repouso remunerado por semana continuam valendo.');
    }
    if (l.contrato && l.contrato.parcial) {
      it.push('<b>Contrato no meio do mês:</b> ' + (l.contrato.ini > 1 ? 'admissão em ' + diaCurto(a.ano, a.mes, l.contrato.ini) : '')
        + (l.contrato.ini > 1 && l.contrato.fim < a.dias ? '; ' : '') + (l.contrato.fim < a.dias ? 'desligamento em ' + diaCurto(a.ano, a.mes, l.contrato.fim) : '')
        + '. Os dias fora do contrato aparecem como "—" (não aplicável) e não contam como descanso.');
    }
    if (l.excedente12x36 > 0.01) {
      it.push('<b>12x36 acima da média:</b> ' + fmtHoras(l.excedente12x36) + ' além do limite do mês. Pelo Decreto 13.173/2026, compense com folga ou pague como hora extra, conforme a convenção ou acordo coletivo.');
    }
    if (l.carga) {
      it.push('<b>' + (l.carga <= 6 ? 'Meio período' : 'Jornada reduzida') + ':</b> ' + fmtHoras(l.carga) + ' de trabalho por dia'
        + (cargaDe(ST.equipe.filter(function (x) { return x.nome === l.nome; })[0]) ? '' : ', calculadas pelo horário cadastrado (' + l.horario.ini + '–' + l.horario.fim + ', menos o intervalo, que não conta como hora trabalhada)') + ', ' + (l.horario && l.horario.intervalo ? 'com pausa de ' + l.horario.intervalo + ' min (acima de 4h a pausa de 15 min é obrigatória — art. 71, § 1º, da CLT)' : 'sem intervalo de almoço (até 4h a CLT não exige intervalo)')
        + '. Regime de tempo parcial: até 30h por semana (art. 58-A da CLT); os dias de folga seguem a mesma regra dos colegas.');
    }
    it.push('<b>Regra de repouso do mês:</b> '
      + (temAntes ? '1 DSR por semana antes da EC 141' : '')
      + (temAntes && temDepois ? '; ' : '')
      + (temDepois ? (regimeCompAtivo() ? 'na vigência, ao menos 1 DSR por semana e média de 2 (regime compensatório da CCT/ACT, § 2º)' : '2 DSR por semana na vigência da EC 141 (art. 7º, XV)') : '')
      + '. A semana é contada de segunda a domingo — veja a coluna da direita do calendário.');
  }
  return it;
}

function abrirFicha(idx) {
  var a = ST.atual;
  if (!a || !a.linhas[idx]) return;
  fichaAtual = idx; diaSelFicha = 0;
  el('#modalCorpo').innerHTML = htmlFicha(idx, false);
  el('#modalFunc').hidden = false;
  document.body.classList.add('modal-aberto');
  var bt = el('#modalFunc [data-ficha="fechar"]');
  if (bt) bt.focus();
}
/* ----------------------------------------------------- explicação de cada dia */

var GLOSSARIO = {
  DSR: ['DSR — Descanso Semanal Remunerado', 'Dia de descanso que a lei garante toda semana, pago como um dia normal. Até 15/12/2026 era 1 por semana; a partir de 16/12/2026 (EC 141) são 2 por semana, um deles de preferência no domingo. Os dois não precisam ser seguidos, mas podem.'],
  F: ['Folga da escala', 'Dia livre que não é DSR: a pessoa já teve os DSR da semana e a escala ainda dá um dia livre (como o sábado da 5x2 antes da EC 141, que compensava as horas). Não muda nada na folha.'],
  FOLGA_COMP: ['Folga compensatória', 'Dia livre dado em troca de um feriado trabalhado. Ela paga o feriado — não é o DSR da semana.'],
  FER: ['Feriado', 'Feriado em que a pessoa não trabalha. É dia remunerado.'],
  FER_COMP: ['Feriado trabalhado e compensado', 'A pessoa trabalha no feriado e ganha outro dia de folga (folga compensatória). Pago como dia normal.'],
  FER_DOBRO: ['Feriado trabalhado pago em dobro', 'A pessoa trabalha no feriado e não ganha folga em troca: o dia é pago em dobro (art. 9º da Lei 605/1949).'],
  FER_59A: ['Plantão em feriado (12x36)', 'Na 12x36 o salário mensal já cobre o feriado (art. 59-A da CLT).'],
  FORA: ['Fora do contrato', 'Dia antes da admissão ou depois do desligamento. Não conta como trabalho nem como folga.'],
  TRAB: ['Dia de trabalho', 'Dia normal de trabalho, no horário cadastrado.']
};
function chaveGlossario(c) { return GLOSSARIO[c] ? c : (c === COD.PLANTAO ? 'TRAB' : (ehDescanso(c) ? 'F' : 'TRAB')); }

function htmlGlossario(comDica) {
  var itens = [['c-dsr', 'DSR', 'DSR'], ['c-f', 'F', 'F'], ['c-folgacomp', 'FOLGA_COMP', 'FOLGA_COMP'], ['c-ferdobro', 'FER_DOBRO', 'FER_DOBRO']];
  return (comDica ? '<div class="dica-clique"><span class="seta"></span><span><b>Clique em qualquer dia da grade</b> para ver o que ele significa, por que caiu ali, a semana da pessoa e por que o colega do setor está diferente. A linha azul marca o início de cada semana (segunda-feira).</span></div>' : '')
    + '<div class="glossario">' + itens.map(function (x) {
      var g = GLOSSARIO[x[2]];
      return '<div class="gl-card"><span class="cod ' + x[0] + '">' + x[1] + '</span><div><b>' + esc(g[0]) + '</b><span class="t">' + esc(g[1]) + '</span></div></div>';
    }).join('') + '</div>';
}

/** Motivo sem o prefixo "dia, dd/mm: ". */
function motivoCurto(l, i, a) { var m = motivoDoDia(l, i, a); var k = m.indexOf(': '); return k > -1 ? m.slice(k + 2) : m; }
/** Só o motivo, sem a frase final "Conta como DSR…" / "Folga da escala…". */
function motivoEnxuto(l, i, a) { return motivoCurto(l, i, a).replace(/ (Conta como DSR|Folga da escala — não é DSR).*$/, ''); }

/** Folgas da pessoa em palavras: "segunda e terça (rodízio)". */
function descreverFolgas(x) {
  if (x.escala === '12x36') return 'plantão dia sim, dia não';
  if (x.escala === '5x2') return 'sábado e domingo';
  if (x.escala === '6x1') return x.tipoFolga === 'variavel' ? 'folga semanal variável' : 'folga semanal na ' + DIAS_SEMANA[x.folgaDiaSemana];
  if (x.folgasFixas && x.folgasFixas.length) return 'folga fixa do setor: ' + listaDias(x.folgasFixas) + (x.folgaRot != null ? ' + ' + DIAS_SEMANA[x.folgaRot] : '');
  if (x.parFolga) return DIAS_SEMANA[x.parFolga[0]] + ' e ' + DIAS_SEMANA[x.parFolga[1]];
  return 'rodízio';
}
/** Regime compensatório EFETIVO da escala aberta (só com instrumento validado). */
function regimeCompAtivo() { return !!(ST.atual && ST.atual.coletivo && ST.atual.coletivo.regimeCompensatorioCCT); }
/** Regra dominical aplicável à pessoa, derivada do catálogo (R04/R05/R06). */
function textoRegraDominical(l) {
  var p = l.perfil || perfilDominical(l), id = p === 'mulher' ? 'R04' : p === 'comercio' ? 'R05' : p === 'demais' ? 'R06' : '';
  if (!id) return 'sexo não informado: aplica-se a regra mais protetiva (' + regra('R04').v + ') até o DP confirmar';
  var R = regra(id);
  return R.t.replace('Domingo — ', '') + ': ' + R.v + ' (' + R.ref + ')';
}
function domingosDeFolgaDe(x, a) {
  var o = []; for (var d = 1; d <= a.dias; d++) if (diaSemana(a.ano, a.mes, d) === 0 && ehDescanso(x.codigos[d - 1]) && x.codigos[d - 1] !== COD.FORA) o.push(d);
  return o;
}

/** Blocos de 2+ dias de descanso seguidos, com a explicação de cada um. */
function blocosDeDescanso(l, a) {
  var out = [], ini = 0;
  for (var d = 1; d <= a.dias + 1; d++) {
    var c = l.codigos[d - 1], desc = d <= a.dias && ehDescanso(c) && c !== COD.FORA;
    if (desc && !ini) ini = d;
    if (!desc && ini) {
      if (d - ini >= 2) {
        var dias = intervaloDias(ini, d - 1), semanas = {};
        dias.forEach(function (x) { semanas[semanaDoDia(a, x).iniDia] = true; });
        var nSem = Object.keys(semanas).length;
        var resumo = nSem > 1
          ? 'Esses dias são de semanas diferentes (a semana vai de segunda a domingo): '
            + dias.map(function (x) { var sm = semanaDoDia(a, x); return diaCurto(a.ano, a.mes, x) + ' é ' + (l.codigos[x - 1] === COD.DSR ? 'DSR' : (GLOSSARIO[l.codigos[x - 1]] || GLOSSARIO.F)[0].toLowerCase()) + ' da semana ' + ddmm(sm.seg) + '–' + ddmm(sm.dom); }).join('; ')
            + '. Cada semana continua com os seus descansos — a pessoa só ganha um descanso mais longo. Não é erro.'
          : 'Os descansos desta semana caíram em dias seguidos. A lei permite: os 2 DSR não precisam ser seguidos, mas podem ser.';
        out.push({ dias: dias, resumo: resumo, semanas: nSem });
      }
      ini = 0;
    }
  }
  return out;
}

function abrirDia(idx, d) {
  var a = ST.atual;
  if (!a || !a.linhas[idx]) return;
  var l = a.linhas[idx], i = d - 1, c = l.codigos[i], w = diaSemana(a.ano, a.mes, d);
  var g = GLOSSARIO[chaveGlossario(c)], rot = ehDescanso(c) ? c : (c === COD.PLANTAO ? 'P12' : (TURNOS[c] ? c : c));
  var h = '<div class="pd-topo"><div><h2 id="pdTitulo">' + DIAS_SEMANA[w].charAt(0).toUpperCase() + DIAS_SEMANA[w].slice(1) + ', ' + ddmm(dataDoDia(a, d)) + '</h2>'
    + '<div class="quem">' + esc(l.nome) + (l.cargo ? ' · ' + esc(l.cargo) : '') + (l.setor ? ' · setor ' + esc(l.setor) : '') + ' · ' + esc(rotuloEscalaLinha(l)) + '</div></div>'
    + '<button class="bt linha2" data-fechar-dia aria-label="Fechar">Fechar &times;</button></div><div class="pd-corpo">';

  // O que é
  h += '<div class="pd-sec destaque"><div class="pd-codigo"><span class="cod ' + classeCod(c) + '">' + esc(c === COD.FORA ? '—' : rot) + '</span><b>' + esc(g[0]) + '</b></div>'
     + '<p style="margin-top:8px">' + esc(g[1]) + '</p></div>';
  // Por que neste dia
  h += '<div class="pd-sec"><h3>Por que neste dia</h3><p>' + esc(motivoCurto(l, i, a)) + '</p></div>';
  // Problemas do dia
  var pb = diasComProblema(l)[d];
  if (pb) h += '<div class="pd-sec alerta"><h3>Apontado pela auditoria</h3><ul>' + pb.txt.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div>';

  // A semana
  var sm = semanaDoDia(a, d), exig = repousosExigidos(l, sm.iniDia), dsr = 0, trab = 0, parcial = false;
  var strip = '';
  for (var k = 0; k < 7; k++) {
    var dd = sm.iniDia + k, dt = dataDoDia(a, dd), dentroMes = dd >= 1 && dd <= a.dias;
    if (!dentroMes) { parcial = true; strip += '<div class="out"><b>' + DS_CURTO[dt.getDay()] + '</b>' + ddmm(dt) + '<br>outro mês</div>'; continue; }
    var cc = l.codigos[dd - 1];
    if (cc === COD.DSR) dsr++; if (!ehDescanso(cc)) trab++;
    strip += '<div class="' + classeCod(cc) + (dd === d ? ' hoje' : '') + '" data-lin="' + idx + '" data-ir-dia="' + dd + '" style="cursor:pointer" title="Abrir ' + ddmm(dt) + '"><b>' + DS_CURTO[dt.getDay()] + '</b>' + ddmm(dt) + '<br>' + esc(cc === COD.FORA ? '—' : (CURTO_COD[cc] || cc)) + '</div>';
  }
  h += '<div class="pd-sec"><h3>A semana de ' + esc(l.nome.split(' ')[0]) + ' (seg ' + ddmm(sm.seg) + ' a dom ' + ddmm(sm.dom) + ')</h3><div class="semana-strip">' + strip + '</div><p>'
    + (exig === null ? 'Escala 12x36: descanso de 36h depois de cada plantão.'
       : trab + ' dia(s) de trabalho e ' + dsr + ' DSR ' + (parcial ? 'neste mês (a semana continua no outro mês, conferida na virada).' : (dsr >= exig ? '— ✓ cumpre o mínimo de ' + exig + ' DSR da semana.' : '— ✗ abaixo do mínimo de ' + exig + ' DSR.')))
    + '</p></div>';

  // Bloco de descansos seguidos
  if (ehDescanso(c) && c !== COD.FORA) {
    var bl = blocosDeDescanso(l, a).filter(function (b) { return b.dias.indexOf(d) !== -1; })[0];
    if (bl) {
      h += '<div class="pd-sec destaque"><h3>Por que ' + bl.dias.length + ' dias de descanso seguidos</h3><div class="bloco-dias">'
        + bl.dias.map(function (x) { var cx = l.codigos[x - 1], sx = semanaDoDia(a, x);
            return '<div><span class="cod ' + classeCod(cx) + '">' + esc(CURTO_COD[cx] || cx) + '</span><span><b>' + diaCurto(a.ano, a.mes, x) + '</b> · ' + (cx === COD.DSR ? 'DSR' : esc((GLOSSARIO[cx] || GLOSSARIO.F)[0].toLowerCase())) + ' da semana ' + ddmm(sx.seg) + '–' + ddmm(sx.dom) + ' — ' + esc(motivoEnxuto(l, x - 1, a)) + '</span></div>'; }).join('')
        + '</div><p>' + (bl.semanas > 1
            ? 'A semana vai de <b>segunda a domingo</b>. O domingo fecha uma semana e a segunda abre a seguinte — por isso descansos de semanas diferentes podem ficar lado a lado. Cada semana continua com o número certo de DSR; a pessoa só ganha um descanso mais longo. Não é erro nem irregularidade.'
            : 'Os descansos desta semana caíram em dias seguidos. A EC 141 garante 2 DSR por semana e não exige que sejam separados.') + '</p></div>';
    }
  }

  // Colegas do setor
  var colegas = l.setor ? a.linhas.filter(function (x) { return x !== l && chaveSetor(x.setor) === chaveSetor(l.setor); }) : [];
  if (colegas.length) {
    h += '<div class="pd-sec"><h3>E os colegas do setor ' + esc(l.setor) + '?</h3><ul>'
      + colegas.map(function (x) { var cx = x.codigos[i];
          return '<li><b>' + esc(x.nome) + '</b> ' + (ehDescanso(cx) && cx !== COD.FORA ? 'também descansa neste dia (' + esc(CURTO_COD[cx] || cx) + ')' : cx === COD.FORA ? 'está fora do contrato neste dia' : 'trabalha neste dia')
            + '. Folgas: ' + esc(descreverFolgas(x)) + '.</li>'; }).join('')
      + '</ul><p style="margin-top:6px">' + esc(l.nome.split(' ')[0]) + ' folga em <b>' + esc(descreverFolgas(l)) + '</b>. Pessoas do mesmo setor recebem dias de folga <b>diferentes</b> para o setor nunca ficar vazio — por isso um tem folgas seguidas e o outro não.'
      + (w === 0 || (ehDescanso(c) && blocosDeDescanso(l, a).some(function (b) { return b.dias.indexOf(d) !== -1 && b.dias.some(function (x) { return diaSemana(a.ano, a.mes, x) === 0; }); }))
         ? ' O domingo de folga também se reveza: ' + [l].concat(colegas).map(function (x) { var ds = domingosDeFolgaDe(x, a); return x.nome.split(' ')[0] + ' folga ' + (ds.length ? 'nos domingos ' + ds.join(', ') : 'em nenhum domingo'); }).join('; ') + '.' : '')
      + '</p></div>';
  } else {
    h += '<div class="pd-sec"><h3>Por que os colegas têm folgas diferentes</h3><p>Cada pessoa da escala com rodízio recebe um par de dias de folga diferente, para a operação não parar. '
      + esc(l.nome.split(' ')[0]) + ' folga em <b>' + esc(descreverFolgas(l)) + '</b>. Preencha o <b>setor</b> na aba Equipe para o app também impedir que colegas da mesma função folguem juntos.</p></div>';
  }
  h += htmlEdicaoDia(idx, d);
  h += '</div>';
  var p = el('#painelDia');
  if (!p.classList.contains('aberto')) ULTIMO_FOCO = document.activeElement;
  p.innerHTML = h; p.classList.add('aberto'); p.setAttribute('aria-hidden', 'false'); p.setAttribute('role', 'dialog'); p.setAttribute('aria-labelledby', 'pdTitulo');
  var bt = p.querySelector('[data-fechar-dia]'); if (bt) bt.focus();
}
function fecharDia() {
  var p = el('#painelDia');
  if (!p) return;
  var estava = p.classList.contains('aberto');
  p.classList.remove('aberto'); p.setAttribute('aria-hidden', 'true');
  if (estava && ULTIMO_FOCO && ULTIMO_FOCO.focus && document.body.contains(ULTIMO_FOCO)) ULTIMO_FOCO.focus();
  ULTIMO_FOCO = null;
}

/** Relatório para o cliente: como ler + uma página por funcionário. */
function imprimirRelatorio() {
  var a = ST.atual;
  if (!a) { aviso('Gere a escala antes de montar o relatório.', 'err'); return; }
  var h = '<div class="rel-pag rel-capa"><h1>Escala de ' + MESES[a.mes - 1] + '/' + a.ano + '</h1>'
    + '<p class="sub">' + a.linhas.length + ' funcionário(s) · ' + esc(a.regime || '') + '</p>'
    + '<h2 style="font-size:15px;color:var(--azul-700);margin:10px 0">Como ler esta escala</h2>'
    + htmlGlossario(false)
    + '<div class="ficha-sec"><ul>'
    + '<li><b>A semana vai de segunda a domingo.</b> Cada semana tem os seus dias de descanso.</li>'
    + '<li><b>A partir de 16/12/2026 (EC 141) são 2 DSR por semana</b>, um deles de preferência no domingo. Eles podem ser seguidos ou separados.</li>'
    + '<li><b>Folgas seguidas (2 ou 3 dias):</b> acontecem quando o domingo de folga fecha uma semana e os dias de folga da pessoa caem no começo da semana seguinte. São descansos de semanas diferentes — a pessoa não perde nada.</li>'
    + '<li><b>Colegas do mesmo setor:</b> o app tenta distribuir as folgas em dias diferentes, conforme o limite da empresa. Quando não é possível, o dia aparece como conflito na conferência — não há promessa de que nunca coincidam.</li>'
    + '<li><b>Domingos:</b> ' + esc(regra('R04').v) + ' (' + esc(regra('R04').ref) + '). Comércio: ' + esc(regra('R05').v) + '. Demais atividades: ' + esc(regra('R06').v) + '.</li>'
    + '<li><b>Esta escala é uma proposta de planejamento</b> para revisão do DP. Não é registro de ponto nem certificado de conformidade.</li>'
    + '<li><b>Feriado trabalhado:</b> ou ganha uma folga compensatória, ou é pago em dobro' + (CONFIG.politicaFeriado === 'dobro' ? ' — nesta empresa a escolha é pagar em dobro.' : '.') + '</li>'
    + '</ul></div></div>';
  a.linhas.forEach(function (l, i) { h += '<div class="rel-pag">' + htmlFicha(i, true) + '</div>'; });
  el('#relatorio').innerHTML = h;
  document.body.classList.add('relatorio');
  window.print();
}

/** Ficha completa de um funcionário (tela e relatório para o cliente). */
function htmlFicha(idx, paraRelatorio) {
  var a = ST.atual, l = a.linhas[idx];
  var RS = resumoLinha(l, a), trab = RS.trabalho, folgas = RS.descansos, dsr = RS.dsr;
  var grau = 'ok', stTxt = 'Nenhuma violação detectada';
  if (l.problemas.length) {
    grau = { violacao: 'vi', pendente: 'pend', conflito: 'op' }[l.status] || 'al';
    stTxt = l.problemas.length + ' ponto(s) de atenção';
  }

  var h = '<div class="modal-topo"><div>'
    + '<h2 id="modalTitulo">' + esc(l.nome) + '</h2>'
    + '<div class="meta"><b>' + esc(l.cargo || 'sem cargo') + '</b>' + (l.setor ? ' &middot; setor ' + esc(l.setor) : '')
    + ' &middot; ' + esc(rotuloEscalaLinha(l)) + ' &middot; turno ' + TURNOS[l.turno] + ' &middot; ' + SEXOS[l.sexo]
    + (l.matricula ? ' &middot; matrícula ' + l.matricula : '') + '</div>'
    + (l.horario && l.escala !== '12x36' ? '<div class="meta">Horário: <b>' + esc(textoHorario(l.horario)) + '</b>' + (l.horario.proprio ? '' : ' (do turno)') + '</div>' : '')
    + '<div class="meta">Escala de <b>' + MESES[a.mes - 1] + '/' + a.ano + '</b> &middot; ' + esc(a.regime || '') + '</div></div>'
    + (paraRelatorio ? '' : '<div class="modal-acoes">'
    + '<button class="bt linha2" data-ficha="ant"' + (idx === 0 ? ' disabled' : '') + '>&lsaquo; Anterior</button>'
    + '<button class="bt linha2" data-ficha="prox"' + (idx === a.linhas.length - 1 ? ' disabled' : '') + '>Próximo &rsaquo;</button>'
    + '<button class="bt linha2" data-ficha="imprimir">Imprimir / PDF</button>'
    + '<button class="bt" data-ficha="fechar" aria-label="Fechar">Fechar &times;</button></div>') + '</div>';

  h += '<div class="ficha-num">'
    + '<span class="chip"><b>' + trab + '</b>&nbsp;dias trabalhados<span class="op"></span></span>'
    + '<span class="chip"><b>' + n2(RS.horasNormais) + 'h</b>&nbsp;programadas<span class="op"></span></span>'
    + (RS.horasDobro ? '<span class="chip"><b>' + n2(RS.horasDobro) + 'h</b>&nbsp;em dobro<span class="op"></span></span>' : '')
    + '<span class="chip"><b>' + dsr + '</b>&nbsp;DSR<span class="op"></span></span>'
    + (RS.folga ? '<span class="chip"><b>' + RS.folga + '</b>&nbsp;folga(s) da escala<span class="op"></span></span>' : '')
    + (RS.folgaComp ? '<span class="chip"><b>' + RS.folgaComp + '</b>&nbsp;folga(s) compensatória(s)<span class="op"></span></span>' : '')
    + (RS.feriadoNaoTrab ? '<span class="chip"><b>' + RS.feriadoNaoTrab + '</b>&nbsp;feriado(s) não trabalhado(s)<span class="op"></span></span>' : '')
    + (RS.ausente ? '<span class="chip"><b>' + RS.ausente + '</b>&nbsp;dia(s) de ausência<span class="op"></span></span>' : '')
    + (RS.fora ? '<span class="chip"><b>' + RS.fora + '</b>&nbsp;dia(s) fora do contrato (não aplicável)<span class="op"></span></span>' : '')
    + '<span class="chip"><b>' + RS.domingosFolga + '</b>&nbsp;domingo(s) de folga<span class="op"></span></span>'
    + '<span class="chip st-' + grau + '" style="border-color:transparent"><b>' + stTxt + '</b><span class="op"></span></span></div>';

  // ---- calendário (seg–dom, como o app conta a semana)
  var cab = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
  var cal = '<div class="cal">' + cab.map(function (c, i) { return '<div class="cab' + (i === 6 ? ' dom' : '') + '">' + c + '</div>'; }).join('')
          + '<div class="cab semcab">Repouso na semana</div>';
  var primeiroW = diaSemana(a.ano, a.mes, 1), vazios = (primeiroW + 6) % 7;
  var probDias = diasComProblema(l);
  var celulas = [];
  for (var v = 0; v < vazios; v++) celulas.push(0);
  for (var d = 1; d <= a.dias; d++) celulas.push(d);
  while (celulas.length % 7) celulas.push(0);
  for (var r = 0; r < celulas.length; r += 7) {
    var dsrSem = 0, parcial = false, primeiro = 0;
    for (var k = 0; k < 7; k++) {
      var dd = celulas[r + k];
      if (!dd) { parcial = true; cal += '<div class="dia fora"></div>'; continue; }
      if (!primeiro) primeiro = dd;
      var c = l.codigos[dd - 1], w = diaSemana(a.ano, a.mes, dd);
      var dataIso = fmtData(a.ano, a.mes, dd), ehFer = a.feriados.indexOf(dataIso) !== -1;
      if (c === COD.DSR) dsrSem++;
      var rot = ROTULO_COD[c], txt, sub, curto = CURTO_COD[c] || c;
      if (c === COD.FOLGA_ESCALA && l.escalaDia[dd - 1] === '12x36') { txt = 'Descanso 36h'; sub = 'após o plantão'; }
      else if (rot) { txt = rot[0]; sub = rot[1]; }
      else {
        txt = 'Trabalho &middot; ' + (TURNOS[c] || c);
        var jdC = jornadaDoDia(l.escalaDia[dd - 1], CONFIG, l.fases[dd - 1], l.carga);
        var exC = l.horario && !l.art8 && l.horario.liq > jdC + 0.01 ? l.horario.liq - jdC : 0;
        sub = (l.horario ? l.horario.ini + '–' + l.horario.fim + ' · ' : '') + (exC ? fmtHoras(l.horario.liq) + ' (+' + fmtHoras(exC) + ' extra)' : fmtHoras(jdC));
      }
      var pbC = probDias[dd];
      cal += '<div class="dia' + (ehDescanso(c) ? ' descanso' : '') + (w === 0 ? ' domingo' : '') + (pbC ? ' prob-' + pbC.grau : '') + '" data-dia="' + dd + '" title="'
        + esc((pbC ? pbC.txt.join('\n') + '\n\n' : '') + motivoDoDia(l, dd - 1, a)) + '">'
        + '<span class="num">' + dd + '</span>' + (pbC ? '<span class="marca">!</span>' : '')
        + (ehFer ? '<span class="ferdesc">' + esc(descricaoFeriado(dataIso)) + '</span>' : '')
        + '<span class="evt ' + classeCod(c) + '"><span class="lg">' + txt + (sub ? '<small>' + sub + '</small>' : '') + '</span><span class="ct">' + curto + '</span></span></div>';
    }
    var exig = repousosExigidos(l, r === 0 ? 1 - vazios : celulas[r]);
    var semCls = '', semTxt;
    if (exig === null) semTxt = '<b>12x36</b>36h a cada plantão';
    else if (parcial) semTxt = '<b>' + dsrSem + ' DSR</b>semana dividida com outro mês';
    else if (dsrSem >= exig) { semCls = ' ok'; semTxt = '<b>' + dsrSem + ' DSR ✓</b>mínimo ' + exig; }
    else { semCls = ' vi'; semTxt = '<b>' + dsrSem + ' DSR ✗</b>mínimo ' + exig; }
    cal += '<div class="sem' + semCls + '">' + semTxt + '</div>';
  }
  cal += '</div>';

  var porque = porqueDaEscala(l, a);
  var probs = l.problemas.length
    ? '<ul>' + l.problemas.map(function (p) {
        return '<li><b style="color:' + corGrau(p.grau) + '">' + (rotuloGrau(p.grau) + (p.regra ? ' ' + p.regra : ''))
          + ':</b> ' + esc(p.txt) + htmlDiasDoAviso(p, a) + '<span style="display:block;color:var(--tinta-fraca);font-size:11.5px;font-style:italic">' + esc(p.lei) + '</span></li>';
      }).join('') + '</ul>'
    : '<p style="margin:0;font-size:12.5px;color:var(--ok-tx)">Nenhuma violação estrutural. Máximo de ' + l.maxDias + ' dias seguidos de trabalho.</p>';

  // Na ficha, só os blocos que costumam confundir: 3+ dias ou de semanas diferentes.
  var blocos = blocosDeDescanso(l, a).filter(function (bl) { return bl.semanas > 1 || bl.dias.length >= 3; });
  var secBlocos = blocos.length ? '<div class="ficha-sec" style="margin-top:14px"><h3>Folgas seguidas neste mês</h3><div class="folgas-seguidas">'
    + blocos.map(function (bl) { return '<div class="fs"><b>' + esc(faixasTxt(a.ano, a.mes, bl.dias)) + ' — ' + bl.dias.length + ' dias de descanso seguidos.</b> ' + esc(bl.resumo) + '</div>'; }).join('')
    + '</div></div>' : '';
  h += '<div class="ficha-grid"><div>' + cal
    + (paraRelatorio ? '' : '<div class="motivo-dia" id="motivoDia">Clique em um dia do calendário para ver a explicação completa daquele dia.</div>')
    + '<div class="legenda" style="margin-top:10px">'
    + [['c-trab', 'Trabalho'], ['c-dsr', 'DSR'], ['c-f', 'Folga'], ['c-fer', 'Feriado'], ['c-fercomp', 'Feriado trab.'], ['c-folgacomp', 'Folga comp.'], ['c-ferdobro', 'Feriado dobro']]
        .map(function (x) { return '<span><b class="' + x[0] + '" style="min-width:0">' + x[1] + '</b></span>'; }).join('')
    + '</div></div>'
    + '<div><div class="ficha-sec"><h3>Por que a escala ficou assim</h3><ul>' + porque.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul></div>'
    + secBlocos
    + '<div class="ficha-sec" style="margin-top:14px"><h3>Conferência</h3>' + probs + '</div></div></div>';
  return h;
}
function fecharFicha() {
  el('#modalFunc').hidden = true;
  document.body.classList.remove('modal-aberto');
  var alvo = el('.lnk-func[data-func="' + fichaAtual + '"]');
  fichaAtual = -1;
  if (alvo) alvo.focus();
}

function desenharAuditoria() {
  var a = ST.atual;
  if (!a) return;
  var comProblema = a.linhas.filter(function (l) { return l.problemas.length; });
  var b = el('#bolhaAud');
  b.hidden = !comProblema.length;
  b.textContent = comProblema.length;

  var h = htmlStatusFaixa(a);
  h += '<div class="chip"><b>' + MESES[a.mes - 1] + '/' + a.ano + '</b></div>';
  h += '<div class="chip"><b>' + a.linhas.length + '</b>&nbsp;funcionário(s)<span class="op"></span></div>';
  h += '<div class="chip"><b>' + a.feriados.length + '</b>&nbsp;feriado(s) no mês<span class="op"></span></div>';
  h += '<div class="chip"><b>' + comProblema.length + '</b>&nbsp;com ponto de atenção<span class="op"></span></div>';
  if (a.setor) {
    h += '<div class="chip"><b>' + a.setor.movidas + '</b>&nbsp;folga(s) deslocada(s) por setor<span class="op"></span></div>';
    h += '<div class="chip"><b>' + a.setor.conflitos + '</b>&nbsp;choque(s) de setor sem solução<span class="op"></span></div>';
  }
  h += '<p style="margin:10px 0 0;font-size:12.5px"><b>Regime da competência:</b> ' + esc(a.regime || '') + '</p>';
  var cobF = (a.cobertura || []).filter(function (c) { return c.falta.length; });
  if ((a.cobertura || []).length || (a.almoco || []).length) {
    h += '<h3 style="margin:14px 0 8px;font-size:14px;color:var(--azul-700)">Cobertura dos setores'
       + (cobF.length ? ' — <span style="color:var(--erro-tx)">' + cobF.length + ' setor(es) precisam de mais gente</span>' : '') + '</h3>'
       + htmlCobertura(a);
  }
  h += '<div style="height:10px"></div>';

  a.linhas.forEach(function (l) {
    var ok = !l.problemas.length;
    h += '<div class="achado' + (ok ? ' ok' : '') + '">';
    h += '<h3>' + esc(l.nome) + ' <span class="pill ' + ({ apto: 'ok', pendente: 'pend', conflito: 'op' }[l.status] || '') + '" style="font-size:11px">' + esc(STATUS_ROTULO[l.status] || '') + '</span> <span style="font-weight:400;color:var(--tinta-fraca)">— ' + esc(l.cargo || '')
       + (l.setor ? ' &middot; setor ' + esc(l.setor) : '')
       + ' &middot; ' + esc(rotuloEscalaLinha(l)) + ' &middot; ' + SEXOS[l.sexo] + ' &middot; turno ' + TURNOS[l.turno]
       + (l.escala === '6x1'
            ? ' &middot; folga ' + (l.tipoFolga === 'variavel' ? 'variável' : 'fixa na ' + DIAS_SEMANA[l.folgaDiaSemana])
            : '') + '</span></h3>';
    if (ok) {
      h += '<p style="margin:0;font-size:12.5px;color:var(--ok-tx)">Sem achados do auditor — <b>apto para revisão do DP</b> (não é certificação). '
         + 'Máximo de ' + l.maxDias + ' dias seguidos; ' + l.totalFolgas + ' dia(s) de descanso no mês, sendo '
         + l.domingosDeFolga + ' em domingo; regra dominical: ' + esc({ mulher: 'mulher (R04)', comercio: 'comércio (R05)', demais: 'demais atividades (R06)' }[l.perfil] || 'pendente (sexo não informado)') + '.</p>';
    } else {
      h += '<ul>';
      l.problemas.forEach(function (p) {
        h += '<li><b style="color:' + corGrau(p.grau) + '">'
           + (rotuloGrau(p.grau) + (p.regra ? ' ' + p.regra : '')) + ':</b> ' + esc(p.txt) + htmlDiasDoAviso(p, a)
           + '<span class="lei" style="display:block">' + esc(p.lei) + '</span></li>';
      });
      h += '</ul>';
    }
    if (l.folgasMovidas && l.folgasMovidas.length) {
      h += '<p style="margin:8px 0 0;font-size:12px;color:var(--tinta-fraca)">Folga deslocada para não coincidir com colega do setor: '
         + l.folgasMovidas.map(function (m) { return 'dia ' + m.de + ' &rarr; dia ' + m.para; }).join('; ') + '.</p>';
    }
    if (l.compensados.length) {
      h += '<p style="margin:8px 0 0;font-size:12px;color:var(--tinta-fraca)">Feriado compensado: '
         + l.compensados.map(function (c) { return 'dia ' + c.feriado + ' &rarr; folga no dia ' + c.folga; }).join('; ') + '.</p>';
    }
    h += '</div>';
  });

  h += '<div class="nota"><b>O que esta auditoria não cobre:</b> trocas pontuais de horário (a interjornada usa o horário cadastrado, igual em todos os dias trabalhados), '
     + 'o conteúdo da convenção coletiva da categoria (regime compensatório, 12x36, comércio em feriados) e regimes especiais sem enquadramento comprovado. '
     + 'Catálogo normativo: ' + esc(NORMAS_VERSAO) + ' (aba Como usar). O resultado é verificação preventiva para revisão do DP, não parecer jurídico.</div>';
  el('#listaAuditoria').innerHTML = h;
}

/* ----------------------------------------------- plano de adequação EC 141 */

/** Em que momento da EC 141 estamos hoje: 'preparo', 'etapa1' (42h) ou 'etapa2' (40h). */
function momentoEC() {
  var d = datasPEC(CONFIG), hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  if (!d || hoje < d.fase1) return 'preparo';
  return hoje < d.fase2 ? 'etapa1' : 'etapa2';
}
function passosDoPlano() {
  var d = datasPEC(CONFIG);
  if (!d) return [];
  var f1 = d.fase1, f2 = d.fase2, ant = function (n) { return new Date(f1.getFullYear(), f1.getMonth(), f1.getDate() - n); };
  var ant2 = function (n) { return new Date(f2.getFullYear(), f2.getMonth(), f2.getDate() - n); };
  var mom = momentoEC();
  if (mom === 'etapa1') {
    // A 1ª etapa já está valendo: o plano passa a acompanhar a chegada das 40h.
    return [
      { id: 'vigor1', data: f1, auto: true, t: '1ª etapa em vigor: até 42h e 2 DSR por semana',
        p: 'Desde ' + fmtBR(f1) + '. Folha com divisor 210 para o salário-hora (Decreto 13.173/2026). A 6x1 não é mais possível.' },
      { id: 'e2_jornada', data: ant2(60), t: 'Planejar a volta para 8h por dia',
        p: 'Quem trabalha 8h24 por dia (ampliação permitida até ' + fmtBR(ant2(1)) + ', art. 7º da EC 141) precisa voltar a 8h por dia, 40h por semana.' },
      { id: 'e2_cct', data: ant2(45), t: 'Conferir a convenção ou acordo coletivo para a etapa de 40h',
        p: 'Cláusulas de jornada e compensação. Na 12x36, a média acima de 40h exige compensação ou hora extra.' },
      { id: 'e2_escala', data: ant2(30), t: 'Gerar as escalas de ' + MESES[f2.getMonth()] + '/' + f2.getFullYear() + ' e do mês seguinte',
        p: 'O app já aplica as 40h a partir de ' + fmtBR(f2) + '. Leia a auditoria e a cobertura dos setores.' },
      { id: 'e2_equipe', data: ant2(15), t: 'Comunicar a equipe e ajustar contratos e ponto',
        p: 'Aditivo com a jornada de 40h e os novos horários no controle de ponto. O relatório para o cliente ajuda a mostrar a escala.' },
      { id: 'e2_inicio', data: f2, auto: true, t: '2ª etapa: até 40h semanais',
        p: 'Folha com divisor 200 para o salário-hora.' }
    ];
  }
  if (mom === 'etapa2') {
    return [
      { id: 'vigor2', data: f2, auto: true, t: 'EC 141 totalmente em vigor: até 40h e 2 DSR por semana',
        p: 'Desde ' + fmtBR(f2) + '. Folha com divisor 200. Siga gerando as escalas mês a mês e lendo a auditoria.' }
    ];
  }
  return [
    { id: 'publicada', data: d.promulgacao, auto: true, t: 'A emenda saiu no Diário Oficial',
      p: 'EC 141/2026: 2 dias de repouso semanal remunerado e jornada de 42h, depois 40h, sem redução de salário.' },
    { id: 'cadastro', data: ant(45), t: 'Cadastrar a equipe, os setores e a atividade de cada setor',
      p: 'Aba Equipe: funcionários com cargo e setor; em "Setores e atividades", a lida e o mínimo de pessoas trabalhando por dia.' },
    { id: 'montar', data: ant(40), t: 'Montar a escala de dezembro e de janeiro',
      p: 'Gerar os dois meses em sequência e ler a auditoria. Quem está na 6x1 passa sozinho para a 5x2 com rodízio.' },
    { id: 'contratar', data: ant(30), t: 'Ver se precisa contratar e começar a admissão',
      p: 'Cartão "Cobertura dos setores" na aba Escala: mostra onde falta gente e com quantas pessoas a escala fecha. Admissão registrada no eSocial antes do primeiro dia de trabalho.' },
    { id: 'sindicato', data: ant(20), t: 'Conversar com o sindicato, se precisar',
      p: 'Só se for usar 8h24 por dia ou um regime compensatório de folgas (art. 7º, § 2º). Sem acordo, vale o padrão: 2 DSR por semana.' },
    { id: 'equipe', data: ant(15), t: 'Mostrar a escala para a equipe',
      p: 'Imprimir a ficha de cada funcionário (clique no nome, na aba Escala) e colher a ciência.' },
    { id: 'contratos', data: ant(10), t: 'Ajustar contratos e controle de ponto',
      p: 'Aditivo com a nova jornada e os dias de repouso; horários no relógio de ponto. Confira o horário de cada turno em Parâmetros.' },
    { id: 'horario', data: ant(5), t: 'Conferir o horário de 8h por dia',
      p: 'Com intervalo descontado, cada turno deve dar 8h (ou 8h24, se adotado). O app avisa quando passa.' },
    { id: 'inicio', data: f1, t: 'Começa a nova jornada',
      p: '42h semanais e 2 dias de repouso remunerado. Folha com divisor 210 para o salário-hora (Decreto 13.173/2026).' },
    { id: 'etapa2', data: d.fase2, t: 'Segunda etapa: 40h semanais',
      p: 'Jornada de até 40h por semana; folha com divisor 200. Revisar quem usava 8h24 por dia.' }
  ];
}

function desenharPlano() {
  var hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  var passos = passosDoPlano(), mom = momentoEC(), dP = datasPEC(CONFIG);
  if (dP) {
    el('#planoTitulo').textContent = mom === 'preparo' ? 'Plano de adequação à EC 141/2026'
      : mom === 'etapa1' ? 'EC 141 em vigor — rumo às 40h' : 'EC 141 em vigor';
    el('#planoSub').textContent = mom === 'preparo'
      ? 'Cada passo com data, contado a partir da publicação da emenda (aba Parâmetros). Marque o que já foi feito — fica guardado neste navegador e no backup.'
      : mom === 'etapa1'
        ? 'A 1ª etapa (até 42h e 2 DSR por semana) vale desde ' + fmtBR(dP.fase1) + '. A preparação ficou para trás; aqui estão os passos até a 2ª etapa (40h), em ' + fmtBR(dP.fase2) + '. Marque o que já foi feito.'
        : 'As duas etapas já valem: até 40h e 2 DSR por semana desde ' + fmtBR(dP.fase2) + '.';
  }
  if (!passos.length) { el('#listaPlano').innerHTML = '<p class="vazio">Informe a data de publicação da EC 141 na aba Parâmetros.</p>'; return; }
  var proximoMarcado = false;
  el('#listaPlano').innerHTML = passos.map(function (p) {
    var feito = p.auto ? hoje >= p.data : !!ST.plano[p.id];
    var tag = '';
    if (feito) tag = '<span class="tag feito">feito</span>';
    else if (p.data < hoje) tag = '<span class="tag atraso">atrasado</span>';
    else if (!proximoMarcado) { tag = '<span class="tag prox">próximo</span>'; proximoMarcado = true; }
    return '<div class="plano-passo' + (feito ? ' ok' : '') + '">'
      + '<input type="checkbox" data-plano="' + p.id + '"' + (feito ? ' checked' : '') + (p.auto ? ' disabled' : '') + ' aria-label="Marcar como feito">'
      + '<span class="data">' + (p.auto ? (p.data <= hoje ? 'desde ' : 'em ') : (p.id === 'inicio' || p.id === 'etapa2' ? '' : 'até ')) + fmtBR(p.data) + '</span>'
      + '<div><b class="t">' + p.t + '</b>' + tag + '<p>' + p.p + '</p></div></div>';
  }).join('');
}

function nomeDoSetor(k) {
  var c = ST.setores[k]; if (c && c.nome) return c.nome;
  var f = ST.equipe.filter(function (x) { return chaveSetor(x.setor) === k; })[0];
  return f ? String(f.setor).trim() : k;
}
/** Setores = cadastrados (mesmo sem ninguém) + os que aparecem na equipe. */
function listaSetores() {
  var grupos = {}, ordem = [];
  Object.keys(ST.setores).forEach(function (k) { grupos[k] = { nome: nomeDoSetor(k), n: 0 }; ordem.push(k); });
  ST.equipe.forEach(function (f) {
    var k = chaveSetor(f.setor); if (!k) return;
    if (!grupos[k]) { grupos[k] = { nome: String(f.setor).trim(), n: 0 }; ordem.push(k); }
    grupos[k].n++;
  });
  ordem.sort(function (x, y) { return grupos[x].nome.localeCompare(grupos[y].nome, 'pt-BR'); });
  return { grupos: grupos, ordem: ordem };
}
function desenharSetores() {
  var LS = listaSetores(), grupos = LS.grupos, ordem = LS.ordem;
  if (!ordem.length) { el('#tbSetores tbody').innerHTML = '<tr><td colspan="8" class="vazio">Nenhum setor ainda. Crie acima ou cadastre a equipe com a coluna Setor.</td></tr>'; return; }
  var gruposMod = [];
  MODELOS_SETOR.forEach(function (m) { if (gruposMod.indexOf(m.g) === -1) gruposMod.push(m.g); });
  el('#tbSetores tbody').innerHTML = ordem.map(function (k) {
    var g = grupos[k], c = ST.setores[k] || {}, m = modeloSetor(c.modelo);
    var opts = '<option value="">— escolha a atividade —</option>' + gruposMod.map(function (gm) {
      return '<optgroup label="' + esc(gm) + '">' + MODELOS_SETOR.filter(function (x) { return x.g === gm; }).map(function (x) {
        return '<option value="' + x.k + '"' + (c.modelo === x.k ? ' selected' : '') + '>' + esc(x.nome) + '</option>';
      }).join('') + '</optgroup>';
    }).join('');
    var dis = c.modelo ? '' : ' disabled';
    return '<tr><td><b>' + esc(g.nome) + '</b></td><td class="tot">' + g.n + '</td>'
      + '<td><select data-setor="' + esc(k) + '" data-campo="modelo">' + opts + '</select>'
      + (m && m.dica ? '<div style="font-size:11px;color:var(--tinta-fraca);margin-top:3px">' + esc(m.dica) + '</div>' : '') + '</td>'
      + '<td>' + (c.modelo ? '<div class="dias-op">' + ORDEM_SEMANA.map(function (w) {
          var on = diasDoSetor(c).indexOf(w) !== -1;
          return '<label class="dia-chip' + (on ? ' on' : '') + '" title="' + (on ? 'Funciona' : 'Folga fixa') + ' — ' + DIAS_SEMANA[w] + '">'
            + '<input type="checkbox" data-setor="' + esc(k) + '" data-dia="' + w + '"' + (on ? ' checked' : '') + '>' + DS_CURTO[w] + '</label>';
        }).join('') + '</div><div style="font-size:11px;color:var(--tinta-fraca);margin-top:3px">' + esc(descreverDias(c)) + '</div>'
        : '<span style="color:var(--tinta-fraca)">escolha a atividade</span>') + '</td>'
      + '<td><input type="number" min="0" max="50" style="width:90px" data-setor="' + esc(k) + '" data-campo="min" value="' + (c.min || 0) + '"' + dis + '></td>'
      + '<td><label style="display:flex;gap:6px;align-items:flex-start;font-size:12px;cursor:pointer"><input type="checkbox" data-setor="' + esc(k) + '" data-campo="intercalarAlmoco"'
      + (c.intercalarAlmoco ? ' checked' : '') + dis + '> Não fecha no almoço — intercalar</label></td>'
      + '<td>' + (c.modelo ? esc(rotuloEscalaSetor(g.nome)) : '<span style="color:var(--tinta-fraca)">pelo cargo</span>') + '</td>'
      + '<td>' + (g.n ? '' : '<button class="mini" data-rm-setor="' + esc(k) + '" aria-label="Remover setor ' + esc(g.nome) + '">remover</button>') + '</td></tr>';
  }).join('');
}

/**
 * Apaga equipe, setores, feriados acrescentados, meses gerados e o plano,
 * para começar a escala do zero. Os parâmetros da empresa ficam.
 */
function comecarDoZero() {
  if (!confirm('Apagar todos os dados da empresa "' + EMPRESA.nome + '" para começar do zero?\n\nAs outras empresas não são afetadas. Serão apagados: funcionários, setores, feriados acrescentados, meses de escala gerados e o andamento do plano.\nOs parâmetros (turnos, regras, datas da EC 141) ficam como estão.\n\nSe quiser guardar uma cópia antes, use "Salvar backup" na aba Parâmetros.')) return;
  var e = transacao(function () { ST.equipe = []; ST.setores = {}; ST.meses = {}; ST.feriadosExtras = []; ST.ferDesmarcados = []; ST.plano = {}; ST.basesHist = {}; return ''; }, 'a limpeza');
  if (e && !soMemoria(e)) { aviso('Nada foi apagado: ' + e + '.', 'err'); return; }
  ST.atual = null;
  if (el('#statusEscala')) el('#statusEscala').innerHTML = '';
  ['#grade', '#listaAuditoria'].forEach(function (s) { if (el(s)) el(s).innerHTML = '<p class="vazio">Nenhuma escala gerada ainda. Cadastre a equipe e clique em <b>Gerar escala</b>.</p>'; });
  ['#coberturaEscala', '#explicaEscala', '#legenda', '#notaEscala'].forEach(function (s) { if (el(s)) { el(s).innerHTML = s === '#notaEscala' ? el(s).innerHTML : ''; el(s).hidden = true; } });
  if (el('#bolhaAud')) el('#bolhaAud').hidden = true;
  if (el('#tituloEscala')) el('#tituloEscala').textContent = 'Escala';
  if (el('#regimeEscala')) el('#regimeEscala').textContent = '';
  fecharDia();
  desenharEquipe(); desenharFeriados(); desenharMeses(); desenharPlano(); desenharResumo();
  irPara('resumo');
  aviso('Pronto: tudo em branco. Comece cadastrando a equipe ou importando a planilha.', 'ok');
}


/* ----------------------------------------------------- seletor de empresa */
function desenharEmpresas() {
  var sel = el('#empresaSel'); if (!sel) return;
  sel.innerHTML = listaEmpresas().map(function (e) { return '<option value="' + esc(e.id) + '"' + (e.id === EMPRESA.id ? ' selected' : '') + '>' + esc(e.nome || '(empresa sem nome)') + '</option>'; }).join('');
}
/** Troca de empresa: salva a atual, abre a outra e redesenha tudo. */
/** Depois de desfazer uma alteração que não pôde ser gravada: redesenha o que mostra dados. */
function desenharTudoAposRestaurar() {
  ['desenharEmpresas', 'desenharEquipe', 'desenharFeriados', 'desenharRegime', 'desenharParams', 'desenharMeses', 'desenharPlano', 'desenharResumo', 'desenharRegras', 'desenharBarraComp', 'desenharSetores']
    .forEach(function (f) { try { if (typeof window !== 'undefined' && typeof window[f] === 'function') window[f](); } catch (x) {} });
}
function trocarEmpresa(id) {
  salvar();
  carregar(id);
  fecharDia();
  if (el('#statusEscala')) el('#statusEscala').innerHTML = '';
  ['#grade', '#listaAuditoria'].forEach(function (s) { if (el(s)) el(s).innerHTML = '<p class="vazio">Nenhuma escala gerada ainda para esta empresa.</p>'; });
  ['#coberturaEscala', '#explicaEscala', '#legenda', '#notaEscala'].forEach(function (s) { if (el(s)) el(s).hidden = true; });
  if (el('#bolhaAud')) el('#bolhaAud').hidden = true;
  desenharEmpresas(); desenharEquipe(); desenharFeriados(); desenharRegime(); desenharParams(); desenharMeses(); desenharPlano(); desenharResumo();
  irPara('resumo');
}
