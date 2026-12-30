/* ========================================================================
   AUDITOR INDEPENDENTE
   Confere a escala FINAL (depois do gerador, do solver e de edições
   manuais) a partir dos códigos de cada dia, do horário cadastrado e do
   histórico guardado, ligado pelo ID estável da pessoa. Não usa nenhuma
   marcação produzida pelo gerador. Classifica:
     vi   = violação de norma (bloqueia)
     pend = pendente de informação (bloqueia a versão final)
     op   = conflito com regra operacional da empresa
     al   = alerta, não bloqueia
   Nenhum resultado é "conforme": o melhor status é "apto para revisão do DP".
   ======================================================================== */
var STATUS_ROTULO = {
  apto: 'Apto para revisão do DP', pendente: 'Pendente de informação', conflito: 'Conflito operacional',
  violacao: 'Violação', inviavel: 'Inviável com as regras atuais', desatualizado: 'Desatualizada — gere de novo'
};
var AUD_TRAB_TRATADO = ['FER_COMP', 'FER_DOBRO', 'FER_59A'];

function audTrab(c) { return !!c && c !== 'DSR' && c !== 'F' && c !== 'FER' && c !== 'FOLGA_COMP' && c !== 'FORA' && c !== 'AUS'; }
function audRepouso(c) { return c === 'DSR' || c === 'F'; }
function audFora(c) { return c === 'FORA' || c === 'AUS'; }
function audIso(ano, mes, d) { var x = new Date(ano, mes - 1, d); return x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2) + '-' + ('0' + x.getDate()).slice(-2); }
function audDow(ano, mes, d) { return new Date(ano, mes - 1, d).getDay(); }
function audFase(ano, mes, d, cfg) { return faseNaData(ano, mes, d, cfg); }

/** Linha do mês anterior da MESMA pessoa (pelo ID estável). null se não houver. */
function audHistorico(id, ano, mes) {
  var m = mes - 1, a = ano; if (!m) { m = 12; a--; }
  var k = a + '-' + ('0' + m).slice(-2), linhas = ST.meses[k];
  if (!id || !linhas) return null;
  for (var i = 0; i < linhas.length; i++) if (linhas[i].id && linhas[i].id === id) return { ano: a, mes: m, row: linhas[i] };
  return null;
}

/** Pré-checagem de capacidade do setor (matemática, antes de qualquer escala). */
function preChecarSetor(nome, membros, ano, mes, cfg, feriados) {
  var c = configDoSetor(nome), out = [];
  if (!membros.length) return out;
  var max = Math.max(0, parseInt(cfg.maxFolgaMesmoSetor, 10) || 1), min = c ? Math.max(0, parseInt(c.min, 10) || 0) : 0;
  var abre = function (d) {
    if (!c) return true;
    var w = audDow(ano, mes, d);
    if (!operaNoDia(c, w)) return false;
    return !(diasDoSetor(c).length < 7 && feriados.indexOf(audIso(ano, mes, d)) !== -1);
  };
  var rod = membros.filter(function (l) { return l.escala !== '12x36'; });
  var n = diasNoMes(ano, mes);
  if (min && membros.length < min) out.push({ tipo: 'pessoas', txt: 'o setor "' + nome + '" tem ' + membros.length + ' pessoa(s) e o mínimo trabalhando por dia é ' + min + '.' });
  if (membros.length === 1 && c && diasDoSetor(c).length === 7) out.push({ tipo: 'unico', grau: 'al', txt: 'o setor "' + nome + '" funciona todos os dias com 1 pessoa: nos dias de repouso dela o setor para. Precisa de folguista ou de decisão da empresa.' });
  // Semanas inteiras: repousos que precisam cair em dias de funcionamento x vagas.
  for (var seg = 1 + ((8 - audDow(ano, mes, 1)) % 7); seg + 6 <= n; seg += 7) {
    var op = [], fech = 0;
    for (var d = seg; d <= seg + 6; d++) { if (abre(d)) op.push(d); else fech++; }
    var exig = repousosLegaisSemana(ano, mes, seg + 6, cfg);
    var precisa = rod.length * Math.max(0, exig - fech);
    var vagas = op.length * Math.max(0, Math.min(max, rod.length - min));
    if (rod.length > 1 && precisa > vagas) {
      out.push({ tipo: 'folgas', semana: seg, txt: 'semana de ' + diaCurto(ano, mes, seg) + ' a ' + diaCurto(ano, mes, seg + 6) + ': '
        + rod.length + ' pessoa(s) × ' + Math.max(0, exig - fech) + ' repouso(s) em dia de funcionamento = ' + precisa + ' folgas, mas só cabem '
        + vagas + ' (' + op.length + ' dias × ' + Math.max(0, Math.min(max, rod.length - min)) + ' por dia, com máximo de ' + max + ' de folga e mínimo de ' + min + ' trabalhando).' });
      break;
    }
  }
  // Domingos: cada perfil precisa de 1 domingo livre a cada (k+1).
  if (!c || operaNoDia(c, 0)) {
    var vagaDom = Math.max(0, Math.min(max, rod.length - min));
    for (var L = 2; L <= 4; L++) {
      var precisaD = 0;
      rod.forEach(function (l) { precisaD += Math.floor(L / (maxDomingosPerfil(l.perfil) + 1)); });
      if (rod.length > 1 && precisaD > L * vagaDom) {
        out.push({ tipo: 'domingo', txt: 'em cada ' + L + ' domingos seguidos, a regra dominical exige ' + precisaD + ' domingo(s) de repouso somando a equipe, mas só cabem '
          + (L * vagaDom) + ' (' + vagaDom + ' por domingo).' });
        break;
      }
    }
  }
  return out;
}

