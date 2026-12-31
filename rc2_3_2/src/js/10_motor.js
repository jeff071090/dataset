/* ========================================================================
   MOTOR DE REGRAS  (espelho de gerador_escala_clt.gs)
   ======================================================================== */

var _DESC = null;
function ehDescanso(cod) {
  if (cod === '' || cod == null) return true;
  if (!_DESC) { _DESC = {}; CODIGOS_DESCANSO.forEach(function (c) { _DESC[c] = true; }); }
  return _DESC[cod] === true;
}
function diasNoMes(ano, mes) { return new Date(ano, mes, 0).getDate(); }
function diaSemana(ano, mes, dia) { return new Date(ano, mes - 1, dia).getDay(); }
function fmtData(ano, mes, dia) {
  return ano + '-' + (mes < 10 ? '0' + mes : mes) + '-' + (dia < 10 ? '0' + dia : dia);
}

/* ------------------------------------- EC 141/2026 (PEC 221/2019) — vigência */

var REGIMES = [
  { nome: 'Regime anterior à EC 141 (até 44h semanais, 1 DSR por semana, 6x1 permitida)', curto: 'pré-EC 141 · 44h', semanal: 44, mensal: 220 },
  { nome: 'EC 141/2026 — 1ª etapa (até 42h semanais, 2 dias de repouso remunerado)', curto: 'EC 141 etapa 1 · 42h · 2 DSR', semanal: 42, mensal: 210 },
  { nome: 'EC 141/2026 — 2ª etapa (até 40h semanais, 2 dias de repouso remunerado)', curto: 'EC 141 etapa 2 · 40h · 2 DSR', semanal: 40, mensal: 200 }
];
var ROTULO_ESCALA = { '5x2': '5x2', '5x2r': '5x2 rodízio', '6x1': '6x1', '12x36': '12x36' };

/** Datas de início das fases, como Date local (sem fuso). */
function datasPEC(cfg) {
  // Fora do modo simulação, as datas são as da EC 141 (catálogo congelado).
  if (!cfg.modoSimulacao) {
    var a = LEI.publicacaoEC141.split('-').map(Number), b = LEI.etapa1.split('-').map(Number), c = LEI.etapa2.split('-').map(Number);
    return { promulgacao: new Date(a[0], a[1] - 1, a[2]), fase1: new Date(b[0], b[1] - 1, b[2]), fase2: new Date(c[0], c[1] - 1, c[2]) };
  }
  var p = String(cfg.dataPromulgacaoPEC || '').split('-').map(Number);
  if (p.length !== 3 || !p[0] || !p[1] || !p[2]) return null;
  var promulgacao = new Date(p[0], p[1] - 1, p[2]);
  var f1 = new Date(p[0], p[1] - 1 + (+cfg.mesesAteFase1 || 0), p[2]);
  var f2 = new Date(f1.getFullYear(), f1.getMonth() + (+cfg.mesesAteFase2 || 0), f1.getDate());
  return { promulgacao: promulgacao, fase1: f1, fase2: f2 };
}
/** 0 = regime anterior, 1 = 1ª fase (5x2/42h), 2 = 2ª fase (40h). */
function faseNaData(ano, mes, dia, cfg) {
  var d = datasPEC(cfg);
  if (!d) return 0;
  var x = new Date(ano, mes - 1, dia);
  if (x >= d.fase2) return 2;
  if (x >= d.fase1) return 1;
  return 0;
}
/** Texto do(s) regime(s) que valem no mês — muda no dia da transição. */
function resumoRegime(ano, mes) {
  var dias = diasNoMes(ano, mes), partes = [], atual = -1, ini = 1;
  for (var d = 1; d <= dias + 1; d++) {
    var f = d <= dias ? faseNaData(ano, mes, d, CONFIG) : -2;
    if (f !== atual) {
      if (atual >= 0) partes.push((partes.length || f !== -2 ? 'dias ' + ini + ' a ' + (d - 1) + ': ' : '') + REGIMES[atual].nome);
      atual = f; ini = d;
    }
  }
  return partes.join(' · ');
}
/** "seg 07/12" — aceita dia 0 ou negativo (cai no mês anterior). */
function diaCurto(ano, mes, d) {
  var dt = new Date(ano, mes - 1, d);
  return DS_CURTO[dt.getDay()] + ' ' + (dt.getDate() < 10 ? '0' : '') + dt.getDate() + '/' + (dt.getMonth() < 9 ? '0' : '') + (dt.getMonth() + 1);
}
/** Lista de dias em faixas legíveis: "de seg 07/12 a sex 11/12; dom 13/12". */
function faixasTxt(ano, mes, dias) {
  var ds = dias.slice().sort(function (a, b) { return a - b; }), grupos = [];
  ds.forEach(function (d) {
    var g = grupos[grupos.length - 1];
    if (g && d === g[1] + 1) g[1] = d; else grupos.push([d, d]);
  });
  return grupos.map(function (g) {
    if (g[0] === g[1]) return diaCurto(ano, mes, g[0]);
    if (g[1] === g[0] + 1) return diaCurto(ano, mes, g[0]) + ' e ' + diaCurto(ano, mes, g[1]);
    return 'de ' + diaCurto(ano, mes, g[0]) + ' a ' + diaCurto(ano, mes, g[1]);
  }).join('; ');
}
function intervaloDias(a, b) { var o = []; for (var d = a; d <= b; d++) o.push(d); return o; }
/**
 * Sequências de trabalho acima do limite, contando os dias herdados do mês
 * anterior (carry). ini pode ser 0 ou negativo: são dias do mês anterior.
 */
function sequenciasLongas(codigos, carry, limite) {
  var out = [], cur = carry || 0, ini = 1 - (carry || 0);
  for (var i = 0; i < codigos.length; i++) {
    if (!ehDescanso(codigos[i])) { if (cur === 0) ini = i + 1; cur++; }
    else { if (cur > limite) out.push({ ini: ini, fim: i, n: cur }); cur = 0; }
  }
  if (cur > limite) out.push({ ini: ini, fim: codigos.length, n: cur });
  return out;
}

function fmtBR(dt) {
  return (dt.getDate() < 10 ? '0' : '') + dt.getDate() + '/' +
         (dt.getMonth() < 9 ? '0' : '') + (dt.getMonth() + 1) + '/' + dt.getFullYear();
}

/**
 * Atribui a escala pelo cargo. Heurística — o usuário pode sobrescrever.
 * Quem cairia na 6x1 vai para a 5x2 com rodízio quando a competência já
 * começa na vigência da EC 141. Se a vigência começa no meio do mês, fica 6x1
 * e a troca é feita dia a dia em montarEscalaDoFuncionario.
 */
function definirEscalaPorCargo(cargo, ano, mes) {
  var c = String(cargo || '').toLowerCase();
  if (c.indexOf('analista') !== -1 || c.indexOf('auxiliar') !== -1 ||
      c.indexOf('escritório') !== -1 || c.indexOf('escritorio') !== -1 ||
      c.indexOf('gerente') !== -1 || c.indexOf('administrativ') !== -1 ||
      c.indexOf('contábil') !== -1 || c.indexOf('contabil') !== -1) return '5x2';
  if (c.indexOf('vigilante') !== -1 || c.indexOf('portaria') !== -1 ||
      c.indexOf('porteiro') !== -1 || c.indexOf('segurança') !== -1 ||
      c.indexOf('seguranca') !== -1 || c.indexOf('zelador') !== -1) return '12x36';
  if (ano && mes && CONFIG.converter6x1 && faseNaData(ano, mes, 1, CONFIG) >= 1) return '5x2r';
  return '6x1';
}

/**
 * Pares de folga da 5x2 com rodízio (0 = domingo ... 6 = sábado). Espalhados
 * pela semana para a operação não ficar sem ninguém no mesmo dia. Nenhum par
 * usa o domingo: o domingo de folga vem do rodízio dominical, e na semana em
 * que ele cai o segundo dia do par volta a ser de trabalho.
 */
var PARES_5X2R = [[1, 2], [3, 4], [5, 6], [2, 3], [4, 5], [6, 1]];

