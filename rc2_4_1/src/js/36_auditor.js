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

/** Linha do mês anterior da MESMA pessoa (pelo ID estável), da referência de histórico. null se não houver. */
function audHistorico(id, ano, mes) {
  var m = mes - 1, a = ano; if (!m) { m = 12; a--; }
  var ref = historicoReferencia(a, m), linhas = ref.linhas;
  if (!id || !linhas) return null;
  for (var i = 0; i < linhas.length; i++) if (linhas[i].id && linhas[i].id === id) return { ano: a, mes: m, row: linhas[i], origem: ref.origem };
  return null;
}

/** Pré-checagem de capacidade do setor (matemática, antes de qualquer escala). */
function preChecarSetor(nome, membros, ano, mes, cfg, feriados) {
  var c = configDoSetor(nome), out = [];
  if (!membros.length) return out;
  var max = limiteFolgaSetor(cfg), min = c ? Math.max(0, parseInt(c.min, 10) || 0) : 0;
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
        + vagas + ' (' + op.length + ' dias × ' + Math.max(0, Math.min(max, rod.length - min)) + ' por dia, com máximo de ' + rotuloLimiteFolga(max) + ' de folga e mínimo de ' + min + ' trabalhando).' });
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

/** N09 — Prazo de compensação de feriado comprovado: instrumento coletivo efetivo ou registro do DP (vigência e escopo). */
function prazoCompensacaoDe(cfg, ano, mes, setor) {
  if (cfg.prazoCompensacaoCCT > 0) return { dias: cfg.prazoCompensacaoCCT, fonte: 'instrumento coletivo' };
  var r = ST.enquadramento && ST.enquadramento.prazoFeriado;
  if (registroDPValido(r, ano, mes, setor) && r.dias > 0) return { dias: r.dias, fonte: 'registro do DP — ' + r.validador };
  return { dias: 0, fonte: '' };
}
function audSomaDias(iso, n) { var p = iso.split('-'); var d = new Date(+p[0], +p[1] - 1, +p[2] + n); return fmtData(d.getFullYear(), d.getMonth() + 1, d.getDate()); }
/** Obrigações ainda abertas no histórico do mês anterior (com data de origem). */
function obrigacoesAbertasDoHistorico(H) {
  if (!H) return [];
  if (Array.isArray(H.row.compensacoes)) return H.row.compensacoes.filter(function (o) { return o.status === 'aberta'; }).map(function (o) { return o.origem; });
  if (H.row.fcAbertos != null) { var o = []; for (var i = 0; i < H.row.fcAbertos; i++) o.push(fmtData(H.ano, H.mes, 1)); return o; }   // base real: data exata não informada → origem no 1º dia (mais restritivo)
  return parearCompensacoes(H.row.codigos, 0).semFolga.map(function (d) { return fmtData(H.ano, H.mes, d); });
}
/**
 * Pareia cada feriado compensado (FER_COMP) com UMA folga compensatória (FC)
 * exclusiva dentro do prazo (antes ou depois do feriado). Cada obrigação tem
 * ID estável (pessoa + data), origem, destino, prazo e situação:
 * compensada | aberta | vencida | entre_meses.
 */
function obrigacoesCompensacao(id, c, ano, mes, prazo, abertosAnt) {
  var n = c.length, ini = fmtData(ano, mes, 1), fim = fmtData(ano, mes, n);
  var orig = (abertosAnt || []).slice(), fc = [], usada = {};
  for (var d = 1; d <= n; d++) { if (c[d - 1] === 'FER_COMP') orig.push(fmtData(ano, mes, d)); if (c[d - 1] === 'FOLGA_COMP') fc.push(fmtData(ano, mes, d)); }
  orig.sort();
  var obrig = orig.map(function (o) {
    var lim = prazo > 0 ? audSomaDias(o, prazo) : '', ant = prazo > 0 ? audSomaDias(o, -prazo) : '';
    var dest = '';
    if (prazo > 0) for (var j = 0; j < fc.length; j++) if (!usada[fc[j]] && fc[j] >= ant && fc[j] <= lim) { dest = fc[j]; usada[fc[j]] = true; break; }
    if (!prazo) for (var q = 0; q < fc.length; q++) if (!usada[fc[q]]) { dest = fc[q]; usada[fc[q]] = true; break; }
    var st = dest ? (o < ini ? 'entre_meses' : 'compensada') : (prazo > 0 && lim <= fim ? 'vencida' : 'aberta');
    if (!dest && prazo > 0 && lim > fim) st = 'aberta';
    return { id: (id || '?') + ':' + o, origem: o, destino: dest, prazo: lim, status: st, tratamento: dest ? 'folga compensatória' : 'pendente (DP)' };
  });
  var orfas = fc.filter(function (x) { return !usada[x]; }).map(function (x) { return +x.slice(8); });
  return { obrig: obrig, orfas: orfas };
}

