/* ========================================================================
   SOLVER DE REPARO  (determinístico, busca local)
   Recebe a proposta do gerador e troca folgas de lugar DENTRO da mesma
   semana (seg–dom) — o total de repousos e de horas da semana não muda —
   minimizando, em ordem de prioridade:
     1. legalidade (repousos, dias seguidos, domingos por perfil, fechamento)
     2. cobertura mínima do setor
     3. regra interna de folgas simultâneas
   Nunca sacrifica um requisito legal por cobertura ou regra interna: os
   pesos são lexicográficos. O que não tiver solução fica para o auditor
   (módulo independente) apontar.
   ======================================================================== */
var PESO = { LEGAL: 1e6, PREF: 1e3, COBERTURA: 1e4, INTERNA: 1e2 };
var REPOUSO_SEMANAL = ['DSR', 'F'];

function ehTrabalhoCod(c) { return !!c && !ehDescanso(c); }
function ehRepousoSemanal(c) { return c === COD.DSR || c === COD.FOLGA_ESCALA; }
function ehAusenteCod(c) { return c === COD.FORA || c === COD.AUSENTE; }

/** Dia (1..n) da segunda-feira da semana do dia d; pode ser ≤ 0. */
function segundaDaSemana(ano, mes, d) { return d - ((diaSemana(ano, mes, d) + 6) % 7); }

/** Repousos exigidos na semana que termina no domingo (dia dom, pode passar do mês). */
function repousosLegaisSemana(ano, mes, dom, cfg) {
  var f = faseNaData(ano, mes, dom, cfg);
  if (f >= 1 && cfg.regimeCompensatorioCCT) return 1;
  return LEI.repousosPorSemana[f];
}
/**
 * Repousos que a semana precisa para a pessoa: o mínimo legal de DSR e, se for
 * maior, o necessário para não passar do limite semanal de horas com a jornada
 * dela (ex.: antes de 16/12/2026, 8h × 6 dias = 48h > 44h → 2 repousos).
 * A rotulagem DSR/F continua usando só o mínimo legal.
 */
function repousosNecessarios(it, ano, mes, dom, cfg) {
  return Math.max(repousosLegaisSemana(ano, mes, dom, cfg), 7 - maxDiasPorHoras(it, ano, mes, dom, cfg));
}
/** Máximo de dias trabalhados na semana sem passar do limite semanal (44/42/40h) com a jornada da pessoa. */
function maxDiasPorHoras(it, ano, mes, dom, cfg) {
  if (it.escala === '12x36') return 7;
  var n = it.r.codigos.length, i = Math.min(n, Math.max(1, dom)) - 1;
  if (it.r.escalaDia[i] === '12x36') return 7;
  var h = (it.horario && it.horario.liq) || jornadaDoDia(it.r.escalaDia[i], cfg, it.r.fases[i], cargaDe(it.f));
  if (!(h > 0)) return 7;
  return Math.min(7, Math.floor(LEI.limiteSemanal[faseNaData(ano, mes, Math.max(1, Math.min(n, dom)), cfg)] / h + 1e-6));
}
function limiteDiasSeguidos(cfg) { return cfg.modoSimulacao ? (+cfg.limiteDiasConsecutivos || LEI.maxDiasConsecutivos) : Math.min(+cfg.limiteDiasConsecutivos || 99, LEI.maxDiasConsecutivos); }

/* ---------------------------------------------------- contexto do item */

/** Prepara o que o solver precisa saber de cada funcionário. */
function prepararItemSolver(it, ano, mes, feriados) {
  var n = it.r.codigos.length;
  it.sv = {
    fixo: it.escala === '12x36' || it.escala === '5x2',            // contrato fixo: não move
    feriado: [], opera: it.opera || [], perfil: perfilDominical(it.f),
    hist: it.estado && it.estado.anterior ? it.estado.anterior.codigos : null
  };
  for (var d = 1; d <= n; d++) it.sv.feriado.push(feriados.indexOf(fmtData(ano, mes, d)) !== -1);
}

/* ---------------------------------------------------- custo */