/** O domingo que fecha a semana (seg–dom) deste dia é folga do funcionário? */
function domingoDaSemanaEhFolga(ano, mes, dia, domingosFolga) {
  var w = diaSemana(ano, mes, dia);
  var dom = dia + ((7 - w) % 7);
  return domingosFolga.indexOf(dom) !== -1;
}

/**
 * Folga semanal fixa da 6x1: segunda a sábado, nunca domingo. Duas razões —
 * a operação não fica sem ninguém no mesmo dia, e ninguém recebe domingo como
 * folga permanente (o domingo de folga vem do rodízio da Lei 10.101/2000).
 */
function semearFolgaFixa(ordem, escala) {
  if (escala !== '6x1') return -1;
  return 1 + (ordem % 6);
}

/** Dias do mês que caem em domingo. */
function domingosDoMes(ano, mes) {
  var out = [];
  for (var d = 1; d <= diasNoMes(ano, mes); d++) if (diaSemana(ano, mes, d) === 0) out.push(d);
  return out;
}

/**
 * Escolhe QUAIS domingos do mês serão de folga para este funcionário.
 * Espalha as escolhas pelo mês e desloca por posição na escala, para que os
 * colegas não folguem todos no mesmo domingo e a operação siga coberta.
 * Mínimo por sexo: art. 386 da CLT (quinzenal) para mulheres.
 */
function escolherDomingosDeFolga(ano, mes, quantos, ordem, permitidos) {
  var doms = domingosDoMes(ano, mes);
  if (permitidos) doms = doms.filter(function (d) { return permitidos(d); });
  var S = doms.length;
  if (!S || quantos <= 0) return [];
  if (quantos >= S) return doms.slice();
  var escolhidos = [];
  for (var k = 0; k < quantos; k++) {
    var i = ((ordem || 0) + Math.round(k * S / quantos)) % S;
    var voltas = 0;
    while (escolhidos.indexOf(doms[i]) !== -1 && voltas < S) { i = (i + 1) % S; voltas++; }
    escolhidos.push(doms[i]);
  }
  return escolhidos.sort(function (a, b) { return a - b; });
}

/** Quantos domingos do mês o funcionário efetivamente folgou. */
function contarDomingosDeFolga(codigos, ano, mes) {
  var n = 0;
  for (var d = 1; d <= codigos.length; d++) {
    if (diaSemana(ano, mes, d) === 0 && ehDescanso(codigos[d - 1]) && codigos[d - 1] !== COD.FORA) n++;
  }
  return n;
}
/** Dias do mês dentro do contrato (admissão/desligamento). [1, dias] se não houver datas. */
function periodoContrato(f, ano, mes) {
  var dias = diasNoMes(ano, mes), ini = 1, fim = dias;
  var pa = String(f.admissao || '').split('-').map(Number), pd = String(f.desligamento || '').split('-').map(Number);
  if (pa.length === 3 && pa[0]) {
    var a = new Date(pa[0], pa[1] - 1, pa[2]), m0 = new Date(ano, mes - 1, 1), m1 = new Date(ano, mes - 1, dias);
    if (a > m1) return null;
    if (a > m0) ini = a.getDate();
  }
  if (pd.length === 3 && pd[0]) {
    var dd = new Date(pd[0], pd[1] - 1, pd[2]), n0 = new Date(ano, mes - 1, 1), n1 = new Date(ano, mes - 1, dias);
    if (dd < n0) return null;
    if (dd < n1) fim = dd.getDate();
  }
  return fim < ini ? null : { ini: ini, fim: fim, parcial: ini > 1 || fim < dias };
}

/**
 * Dia de trabalho livre mais próximo, para frente, que vira folga compensatória.
 * Preferências: (1) não consumir domingo, que é o dia de cobertura mais escassa;
 * (2) deslocar o início conforme a posição do funcionário, para dois colegas com
 * o mesmo feriado não compensarem no mesmo dia.
 */
function buscarDiaParaCompensar(codigos, idxFeriado, janela, ano, mes, ordem) {
  var limite = Math.min(codigos.length - 1, idxFeriado + janela);
  var inicio = idxFeriado + 1;
  var tentativas = [
    { de: inicio + (ordem || 0), evitarDomingo: true },
    { de: inicio, evitarDomingo: true },
    { de: inicio, evitarDomingo: false }
  ];
  for (var t = 0; t < tentativas.length; t++) {
    for (var i = Math.max(tentativas[t].de, inicio); i <= limite; i++) {
      if (ehDescanso(codigos[i]) || codigos[i] === COD.PENDENTE) continue;
      if (tentativas[t].evitarDomingo && diaSemana(ano, mes, i + 1) === 0) continue;
      return i;
    }
  }
  return -1;
}

/** Sequência de trabalho que ABRE o mês — a parte que emenda com o mês anterior. */
function sequenciaInicial(codigos, somenteDomingos, ano, mes) {
  var n = 0;
  for (var i = 0; i < codigos.length; i++) {
    if (somenteDomingos && diaSemana(ano, mes, i + 1) !== 0) continue;
    if (ehDescanso(codigos[i])) break;
    n++;
  }
  return n;
}

/** Indicadores estruturais de uma linha já pronta. */
function analisarCodigos(codigos, ano, mes, feriados, escala) {
  var seq = 0, maxSeq = 0, domSeq = 0, maxDom = 0;
  var totalFolgas = 0, totalDSR = 0, semTratamento = [], adjacentes = [];
  var tratados = [COD.FER_COMP, COD.FER_DOBRO, COD.FER_59A];
  for (var i = 0; i < codigos.length; i++) {
    var cod = codigos[i], dia = i + 1;
    var ehDom = diaSemana(ano, mes, dia) === 0;
    var ehFer = feriados.indexOf(fmtData(ano, mes, dia)) !== -1;
    if (ehDescanso(cod)) {
      seq = 0;
      if (ehDom) domSeq = 0;
      if (cod === COD.DSR) { totalDSR++; totalFolgas++; }
      else if (cod === COD.FOLGA_ESCALA || cod === COD.FOLGA_COMP) totalFolgas++;
    } else {
      seq++; if (seq > maxSeq) maxSeq = seq;
      if (ehDom) { domSeq++; if (domSeq > maxDom) maxDom = domSeq; }
      if (escala === '12x36' && i > 0 && !ehDescanso(codigos[i - 1])) adjacentes.push(dia);
      if (ehFer && tratados.indexOf(cod) === -1) semTratamento.push(dia);
    }
  }
  return { maxDiasSeguidos: maxSeq, maxDomingosSeguidos: maxDom, totalFolgas: totalFolgas,
           totalDSR: totalDSR, feriadosSemTratamento: semTratamento, adjacencia12x36: adjacentes };
}