/** Audita UMA linha. Devolve a lista de problemas. */
function auditarLinha(l, ano, mes, feriados, cfg) {
  var P = [], n = l.codigos.length, c = l.codigos;
  var add = function (id, grau, txt, dias, extra) { var rg = regra(id); P.push({ regra: id, grau: grau || (rg ? rg.sev : 'al'), txt: txt, dias: dias || [], lei: (extra || '') + (rg ? (extra ? ' · ' : '') + rg.ref : '') }); };
  var trabDias = function (a, b) { var o = []; for (var d = Math.max(1, a); d <= Math.min(n, b); d++) if (audTrab(c[d - 1])) o.push(d); return o; };
  var H = audHistorico(l.id, ano, mes), hc = H ? H.row.codigos : null, nh = hc ? hc.length : 0;
  var cod = function (d) { return d >= 1 ? c[d - 1] : (hc ? hc[nh + d - 1] : null); };
  var contrato = l.contrato || { ini: 1, fim: n };
  var veioAntes = contrato.ini === 1;          // já estava empregado no dia 1
  var semHist = veioAntes && !H;
  var horas = l.horasDia || [], horasAnt = H && H.row.horas ? H.row.horas : null;
  var art8 = !!l.art8, esc12 = function (d) { return l.escalaDia[Math.min(n, Math.max(1, d)) - 1] === '12x36'; };
  var pend01 = [];

  // ---- R15: 6x1 na vigência
  var d6 = []; for (var d = 1; d <= n; d++) if (l.escalaDia[d - 1] === '6x1' && audFase(ano, mes, d, cfg) >= 1 && !audFora(c[d - 1])) d6.push(d);
  if (d6.length) add('R15', 'vi', 'Escala 6x1 na vigência da EC 141 (' + faixasTxt(ano, mes, d6) + '): com 1 repouso por semana não cumpre os 2 exigidos.', d6);

  // ---- R01/R02: repousos por semana (seg–dom), com a semana que vem do mês anterior
  for (var seg = 1 - ((audDow(ano, mes, 1) + 6) % 7); seg <= n; seg += 7) {
    var dom = seg + 6;
    if (esc12(dom)) continue;
    if (seg < 1 && !hc) { if (semHist) pend01.push('semana de ' + diaCurto(ano, mes, seg) + ' a ' + diaCurto(ano, mes, dom)); continue; }
    var rep = [], fora = false, trab = [];
    for (var x = seg; x <= dom && x <= n; x++) { var k = cod(x); if (audFora(k) || k == null) fora = true; if (audRepouso(k)) rep.push(x); if (audTrab(k)) trab.push(x); }
    if (fora) continue;
    var exig = repousosLegaisSemana(ano, mes, dom, cfg);
    if (dom > n) {   // semana termina no mês seguinte: só aponta se já não há como cumprir
      var restam = dom - n;
      if (rep.length + restam < exig) add('R01', 'vi', 'Semana de ' + diaCurto(ano, mes, seg) + ' a ' + diaCurto(ano, mes, dom) + ': ' + rep.length + ' repouso(s) até o fim do mês e só ' + restam + ' dia(s) no mês seguinte para chegar a ' + exig + '.', trab);
      continue;
    }
    if (rep.length < exig) {
      add(cfg.regimeCompensatorioCCT && audFase(ano, mes, dom, cfg) >= 1 ? 'R02' : 'R01', 'vi',
        'Semana de ' + diaCurto(ano, mes, seg) + ' a ' + diaCurto(ano, mes, dom) + (seg < 1 ? ' (começa no mês anterior)' : '') + ': '
        + rep.length + ' repouso(s)' + (rep.length ? ' (' + rep.map(function (q) { return diaCurto(ano, mes, q); }).join(', ') + ')' : '') + '; o mínimo é ' + exig + '.',
        trab.filter(function (q) { return q >= 1; }));
    }
  }
  if (cfg.regimeCompensatorioCCT) {
    var diasVig = 0, repVig = 0;
    for (var v = contrato.ini; v <= contrato.fim; v++) if (audFase(ano, mes, v, cfg) >= 1 && !audFora(c[v - 1])) { diasVig++; if (audRepouso(c[v - 1])) repVig++; }
    var minCCT = minimoRepousosCCT(diasVig);
    if (diasVig && repVig < minCCT && !esc12(n)) add('R02', 'vi', 'Regime compensatório: ' + repVig + ' repousos em ' + diasVig + ' dias de vigência no mês; o mínimo é ' + minCCT + ' (⌈2 × ' + diasVig + ' ÷ 7⌉). Confira também se o instrumento coletivo está válido.');
  }

  // ---- R03: dias seguidos, com o fim do mês anterior
  var lim = limiteDiasSeguidos(cfg), run = 0, iniRun = 1;
  if (hc) for (var h = nh - 1; h >= 0 && audTrab(hc[h]); h--) run++;
  else if (semHist && audTrab(c[0])) pend01.push('dias seguidos no início do mês');
  iniRun = 1 - run;
  for (var i = 1; i <= n + 1; i++) {
    if (i <= n && audTrab(c[i - 1])) { if (!run) iniRun = i; run++; continue; }
    if (run > lim) add('R03', 'vi', run + ' dias seguidos de trabalho, de ' + diaCurto(ano, mes, iniRun) + ' a ' + diaCurto(ano, mes, i - 1) + (iniRun < 1 ? ' (contando o fim do mês anterior)' : '') + '; o máximo é ' + lim + '.', intervaloDias(Math.max(1, iniRun), i - 1));
    run = 0;
  }

  // ---- R04/R05/R06: domingos, pelo perfil
  var perfil = l.perfil, kMax = maxDomingosPerfil(perfil), idR = perfil === 'mulher' ? 'R04' : perfil === 'comercio' ? 'R05' : perfil === 'demais' ? 'R06' : 'R04';
  var seqD = 0, iniSeq = null, domsAnt = [];
  if (hc) { for (var dh = 1; dh <= nh; dh++) if (new Date(H.ano, H.mes - 1, dh).getDay() === 0) domsAnt.push(hc[dh - 1]); for (var q = domsAnt.length - 1; q >= 0 && audTrab(domsAnt[q]); q--) seqD++; }
  var domsTrabSeq = [], reportado = false;
  for (var dd = 1; dd <= n; dd++) {
    if (audDow(ano, mes, dd) !== 0) continue;
    if (audTrab(c[dd - 1])) {
      if (!seqD && !hc && semHist && !domsTrabSeq.length && dd <= 7) pend01.push('domingos seguidos no início do mês');
      seqD++; domsTrabSeq.push(dd);
      if (seqD > kMax && !reportado) {
        var txtD = seqD + ' domingos seguidos trabalhados (' + domsTrabSeq.map(function (z) { return diaCurto(ano, mes, z); }).join(', ') + (seqD > domsTrabSeq.length ? ', mais ' + (seqD - domsTrabSeq.length) + ' no mês anterior' : '') + '). ';
        if (!perfil) add('P02', 'pend', txtD + 'Sexo não informado: pela regra mais protetiva (mulher), o máximo é 1. Informe o sexo.', domsTrabSeq.slice());
        else add(idR, null, txtD + (perfil === 'mulher' ? 'Mulher: revezamento quinzenal — nunca 2 domingos seguidos.' : perfil === 'comercio' ? 'Comércio: ao menos 1 domingo de repouso a cada 3 semanas (máximo 2 seguidos).' : 'Demais atividades: preferencialmente 1 domingo de repouso a cada 4 semanas.'), domsTrabSeq.slice());
        reportado = true;
      }
    } else if (!audFora(c[dd - 1])) { seqD = 0; domsTrabSeq = []; reportado = false; }
    else { seqD = 0; domsTrabSeq = []; reportado = false; }
  }
  if (!perfil) add('P02', 'pend', 'Sexo não informado: a regra de domingos (art. 386 da CLT para mulheres; Lei 10.101 no comércio) depende dele. O app não presume.');

  // ---- horas: diárias, semanais, 12x36
  var jor = l.jornadaDia || [];
  if (!art8) {
    var heDias = [], heViol = [], exced = 0;
    for (var hd = 1; hd <= n; hd++) {
      if (!audTrab(c[hd - 1]) || esc12(hd)) continue;
      var e = (horas[hd - 1] || 0) - (jor[hd - 1] || 0);
      if (e > 0.01) { heDias.push(hd); exced += e; if (e > LEI.horasExtrasDia + 0.01) heViol.push(hd); }
    }
    if (heViol.length) add('R08', 'vi', 'Horário de ' + fmtHoras(horas[heViol[0] - 1]) + ' por dia contra jornada de ' + fmtHoras(jor[heViol[0] - 1]) + ': mais de 2h extras em ' + faixasTxt(ano, mes, heViol) + '.', heViol);
    else if (heDias.length) add('R08', 'al', 'Horas além da jornada contratual em ' + heDias.length + ' dia(s): ' + fmtHoras(exced) + ' no mês (' + fmtHoras(exced / heDias.length) + ' por dia). Hora extra ou compensação: confira o acordo.', heDias);
    for (var s2 = 1 - ((audDow(ano, mes, 1) + 6) % 7); s2 <= n; s2 += 7) {
      var d2 = s2 + 6;
      if (esc12(Math.min(n, d2))) continue;
      var tot = 0, antes = 0, dTrab = [];
      for (var y = s2; y <= d2 && y <= n; y++) {
        if (y < 1) { if (hc && audTrab(hc[nh + y - 1])) { var hv = horasAnt ? +horasAnt[nh + y - 1] || 0 : (horas.filter(Boolean)[0] || 8); tot += hv; antes += hv; } continue; }
        if (audTrab(c[y - 1])) { tot += horas[y - 1] || 0; dTrab.push(y); }
      }
      var faseS = audFase(ano, mes, d2, cfg), limS = l.parcial ? Math.min(LEI.limiteSemanalParcial, LEI.limiteSemanal[faseS]) : LEI.limiteSemanal[faseS];
      if (tot > limS + 0.01) add('R07', 'vi', 'Semana de ' + diaCurto(ano, mes, s2) + ' a ' + diaCurto(ano, mes, d2) + ': ' + fmtHoras(tot) + ' de trabalho' + (antes ? ' (' + fmtHoras(antes) + ' no mês anterior)' : '') + ', acima de ' + limS + 'h — excedente de ' + fmtHoras(tot - limS) + '.', dTrab);
    }
    if (esc12(n)) {
      var hMes = 0, limMes = 0;
      for (var z = 1; z <= n; z++) { if (audFora(c[z - 1])) continue; limMes += LEI.limiteSemanal[audFase(ano, mes, z, cfg)] / 7; if (audTrab(c[z - 1])) hMes += horas[z - 1] || 0; }
      if (hMes > limMes + 0.01) add('R11', 'al', fmtHoras(hMes) + ' no mês contra média permitida de ' + fmtHoras(limMes) + ' = ' + limMes.toFixed(2).replace('.', ',') + 'h (limite semanal × dias ÷ 7): excedente de ' + fmtHoras(hMes - limMes) + ' a compensar ou pagar como extra, conforme o instrumento coletivo.');
    }
  } else add('P05', 'pend', 'Exceção do art. 8º (nível superior + remuneração ≥ 2,5 × teto do RGPS): horas não conferidas. Os 2 repousos continuam valendo. Caso especial não homologado: encaminhar ao DP.');

  // ---- R09: descanso entre jornadas (11h + 24h por repouso semanal)
  var hr = l.horario;
  if (hr) {
    var iniM = minutosDe(hr.ini), dur = Math.round((hr.span || 0) * 60), ult = null, rep24 = 0, ruim = [], ruim36 = [];
    for (var t = 1; t <= n; t++) {
      if (audTrab(c[t - 1])) {
        if (ult !== null) {
          var gap = (t - ult) * 1440 - dur, req = LEI.interjornadaHoras * 60 + rep24 * 1440;
          if (gap < req) ruim.push(t);
          if (esc12(t) && gap < 36 * 60) ruim36.push(t);
        }
        ult = t; rep24 = 0;
      } else if (audRepouso(c[t - 1])) rep24++;
    }
    if (ruim.length) add('R09', 'vi', 'Descanso entre o fim de uma jornada e o início da seguinte abaixo de 11h (mais 24h por repouso semanal no meio): ' + faixasTxt(ano, mes, ruim) + '. Horário ' + hr.ini + '–' + hr.fim + '.', ruim);
    if (ruim36.length) add('R11', 'al', '12x36 com menos de 36h de descanso entre plantões: ' + faixasTxt(ano, mes, ruim36) + '.', ruim36);
    // ---- R10: intervalo
    if (!esc12(n)) {
      if (hr.liq > 6 && hr.intervalo < 60) add('R10', hr.intervalo >= 30 ? 'al' : 'vi', 'Intervalo de ' + hr.intervalo + ' min para jornada de ' + fmtHoras(hr.liq) + ': o mínimo é 1h' + (hr.intervalo >= 30 ? ' (30 min só com norma coletiva).' : '.'));
      else if (hr.liq > 4 && hr.intervalo < 15) add('R10', 'vi', 'Jornada de ' + fmtHoras(hr.liq) + ' exige pausa de 15 min.');
    }
  }

  // ---- R12: dia de fechamento
  var fech = []; for (var f2 = 1; f2 <= n; f2++) if (audTrab(c[f2 - 1]) && l.opera && l.opera.length && !l.opera[f2 - 1]) fech.push(f2);
  if (fech.length) add('R12', 'vi', 'Escalado em dia em que o setor não funciona: ' + faixasTxt(ano, mes, fech) + '. Só com exceção autorizada.', fech);

  // ---- R13/R14/P04: feriados
  var semTrat = [], dobroPend = [], dobro = [], comFer = [];
  for (var fd = 1; fd <= n; fd++) {
    if (feriados.indexOf(audIso(ano, mes, fd)) === -1 || !audTrab(c[fd - 1])) continue;
    comFer.push(fd);
    if (AUD_TRAB_TRATADO.indexOf(c[fd - 1]) === -1) semTrat.push(fd);
    else if (c[fd - 1] === 'FER_DOBRO') (cfg.politicaFeriado === 'dobro' ? dobro : dobroPend).push(fd);
  }
  if (semTrat.length) add('R13', 'vi', 'Feriado trabalhado sem compensação nem pagamento em dobro: ' + faixasTxt(ano, mes, semTrat) + '.', semTrat);
  if (dobroPend.length) add('P04', 'pend', 'Feriado trabalhado em ' + faixasTxt(ano, mes, dobroPend) + ' sem folga compensatória neste mês: compensar no prazo da CCT ou pagar em dobro. Decisão do DP.', dobroPend);
  if (dobro.length) add('R13', 'al', 'Feriado de ' + faixasTxt(ano, mes, dobro) + ' a pagar em dobro (política da empresa).', dobro);
  if (comFer.length && l.comercio) add('R14', 'al', 'Comércio aberto em feriado (' + faixasTxt(ano, mes, comFer) + '): depende de autorização em convenção coletiva, salvo exceções da portaria.', comFer);

  // ---- P03: escala não confirmada
  if (!l.confirmada) add('P03', 'pend', 'Escala ' + (ROTULO_ESCALA[l.escalaOriginal] || l.escalaOriginal) + ' sugerida pelo ' + (l.sugestaoPor || 'cargo') + '. Confirme a escala do contrato na aba Equipe antes de usar.');
  if (pend01.length) add('P01', 'pend', 'Sem a escala de ' + MESES[(mes + 10) % 12] + ' desta pessoa, não dá para comprovar: ' + pend01.filter(function (v, i, a) { return a.indexOf(v) === i; }).join('; ') + '. Gere o mês anterior ou informe o histórico.');
  return P;
}