/** Dados fixos da competência para o custo legal (calculados uma vez por pessoa). */
function cacheLegal(it, ano, mes, cfg) {
  if (it.sv._cl) return it.sv._cl;
  var n = it.r.codigos.length, hist = it.sv.hist, nh = hist ? hist.length : 0, sem = [], parcial = null;
  for (var seg = segundaDaSemana(ano, mes, 1); seg <= n; seg += 7) {
    var dom = seg + 6;
    if (dom > n) { parcial = { seg: seg, exig: Math.min(repousosNecessarios(it, ano, mes, dom, cfg), n - seg + 1) }; break; }
    if (seg < 1 && !hist) {
      // semana que começa no mês anterior sem histórico: só o limite de horas dentro do mês
      var precisa = dom - maxDiasPorHoras(it, ano, mes, dom, cfg);
      if (precisa > 0) sem.push({ seg: seg, dom: dom, ini: 1, exig: precisa, repH: 0, foraH: false, d12: false });
      continue;
    }
    var foraH = false, repH = 0;
    for (var d = seg; d < 1; d++) { var ch = hist[nh + d - 1]; if (ehAusenteCod(ch)) foraH = true; if (ehRepousoSemanal(ch)) repH++; }
    sem.push({ seg: seg, dom: dom, ini: Math.max(1, seg), exig: repousosNecessarios(it, ano, mes, dom, cfg), repH: repH, foraH: foraH,
               d12: it.r.escalaDia[Math.min(n, Math.max(1, dom)) - 1] === '12x36' });
  }
  var run = 0;
  if (hist) for (var h = nh - 1; h >= 0 && ehTrabalhoCod(hist[h]); h--) run++;
  var seqD = 0;
  if (hist) {
    var doms = [];
    for (var dh = 1; dh <= nh; dh++) if (new Date(ano, mes - 2, dh).getDay() === 0) doms.push(hist[dh - 1]);
    for (var q = doms.length - 1; q >= 0 && ehTrabalhoCod(doms[q]); q--) seqD++;
  }
  var domIdx = [];
  for (var dd = 1; dd <= n; dd++) if (diaSemana(ano, mes, dd) === 0) domIdx.push(dd - 1);
  it.sv._cl = { sem: sem, parcial: parcial, run: run, seqD: seqD, domIdx: domIdx, lim: limiteDiasSeguidos(cfg),
                k: maxDomingosPerfil(it.sv.perfil), peso: it.sv.perfil === 'demais' ? PESO.PREF : PESO.LEGAL };
  return it.sv._cl;
}

function custoLegalItem(it, ano, mes, cfg) {
  var c = it.r.codigos, n = c.length, sv = it.sv, custo = 0, K = cacheLegal(it, ano, mes, cfg);
  // (a) repousos por semana, inclusive a que começa no mês anterior (com histórico)
  for (var w = 0; w < K.sem.length; w++) {
    var S = K.sem[w], rep = S.repH, fora = S.foraH;
    for (var d = S.ini; d <= S.dom; d++) { var cod = c[d - 1]; if (cod === COD.FORA || cod === COD.AUSENTE) fora = true; else if (cod === COD.DSR || cod === COD.FOLGA_ESCALA) rep++; }
    if (fora || S.d12) continue;
    if (S.exig > rep) custo += (S.exig - rep) * PESO.LEGAL;
  }
  // Semana que termina no mês seguinte: prefere já cumprir os repousos aqui, para
  // o mês seguinte não herdar uma semana impossível de fechar no setor.
  if (K.parcial && it.r.escalaDia[n - 1] !== '12x36') {
    var repP = 0;
    for (var dp = K.parcial.seg; dp <= n; dp++) if (ehRepousoSemanal(c[dp - 1])) repP++;
    if (repP < K.parcial.exig) custo += (K.parcial.exig - repP) * (K.parcial.exig - repP) * PESO.INTERNA * 0.3;  // quadrático: distribui entre as pessoas
  }
  // (b) dias seguidos, com o fim do mês anterior
  var run = K.run, lim = K.lim;
  for (var i = 0; i < n; i++) {
    if (c[i] && !ehDescanso(c[i])) { run++; if (run > lim) custo += PESO.LEGAL; } else run = 0;
  }
  // (c) domingos seguidos trabalhados, conforme o perfil
  var seq = K.seqD;
  for (var q = 0; q < K.domIdx.length; q++) {
    var cd = c[K.domIdx[q]];
    if (cd && !ehDescanso(cd)) { seq++; if (seq > K.k) custo += K.peso; } else seq = 0;
  }
  // Projeção do mês seguinte: terminar o mês com a sequência de domingos no
  // limite obriga o 1º domingo do próximo mês a ser repouso — se a equipe
  // inteira terminar assim, o setor fica sem gente nesse domingo. Custo leve.
  if (seq >= K.k && sv.perfil !== 'demais') custo += PESO.INTERNA * 0.4;
  // (d) trabalho em dia de fechamento do setor
  if (sv.opera.length) for (var x = 0; x < n; x++) if (!sv.opera[x] && c[x] && !ehDescanso(c[x])) custo += PESO.LEGAL;
  return custo;
}