/** Monta os códigos do mês para um funcionário. Função pura. */
function montarEscalaDoFuncionario(ano, mes, func, escala, feriados, estado, cfg) {
  var dias = diasNoMes(ano, mes);
  var turno = func.turno || 'M';
  var codigos = [], pendentes = [];
  var diasSeguidos = estado.diasConsecutivos;
  var domingosSeguidos = estado.domingosSeguidos;
  var ultimo12x36 = estado.ultimoTurno12x36;
  var folgaFixa = estado.folgaDiaSemana;
  var variavel = (estado.tipoFolga === 'variavel');
  var diasDesdeFolga = (estado.diasDesdeDSR != null) ? estado.diasDesdeDSR : estado.diasConsecutivos; // folga variável
  var ciclosFolga = estado.ciclosFolga || 0;

  // Domingos que este funcionário folga neste mês. Na 5x2 todo domingo já é
  // DSR; na 12x36 a alternância faz os domingos caírem em paridades opostas,
  // então metade deles já é folga — a lista só precisa reger a 6x1.
  var contrato = periodoContrato(func, ano, mes) || { ini: 1, fim: dias, parcial: false };
  var dentro = function (d) { return d >= contrato.ini && d <= contrato.fim; };
  var minDom = cfg.minDomingosFolga[func.sexo === 'F' ? 'F' : 'M'];
  if (contrato.parcial) {
    // Admitido ou desligado no meio do mês: a semente cobre os domingos do
    // período ativo (arredondando PARA CIMA); a regra de domingos seguidos é
    // conferida pelo solver e pelo auditor no período ativo.
    var domTot = domingosDoMes(ano, mes).length, domDentro = domingosDoMes(ano, mes).filter(dentro).length;
    minDom = domTot ? Math.ceil(minDom * domDentro / domTot) : 0;
  }
  var domingosFolga = (escala === '6x1' || escala === '5x2r')
    ? escolherDomingosDeFolga(ano, mes, minDom, estado.ordem, dentro)
    : [];
  var par = PARES_5X2R[(estado.parFolga != null ? estado.parFolga : (estado.ordem || 0)) % PARES_5X2R.length];
  var fechados = estado.diasFechados || [];
  var escalaDia = [], fases = [], conversaoDia = 0;
  var trabNaSemana = 0, dsrSemana = 0;   // semana seg–dom: dias trabalhados e DSR já dados
  var folgasTransicao = null;                    // dias de folga da semana em que a 6x1 vira 5x2r
  // Semana que começou no mês anterior: já traz dias trabalhados e DSR.
  var kAnt = (diaSemana(ano, mes, 1) + 6) % 7;
  if (estado.anterior && kAnt) {
    var ca = estado.anterior.codigos;
    for (var qa = ca.length - kAnt; qa < ca.length; qa++) {
      if (!ehDescanso(ca[qa])) trabNaSemana++;
      if (ca[qa] === COD.DSR) dsrSemana++;
    }
  }

  for (var dia = 1; dia <= dias; dia++) {
    var w = diaSemana(ano, mes, dia);
    var ehFeriado = feriados.indexOf(fmtData(ano, mes, dia)) !== -1;
    var ehDomingo = (w === 0);
    var cod, fechouCicloSemanal = false;
    if (w === 1) { trabNaSemana = 0; dsrSemana = 0; }
    var fase = faseNaData(ano, mes, dia, cfg);
    // Quantos dias de repouso REMUNERADO a semana tem: 1 antes da EC 141
    // (o 2º dia de folga da 5x2 era compensação do sábado, código F) e 2 na
    // vigência (art. 7º, XV, nova redação). Passou disso, é folga da escala.
    // A semana (seg–dom) que TERMINA na vigência já tem direito aos 2 dias —
    // leitura mais protetiva para a semana em que a emenda começa a valer.
    var faseSem = faseNaData(ano, mes, dia + ((7 - w) % 7), cfg);
    var repouso = (dsrSemana < (faseSem >= 1 ? 2 : 1)) ? COD.DSR : COD.FOLGA_ESCALA;
    // EC 141/2026: na vigência a semana tem 2 dias de repouso — a 6x1 acaba.
    var esc = (escala === '6x1' && fase >= 1 && cfg.converter6x1) ? '5x2r' : escala;
    if (esc !== escala && !conversaoDia) {
      conversaoDia = dia;
      // Conversão no meio da semana: a semana já tem dias de 6x1, então as
      // folgas que faltam para fechar 5 dias trabalhados são escolhidas entre
      // os dias restantes, defasadas por funcionário — senão a equipe inteira
      // folga no mesmo dia (tipicamente o domingo) e a operação para.
      // Só na semana em que a vigência COMEÇA. Se o mês já abre na vigência
      // (o dia anterior também estava nela), segue a 5x2r normal, com os
      // contadores da semana herdados do mês anterior.
      if (w !== 1 && !(dia === 1 && faseNaData(ano, mes, 0, cfg) >= 1)) {
        var restantes = [];
        for (var q = dia; q <= dias; q++) {
          restantes.push(q);
          if (diaSemana(ano, mes, q) === 0) break;
        }
        var nFolgas = Math.max(0, restantes.length - Math.max(0, 5 - trabNaSemana));
        // O domingo de folga do mês, se cair aqui, fica (mínimo por sexo).
        // Os demais folgam primeiro nos dias úteis restantes, alternando por
        // funcionário, e o domingo só entra se ainda faltar folga.
        var domF = restantes.filter(function (x) { return domingosFolga.indexOf(x) !== -1; });
        var uteis = restantes.filter(function (x) { return diaSemana(ano, mes, x) !== 0; });
        var desloc = uteis.length ? (estado.ordem || 0) % uteis.length : 0;
        var girados = uteis.slice(desloc).concat(uteis.slice(0, desloc))
          .concat(restantes.filter(function (x) { return diaSemana(ano, mes, x) === 0; }));
        folgasTransicao = domF.slice(0, nFolgas).concat(
          girados.filter(function (x) { return domF.indexOf(x) === -1; })).slice(0, nFolgas);
      }
    }
    if (w === 1) folgasTransicao = null;
    escalaDia.push(esc); fases.push(fase);
    if (dentro(dia) && estado.ausentes && estado.ausentes.indexOf(dia) !== -1) {
      // Férias/afastamento: não trabalha e não é repouso semanal.
      codigos.push(COD.AUSENTE);
      diasSeguidos = 0; diasDesdeFolga = 0;
      continue;
    }
    if (!dentro(dia)) {
      // Fora do contrato: não trabalha, não folga, zera a sequência.
      codigos.push(COD.FORA);
      diasSeguidos = 0; diasDesdeFolga = 0; domingosSeguidos = 0;
      if (escala === '12x36') ultimo12x36 = (dia % 2 === (estado.ordem || 0) % 2);
      continue;
    }

    if (esc === '5x2r') {
      // 5 dias de trabalho e 2 de folga por semana (seg–dom), em dias que
      // variam por funcionário. Na semana do domingo de folga, o domingo
      // é o DSR e substitui o segundo dia do par.
      var domFolgaSemana = domingoDaSemanaEhFolga(ano, mes, dia, domingosFolga);
      if (fechados.length && !folgasTransicao) {
        // Setor com dias em que não funciona: esses dias são folga fixa de
        // todos. Se fecha só um dia, a 2ª folga da semana gira entre os
        // colegas (estado.folgaRot); o domingo de folga do rodízio, quando o
        // setor abre no domingo, toma o lugar dela naquela semana.
        var domAberto = fechados.indexOf(0) === -1;
        // Antes da EC 141 só 1 DSR por semana: se o domingo vai ser repouso,
        // o outro dia livre é folga da escala.
        var repSemana = (faseSem === 0 && (!domAberto || domFolgaSemana) && !ehDomingo) ? COD.FOLGA_ESCALA : repouso;
        if (fechados.indexOf(w) !== -1) cod = ehDomingo ? COD.DSR : repSemana;
        else if (ehDomingo && domingosFolga.indexOf(dia) !== -1) cod = COD.DSR;
        else if (estado.folgaRot != null && w === estado.folgaRot && !(domAberto && domFolgaSemana)) cod = repSemana;
        else if (diasSeguidos >= cfg.limiteDiasConsecutivos) cod = COD.DSR;
        else if (trabNaSemana >= 5) cod = repouso;
        else if (ehFeriado && (estado.fechaNoFeriado || ehFechamentoEmpresa(fmtData(ano, mes, dia)))) cod = COD.FER;   // setor fechado no feriado ou fechamento da empresa
        else if (ehFeriado) { cod = COD.PENDENTE; pendentes.push(dia - 1); }
        else cod = turno;
      }
      else if (folgasTransicao) {
        if (folgasTransicao.indexOf(dia) !== -1) cod = repouso;
        else if (diasSeguidos >= cfg.limiteDiasConsecutivos) cod = COD.DSR;
        else if (ehFeriado) { cod = COD.PENDENTE; pendentes.push(dia - 1); }
        else cod = turno;
      }
      else if (ehDomingo && domingosFolga.indexOf(dia) !== -1) cod = COD.DSR;
      else if (w === par[0]) cod = (domFolgaSemana && faseSem === 0) ? COD.FOLGA_ESCALA : repouso;
      else if (w === par[1] && !domFolgaSemana) cod = repouso;
      else if (diasSeguidos >= cfg.limiteDiasConsecutivos) cod = COD.DSR;
      // Nunca mais de 5 dias trabalhados na semana — cobre a semana em que a
      // 6x1 vira 5x2r, quando os dias da 6x1 já consumiram a semana.
      else if (trabNaSemana >= 5) cod = repouso;
      else if (ehFeriado) { cod = COD.PENDENTE; pendentes.push(dia - 1); }
      else cod = turno;

    } else if (esc === '5x2') {
      // Segunda a sexta. Domingo é DSR. O sábado era folga da escala (F) —
      // compensação das horas do sábado — e, na vigência da EC 141, passa a
      // ser o 2º dia de repouso semanal REMUNERADO (DSR).
      if (ehDomingo) cod = COD.DSR;
      else if (w === 6) cod = faseSem >= 1 ? COD.DSR : COD.FOLGA_ESCALA;
      else if (ehFeriado) cod = COD.FER;
      // Trava: quem chega de outra escala (ex.: 6x1 no mês anterior) com
      // dias seguidos acumulados folga antes de passar do limite.
      else if (diasSeguidos >= cfg.limiteDiasConsecutivos) cod = repouso;
      else cod = turno;

    } else if (esc === '12x36') {
      // 12h de trabalho + 36h de descanso = ciclo de 48h = dia sim, dia não.
      if (ultimo12x36) cod = COD.FOLGA_ESCALA;
      else {
        cod = ehFeriado ? COD.PENDENTE : COD.PLANTAO;
        if (ehFeriado) pendentes.push(dia - 1);
      }

    } else if (esc === '6x1' && ((estado.diasFechadosTodos || []).indexOf(w) !== -1 || (ehFeriado && (estado.fechaNoFeriado || ehFechamentoEmpresa(fmtData(ano, mes, dia)))))) {
      // Setor fechado neste dia (dia da semana sem funcionamento ou feriado
      // em setor que fecha): ninguém é escalado.
      cod = ehFeriado && (estado.diasFechadosTodos || []).indexOf(w) === -1 ? COD.FER : COD.DSR;
      if (cod === COD.DSR) fechouCicloSemanal = true;
    } else { // 6x1
      // Folga semanal: dia fixo da semana, ou variável girando para trás.
      // Folga fixa: sempre no mesmo dia da semana.
      // Folga variável: 6 dias trabalhados por ciclo, como na fixa, mas a cada
      // N ciclos um deles tem só 5 — e é esse ciclo curto que empurra a folga
      // um dia da semana para trás. Para trás porque adiar a folga abriria 7
      // dias seguidos de trabalho, que viola o art. 67 da CLT.
      var ehFolgaSemanal;
      if (variavel) {
        var giro = Math.max(1, cfg.girarFolgaACadaSemanas);
        var diasDoCiclo = ((ciclosFolga + 1) % giro === 0) ? 5 : 6;
        ehFolgaSemanal = (diasDesdeFolga >= diasDoCiclo);
      } else {
        ehFolgaSemanal = (w === folgaFixa);
      }
      var ehDomingoDeFolga = ehDomingo && domingosFolga.indexOf(dia) !== -1;
      var forcarDomingo = ehDomingo && cfg.limiteDomingosSeguidos > 0 &&
                          domingosSeguidos >= cfg.limiteDomingosSeguidos;

      if (ehFolgaSemanal) { cod = COD.DSR; fechouCicloSemanal = true; }
      else if (ehDomingoDeFolga || forcarDomingo) cod = COD.DSR;   // folga EXTRA de domingo
      else if (diasSeguidos >= cfg.limiteDiasConsecutivos) { cod = COD.DSR; fechouCicloSemanal = true; }
      else if (ehFeriado) { cod = COD.PENDENTE; pendentes.push(dia - 1); }
      else cod = turno;
    }

    var trabalhou = !ehDescanso(cod);
    if (trabalhou) trabNaSemana++;
    else if (cod === COD.DSR) dsrSemana++;
    if (trabalhou) {
      diasSeguidos++; diasDesdeFolga++;
      if (ehDomingo) domingosSeguidos++;
      if (escala === '12x36') ultimo12x36 = true;
    } else {
      diasSeguidos = 0;
      if (fechouCicloSemanal) { ciclosFolga++; diasDesdeFolga = 0; }
      if (ehDomingo) domingosSeguidos = 0;
      if (escala === '12x36') ultimo12x36 = false;
    }
    codigos.push(cod);
  }

  // ---- Teto de horas da 12x36 ----
  // A alternância dá 16 plantões em mês de 31 dias que começa trabalhando,
  // o que passa das 180h. Suprime o excedente do fim do mês para trás,
  // poupando os dias de feriado (que ainda estão como PENDENTE).
  var plantoesSuprimidos = [];
  // Decreto 13.173/2026: o excedente da média mensal é compensado ou pago
  // como hora extra — por padrão o app mantém os plantões e aponta as horas.
  if (escala === '12x36' && cfg.excedente12x36 === 'suprimir') {
    var maxPlantoes = Math.floor(cfg.tetoContratualPorEscala['12x36'] / cfg.jornadaHoras['12x36']);
    var trabalhados = 0;
    for (var t = 0; t < codigos.length; t++) if (!ehDescanso(codigos[t])) trabalhados++;
    for (var s = codigos.length - 1; s >= 0 && trabalhados > maxPlantoes; s--) {
      if (codigos[s] === COD.PLANTAO) {
        codigos[s] = COD.FOLGA_ESCALA;
        plantoesSuprimidos.push(s + 1);
        trabalhados--;
      }
    }
    plantoesSuprimidos.reverse();
  }

  // ---- Feriado trabalhado: compensa OU paga dobro, nunca os dois ----
  var emDobro = [], compensados = [];
  for (var k = 0; k < pendentes.length; k++) {
    var idx = pendentes[k];
    if (escala === '12x36' && cfg.feriado12x36ConformeArt59A) {
      codigos[idx] = COD.FER_59A;                  // já coberto pelo salário mensal
      continue;
    }
    if (cfg.politicaFeriado === 'dobro') {
      codigos[idx] = COD.FER_DOBRO; emDobro.push(idx + 1);
      continue;
    }
    var j = buscarDiaParaCompensar(codigos, idx, cfg.janelaCompensacao, ano, mes, estado.ordem);
    if (j !== -1) {
      codigos[j] = COD.FOLGA_COMP;
      codigos[idx] = COD.FER_COMP;                 // compensado -> pago simples
      compensados.push({ feriado: idx + 1, folga: j + 1 });
    } else {
      codigos[idx] = COD.FER_DOBRO;                // art. 9º da Lei 605/1949
      emDobro.push(idx + 1);
    }
  }

  // Reapura sobre os códigos finais: o pós-processamento trocou dias de
  // trabalho por folga depois de os contadores terem sido apurados.
  var ap = analisarCodigos(codigos, ano, mes, feriados, escala);
  var maxDias = Math.max(ap.maxDiasSeguidos,
    sequenciaInicial(codigos, false, ano, mes) + estado.diasConsecutivos);
  var maxDomingos = Math.max(ap.maxDomingosSeguidos,
    sequenciaInicial(codigos, true, ano, mes) + estado.domingosSeguidos);

  // Interjornada: o que dá para checar sem horário de entrada/saída.
  var adjacencia = ap.adjacencia12x36.slice();
  if (escala === '12x36' && estado.ultimoTurno12x36 && !ehDescanso(codigos[0])) {
    adjacencia.unshift(1);
  }

  return {
    codigos: codigos, feriadosEmDobro: emDobro, compensados: compensados,
    maxDiasSeguidos: maxDias, maxDomingosSeguidos: maxDomingos,
    totalDSR: ap.totalDSR, totalFolgas: ap.totalFolgas,
    feriadosSemTratamento: ap.feriadosSemTratamento, adjacencia12x36: adjacencia,
    folgaDiaSemana: folgaFixa, tipoFolga: variavel ? 'variavel' : 'fixa',
    ciclosFolga: ciclosFolga,
    domingosDeFolga: contarDomingosDeFolga(codigos, ano, mes),
    minDomingosExigido: minDom,
    plantoesSuprimidos: plantoesSuprimidos,
    escalaDia: escalaDia, fases: fases, conversaoDia: conversaoDia, contrato: contrato
  };
}