/** Problemas por setor: folgas simultâneas, mínimo trabalhando, almoço. */
function auditarSetores(res, ano, mes, cfg) {
  var grupos = {}, ordem = [], out = [];
  res.linhas.forEach(function (l) { var k = chaveSetor(l.setor); if (!k) return; if (!grupos[k]) { grupos[k] = []; ordem.push(k); } grupos[k].push(l); });
  var max = Math.max(0, parseInt(cfg.maxFolgaMesmoSetor, 10) || 1);
  ordem.forEach(function (k) {
    var g = grupos[k], nome = g[0].setor, c = configDoSetor(nome), min = c ? Math.max(0, parseInt(c.min, 10) || 0) : 0;
    var pre = preChecarSetor(nome, g, ano, mes, cfg, res.feriados);
    var excesso = [], falta = [];
    for (var d = 1; d <= res.dias; d++) {
      if (!g[0].opera || !g[0].opera[d - 1]) continue;
      // 5x2 fixa (setor fecha no fim de semana) e feriado não trabalhado não contam como folga simultânea
      var at = g.filter(function (l) { return !audFora(l.codigos[d - 1]) && l.codigos[d - 1] !== 'FER' && (l.escalaDia ? l.escalaDia[d - 1] : l.escala) !== '5x2'; });
      var tr = at.filter(function (l) { return audTrab(l.codigos[d - 1]); });
      if (g.length > 1 && at.length - tr.length > max) { var fol = at.filter(function (l) { return !audTrab(l.codigos[d - 1]); }); excesso.push({ dia: d, nomes: fol.map(function (l) { return l.nome; }), ids: fol.map(function (l) { return l.id; }) }); }
      var trTodos = g.filter(function (l) { return audTrab(l.codigos[d - 1]); }).length;   // cobertura conta todo mundo
      if (min && trTodos < min) falta.push({ dia: d, tem: trTodos });
    }
    out.push({ setor: nome, chave: k, pessoas: g.length, max: max, min: min, pre: pre, excesso: excesso, falta: falta,
               inviavel: pre.filter(function (p) { return p.grau !== 'al'; }).length > 0 });
    excesso.forEach(function (x) {
      g.forEach(function (l) {
        var pos = x.ids.indexOf(l.id);
        if (pos === -1) return;
        l.problemas.push({ regra: 'O01', grau: 'op', dias: [x.dia], txt: 'Folga no mesmo dia que colega(s) do setor "' + nome + '" em ' + diaCurto(ano, mes, x.dia) + ' (' + x.nomes.filter(function (z, j) { return j !== pos; }).join(', ') + '): passa do máximo de ' + max + ' por dia.', lei: 'regra da empresa (aba Parâmetros)' });
      });
    });
  });
  return out;
}