function custoSetorDia(g, d, regraSetor) {
  if (!regraSetor || !g[0].sv.opera[d]) return 0;
  var ativos = 0, trab = 0, trabAtivos = 0, custo = 0;
  for (var q = 0; q < g.length; q++) {
    var it = g[q], c = it.r.codigos[d], fx = it.r.escalaDia[d] === '5x2';
    var t = !!c && !ehDescanso(c);
    if (t) { trab++; if (!fx) trabAtivos++; }
    if (!(c === COD.FORA || c === COD.AUSENTE || c === COD.FER || fx)) ativos++;
  }
  var folga = ativos - trabAtivos;
  if (regraSetor.min && trab < regraSetor.min) custo += (regraSetor.min - trab) * PESO.COBERTURA;
  if (folga > regraSetor.max) custo += (folga - regraSetor.max) * PESO.INTERNA;
  return custo;
}
function custoSetor(g, ano, mes, cfg, regraSetor) {
  if (!regraSetor) return 0;
  var n = g[0].r.codigos.length, custo = 0;
  for (var d = 0; d < n; d++) custo += custoSetorDia(g, d, regraSetor);
  return custo;
}

/** Dias (índice) em que o setor tem custo (cobertura ou folgas demais). */
function diasRuinsSetor(g, regraSetor) {
  var out = {};
  if (!regraSetor) return out;
  var n = g[0].r.codigos.length;
  for (var d = 0; d < n; d++) {
    if (!g[0].sv.opera[d]) continue;
    var trab = 0, ativos = 0, trabAtivos = 0;
    for (var q = 0; q < g.length; q++) {
      var it = g[q], c = it.r.codigos[d], t = ehTrabalhoCod(c), fx = it.r.escalaDia[d] === '5x2';
      if (t) trab++;
      if (t && !fx) trabAtivos++;
      if (!(ehAusenteCod(c) || c === COD.FER || fx)) ativos++;
    }
    if ((regraSetor.min && trab < regraSetor.min) || (ativos - trabAtivos > regraSetor.max)) out[d] = true;
  }
  return out;
}

/**
 * Avaliador incremental: guarda o custo legal de cada pessoa e, a cada
 * movimento, recalcula só quem mudou (o custo legal de uma pessoa não
 * depende das outras). O custo do setor é recalculado inteiro (barato).
 */
function avaliadorGrupo(g, ano, mes, cfg, regraSetor) {
  var leg = g.map(function (it) { return custoLegalItem(it, ano, mes, cfg); });
  var soma = leg.reduce(function (x, y) { return x + y; }, 0);
  var n = g[0].r.codigos.length, sd = [], somaS = 0;
  for (var d = 0; d < n; d++) { sd.push(custoSetorDia(g, d, regraSetor)); somaS += sd[d]; }
  return {
    total: function () { return soma + somaS; },
    /** custo com as pessoas `idx` alteradas nos `dias`; devolve {custo, novos} sem gravar */
    testar: function (idx, dias) {
      var s2 = soma, novos = [], ns = [], s3 = somaS;
      for (var q = 0; q < idx.length; q++) { var v = custoLegalItem(g[idx[q]], ano, mes, cfg); novos.push(v); s2 += v - leg[idx[q]]; }
      for (var k = 0; k < dias.length; k++) { var vs = custoSetorDia(g, dias[k], regraSetor); ns.push(vs); s3 += vs - sd[dias[k]]; }
      return { custo: s2 + s3, novos: novos, dias: dias, ns: ns };
    },
    aceitar: function (idx, novos, tt) {
      for (var q = 0; q < idx.length; q++) { soma += novos[q] - leg[idx[q]]; leg[idx[q]] = novos[q]; }
      for (var k = 0; k < tt.dias.length; k++) { somaS += tt.ns[k] - sd[tt.dias[k]]; sd[tt.dias[k]] = tt.ns[k]; }
    },
    ruim: function (d) { return sd[d] > 0; },
    legal: function (i) { return leg[i]; }
  };
}