/**
 * Paridade da 12x36 na virada do mês, pelo ÚLTIMO PLANTÃO e não pelo último
 * dia: se o plantão do dia 31 foi suprimido pelo teto de 180h, olhar só o
 * último dia faria a pessoa começar o mês seguinte fora da alternância — e
 * dois colegas que se revezam passariam a trabalhar e folgar juntos.
 */
function ultimoTurno12x36Herdado(cods) {
  for (var j = cods.length - 1; j >= 0; j--) {
    if (!ehDescanso(cods[j])) return (cods.length - j) % 2 === 1;
  }
  return false;
}

/** Estado herdado do mês anterior, lido do histórico guardado no navegador. */
function obterEstadoAnterior(ano, mes, id, nome, escala) {
  var vazio = { diasConsecutivos: 0, domingosSeguidos: 0, ultimoTurno12x36: false,
                folgaDiaSemana: null, herdado: false };
  var mAnt = mes - 1, aAnt = ano;
  if (mAnt === 0) { mAnt = 12; aAnt = ano - 1; }
  var linhas = historicoReferencia(aAnt, mAnt).linhas;   // B08: revisão confirmada, ou projeção marcada (P08)
  if (!linhas) return vazio;

  // Emenda só com a MESMA pessoa, pelo ID estável (gerado no cadastro e
  // mantido na importação quando a matrícula e o nome conferem). Nome não
  // serve: homônimos herdariam a escala um do outro.
  var linha = null;
  for (var i = 0; i < linhas.length; i++) {
    if (id && linhas[i].id === id) { linha = linhas[i]; break; }
  }
  if (!linha) return vazio;

  var cods = linha.codigos;
  var diasConsec = 0;
  for (var j = cods.length - 1; j >= 0; j--) {
    if (ehDescanso(cods[j])) break;
    diasConsec++;
  }
  // Domingos seguidos: varre OS DOMINGOS do mês anterior, não os últimos dias —
  // varrer só a sequência final enxerga no máximo um domingo.
  var domingos = [];
  for (var d = 1; d <= cods.length; d++) {
    if (diaSemana(aAnt, mAnt, d) === 0) domingos.push(cods[d - 1]);
  }
  var domConsec = 0;
  for (var q = domingos.length - 1; q >= 0; q--) {
    if (ehDescanso(domingos[q])) break;
    domConsec++;
  }
  return {
    diasConsecutivos: diasConsec, domingosSeguidos: domConsec,
    ultimoTurno12x36: (escala === '12x36') && ultimoTurno12x36Herdado(cods),
    folgaDiaSemana: (typeof linha.folgaDiaSemana === 'number' && linha.folgaDiaSemana >= 0)
                      ? linha.folgaDiaSemana : null,
    ciclosFolga: linha.ciclosFolga || 0,
    // Dias trabalhados desde o último DSR. Folga compensatória de feriado
    // não é descanso semanal: contar a partir dela atrasaria o DSR da semana
    // que cruza a virada do mês.
    diasDesdeDSR: (function () { var n = 0; for (var q = cods.length - 1; q >= 0; q--) { if (cods[q] === COD.DSR) break; if (!ehDescanso(cods[q])) n++; } return n; })(),
    herdado: true,
    // Para conferir a semana que cruza a virada do mês.
    anterior: { codigos: cods, horas: linha.horas || null, escala: linha.escala, carga: linha.carga || 0, ano: aAnt, mes: mAnt }
  };
}