/** Cobertura do almoço no tempo: minutos em que ninguém do setor está trabalhando. */
function auditarAlmocoTemporal(res, ano, mes) {
  var out = [], vistos = {};
  res.linhas.forEach(function (l0) {
    var k = chaveSetor(l0.setor), c = configDoSetor(l0.setor);
    if (!k || vistos[k] || !c || !c.intercalarAlmoco) return;
    vistos[k] = true;
    var g = res.linhas.filter(function (l) { return chaveSetor(l.setor) === k && l.horario; }), dias = {};
    for (var d = 1; d <= res.dias; d++) {
      if (!l0.opera || !l0.opera[d - 1]) continue;
      var tr = g.filter(function (l) { return audTrab(l.codigos[d - 1]) && l.escalaDia[d - 1] !== '12x36'; });
      if (!tr.length) continue;
      var a = Math.min.apply(null, tr.map(function (l) { return minutosDe(l.horario.ini); }));
      var b = Math.max.apply(null, tr.map(function (l) { return minutosDe(l.horario.ini) + Math.round(l.horario.span * 60); }));
      var vazio = [];
      for (var m = a; m < b; m += 5) {
        var pres = tr.filter(function (l) {
          var i0 = minutosDe(l.horario.ini), i1 = i0 + Math.round(l.horario.span * 60);
          var inAlm = l.horario.intervalo > 0 && m >= l.horario.almocoIni && m < l.horario.almocoFim;
          return m >= i0 && m < i1 && !inAlm;
        }).length;
        if (!pres) vazio.push(m);
      }
      if (vazio.length) {
        var jan = hhmm(vazio[0]) + '–' + hhmm(vazio[vazio.length - 1] + 5);
        (dias[jan] = dias[jan] || []).push(d);
      }
    }
    out.push({ setor: l0.setor, vazios: Object.keys(dias).map(function (j) { return { janela: j, dias: dias[j] }; }) });
  });
  return out;
}