function custoGrupo(g, ano, mes, cfg, regraSetor) {
  var s = 0;
  g.forEach(function (it) { s += custoLegalItem(it, ano, mes, cfg); });
  return s + custoSetor(g, ano, mes, cfg, regraSetor);
}

/* ---------------------------------------------------- movimentos */

/** Pode receber trabalho no dia d (índice 0..n-1)? */
function podeTrabalhar(it, d) {
  var c = it.r.codigos[d];
  return !it.sv.fixo && ehRepousoSemanal(c) && !it.sv.feriado[d] && (!it.sv.opera.length || it.sv.opera[d]);
}
/** Pode virar repouso no dia e? */
function podeRepousar(it, e) {
  return !it.sv.fixo && it.r.codigos[e] === it.codTrab && !it.sv.feriado[e];
}
function mesmaSemana(ano, mes, a, b) { return segundaDaSemana(ano, mes, a + 1) === segundaDaSemana(ano, mes, b + 1); }

/**
 * Busca local determinística: troca um repouso por um dia de trabalho da
 * mesma semana (1 pessoa) e, quando trava, troca entre duas pessoas do
 * setor. Para quando não há melhora ou o custo chega a zero.
 */
/** O dia j pode voltar a ser de trabalho (não é feriado nem dia fechado). */
function podeTrabalharCod(it, j) { return !it.sv.feriado[j] && (!it.sv.opera.length || it.sv.opera[j]); }
function resolverGrupo(g, ano, mes, cfg, regraSetor, log) {
  var AV = avaliadorGrupo(g, ano, mes, cfg, regraSetor);
  var custo = AV.total(), n = g[0].r.codigos.length, tt;
  var inicial = custo;
  for (var rodada = 0; rodada < 4 && custo > 0; rodada++) {
    var melhorou = true, passos = 0;
    while (melhorou && custo > 0 && passos++ < 40) {
      melhorou = false;
      for (var a = 0; a < g.length; a++) {
        var it = g[a];
        if (it.sv.fixo) continue;
        for (var d = 0; d < n; d++) {
          if (!ehRepousoSemanal(it.r.codigos[d])) continue;
          for (var e = Math.max(0, d - 6); e <= Math.min(n - 1, d + 6); e++) {
            if (e === d || !mesmaSemana(ano, mes, d, e) || !podeRepousar(it, e)) continue;
            if (!(!it.sv.feriado[d] && (!it.sv.opera.length || it.sv.opera[d]))) continue;
            if (AV.legal(a) === 0 && !AV.ruim(d) && !AV.ruim(e)) continue;   // poda: nada a melhorar
            var cd = it.r.codigos[d];
            it.r.codigos[d] = it.codTrab; it.r.codigos[e] = cd;
            tt = AV.testar([a], [d, e]); var c2 = tt.custo;
            if (c2 < custo) { AV.aceitar([a], tt.novos, tt); custo = c2; melhorou = true; log.push({ it: it, de: d + 1, para: e + 1 }); break; }
            it.r.codigos[d] = cd; it.r.codigos[e] = it.codTrab;
          }
          // repouso que sobra na semana (o mínimo legal já está garantido,
          // inclusive com os dias do mês anterior) pode voltar a ser trabalho
          if (!melhorou && ehRepousoSemanal(it.r.codigos[d]) && podeTrabalharCod(it, d) && (AV.legal(a) > 0 || AV.ruim(d))) {
            var cx = it.r.codigos[d];
            it.r.codigos[d] = it.codTrab;
            tt = AV.testar([a], [d]); var c5 = tt.custo;
            if (c5 < custo) { AV.aceitar([a], tt.novos, tt); custo = c5; melhorou = true; log.push({ it: it, de: d + 1, para: 0 }); }
            else it.r.codigos[d] = cx;
          }
        }
      }
    }
    // semana final que cruza para o mês seguinte: um dia de trabalho pode virar
    // repouso antecipado, se isso destrava o setor na virada (custo decide).
    var segF = segundaDaSemana(ano, mes, 1); while (segF + 7 <= n) segF += 7;
    if (segF + 6 > n) {
      for (var a3 = 0; a3 < g.length; a3++) {
        var it3 = g[a3];
        if (it3.sv.fixo) continue;
        for (var d3 = Math.max(1, segF); d3 <= n; d3++) {
          if (!ehTrabalhoCod(it3.r.codigos[d3 - 1]) || it3.sv.feriado[d3 - 1]) continue;
          if (AV.legal(a3) === 0 && !AV.ruim(d3 - 1)) continue;
          var antes3 = it3.r.codigos[d3 - 1];
          it3.r.codigos[d3 - 1] = COD.FOLGA_ESCALA;
          tt = AV.testar([a3], [d3 - 1]); var c6 = tt.custo;
          if (c6 < custo) { AV.aceitar([a3], tt.novos, tt); custo = c6; log.push({ it: it3, de: 0, para: d3 }); }
          else it3.r.codigos[d3 - 1] = antes3;
        }
      }
    }
    // folga compensatória de feriado: pode andar para a frente (mesmo mês, dentro
    // da janela de compensação), atravessando semanas — não é repouso semanal.
    var janela = Math.max(1, parseInt(cfg.janelaCompensacao, 10) || 30);
    for (var a2 = 0; a2 < g.length && custo > 0; a2++) {
      var it2 = g[a2];
      if (it2.sv.fixo) continue;
      (it2.r.compensados || []).forEach(function (x) {
        if (custo <= 0) return;
        var j = x.folga - 1;
        if (it2.r.codigos[j] !== COD.FOLGA_COMP) return;
        for (var e2 = x.feriado; e2 < Math.min(n, x.feriado - 1 + janela); e2++) {
          if (e2 === j || !podeTrabalharCod(it2, j) || !ehTrabalhoCod(it2.r.codigos[e2]) || it2.sv.feriado[e2] || (it2.sv.opera.length && !it2.sv.opera[e2])) continue;
          if (AV.legal(a2) === 0 && !AV.ruim(j) && !AV.ruim(e2)) continue;
          var antes = it2.r.codigos[e2];
          it2.r.codigos[j] = it2.codTrab; it2.r.codigos[e2] = COD.FOLGA_COMP;
          tt = AV.testar([a2], [j, e2]); var c4 = tt.custo;
          if (c4 < custo) { AV.aceitar([a2], tt.novos, tt); custo = c4; log.push({ it: it2, de: j + 1, para: e2 + 1 }); x.folga = e2 + 1; return; }
          it2.r.codigos[j] = COD.FOLGA_COMP; it2.r.codigos[e2] = antes;
        }
      });
    }
    if (custo <= 0 || g.length < 2) break;
    // troca entre duas pessoas: A folga em e no lugar de d; B o contrário
    var trocou = false;
    for (var i = 0; i < g.length && !trocou; i++) for (var j = 0; j < g.length && !trocou; j++) {
      if (i === j) continue;
      var A = g[i], B = g[j];
      if (A.sv.fixo || B.sv.fixo) continue;
      // poda: a troca entre duas pessoas só ajuda num dia ruim do setor
      // ou para quem ainda tem custo legal
      var algumLegal = AV.legal(i) > 0 || AV.legal(j) > 0;
      for (var dd = 0; dd < n && !trocou; dd++) {
        if (!podeTrabalhar(A, dd) || !podeRepousar(B, dd)) continue;
        for (var ee = Math.max(0, dd - 6); ee <= Math.min(n - 1, dd + 6) && !trocou; ee++) {
          if (ee === dd || !mesmaSemana(ano, mes, dd, ee) || !podeRepousar(A, ee) || !podeTrabalhar(B, ee)) continue;
          if (!algumLegal && !AV.ruim(dd) && !AV.ruim(ee)) continue;
          var ca = A.r.codigos[dd], cb = B.r.codigos[ee];
          A.r.codigos[dd] = A.codTrab; A.r.codigos[ee] = ca;
          B.r.codigos[ee] = B.codTrab; B.r.codigos[dd] = cb;
          tt = AV.testar([i, j], [dd, ee]); var c3 = tt.custo;
          if (c3 < custo) { AV.aceitar([i, j], tt.novos, tt); custo = c3; trocou = true; log.push({ it: A, de: dd + 1, para: ee + 1 }, { it: B, de: ee + 1, para: dd + 1 }); }
          else { A.r.codigos[dd] = ca; A.r.codigos[ee] = A.codTrab; B.r.codigos[ee] = cb; B.r.codigos[dd] = B.codTrab; }
        }
      }
    }
    if (!trocou) break;
  }
  return { inicial: inicial, final: custo };
}