function calcularHorasGeradas(codigos, codTrabalho, jornada) {
  var n = 0, alvo = [codTrabalho, COD.FER_COMP, COD.FER_59A, COD.FER_DOBRO];
  for (var i = 0; i < codigos.length; i++) if (alvo.indexOf(codigos[i]) !== -1) n++;
  return n * jornada;
}
/**
 * Teto efetivo do alerta: o menor entre o teto contratual da CCT e as horas
 * geradas mais ~1 jornada. O segundo termo é o que dá serventia ao alerta —
 * qualquer dia de trabalho acrescentado à mão depois derruba o status.
 */
function calcularTetoHoras(horasGeradas, jornada, tetoContratual) {
  return Math.round(Math.min(tetoContratual, horasGeradas + jornada * 0.9));
}
function calcularMinimoFolgas(escala, dias) {
  if (escala === '12x36') return Math.floor(dias / 2);
  if (escala === '5x2' || escala === '5x2r') return Math.floor(dias / 7) * 2;
  return Math.floor(dias / 7);
}
/* ----------------------------------------------- folgas por setor */

function chaveSetor(s) { return String(s || '').trim().toLowerCase(); }

/**
 * Modelos de atividade ("lida") por setor. Cada um diz em que dias o setor
 * funciona e qual escala combina: quem trabalha todos os dias vai para a
 * 5x2 com rodízio; segunda a sábado, 5x2 com domingo fixo de folga;
 * segunda a sexta, 5x2 fixa; plantão contínuo, 12x36.
 */
var MODELOS_SETOR = [
  { k: 'leite', g: 'Criação de animais', nome: 'Leite (ordenha)', dias: 'todos', dica: 'ordenha e trato todo dia — não pode parar' },
  { k: 'gado', g: 'Criação de animais', nome: 'Gado de corte', dias: 'todos', dica: 'trato e manejo diários' },
  { k: 'granja', g: 'Criação de animais', nome: 'Granja (aves e suínos)', dias: 'todos', dica: 'alimentação e ambiência diárias' },
  { k: 'cavalos', g: 'Criação de animais', nome: 'Cavalos', dias: 'todos', dica: 'trato diário' },
  { k: 'ovinos', g: 'Criação de animais', nome: 'Ovelha e cabra', dias: 'todos', dica: 'trato diário' },
  { k: 'peixe', g: 'Criação de animais', nome: 'Peixe (piscicultura)', dias: 'todos', dica: 'arraçoamento e oxigenação diários' },
  { k: 'graos', g: 'Plantação', nome: 'Grãos e lavoura', dias: 'segsab', dica: 'plantio e colheita de segunda a sábado' },
  { k: 'cana', g: 'Plantação', nome: 'Cana-de-açúcar', dias: 'todos', dica: 'safra contínua' },
  { k: 'cafe', g: 'Plantação', nome: 'Café', dias: 'segsab', dica: 'colheita de segunda a sábado' },
  { k: 'horta', g: 'Plantação', nome: 'Horta', dias: 'segsab', dica: 'irrigação e colheita' },
  { k: 'frutas', g: 'Plantação', nome: 'Frutas', dias: 'segsab', dica: 'tratos culturais e colheita' },
  { k: 'flores', g: 'Plantação', nome: 'Flores e mudas', dias: 'segsab', dica: 'irrigação diária em viveiro' },
  { k: 'floresta', g: 'Plantação', nome: 'Floresta plantada', dias: 'segsex', dica: 'silvicultura em dias úteis' },
  { k: 'caseiro', g: 'Sede da fazenda', nome: 'Caseiro', dias: 'todos', dica: 'com uma pessoa só, precisa de folguista' },
  { k: 'comercio', g: 'Cidade', nome: 'Comércio / loja', dias: 'segsab' },
  { k: 'supermercado', g: 'Cidade', nome: 'Supermercado', dias: 'todos' },
  { k: 'restaurante', g: 'Cidade', nome: 'Restaurante / padaria', dias: 'todos' },
  { k: 'industria', g: 'Cidade', nome: 'Indústria (produção contínua)', dias: 'todos' },
  { k: 'escritorio', g: 'Cidade', nome: 'Escritório / administrativo', dias: 'segsex' },
  { k: 'limpeza', g: 'Cidade', nome: 'Limpeza / condomínio', dias: 'segsab' },
  { k: 'portaria', g: 'Cidade', nome: 'Portaria / vigilância (plantão)', dias: 'todos', escala: '12x36' },
  { k: 'saude', g: 'Cidade', nome: 'Saúde (plantão)', dias: 'todos', escala: '12x36' },
  { k: 'outro', g: 'Outro', nome: 'Outro (definir dias à mão)', dias: 'todos' }
];
var ORDEM_SEMANA = [1, 2, 3, 4, 5, 6, 0];
function abertosDe(dias) {
  if (dias === 'segsab') return [1, 2, 3, 4, 5, 6];
  if (dias === 'segsex') return [1, 2, 3, 4, 5];
  return [1, 2, 3, 4, 5, 6, 0];
}
/** Dias da semana em que o setor funciona (0 = domingo). */
function diasDoSetor(c) { return c.abertos && c.abertos.length ? c.abertos : abertosDe(c.dias); }
function listaDias(ws) {
  var n = ws.map(function (w) { return DIAS_SEMANA[w]; });
  return n.length > 1 ? n.slice(0, -1).join(', ') + ' e ' + n[n.length - 1] : n.join('');
}
/** "Todos os dias" / "Segunda a sábado (folga fixa no domingo)" etc. */
function descreverDias(c) {
  var ab = diasDoSetor(c), fe = ORDEM_SEMANA.filter(function (w) { return ab.indexOf(w) === -1; });
  if (!fe.length) return 'todos os dias';
  return listaDias(ORDEM_SEMANA.filter(function (w) { return ab.indexOf(w) !== -1; })) + ' (folga fixa: ' + listaDias(fe) + ')';
}
function modeloSetor(k) { return MODELOS_SETOR.filter(function (m) { return m.k === k; })[0] || null; }
function operaNoDia(c, w) { return diasDoSetor(c).indexOf(w) !== -1; }
function configDoSetor(nome) {
  var k = chaveSetor(nome);
  // Setor cadastrado sem atividade ainda não tem regra: segue o cargo.
  return k && ST.setores[k] && ST.setores[k].modelo ? ST.setores[k] : null;
}
/** Escala que o setor pede: entra no lugar do "auto" pelo cargo. */
function escalaSugeridaDoSetor(nome) {
  var c = configDoSetor(nome);
  if (!c) return '';
  var m = modeloSetor(c.modelo);
  if (m && m.escala === '12x36') return '12x36';
  var ab = diasDoSetor(c);
  // Fecha exatamente sábado e domingo: é a 5x2 fixa de segunda a sexta.
  if (ab.length === 5 && ab.indexOf(6) === -1 && ab.indexOf(0) === -1) return '5x2';
  return '5x2r';
}
function rotuloEscalaSetor(nome) {
  var c = configDoSetor(nome), e = escalaSugeridaDoSetor(nome);
  if (!e) return '';
  if (e === '5x2r') {
    var fe = ORDEM_SEMANA.filter(function (w) { return diasDoSetor(c).indexOf(w) === -1; });
    if (fe.length === 1) return '5x2 — folga fixa: ' + DIAS_SEMANA[fe[0]] + ' + 1 folga que gira';
    if (fe.length >= 2) return '5x2 — folgas fixas: ' + listaDias(fe);
    return '5x2 com rodízio (as 2 folgas giram)';
  }
  if (e === '5x2') return '5x2 fixa (folga: sábado e domingo)';
  return ROTULO_ESCALA[e];
}