/** Audita a competência inteira e calcula os status. */
function auditarCompetencia(res, ano, mes, cfg) {
  res.linhas.forEach(function (l) { l.problemas = auditarLinha(l, ano, mes, res.feriados, cfg).concat(l.avisos || []); });
  res.setores = auditarSetores(res, ano, mes, cfg);
  res.almocoTemporal = auditarAlmocoTemporal(res, ano, mes);
  res.linhas.forEach(function (l) { l.status = statusDaLinha(l); });
  res.gerais = pendenciasGerais(ano, mes);
  res.status = statusGeral(res);
  return res;
}
function statusDaLinha(l) {
  var g = l.problemas.map(function (p) { return p.grau; });
  if (g.indexOf('vi') !== -1) return 'violacao';
  if (g.indexOf('pend') !== -1) return 'pendente';
  if (g.indexOf('op') !== -1) return 'conflito';
  return 'apto';
}
function statusGeral(res) {
  if (res.setores.some(function (s) { return s.inviavel; })) return 'inviavel';
  var st = res.linhas.map(function (l) { return l.status; });
  var temFaltaMin = res.setores.some(function (s) { return s.falta.length; });
  if (st.indexOf('violacao') !== -1) return 'violacao';
  if (st.indexOf('conflito') !== -1 || temFaltaMin) return 'conflito';
  if (st.indexOf('pendente') !== -1) return 'pendente';
  if ((res.gerais || []).some(function (p) { return p.grau === 'pend'; })) return 'pendente';
  return 'apto';
}