/* ---------------------------------------------------- domingos (EDF) */

/** Domingos seguidos trabalhados até o fim do mês anterior (pelo histórico). */
function domingosSeguidosAntes(it, ano, mes) {
  var hist = it.sv.hist, seq = 0;
  if (!hist) return 0;
  var doms = [];
  for (var d = 1; d <= hist.length; d++) if (new Date(ano, mes - 2, d).getDay() === 0) doms.push(hist[d - 1]);
  for (var q = doms.length - 1; q >= 0 && ehTrabalhoCod(doms[q]); q--) seq++;
  return seq;
}

/**
 * Planeja QUEM repousa em cada domingo do setor, por prazo: em cada domingo,
 * primeiro quem chegou ao limite de domingos seguidos do seu perfil
 * (obrigatório), depois — se ainda couber pela regra do setor — quem tem
 * menos folga até o limite. É o critério "prazo mais cedo primeiro", ótimo
 * para tarefas unitárias com capacidade por dia. Devolve, por pessoa, o
 * conjunto de domingos de repouso.
 */
function planejarDomingos(g, ano, mes, cfg, regraSetor) {
  var n = g[0].r.codigos.length, plano = {}, run = {};
  var rod = g.filter(function (it) { return !it.sv.fixo; });
  rod.forEach(function (it) { plano[it.i] = []; run[it.i] = domingosSeguidosAntes(it, ano, mes); });
  for (var d = 1; d <= n; d++) {
    if (diaSemana(ano, mes, d) !== 0) continue;
    var idx = d - 1;
    var ativos = g.filter(function (it) { return !ehAusenteCod(it.r.codigos[idx]); });
    if (!rod.length) break;
    var opera = !rod[0].sv.opera.length || rod[0].sv.opera[idx];
    if (!opera) { rod.forEach(function (it) { run[it.i] = 0; }); continue; }
    var fixosFolga = ativos.filter(function (it) { return it.sv.fixo && !ehTrabalhoCod(it.r.codigos[idx]); }).length;
    // Domingo de feriado: quem já está de repouso nele conta como repouso;
    // quem trabalharia pode ser posto de repouso se o prazo exigir.
    var fixosRep = rod.filter(function (it) { return it.sv.feriado[idx] && !ehAusenteCod(it.r.codigos[idx]) && !ehTrabalhoCod(it.r.codigos[idx]); });
    var cand = rod.filter(function (it) { return !ehAusenteCod(it.r.codigos[idx]) && fixosRep.indexOf(it) === -1; });
    fixosFolga += fixosRep.length;
    var cap = regraSetor ? Math.max(0, Math.min(regraSetor.max, ativos.length - (regraSetor.min || 0)) - fixosFolga) : Infinity;
    var folga = cand.map(function (it) { return { it: it, slack: maxDomingosPerfil(it.sv.perfil) - run[it.i] }; })
      .sort(function (a, b) { return a.slack - b.slack || plano[a.it.i].length - plano[b.it.i].length || run[b.it.i] - run[a.it.i] || a.it.i - b.it.i; });
    var escolhidos = fixosRep.slice();
    folga.forEach(function (x) {
      if (x.slack <= 0) escolhidos.push(x.it);                       // obrigatório (legal)
      else if (escolhidos.length - fixosRep.length < cap && regraSetor && !x.it.sv.feriado[idx]) escolhidos.push(x.it); // cabe pela regra do setor
    });
    rod.forEach(function (it) {
      if (ehAusenteCod(it.r.codigos[idx])) { run[it.i] = 0; return; }
      if (escolhidos.indexOf(it) !== -1) { plano[it.i].push(d); run[it.i] = 0; }
      else run[it.i]++;
    });
  }
  return plano;
}