/**
 * Entra na regra de setor quem trabalha em escala com rodízio naquele dia.
 * A 5x2 fixa (seg–sex) fica de fora: nela o setor inteiro fecha no fim de
 * semana por definição — se o setor abre no sábado/domingo, use 5x2 rodízio.
 */
function entraNaRegraDeSetor(it, d) {
  return it.r.escalaDia[d] !== '5x2' && it.r.codigos[d] !== COD.FORA && (!it.opera || it.opera[d]);
}

/** A linha do funcionário continua respeitando todas as regras estruturais? */
function escalaAindaValida(it, ano, mes, cfg) {
  var r = it.r, cods = r.codigos, est = it.estado;
  var ap = analisarCodigos(cods, ano, mes, [], it.escala);
  var maxDias = Math.max(ap.maxDiasSeguidos, sequenciaInicial(cods, false, ano, mes) + est.diasConsecutivos);
  if (maxDias > cfg.limiteDiasConsecutivos) return false;
  if (cfg.limiteDomingosSeguidos > 0 &&
      Math.max(ap.maxDomingosSeguidos, sequenciaInicial(cods, true, ano, mes) + est.domingosSeguidos) > cfg.limiteDomingosSeguidos) return false;
  if (contarDomingosDeFolga(cods, ano, mes) < Math.min(r.minDomingosExigido, it.domingosOriginais)) return false;
  if (semanasAcimaDoLimite(cods, r.escalaDia, r.fases, it.codTrab, ano, mes, cfg, horasDoDiaFunc(it.f)).length) return false;
  if (problemasDeRepouso(cods, r.escalaDia, r.fases, ano, mes, cfg).length) return false;
  return true;
}

/** Tenta trocar a folga do dia d por um dia de trabalho próximo (até 3 dias). */
function tentarMoverFolga(it, d, grupo, max, ano, mes, feriados, cfg, movidos) {
  var cods = it.r.codigos, c = cods[d];
  if (c !== COD.DSR && c !== COD.FOLGA_ESCALA && c !== COD.FOLGA_COMP) return false;   // feriado fica
  // Folga compensatória só anda para depois do feriado que ela compensa.
  var comp = null;
  if (c === COD.FOLGA_COMP) {
    it.r.compensados.forEach(function (x) { if (x.folga === d + 1) comp = x; });
    if (!comp) return false;
  }
  if (it.r.escalaDia[d] === '12x36') return false;              // quebraria a alternância 12x36
  if (feriados.indexOf(fmtData(ano, mes, d + 1)) !== -1) return false; // viraria feriado trabalhado
  var deltas = [1, -1, 2, -2, 3, -3];
  for (var k = 0; k < deltas.length; k++) {
    var e = d + deltas[k];
    if (e < 0 || e >= cods.length) continue;
    if (cods[e] !== it.codTrab) continue;
    // Só troca dentro da mesma semana (seg–dom): o número de DSR de cada
    // semana não muda — nem o da semana que cruza a virada do mês.
    if (semanaDoDia({ ano: ano, mes: mes }, e + 1).iniDia !== semanaDoDia({ ano: ano, mes: mes }, d + 1).iniDia) continue;
    if (comp && e + 1 <= comp.feriado) continue;
    if (feriados.indexOf(fmtData(ano, mes, e + 1)) !== -1) continue;
    if (it.r.escalaDia[e] === '12x36' || it.r.escalaDia[e] === '5x2') continue;
    var ocup = grupo.filter(function (o) { return o !== it && entraNaRegraDeSetor(o, e) && ehDescanso(o.r.codigos[e]); }).length;
    if (ocup >= max) continue;
    cods[d] = it.codTrab; cods[e] = c;
    if (escalaAindaValida(it, ano, mes, cfg)) {
      if (comp) comp.folga = e + 1;
      movidos.push({ it: it, de: d + 1, para: e + 1 });
      it.mexido = true;
      return true;
    }
    cods[d] = c; cods[e] = it.codTrab;
  }
  return false;
}

/**
 * Percorre cada setor dia a dia. Onde há mais gente de folga que o permitido,
 * desloca a folga de alguém para um dia próximo em que o setor tem cobertura,
 * sem quebrar dias seguidos, limite semanal de horas nem domingos de folga.
 * O que não tiver solução vira alerta na auditoria.
 */