/** Audita UMA linha. Devolve a lista de problemas. */
function auditarLinha(l, ano, mes, feriados, cfg) {
  var P = [], n = l.codigos.length, c = l.codigos;
  var add = function (id, grau, txt, dias, extra) { var rg = regra(id); P.push({ regra: id, grau: grau || (rg ? rg.sev : 'al'), txt: txt, dias: dias || [], lei: (extra || '') + (rg ? (extra ? ' · ' : '') + rg.ref : '') }); };
  var trabDias = function (a, b) { var o = []; for (var d = Math.max(1, a); d <= Math.min(n, b); d++) if (audTrab(c[d - 1])) o.push(d); return o; };
  var H = audHistorico(l.id, ano, mes), hc = H ? H.row.codigos : null, nh = hc ? hc.length : 0;
  var cod = function (d) { return d >= 1 ? c[d - 1] : (hc ? hc[nh + d - 1] : null); };
  var contrato = l.contrato || { ini: 1, fim: n };
  // N05: admitido NO dia 1 da competência não tem mês anterior a comprovar (nada a pedir)
  var veioAntes = contrato.ini === 1 && !(l.admissao && l.admissao === audIso(ano, mes, 1));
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
  if (hc && H.row.seqDias != null) run = H.row.seqDias;   // base real informada pelo DP: sequência declarada até o último dia
  else if (hc) for (var h = nh - 1; h >= 0 && audTrab(hc[h]); h--) run++;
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
  if (hc && H.row.seqDomingos != null) seqD = H.row.seqDomingos;
  else if (hc) { for (var dh = 1; dh <= nh; dh++) if (new Date(H.ano, H.mes - 1, dh).getDay() === 0) domsAnt.push(hc[dh - 1]); for (var q = domsAnt.length - 1; q >= 0 && audTrab(domsAnt[q]); q--) seqD++; }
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

  // ---- R09/R16: descanso entre jornadas pelos horários ABSOLUTOS de início e fim (B02/B03),
  //      cruzando a virada com o histórico (que guarda os horários de cada dia trabalhado).
  var hr = l.horario;
  if (hr) {
    var iniM = minutosDe(hr.ini), dur = Math.round((hr.span || 0) * 60);
    var ultFim = null, rep24 = 0, ruim = [], ruim36 = [], ult12 = false, gapTxt = {};
    if (H) {
      var lastJ = -1, repDepois = 0;
      for (var hj = nh - 1; hj >= 0; hj--) { if (audTrab(hc[hj])) { lastJ = hj; break; } if (audRepouso(hc[hj])) repDepois++; }
      if (lastJ >= 0) {
        var tt = H.row.turnos && H.row.turnos[lastJ];
        if (tt && tt.length === 2) { ultFim = (lastJ - nh) * 1440 + tt[1]; rep24 = repDepois; ult12 = H.row.escala === '12x36'; }
        else if (lastJ >= nh - 2 && (audTrab(c[0]) || audTrab(c[1]))) pend01.push('descanso entre jornadas na virada (o histórico de ' + MESES[(mes + 10) % 12] + ' não tem os horários de início e fim)');
      }
    }
    for (var t = 1; t <= n; t++) {
      if (audTrab(c[t - 1])) {
        var ini0 = (t - 1) * 1440 + iniM;
        if (ultFim !== null) {
          var gap = ini0 - ultFim, req = LEI.interjornadaHoras * 60 + rep24 * 1440;
          if (gap < req) { ruim.push(t); gapTxt[t] = gap; }
          if ((esc12(t) || ult12) && gap < 36 * 60) { ruim36.push(t); gapTxt[t] = gap; }
        }
        ultFim = ini0 + dur; rep24 = 0; ult12 = esc12(t);
      } else if (audRepouso(c[t - 1])) rep24++;
    }
    var gtx = function (L) { return L.map(function (d) { return diaCurto(ano, mes, d) + ' (' + fmtHoras(Math.max(0, gapTxt[d]) / 60) + ' de descanso)'; }).join(', '); };
    if (ruim.length) add('R09', 'vi', 'Descanso entre o fim de uma jornada e o início da seguinte abaixo de 11h (mais 24h por repouso semanal no meio): ' + gtx(ruim) + '. Horário ' + hr.ini + '–' + hr.fim + (ruim[0] <= 2 ? '; a conta inclui o fim do mês anterior.' : '.'), ruim);
    if (ruim36.length) add('R16', 'vi', '12x36 com menos de 36h de descanso ininterrupto entre plantões: ' + gtx(ruim36) + '.', ruim36);
    // ---- R10: intervalo (B06) — validade do horário e base para redução
    var almIni = hr.almocoIni, almFim = hr.almocoFim, fimM = iniM + dur;
    if (hr.proprio && minutosDe(hr.ini) === minutosDe(hr.fim)) add('R10', 'vi', 'Horário inválido: entrada e saída iguais (' + hr.ini + ').');
    else if (!(hr.liq > 0)) add('R10', 'vi', 'Horário inválido: o intervalo (' + hr.intervalo + ' min) é igual ou maior que a duração ' + hr.ini + '–' + hr.fim + '.');
    else if (hr.intervalo > 0 && (almIni < iniM || almFim > fimM)) add('R10', 'vi', 'Intervalo de ' + (hr.almoco || hr.intervalo + ' min') + ' fora da jornada ' + hr.ini + '–' + hr.fim + '.');
    else if (!esc12(n)) {
      if (hr.liq > 6 && hr.intervalo < 60) {
        if (hr.intervalo < 30) add('R10', 'vi', 'Intervalo de ' + hr.intervalo + ' min para jornada de ' + fmtHoras(hr.liq) + ': o mínimo é 1h (30 min só com norma coletiva ou autorização).');
        else if (cfg.intervaloReduzidoCCT) add('R10', 'al', 'Intervalo reduzido para ' + hr.intervalo + ' min com base no instrumento coletivo validado (art. 611-A, III, CLT). Confira os requisitos da cláusula.');
        else add('R10', 'vi', 'Intervalo de ' + hr.intervalo + ' min para jornada de ' + fmtHoras(hr.liq) + ' sem base coletiva validada: o mínimo é 1h (art. 71). Redução a 30 min só com CCT/ACT (art. 611-A, III) ou autorização do MTE (art. 71, § 3º).');
      } else if (hr.liq > 4 && hr.intervalo < 15) add('R10', 'vi', 'Jornada de ' + fmtHoras(hr.liq) + ' exige pausa de 15 min.');
    }
  }
  // ---- P09: 12x36 precisa de instituição confirmada (acordo individual escrito, CCT ou ACT), com vigência e escopo (N04)
  var tem12 = l.escalaDia && l.escalaDia.indexOf('12x36') !== -1;
  if (tem12 && !registroDPValido(ST.enquadramento && ST.enquadramento.inst12x36, ano, mes, l.setor))
    add('P09', 'pend', 'Escala 12x36: o DP precisa registrar a instituição (acordo individual escrito, CCT ou ACT — art. 59-A da CLT) em Regras/CCT, com vigência que cubra ' + MESES[mes - 1] + '/' + ano + ' e escopo que inclua o setor "' + (l.setor || '—') + '". Selecionar o setor não basta.');
  // ---- P11 (N08): 12x36 só é suportada como 12h de trabalho por 36h de descanso
  if (tem12 && l.horario && Math.abs((l.horario.span || 0) - 12) > 0.01)
    add('P11', 'pend', 'Escala 12x36 com plantão de ' + fmtHoras(l.horario.span || 0) + ' (' + l.horario.ini + '–' + l.horario.fim + '): o art. 59-A prevê 12h de trabalho por 36h de descanso. Outra duração é outro regime, não suportado nesta versão — corrija o horário ou a escala. A escala fica em rascunho.');
  else if (tem12 && l.horario && !(l.horario.intervalo > 0))
    add('R10', 'al', 'Plantão 12x36 sem intervalo registrado: o intervalo deve ser concedido ou indenizado (art. 59-A, caput). Confira com o DP.');
  // ---- P10 (N02/N08): horário real acima do contrato ou do limite diário do instrumento coletivo
  if (!art8 && l.horario && l.horario.liq > 0) {
    var lq = l.horario.liq, nTrab = c.filter(function (x, i) { return audTrab(x) && !esc12(i + 1); }).length;
    if (nTrab && cfg.jornadaMaxCCT > 0 && lq > cfg.jornadaMaxCCT + 0.01)
      add('P10', 'pend', 'O instrumento coletivo aplicado limita a jornada a ' + fmtHoras(cfg.jornadaMaxCCT) + ' por dia, mas o horário cadastrado dá ' + fmtHoras(lq) + ' (' + l.horario.ini + '–' + l.horario.fim + '). Ajuste o horário ou o enquadramento: a divergência bloqueia a escala.', trabDias(1, n).filter(function (d) { return !esc12(d); }));
    else if (nTrab && l.cargaContrato > 0 && lq > l.cargaContrato + 0.01)
      add('P10', 'pend', 'Contrato de ' + (l.cargaSemanal ? fmtHoras(l.cargaSemanal) + ' por semana (' + fmtHoras(l.cargaContrato) + ' por dia)' : fmtHoras(l.cargaContrato) + ' por dia') + ', mas o horário cadastrado dá ' + fmtHoras(lq) + ' por dia. Horas acima do contrato todos os dias não são aceitas em silêncio: corrija o horário ou o contrato (DP).', trabDias(1, n).filter(function (d) { return !esc12(d); }));
  }
  // ---- P07 (N02): domingo vedado pelo instrumento coletivo
  if (cfg.domingoCCT === 'vedado') {
    var dv = []; for (var dz = 1; dz <= n; dz++) if (audDow(ano, mes, dz) === 0 && audTrab(c[dz - 1])) dv.push(dz);
    if (dv.length) add('P07', 'pend', 'O instrumento coletivo aplicado veda trabalho aos domingos, e há domingo trabalhado: ' + faixasTxt(ano, mes, dv) + '.', dv);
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
  // B04: "compensado" só vale com folga compensatória vinculada e exclusiva (com o que ficou aberto no mês anterior)
  // N09: cada feriado compensado é uma OBRIGAÇÃO com data de origem, prazo comprovado (CCT ou registro do DP) e folga de destino exclusiva
  var prazoC = prazoCompensacaoDe(cfg, ano, mes, l.setor);
  var abertosAnt = obrigacoesAbertasDoHistorico(H);
  var oc = obrigacoesCompensacao(l.id, c, ano, mes, prazoC.dias, abertosAnt);
  l.compensacoes = oc.obrig;
  var fcs = oc.obrig.filter(function (o) { return o.origem.slice(0, 7) === audIso(ano, mes, 1).slice(0, 7); });
  if (oc.obrig.length && !prazoC.dias)
    add('P04', 'pend', 'Feriado compensado (' + (fcs.length ? faixasTxt(ano, mes, fcs.map(function (o) { return +o.origem.slice(8); })) : 'obrigação vinda do mês anterior') + ') sem prazo de compensação comprovado: informe o prazo na CCT/ACT validada ou registre o prazo do DP em Regras/CCT. Sem prazo, a compensação não é aceita como cumprida.', fcs.map(function (o) { return +o.origem.slice(8); }));
  else {
    var venc = oc.obrig.filter(function (o) { return o.status === 'vencida'; }), aberta = oc.obrig.filter(function (o) { return o.status === 'aberta'; }), entre = oc.obrig.filter(function (o) { return o.status === 'entre_meses'; });
    var lst = function (L) { return L.map(function (o) { return brIso(o.origem) + (o.destino ? ' → folga ' + brIso(o.destino) : '') + ' (prazo ' + brIso(o.prazo) + ')'; }).join('; '); };
    if (venc.length) add('P04', 'pend', 'Feriado compensado FORA do prazo de ' + prazoC.dias + ' dia(s) (' + prazoC.fonte + '): ' + lst(venc) + '. Remarque a folga dentro do prazo ou decida o pagamento em dobro (DP).', venc.filter(function (o) { return o.origem.slice(0, 7) === audIso(ano, mes, 1).slice(0, 7); }).map(function (o) { return +o.origem.slice(8); }));
    if (aberta.length) add('P04', 'pend', 'Feriado trabalhado sem folga compensatória nesta competência: ' + lst(aberta) + '. Compensação entre competências não é suportada nesta versão: agende a FC neste mês ou decida o pagamento em dobro (DP).', aberta.filter(function (o) { return o.origem.slice(0, 7) === audIso(ano, mes, 1).slice(0, 7); }).map(function (o) { return +o.origem.slice(8); }));
    if (entre.length) add('P04', 'pend', 'Folga compensatória deste mês para feriado de ' + MESES[(mes + 10) % 12] + ' (' + lst(entre) + '): compensação entre competências não é suportada nesta versão. Confirme com o DP.', entre.map(function (o) { return +o.destino.slice(8); }));
  }
  var pc = { folgasOrfas: oc.orfas };
  if (pc.folgasOrfas.length) add('R13', 'al', 'Folga compensatória sem feriado trabalhado correspondente: ' + faixasTxt(ano, mes, pc.folgasOrfas) + '. Confira (não conta como repouso semanal).', pc.folgasOrfas);
  if (dobroPend.length) add('P04', 'pend', 'Feriado trabalhado em ' + faixasTxt(ano, mes, dobroPend) + ' sem folga compensatória neste mês: compensar no prazo da CCT ou pagar em dobro. Decisão do DP.', dobroPend);
  if (dobro.length) add('R13', 'al', 'Feriado de ' + faixasTxt(ano, mes, dobro) + ' a pagar em dobro (política da empresa).', dobro);
  if (comFer.length && l.comercio) {
    // B04/R14: comércio em feriado só com autorização em CCT validada e aplicável (Lei 10.101, art. 6º-A) ou exceção registrada pelo DP. Pagar em dobro não autoriza abrir.
    if (cfg.feriadoAutorizadoCCT) add('R14', 'al', 'Comércio aberto em feriado (' + faixasTxt(ano, mes, comFer) + ') com autorização na convenção coletiva validada e lei municipal informada (' + (cfg.__leiMunFeriado || 'ver instrumento') + '). Confira as condições da cláusula.', comFer);
    else if (registroDPValido(ST.enquadramento && ST.enquadramento.excFeriadoComercio, ano, mes, l.setor)) add('R14', 'al', 'Comércio aberto em feriado (' + faixasTxt(ano, mes, comFer) + ') por exceção registrada pelo DP (' + ST.enquadramento.excFeriadoComercio.base + ').', comFer);
    else add('R14', 'pend', 'Comércio escalado em feriado (' + faixasTxt(ano, mes, comFer) + ') sem autorização comprovada' + (cfg.__feriadoMotivo ? ' (' + cfg.__feriadoMotivo + ')' : '') + ': exige convenção coletiva validada com cláusula de feriados (Lei 10.101/2000, art. 6º-A) e a lei municipal, ou exceção específica registrada pelo DP. Pagar em dobro não autoriza a abertura.', comFer);
  }

  // ---- P03: escala não confirmada
  if (!l.confirmada) add('P03', 'pend', 'Escala ' + (ROTULO_ESCALA[l.escalaOriginal] || l.escalaOriginal) + ' sugerida pelo ' + (l.sugestaoPor || 'cargo') + '. Confirme a escala do contrato na aba Equipe antes de usar.');
  if (pend01.length) add('P01', 'pend', 'Sem a escala de ' + MESES[(mes + 10) % 12] + ' desta pessoa, não dá para comprovar: ' + pend01.filter(function (v, i, a) { return a.indexOf(v) === i; }).join('; ') + '. Gere o mês anterior ou informe o histórico.');
  return P;
}

/** Problemas por setor: folgas simultâneas, mínimo trabalhando, almoço. */
function auditarSetores(res, ano, mes, cfg) {
  var grupos = {}, ordem = [], out = [], nomes = {};
  res.linhas.forEach(function (l) { var k = chaveSetor(l.setor); if (!k) return; if (!grupos[k]) { grupos[k] = []; ordem.push(k); nomes[k] = l.setor; } grupos[k].push(l); });
  // B07: setor cadastrado (com atividade) aparece mesmo sem ninguém ativo no mês
  Object.keys(ST.setores || {}).sort().forEach(function (k) {
    var cs = ST.setores[k];
    if (!k || grupos[k] || !cs || !cs.modelo) return;
    grupos[k] = []; ordem.push(k); nomes[k] = cs.nome || k;
  });
  var max = limiteFolgaSetor(cfg);
  ordem.forEach(function (k) {
    var g = grupos[k], nome = nomes[k], c = configDoSetor(nome), min = c ? Math.max(0, parseInt(c.min, 10) || 0) : 0;
    var pre = preChecarSetor(nome, g, ano, mes, cfg, res.feriados);
    var opera = operacaoDoSetor(c, ano, mes, res.feriados, res.dias);
    // setor SEM cadastro em que todos são 5x2 fixa: o próprio quadro mostra que ele fecha no fim de semana
    if (!c && g.length && g.every(function (l) { return (l.escala || '') === '5x2'; })) for (var dd = 1; dd <= res.dias; dd++) { var wd = audDow(ano, mes, dd); if (wd === 0 || wd === 6) opera[dd - 1] = false; }
    if (!g.length) pre.push({ tipo: 'vazio', grau: min ? 'vi' : 'al', txt: 'o setor "' + nome + '" está cadastrado e funciona em ' + opera.filter(Boolean).length + ' dia(s) do mês, mas não tem ninguém ativo escalado' + (min ? ' (mínimo de ' + min + ' por dia).' : '.') });
    var excesso = [], falta = [];
    for (var d = 1; d <= res.dias; d++) {
      if (!opera[d - 1]) continue;
      // W06: TODO repouso em dia de funcionamento conta (inclusive 5x2 fixa). Só não contam: dia em que o setor
      // realmente fecha (não está em `opera`), feriado não trabalhado e afastamento/fora do contrato.
      var at = g.filter(function (l) { return !audFora(l.codigos[d - 1]) && l.codigos[d - 1] !== 'FER'; });
      var tr = at.filter(function (l) { return audTrab(l.codigos[d - 1]); });
      if (g.length > 1 && at.length - tr.length > max) { var fol = at.filter(function (l) { return !audTrab(l.codigos[d - 1]); }); excesso.push({ dia: d, nomes: fol.map(function (l) { return l.nome; }), ids: fol.map(function (l) { return l.id; }) }); }
      var trTodos = g.filter(function (l) { return audTrab(l.codigos[d - 1]); }).length;   // cobertura conta todo mundo
      if (min && trTodos < min) falta.push({ dia: d, tem: trTodos });
    }
    out.push({ setor: nome, chave: k, pessoas: g.length, max: max, min: min, pre: pre, excesso: excesso, falta: falta, vazio: !g.length,
               inviavel: pre.filter(function (p) { return p.grau !== 'al' && p.tipo !== 'vazio'; }).length > 0 });
    excesso.forEach(function (x) {
      g.forEach(function (l) {
        var pos = x.ids.indexOf(l.id);
        if (pos === -1) return;
        l.problemas.push({ regra: 'O01', grau: 'op', dias: [x.dia], txt: 'Folga no mesmo dia que colega(s) do setor "' + nome + '" em ' + diaCurto(ano, mes, x.dia) + ' (' + x.nomes.filter(function (z, j) { return j !== pos; }).join(', ') + '): passa do máximo de ' + rotuloLimiteFolga(max) + ' por dia.' + ((l.escalaDia ? l.escalaDia[x.dia - 1] : l.escala) === '5x2' ? ' A 5x2 fixa folga sábado e domingo, mas o setor funciona nesse dia: troque para 5x2 com rodízio, marque o dia como fechado no setor ou registre o aceite da exceção (regra interna).' : ''), lei: 'regra da empresa (aba Parâmetros)' });
      });
    });
  });
  return out;
}

/** Dias de funcionamento do setor no mês (dia da semana, feriado em setor que não abre todo dia, fechamento da empresa). */
function operacaoDoSetor(c, ano, mes, feriados, dias) {
  var o = [];
  for (var d = 1; d <= dias; d++) {
    var iso = audIso(ano, mes, d);
    o.push(!c || (operaNoDia(c, audDow(ano, mes, d)) && !(diasDoSetor(c).length < 7 && feriados.indexOf(iso) !== -1) && !ehFechamentoEmpresa(iso)));
  }
  return o;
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
  // B01: pendência de informação prevalece sobre conflito operacional (o status não decide a elegibilidade: ver motivosBloqueio)
  if (st.indexOf('pendente') !== -1) return 'pendente';
  if ((res.gerais || []).some(function (p) { return p.grau === 'pend' || p.grau === 'vi'; })) return 'pendente';
  if (st.indexOf('conflito') !== -1 || temFaltaMin) return 'conflito';
  if (res.setores.some(function (s) { return s.vazio && s.min; })) return 'conflito';
  return 'apto';
}