/** Aplica o plano de domingos trocando o repouso de lugar dentro da semana. */
function aplicarPlanoDomingos(g, plano, ano, mes) {
  var n = g[0].r.codigos.length;
  var folgasNoDia = function (e) { return g.filter(function (o) { return !ehAusenteCod(o.r.codigos[e]) && !ehTrabalhoCod(o.r.codigos[e]); }).length; };
  g.forEach(function (it) {
    if (it.sv.fixo || !plano[it.i]) return;
    var c = it.r.codigos;
    for (var d = 1; d <= n; d++) {
      if (diaSemana(ano, mes, d) !== 0) continue;
      var dom = d - 1, quer = plano[it.i].indexOf(d) !== -1;
      var semana = []; for (var e = Math.max(0, dom - 6); e < dom; e++) semana.push(e);   // seg..sáb da mesma semana
      if (quer && it.sv.feriado[dom] && ehTrabalhoCod(c[dom])) {
        liberarFeriado(it, dom);                                  // domingo de feriado: repouso
      } else if (quer && c[dom] === it.codTrab) {
        // tira o repouso de um dia útil da semana (o de mais folgas no setor)
        var op = semana.filter(function (e) { return podeTrabalhar(it, e); })
          .sort(function (a, b) { return folgasNoDia(b) - folgasNoDia(a) || a - b; });
        if (op.length) { c[dom] = c[op[0]]; c[op[0]] = it.codTrab; }
        else c[dom] = COD.FOLGA_ESCALA;                           // sem troca possível: repouso a mais
      } else if (!quer && ehRepousoSemanal(c[dom]) && (!it.sv.opera.length || it.sv.opera[dom])) {
        // trabalha no domingo e repousa num dia útil (o de menos folgas)
        var op2 = semana.filter(function (e) { return podeRepousar(it, e); })
          .sort(function (a, b) { return folgasNoDia(a) - folgasNoDia(b) || a - b; });
        if (op2.length) { c[op2[0]] = c[dom]; c[dom] = it.codTrab; }
      }
    }
  });
}