function ajustarFolgasPorSetor(itens, ano, mes, feriados, cfg) {
  var maxGeral = Math.max(1, parseInt(cfg.maxFolgaMesmoSetor, 10) || 1);
  var grupos = {}, movidos = [], conflitos = [];
  itens.forEach(function (it) { if (it.setor) (grupos[it.setor] = grupos[it.setor] || []).push(it); });
  Object.keys(grupos).forEach(function (sk) {
    var g = grupos[sk];
    if (g.length < 2) return;
    var dias = g[0].r.codigos.length;
    // Com mínimo de pessoas trabalhando no setor, folgam juntas no máximo
    // (pessoas do setor − mínimo), sem passar do limite geral.
    var min = g[0].minSetor || 0;
    // Com mínimo definido, ele manda: folgam juntos no máximo (pessoas − mínimo).
    var max = min ? Math.max(1, g.length - min) : maxGeral;
    var deFolga = function (d) {
      return g.filter(function (it) { return entraNaRegraDeSetor(it, d) && ehDescanso(it.r.codigos[d]); });
    };
    for (var d = 0; d < dias; d++) {
      var off = deFolga(d), voltas = 0;
      while (off.length > max && voltas++ < g.length) {
        var ok = false;
        // tenta primeiro quem está mais para o fim da lista (preserva o 1º)
        for (var k = off.length - 1; k >= 0 && !ok; k--) {
          ok = tentarMoverFolga(off[k], d, g, max, ano, mes, feriados, cfg, movidos);
        }
        if (!ok) break;
        off = deFolga(d);
      }
      if (off.length > max) {
        conflitos.push({ setor: g[0].f.setor, dia: d + 1, nomes: off.map(function (o) { return o.f.nome; }) });
      }
    }
  });
  // Reapura os indicadores de quem teve folga deslocada.
  itens.forEach(function (it) {
    if (!it.mexido) return;
    var r = it.r, ap = analisarCodigos(r.codigos, ano, mes, feriados, it.escala);
    r.maxDiasSeguidos = Math.max(ap.maxDiasSeguidos, sequenciaInicial(r.codigos, false, ano, mes) + it.estado.diasConsecutivos);
    r.maxDomingosSeguidos = Math.max(ap.maxDomingosSeguidos, sequenciaInicial(r.codigos, true, ano, mes) + it.estado.domingosSeguidos);
    r.totalDSR = ap.totalDSR; r.totalFolgas = ap.totalFolgas;
    r.feriadosSemTratamento = ap.feriadosSemTratamento;
    r.domingosDeFolga = contarDomingosDeFolga(r.codigos, ano, mes);
  });
  return { movidos: movidos, conflitos: conflitos };
}

/** Mínimo de folgas quando a escala muda no meio do mês (6x1 -> 5x2r). */
function calcularMinimoFolgasMisto(escalaDia) {
  var n6 = 0, n5 = 0;
  escalaDia.forEach(function (e) { if (e === '6x1') n6++; else n5++; });
  return Math.floor(n6 / 7) + Math.floor(n5 / 7) * 2;
}
/** Jornada do dia conforme a escala efetivamente aplicada naquele dia. */
/** Horas do dia. carga = jornada de meio período do funcionário (4, 5 ou 6h), se houver. */
function cargaDe(f) { var c = parseFloat(f && f.carga); return c > 0 && c < 8 ? c : 0; }
/**
 * Horas de trabalho por dia do funcionário: a jornada de meio período
 * escolhida ou, se ele tem horário próprio que dá menos de 8h (entrada,
 * saída e intervalo), as horas desse horário — 07:00–13:00 com pausa de
 * 15 min são 5h45, porque o intervalo não conta como hora trabalhada
 * (art. 71, § 2º, da CLT). 0 = segue a jornada da escala.
 */
/**
 * Confere, já no cadastro, se entrada/saída/intervalo batem com a jornada da
 * escala. Devolve null quando bate (ou não dá para conferir).
 */
function conferirHorarioCadastro(f) {
  if (isentoArt8(f)) return null;
  var ano = parseInt(el('#ano').value, 10) || new Date().getFullYear(), mes = parseInt(el('#mes').value, 10) || (new Date().getMonth() + 1);
  var esc = f.escala || escalaSugeridaDoSetor(f.setor) || definirEscalaPorCargo(f.cargo, ano, mes);
  if (esc === '6x1' && CONFIG.converter6x1 && faseNaData(ano, mes, 15, CONFIG) >= 1) esc = '5x2r';   // na vigência vira 5x2r
  if (esc === '12x36') return null;
  var h = horarioBase(f), ini = minutosDe(h.ini), fim = minutosDe(h.fim);
  if (fim <= ini) fim += 1440;
  var liq = Math.max(0, fim - ini - h.intervalo) / 60;
  var jor = cargaDe(f) || jornadaDoDia(esc, CONFIG, faseNaData(ano, mes, 15, CONFIG), 0);
  if (Math.abs(liq - jor) <= 0.01) return null;
  var saida = hhmm(ini + jor * 60 + h.intervalo);
  return { liq: liq, jor: jor, saida: saida, esc: esc, curto: liq < jor,
           txt: 'horário dá ' + fmtHoras(liq) + '/dia; ' + (cargaDe(f) ? 'a jornada escolhida' : 'a escala ' + (ROTULO_ESCALA[esc] || esc)) + ' é de ' + fmtHoras(jor) + ' — para ' + fmtHoras(jor) + ', saída às ' + saida };
}

function horasDoDiaFunc(f) {
  var c = cargaDe(f);
  if (c) return c;
  if (!(f && (f.hIni || f.hFim))) return 0;
  var h = horarioBase(f), ini = minutosDe(h.ini), fim = minutosDe(h.fim);
  if (fim <= ini) fim += 1440;
  var liq = Math.max(0, fim - ini - h.intervalo) / 60;
  return liq > 0 && liq < 7.99 ? Math.round(liq * 60) / 60 : 0;
}
/**
 * Jornada diária do CONTRATO: meio período escolhido ou carga semanal contratual
 * dividida pelos dias da escala. 0 = segue a jornada legal da escala.
 * Nunca eleva o contrato: jornadaDoDia limita ao teto legal do período.
 */
function jornadaContratoDia(f, esc) {
  var c = cargaDe(f); if (c) return c;
  var s = parseFloat(f && f.cargaSemanal);
  if (!(s > 0) || esc === '12x36') return 0;
  return Math.round(s / (esc === '6x1' ? 6 : 5) * 100) / 100;
}
function jornadaDoDia(esc, cfg, fase, carga) {
  if (carga && esc !== '12x36') return Math.min(carga, jornadaDoDia(esc, cfg, fase, 0));
  var j84 = String(cfg.jornadaEtapa1);
  // fora da geração, a tela usa o valor EFETIVO da escala aberta (8h24 só com instrumento validado)
  if (cfg === CONFIG && !EM_COLETIVO && typeof ST !== 'undefined' && ST.atual && ST.atual.coletivo) j84 = ST.atual.coletivo.jornadaEtapa1;
  var base = (fase === 1 && j84 === '8.4' && (esc === '5x2' || esc === '5x2r')) ? 8.4 : (cfg.jornadaHoras[esc] || 8);
  // N02: limite diário do instrumento coletivo efetivo (ex.: 6h) é aplicado de fato
  var lim = cfg.jornadaMaxCCT;
  if (cfg === CONFIG && !EM_COLETIVO && typeof ST !== 'undefined' && ST.atual && ST.atual.coletivo) lim = ST.atual.coletivo.jornadaMaxCCT;
  if (lim > 0 && esc !== '12x36') base = Math.min(base, lim);
  return base;
}

/**
 * Horas por semana (seg–dom) dentro do mês, comparadas com o limite semanal
 * do regime vigente na segunda-feira da semana (mais favorável na semana de
 * transição). Semanas cortadas pela virada do mês entram com o que há no mês.
 */
function semanasAcimaDoLimite(codigos, escalaDia, fases, codTrab, ano, mes, cfg, carga) {
  var trabalho = [codTrab, COD.FER_COMP, COD.FER_59A, COD.FER_DOBRO];
  // Meio período (art. 58-A da CLT): até 30h por semana.
  var lim = function (f) { return carga && carga <= 6 ? Math.min(30, REGIMES[f].semanal) : REGIMES[f].semanal; };
  var out = [], soma = 0, ini = 1, limite = lim(fases[0]);
  for (var i = 0; i < codigos.length; i++) {
    var dia = i + 1, w = diaSemana(ano, mes, dia);
    if (w === 1 || i === 0) { soma = 0; ini = dia; limite = lim(fases[i]); }
    if (trabalho.indexOf(codigos[i]) !== -1) soma += jornadaDoDia(escalaDia[i], cfg, fases[i], carga);
    if (w === 0 || i === codigos.length - 1) {
      if (soma > limite + 0.001) out.push({ de: ini, ate: dia, horas: soma, limite: limite });
    }
  }
  return out;
}
/**
 * Semanas (seg–dom) inteiras dentro do mês, na vigência da EC 141, com a
 * contagem de DSR. Exigência: 2 por semana (art. 7º, XV). Com regime
 * compensatório por CCT/ACT (§ 2º): ao menos 1 por semana e média de 2.
 * A 12x36 fica de fora — na alternância já há 3 ou 4 dias livres por semana.
 */