/** Feriado que seria trabalhado vira repouso (FER); desfaz a folga compensatória dele. */
function liberarFeriado(it, idx) {
  var c = it.r.codigos, dia = idx + 1;
  c[idx] = COD.FER;
  (it.r.compensados || []).forEach(function (x) {
    if (x.feriado === dia && c[x.folga - 1] === COD.FOLGA_COMP) {
      var j = x.folga - 1;
      c[j] = (!it.sv.feriado[j] && (!it.sv.opera.length || it.sv.opera[j])) ? it.codTrab : COD.FOLGA_ESCALA;
    }
  });
  it.r.compensados = (it.r.compensados || []).filter(function (x) { return x.feriado !== dia; });
  it.r.feriadosEmDobro = (it.r.feriadosEmDobro || []).filter(function (d) { return d !== dia; });
}
/** Dia de trabalho vira repouso a mais (último recurso para cumprir a lei). */
function repousoExtra(it, idx) {
  if (it.sv.feriado[idx] && ehTrabalhoCod(it.r.codigos[idx])) liberarFeriado(it, idx);
  else if (ehTrabalhoCod(it.r.codigos[idx])) it.r.codigos[idx] = COD.FOLGA_ESCALA;
}

/**
 * Último recurso, depois da busca local: onde ainda houver violação legal
 * (dias seguidos, domingos, repousos da semana, trabalho em dia fechado),
 * insere repouso — a cobertura pode piorar, a lei não. O auditor mostra o
 * efeito na cobertura.
 */
function garantirLegal(it, ano, mes, cfg) {
  if (it.sv.fixo) return 0;
  var c = it.r.codigos, n = c.length, hist = it.sv.hist, nh = hist ? hist.length : 0, extra = 0;
  // dia fechado
  for (var x = 0; x < n; x++) if (ehTrabalhoCod(c[x]) && it.sv.opera.length && !it.sv.opera[x]) { repousoExtra(it, x); extra++; }
  // dias seguidos
  var lim = limiteDiasSeguidos(cfg), run = 0;
  if (hist) for (var h = nh - 1; h >= 0 && ehTrabalhoCod(hist[h]); h--) run++;
  for (var i = 0; i < n; i++) {
    if (!ehTrabalhoCod(c[i])) { run = 0; continue; }
    if (run + 1 > lim) { repousoExtra(it, i); extra++; run = 0; } else run++;
  }
  // domingos
  var k = maxDomingosPerfil(it.sv.perfil), seq = domingosSeguidosAntes(it, ano, mes);
  for (var d = 1; d <= n; d++) {
    if (diaSemana(ano, mes, d) !== 0) continue;
    if (ehAusenteCod(c[d - 1])) { seq = 0; continue; }
    if (ehTrabalhoCod(c[d - 1])) {
      if (seq + 1 > k && it.sv.perfil !== 'demais') { repousoExtra(it, d - 1); extra++; seq = 0; } else seq++;
    } else seq = 0;
  }
  // repousos da semana
  for (var seg = segundaDaSemana(ano, mes, 1); seg <= n; seg += 7) {
    var dom = seg + 6;
    if (dom > n) continue;
    var semHist = seg < 1 && !hist;
    var rep = 0, fora = false, trab = [];
    for (var q = semHist ? 1 : seg; q <= dom; q++) {
      var cod = q >= 1 ? c[q - 1] : hist[nh + q - 1];
      if (ehAusenteCod(cod)) fora = true;
      if (ehRepousoSemanal(cod)) rep++;
      if (q >= 1 && ehTrabalhoCod(cod) && !it.sv.feriado[q - 1]) trab.push(q - 1);
    }
    var falta = fora ? 0 : (semHist ? dom - maxDiasPorHoras(it, ano, mes, dom, cfg) : repousosNecessarios(it, ano, mes, dom, cfg)) - rep;
    for (var z = 0; z < falta && trab.length; z++) { var e = trab.pop(); c[e] = COD.FOLGA_ESCALA; extra++; }
  }
  return extra;
}