function semanasDeRepouso(codigos, escalaDia, fases, ano, mes) {
  var out = [];
  for (var i = 0; i < codigos.length; i++) {
    if (diaSemana(ano, mes, i + 1) !== 1 || i + 6 >= codigos.length) continue;
    var vig = fases[i + 6] >= 1;   // vale a fase do domingo que fecha a semana
    var tem12x36 = false, dsr = [];
    for (var k = i; k <= i + 6; k++) {
      if (escalaDia[k] === '12x36' || codigos[k] === COD.FORA) tem12x36 = true;   // semana fora da regra
      if (codigos[k] === COD.DSR) dsr.push(k + 1);
    }
    if (!tem12x36) out.push({ de: i + 1, ate: i + 7, dsr: dsr, vigencia: vig });
  }
  return out;
}
function problemasDeRepouso(codigos, escalaDia, fases, ano, mes, cfg) {
  var sem = semanasDeRepouso(codigos, escalaDia, fases, ano, mes), out = [];
  sem.forEach(function (s) {
    // Antes da EC 141: 1 DSR por semana (art. 67 da CLT). Na vigência: 2
    // (art. 7º, XV), ou 1 com regime compensatório por CCT/ACT (§ 2º).
    var minSemana = s.vigencia ? (cfg.regimeCompensatorioCCT ? 1 : 2) : 1;
    if (s.dsr.length < minSemana) out.push({ de: s.de, ate: s.ate, n: s.dsr.length, min: minSemana, vigencia: s.vigencia });
  });
  var semV = sem.filter(function (s) { return s.vigencia; });
  if (cfg.regimeCompensatorioCCT && semV.length) {
    var total = semV.reduce(function (a, s) { return a + s.dsr.length; }, 0);
    if (total < 2 * semV.length) out.push({ media: true, total: total, semanas: semV.length });
  }
  return out;
}

/** Horas trabalhadas em cada dia do mês (0 nos dias de descanso). */
function horasPorDia(l) {
  return l.codigos.map(function (c, i) {
    return ehDescanso(c) ? 0 : jornadaDoDia(l.escalaDia[i], CONFIG, l.fases[i], l.carga);
  });
}

/** "21.500,00", "21500", 21500 -> 21500 */
function numeroBR(v) {
  if (typeof v === 'number') return v;
  var t = String(v == null ? '' : v).replace(/[^\d,.-]/g, '');
  if (t.indexOf(',') !== -1) t = t.replace(/\./g, '').replace(',', '.');
  var n = parseFloat(t);
  return isNaN(n) ? 0 : n;
}
/**
 * Art. 8º da EC 141/2026: diploma de nível superior + remuneração mensal de
 * pelo menos 2,5x o teto do RGPS -> fora das regras de duração e controle da
 * jornada, salvo liberalidade do empregador ou norma coletiva. Os 2 dias de
 * repouso (art. 7º, XV) e o § 2º continuam valendo.
 */
function isentoArt8(f) {
  var sup = f.superior === true || /^(s|sim|x|true|1)/.test(normTxt(f.superior));
  return sup && numeroBR(f.remuneracao) >= 2.5 * (+CONFIG.tetoRGPS || 0) && !f.controleJornada;
}

/**
 * Semana que cruza a virada do mês: junta os últimos dias do mês anterior
 * (da escala guardada) com os primeiros deste mês e confere horas e DSR da
 * semana inteira, seg–dom.
 */
function semanaDaVirada(it, r, ano, mes, carga, codTrab) {
  var ant = it.estado && it.estado.anterior;
  var w1 = diaSemana(ano, mes, 1), k = (w1 + 6) % 7;
  if (!ant || !k) return null;
  var nAnt = ant.codigos.length, out = { k: k, horasAnt: 0, horasCur: 0, dsr: 0, fora: false, trabCur: [], trabAnt: 0 };
  for (var i = nAnt - k; i < nAnt; i++) {
    var c = ant.codigos[i];
    if (c === COD.FORA) out.fora = true;
    if (c === COD.DSR) out.dsr++;
    if (!ehDescanso(c)) {
      out.trabAnt++;
      out.horasAnt += ant.horas ? (+ant.horas[i] || 0)
        : jornadaDoDia(ant.escala, CONFIG, faseNaData(ant.ano, ant.mes, i + 1, CONFIG), ant.carga);
    }
  }
  var trabalho = [codTrab, COD.FER_COMP, COD.FER_59A, COD.FER_DOBRO];
  for (var d = 1; d <= 7 - k; d++) {
    var cc = r.codigos[d - 1];
    if (cc === COD.FORA) out.fora = true;
    if (cc === COD.DSR) out.dsr++;
    if (trabalho.indexOf(cc) !== -1) { out.horasCur += jornadaDoDia(r.escalaDia[d - 1], CONFIG, r.fases[d - 1], carga); out.trabCur.push(d); }
  }
  var faseSeg = faseNaData(ano, mes, 1 - k, CONFIG), faseDom = r.fases[6 - k];
  out.limite = carga && carga <= 6 ? Math.min(30, REGIMES[faseSeg].semanal) : REGIMES[faseSeg].semanal;
  out.minDsr = faseDom >= 1 ? (CONFIG.regimeCompensatorioCCT ? 1 : 2) : 1;
  out.de = 1 - k; out.ate = 7 - k;
  return out;
}

/** Referência mensal proporcional aos dias de cada regime no mês. */
function referenciaMensalLegal(fases) {
  var s = 0;
  fases.forEach(function (f) { s += REGIMES[f].mensal; });
  return Math.round(s / fases.length);
}


/** Horário do plantão 12x36 de quem não tem horário próprio: turno P (07:00–19:00). */
function horarioPlantao(f) {
  var t = CONFIG.turnos.P || { ini: '07:00', fim: '19:00', intervalo: 0 };
  var ini = minutosDe(t.ini), fim = minutosDe(t.fim); if (fim <= ini) fim += 1440;
  var intv = +t.intervalo || 0;
  return { ini: t.ini, fim: t.fim, intervalo: intv, proprio: false, parcial: false, carga: 0,
           liq: Math.max(0, fim - ini - intv) / 60, span: (fim - ini) / 60,
           almocoIni: ini + 360, almocoFim: ini + 360 + intv, almoco: intv ? hhmm(ini + 360) + '–' + hhmm(ini + 360 + intv) : '', almocoAuto: true };
}

/**
 * Férias, afastamentos e licenças. Campo livre "ausencias" no cadastro:
 * "2027-01-05..2027-01-19 férias; 10/02/2027-12/02/2027 atestado".
 * Devolve os dias (1..n) do mês em que a pessoa está ausente.
 */
function periodosAusencia(f) {
  var out = [], t = String(f && f.ausencias || '');
  var re = /(\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{4})\s*(?:\.\.|a|até|-|–)\s*(\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{4})\s*([^;,\n]*)/gi, m;
  var data = function (s) {
    var p = s.indexOf('/') !== -1 ? s.split('/').reverse() : s.split('-');
    var x = new Date(+p[0], +p[1] - 1, +p[2]);
    return isNaN(x) || x.getDate() !== +p[2] ? null : x;
  };
  while ((m = re.exec(t)) && out.length < 50) {
    var a = data(m[1]), b = data(m[2]);
    if (a && b && b >= a) out.push({ ini: a, fim: b, tipo: String(m[3] || '').trim().slice(0, 40) || 'ausência' });
  }
  return out;
}
function diasAusentes(f, ano, mes) {
  var dias = [], n = diasNoMes(ano, mes);
  periodosAusencia(f).forEach(function (p) {
    for (var d = 1; d <= n; d++) { var x = new Date(ano, mes - 1, d); if (x >= p.ini && x <= p.fim && dias.indexOf(d) === -1) dias.push(d); }
  });
  return dias.sort(function (a, b) { return a - b; });
}

/** ID local estável para a pessoa (não é CPF nem dado pessoal). */
function novoId() {
  var r = '';
  try { var b = new Uint8Array(8); (self.crypto || window.crypto).getRandomValues(b); for (var i = 0; i < b.length; i++) r += ('0' + b[i].toString(16)).slice(-2); }
  catch (e) { r = Date.now().toString(16) + Math.floor(Math.random() * 1e9).toString(16); }
  return 'p_' + r;
}