/**
 * Nome dos repousos depois das trocas: em cada semana, os primeiros
 * repousos até o número exigido são DSR (domingo primeiro); o que passar
 * é folga da escala (F).
 */
function rotularRepousos(it, ano, mes, cfg) {
  if (it.escala === '12x36') return;
  var c = it.r.codigos, n = c.length, hist = it.sv.hist, nh = hist ? hist.length : 0;
  for (var seg = segundaDaSemana(ano, mes, 1); seg <= n; seg += 7) {
    var dom = seg + 6, exig = repousosLegaisSemana(ano, mes, dom, cfg), dias = [];
    for (var d = seg; d <= dom; d++) {
      if (d < 1) { if (hist && hist[nh + d - 1] === COD.DSR) exig--; continue; }
      if (d > n) continue;
      if (ehRepousoSemanal(c[d - 1])) dias.push(d);
    }
    dias.sort(function (a, b) { return (diaSemana(ano, mes, b) === 0) - (diaSemana(ano, mes, a) === 0) || a - b; });
    dias.forEach(function (d, k) { c[d - 1] = k < exig ? COD.DSR : COD.FOLGA_ESCALA; });
  }
}

/** Aplica o solver a toda a competência. Devolve as folgas movidas. */
function resolverCompetencia(itens, ano, mes, feriados, cfg) {
  var grupos = {}, ordem = [], log = [], resumo = [];
  itens.forEach(function (it) {
    prepararItemSolver(it, ano, mes, feriados);
    var k = it.setor || ('__' + it.i);
    if (!grupos[k]) { grupos[k] = []; ordem.push(k); }
    grupos[k].push(it);
  });
  ordem.forEach(function (k, oi) {
    if (typeof PROGRESSO === 'function' && PROGRESSO) PROGRESSO(0.05 + 0.8 * oi / ordem.length, 1, 'Resolvendo setor ' + (oi + 1) + ' de ' + ordem.length);
    var g = grupos[k], c = k.indexOf('__') === 0 ? null : configDoSetor(g[0].f.setor);
    var regraSetor = (g.length > 1 || (c && +c.min)) ? regraDoSetor(c, cfg) : null;
    aplicarPlanoDomingos(g, planejarDomingos(g, ano, mes, cfg, regraSetor), ano, mes);
    var r = resolverGrupo(g, ano, mes, cfg, regraSetor, log);
    var extras = 0;
    g.forEach(function (it) { var e = garantirLegal(it, ano, mes, cfg); if (e) { extras += e; it.repousosExtras = e; } });
    resumo.push({ setor: k, inicial: r.inicial, final: r.final, repousosExtras: extras });
  });
  itens.forEach(function (it) { rotularRepousos(it, ano, mes, cfg); });
  return { movidos: log, resumo: resumo };
}

/** Regra do setor: máximo de folgas simultâneas (empresa) e mínimo trabalhando. */
function regraDoSetor(c, cfg) {
  return { max: Math.max(0, parseInt(cfg.maxFolgaMesmoSetor, 10) || 1), min: c ? Math.max(0, parseInt(c.min, 10) || 0) : 0 };
}
