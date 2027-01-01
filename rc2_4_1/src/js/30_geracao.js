/* ========================================================================
   GERAÇÃO
   ======================================================================== */

/**
 * Calcula a escala do mês para uma equipe, sem tocar na tela nem no estado.
 * Usada pela geração e pela simulação "precisa contratar?".
 */
/** Calcula a competência com as regras coletivas efetivas (só instrumento validado e vigente). */
function calcularCompetencia(ano, mes, equipe) {
  return comColetivo(ano, mes, function (ef) {
    var r = calcularCompetenciaBase(ano, mes, equipe);
    r.coletivo = { regimeCompensatorioCCT: ef.regimeCompensatorioCCT, jornadaEtapa1: ef.jornadaEtapa1, prazoDivulgacao: ef.prazoDivulgacao,
                   estado: ef.sit.estado, texto: ef.sit.texto, instrumento: ef.sit.principal ? ef.sit.principal.registro : '',
                   aditivos: ef.sit.aditivos.map(function (x) { return x.registro; }), base84: ef.base84,
                   intervaloReduzido: ef.intervaloReduzido, feriadoAutorizado: ef.feriadoAutorizado, feriadoMotivo: ef.feriadoMotivo || '', leiMunicipalFeriado: ef.leiMunicipalFeriado || '',
                   jornadaMaxCCT: ef.jornadaMaxCCT || 0, domingoAutorizado: ef.domingoAutorizado, prazoCompensacao: ef.prazoCompensacao || 0 };
    return r;
  });
}
function calcularCompetenciaBase(ano, mes, equipe) {
  // Quem foi admitido depois do mês ou desligado antes dele fica de fora.
  equipe = equipe.filter(function (f) { return periodoContrato(f, ano, mes); });
  var feriados = feriadosAtivos(ano, mes);
  var dias = diasNoMes(ano, mes);
  var linhas = [];

  // Escala: a do contrato (cadastro) ou, se vazia, uma SUGESTÃO pelo setor
  // ou pelo cargo — que fica pendente de confirmação, nunca vira contrato.
  var itens = equipe.map(function (f, i) {
    var sugSetor = escalaSugeridaDoSetor(f.setor);
    var escala = f.escala || sugSetor || definirEscalaPorCargo(f.cargo, ano, mes);
    return { f: f, i: i, escala: escala, confirmada: !!f.escala, sugestaoPor: f.escala ? '' : (sugSetor ? 'setor' : 'cargo'), setor: chaveSetor(f.setor) };
  });
  var horarios = horariosDaEquipe(equipe);
  itens.forEach(function (it) {
    it.horario = horarios[it.i];
    if (it.escala === '12x36' && !(it.f.hIni || it.f.hFim)) it.horario = horarioPlantao(it.f);
  });
  var ordinais = {};
  itens.slice().sort(function (a, b) {
    if (a.escala !== b.escala) return a.escala < b.escala ? -1 : 1;
    if (a.setor !== b.setor) return !a.setor ? 1 : !b.setor ? -1 : (a.setor < b.setor ? -1 : 1);
    return a.i - b.i;
  }).forEach(function (it) { it.ordem = (ordinais[it.escala] = (ordinais[it.escala] || 0) + 1) - 1; });
  var posSetor = {}, idxSetor = {}, nSetores = 0;
  itens.forEach(function (it) {
    if (!it.setor) return;
    if (!(it.setor in idxSetor)) idxSetor[it.setor] = nSetores++;
    it.parFolga = ((posSetor[it.setor] = (posSetor[it.setor] || 0) + 1) - 1 + 3 * (idxSetor[it.setor] % 2)) % PARES_5X2R.length;
  });

  itens.forEach(function (it) {
    var f = it.f, escala = it.escala, ordem = it.ordem;
    var estado = obterEstadoAnterior(ano, mes, f.id, f.nome, escala);
    var cfgSetor = configDoSetor(f.setor), abertos = cfgSetor ? diasDoSetor(cfgSetor) : null;
    var fechadosTodos = cfgSetor ? [1, 2, 3, 4, 5, 6, 0].filter(function (w) { return abertos.indexOf(w) === -1; }) : [];
    if (estado.folgaDiaSemana === null) estado.folgaDiaSemana = semearFolgaFixa(ordem, escala);
    // 6x1 em setor que fecha no domingo: o repouso semanal é o domingo.
    if (escala === '6x1' && fechadosTodos.indexOf(0) !== -1) estado.folgaDiaSemana = 0;
    if (!estado.herdado) {
      estado.ultimoTurno12x36 = (ordem % 2 === 1);
      estado.domingosSeguidos = 0;
    }
    estado.ordem = ordem;
    estado.parFolga = (it.parFolga != null) ? it.parFolga : null;
    estado.diasFechados = (cfgSetor && escala === '5x2r') ? fechadosTodos : [];
    estado.diasFechadosTodos = fechadosTodos;
    estado.folgaRot = null;
    if (estado.diasFechados.length === 1) {
      var rot = [1, 2, 3, 4, 5, 6].filter(function (w) { return abertos.indexOf(w) !== -1; });
      estado.folgaRot = rot[(it.parFolga != null ? it.parFolga : ordem) % rot.length];
    }
    estado.fechaNoFeriado = !!(cfgSetor && abertos.length < 7);
    estado.ausentes = diasAusentes(f, ano, mes);
    it.opera = [];
    for (var od = 1; od <= dias; od++) {
      it.opera.push(!cfgSetor || (operaNoDia(cfgSetor, diaSemana(ano, mes, od))
        && !(estado.fechaNoFeriado && feriados.indexOf(fmtData(ano, mes, od)) !== -1)
        && !ehFechamentoEmpresa(fmtData(ano, mes, od))));
    }
    it.minSetor = cfgSetor ? (parseInt(cfgSetor.min, 10) || 0) : 0;
    estado.tipoFolga = f.tipoFolga || 'fixa';
    estado.ciclosFolga = estado.ciclosFolga || 0;
    it.estado = estado;
    it.r = montarEscalaDoFuncionario(ano, mes, f, escala, feriados, estado, CONFIG);
    it.codTrab = (escala === '12x36') ? COD.PLANTAO : (f.turno || 'M');
  });

  // Solver de reparo: legalidade > cobertura > regra interna do setor.
  var setorRes = resolverCompetencia(itens, ano, mes, feriados, CONFIG);
  setorRes.conflitos = [];

  itens.forEach(function (it) {
    var f = it.f, escala = it.escala, r = it.r, codTrab = it.codTrab;
    var ap = analisarCodigos(r.codigos, ano, mes, feriados, escala);
    var escalaFinal = r.escalaDia[r.escalaDia.length - 1];
    var hLiq = it.horario ? it.horario.liq : 0;
    // Horas REAIS de cada dia trabalhado: as do horário (entrada, saída,
    // intervalo). A jornada contratual fica à parte, para apurar excedentes.
    var horasDia = r.codigos.map(function (c, i) { return ehDescanso(c) ? 0 : (it.horario ? hLiq : jornadaDoDia(r.escalaDia[i], CONFIG, r.fases[i], jornadaContratoDia(f, r.escalaDia[i]))); });   // B06: nunca inventa horas quando o horário é inválido
    var jornadaDia = r.codigos.map(function (c, i) { return jornadaDoDia(r.escalaDia[i], CONFIG, r.fases[i], jornadaContratoDia(f, r.escalaDia[i])); });   // contrato (meio período ou carga semanal), nunca acima do teto legal
    var hNormais = 0, hDobro = 0;
    r.codigos.forEach(function (c, i) {
      if (c === COD.FER_DOBRO) hDobro += horasDia[i]; else if (!ehDescanso(c)) hNormais += horasDia[i];
    });
    var diasContrato = r.contrato ? r.contrato.fim - r.contrato.ini + 1 : dias;
    var minFolgas = r.conversaoDia ? calcularMinimoFolgasMisto(r.escalaDia) : calcularMinimoFolgas(escala, diasContrato);
    var art8 = isentoArt8(f), faseMax = Math.max.apply(null, r.fases), dPEC = datasPEC(CONFIG);
    var cSet = configDoSetor(f.setor);
    var avisos = [];
    if (r.conversaoDia) avisos.push({ regra: 'R15', grau: 'al', txt: (r.conversaoDia === 1 ? 'Convertido de 6x1 para 5x2 com rodízio' : 'Convertido de 6x1 para 5x2 com rodízio a partir de ' + diaCurto(ano, mes, r.conversaoDia)) + ' por causa da vigência da EC 141. Atualize contrato, ponto e eSocial (até 15/01/2027).', lei: 'EC 141/2026; eSocial S-2206' });
    if (escala === '6x1' && faseMax === 0 && dPEC) avisos.push({ regra: 'R15', grau: 'al', txt: 'A partir de ' + fmtBR(dPEC.fase1) + ' a semana passa a ter 2 repousos e a 6x1 deixa de ser possível.', lei: 'EC 141/2026' });
    if (cargaDe(f) && it.horario && Math.abs(it.horario.liq - cargaDe(f)) > 0.01) avisos.push({ regra: 'R08', grau: 'al', txt: 'Jornada escolhida de ' + fmtHoras(cargaDe(f)) + ', mas o horário cadastrado dá ' + fmtHoras(it.horario.liq) + ' (o intervalo não conta). O app usou o horário.', lei: 'art. 58-A e art. 71, § 2º, CLT' });
    if (!cargaDe(f) && it.horario && escalaFinal !== '12x36' && it.horario.liq < jornadaDia[dias - 1] - 0.01) avisos.push({ regra: 'R08', grau: 'al', txt: 'O horário cadastrado (' + it.horario.ini + '–' + it.horario.fim + ') dá ' + fmtHoras(it.horario.liq) + ' por dia, menos que a jornada de ' + fmtHoras(jornadaDia[dias - 1]) + ' da escala. O app contou as horas reais. Se é meio período, marque na coluna Jornada.', lei: 'conferência de cadastro' });
    linhas.push({
      id: f.id, matricula: f.matricula, nome: f.nome, cargo: f.cargo, setor: f.setor || '', turno: f.turno || 'M',
      folgasMovidas: setorRes.movidos.filter(function (m) { return m.it === it && m.para && m.de; }).map(function (m) { return { de: m.de, para: m.para }; }),
      sexo: f.sexo === 'F' || f.sexo === 'M' ? f.sexo : '', perfil: perfilDominical(f),
      comercio: !cSet || !cSet.modelo || ATIVIDADES_COMERCIO.indexOf(cSet.modelo) !== -1,
      tipoFolga: r.tipoFolga, escala: escalaFinal, escalaOriginal: escala, confirmada: it.confirmada, sugestaoPor: it.sugestaoPor,
      conversaoDia: r.conversaoDia, folgaDiaSemana: r.folgaDiaSemana, codigos: r.codigos,
      horasNormais: hNormais, horasDobro: hDobro, horasDia: horasDia, jornadaDia: jornadaDia,
      totalDSR: ap.totalDSR, totalFolgas: ap.totalFolgas,
      maxDias: ap.maxDiasSeguidos, maxDomingos: ap.maxDomingosSeguidos,
      domingosDeFolga: contarDomingosDeFolga(r.codigos, ano, mes), minDomingos: r.minDomingosExigido,
      plantoesSuprimidos: r.plantoesSuprimidos, ciclosFolga: r.ciclosFolga,
      carga: cargaDe(f) || (hLiq && hLiq < 7.99 ? hLiq : 0), parcial: !!cargaDe(f) || (hLiq > 0 && hLiq <= 6 && escalaFinal !== '12x36'),
      art8: art8, excedente12x36: 0, contrato: r.contrato, opera: it.opera, cargaSemanal: parseFloat(f.cargaSemanal) || 0,
      cargaContrato: jornadaContratoDia(f, escalaFinal), admissao: f.admissao || '',
      parFolga: it.estado.diasFechados.length ? null : PARES_5X2R[(it.parFolga != null ? it.parFolga : it.ordem) % PARES_5X2R.length],
      folgasFixas: it.estado.diasFechados, folgaRot: it.estado.folgaRot,
      horario: it.horario, escalaDia: r.escalaDia, fases: r.fases, codTrab: codTrab,
      emDobro: r.feriadosEmDobro, compensados: r.compensados,
      teto: 0, minFolgas: minFolgas, avisos: avisos, problemas: []
    });
  });

  var res = { feriados: feriados, dias: dias, linhas: linhas, setorRes: setorRes, itens: itens };
  auditarCompetencia(res, ano, mes, CONFIG);
  res.setores.forEach(function (s) { s.excesso.forEach(function (x) { setorRes.conflitos.push({ setor: s.setor, dia: x.dia, nomes: x.nomes }); }); });
  return res;
}

/* ------------------------------------------------ cobertura: precisa contratar? */

/** Dias do mês em que o setor tem menos gente trabalhando que o mínimo. */
function faltasDoSetor(linhas, chave, cfgSetor, ano, mes, feriados) {
  var membros = linhas.filter(function (l) { return chaveSetor(l.setor) === chave; });
  var min = parseInt(cfgSetor.min, 10) || 0, falta = [], semanasOp = {}, semanasFalta = {};
  var dias = diasNoMes(ano, mes);
  for (var d = 1; d <= dias; d++) {
    var w = diaSemana(ano, mes, d);
    if (!operaNoDia(cfgSetor, w)) continue;
    // Setor que não funciona todos os dias fecha no feriado.
    if (diasDoSetor(cfgSetor).length < 7 && feriados.indexOf(fmtData(ano, mes, d)) !== -1) continue;
    var sem = semanaDoDia({ ano: ano, mes: mes }, d).iniDia;
    semanasOp[sem] = true;
    var tem = membros.filter(function (l) { return !ehDescanso(l.codigos[d - 1]); }).length;
    if (tem < min) { falta.push({ dia: d, tem: tem }); semanasFalta[sem] = (semanasFalta[sem] || 0) + 1; }
  }
  var maxSem = 0;
  Object.keys(semanasFalta).forEach(function (k) { if (semanasFalta[k] > maxSem) maxSem = semanasFalta[k]; });
  return { membros: membros.length, falta: falta, semanasFalta: Object.keys(semanasFalta).length,
           semanasOp: Object.keys(semanasOp).length, maxDiasSemana: maxSem };
}

/**
 * Para cada setor com mínimo definido: onde falta gente e, simulando a
 * contratação de 1, 2, 3… pessoas no setor, com quantas a escala fecha.
 */
function analisarCobertura(res, ano, mes) {
  var out = [], vistos = {};
  // B07: setores cadastrados sem ninguém também entram na conta de cobertura
  var fontes = ST.equipe.map(function (f) { return { setor: f.setor }; });
  Object.keys(ST.setores || {}).sort().forEach(function (k) { fontes.push({ setor: (ST.setores[k] && ST.setores[k].nome) || k }); });
  fontes.forEach(function (f) {
    var k = chaveSetor(f.setor), c = configDoSetor(f.setor);
    if (!k || vistos[k] || !c || !(parseInt(c.min, 10) > 0)) return;
    vistos[k] = true;
    var r = faltasDoSetor(res.linhas, k, c, ano, mes, res.feriados);
    var m = modeloSetor(c.modelo);
    var item = { setor: f.setor, chave: k, atividade: m ? m.nome : '', diasTxt: descreverDias(c), min: parseInt(c.min, 10),
                 pessoas: r.membros, falta: r.falta, semanasFalta: r.semanasFalta, semanasOp: r.semanasOp,
                 maxDiasSemana: r.maxDiasSemana, fechaCom: r.falta.length ? null : r.membros };
    if (r.falta.length) {
      var doSetor = ST.equipe.filter(function (x) { return chaveSetor(x.setor) === k; });
      var turno = doSetor[0] && doSetor[0].turno || 'M';
      for (var n = 1; n <= 8 && item.fechaCom === null; n++) {
        var extra = [];
        for (var j = 1; j <= n; j++) {
          extra.push({ matricula: 'SIM-' + j, nome: 'Novo funcionário ' + j, cargo: '(simulação)', setor: f.setor,
                       turno: turno, sexo: 'F', escala: '', tipoFolga: 'fixa' });   // simulação com o perfil mais protetivo (regra dominical das mulheres)
        }
        var sim = calcularCompetencia(ano, mes, doSetor.concat(extra));
        if (!faltasDoSetor(sim.linhas, k, c, ano, mes, sim.feriados).falta.length) item.fechaCom = doSetor.length + n;
      }
    }
    out.push(item);
  });
  return out;
}

/**
 * Setores que não fecham no almoço: em cada dia, quem trabalha está no
 * almoço em horários diferentes? Se todos param ao mesmo tempo (ou só há
 * uma pessoa), o setor fica vazio nessa janela.
 */
function analisarAlmoco(res, ano, mes) {
  var out = [], vistos = {};
  ST.equipe.forEach(function (f) {
    var k = chaveSetor(f.setor), c = configDoSetor(f.setor);
    if (!k || vistos[k] || !c || !c.intercalarAlmoco) return;
    vistos[k] = true;
    var membros = res.linhas.filter(function (l) { return chaveSetor(l.setor) === k && l.horario; });
    var vazios = {};
    for (var d = 1; d <= res.dias; d++) {
      var w = diaSemana(ano, mes, d);
      if (!operaNoDia(c, w)) continue;
      var trab = membros.filter(function (l) { return !ehDescanso(l.codigos[d - 1]) && l.escalaDia[d - 1] !== '12x36' && l.horario.intervalo > 0; });
      if (!trab.length) continue;
      var ini = Math.max.apply(null, trab.map(function (l) { return l.horario.almocoIni; }));
      var fim = Math.min.apply(null, trab.map(function (l) { return l.horario.almocoFim; }));
      if (ini < fim) {
        var chave = hhmm(ini) + '–' + hhmm(fim) + (trab.length === 1 ? '|1' : '|n');
        (vazios[chave] = vazios[chave] || []).push(d);
      }
    }
    out.push({ setor: f.setor, membros: membros.map(function (l) { return { nome: l.nome, almoco: l.horario.almoco, auto: l.horario.almocoAuto }; }),
               vazios: Object.keys(vazios).map(function (x) { var p = x.split('|'); return { janela: p[0], sozinho: p[1] === '1', dias: vazios[x] }; }) });
  });
  return out;
}

function htmlAlmoco(a) {
  return (a.almoco || []).map(function (s) {
    var h = '<div class="cob' + (s.vazios.length ? ' falta' : '') + '"><h3>Setor ' + esc(s.setor) + ' — almoço intercalado</h3>'
      + '<div class="meta">O setor não fecha no almoço. ' + s.membros.map(function (m) {
          return esc(m.nome) + ': ' + (m.almoco || 'sem intervalo') + (m.auto ? ' (definido pelo app)' : '');
        }).join(' &middot; ') + '</div>';
    if (!s.vazios.length) h += '<div class="titulo-ok">Sempre há alguém no setor durante o almoço.</div>';
    else {
      h += '<div class="titulo-falta">O setor fica sem ninguém no almoço</div>' + s.vazios.map(function (v) {
        return '<p>Das <b>' + v.janela.replace('–', ' às ') + '</b> nos dias ' + v.dias.join(', ')
          + (v.sozinho ? ' — só uma pessoa trabalhando nesses dias.' : ' — todos param no mesmo horário; mude o almoço de alguém na aba Equipe.') + '</p>';
      }).join('');
    }
    return h + '</div>';
  }).join('');
}

function htmlCobertura(a) {
  var alm = htmlAlmoco(a);
  return htmlCoberturaDias(a) + alm;
}
function htmlCoberturaDias(a) {
  var cob = a.cobertura || [];
  if (!cob.length) {
    var temSetor = a.linhas.some(function (l) { return l.setor; });
    return temSetor ? '<p class="sub" style="margin:0">Defina a atividade e o <b>mínimo de pessoas trabalhando por dia</b> em <b>Equipe &rarr; Setores e atividades</b> para o app avisar se precisa contratar.</p>' : '';
  }
  return cob.map(function (c) {
    var h = '<div class="cob' + (c.falta.length ? ' falta' : '') + '"><h3>Setor ' + esc(c.setor) + (c.atividade ? ' &mdash; ' + esc(c.atividade) : '') + '</h3>'
      + '<div class="meta">Funciona: ' + esc(c.diasTxt) + ' &middot; mínimo de ' + c.min + ' pessoa(s) trabalhando por dia &middot; '
      + c.pessoas + ' pessoa(s) no setor</div>';
    if (!c.falta.length) {
      h += '<div class="titulo-ok">A escala fecha com as ' + c.pessoas + ' pessoa(s) atuais.</div>'
         + '<p>Em todos os dias de funcionamento há pelo menos ' + c.min + ' pessoa(s) trabalhando.</p>';
    } else {
      h += '<div class="titulo-falta">Cobertura mínima não fecha com a equipe atual</div>'
         + '<p><b>Falta gente em ' + c.semanasFalta + ' de ' + c.semanasOp + ' semana(s): até ' + c.maxDiasSemana + ' dia(s) por semana, '
         + c.falta.length + ' dia(s) no mês</b> (dia' + (c.falta.length > 1 ? 's' : '') + ' ' + c.falta.map(function (x) { return x.dia; }).join(', ') + ').</p>'
         + '<p>Com ' + c.pessoas + ' pessoa(s), cada uma com 2 dias de repouso por semana, não dá para cobrir todos os dias com '
         + c.min + ' trabalhando. O caminho é registrar mais um funcionário — pode ser um folguista, inclusive em regime de tempo parcial (art. 58-A da CLT). '
         + 'Diarista que vem toda semana, em dia e horário certos, tende a configurar vínculo de emprego: confira com o jurídico.</p>'
         + (c.fechaCom ? '<span class="fecha">Capacidade teórica: na simulação, com ' + c.fechaCom + ' pessoas no setor a cobertura mínima fecha neste mês.</span>'
                         + '<p style="font-size:12px;margin:6px 0 0">Estimativa de capacidade (simula pessoas com o perfil dominical mais protetivo, no mesmo turno). Não é recomendação exata de contratação: confira turnos, férias e a convenção coletiva.</p>'
                       : '<span class="fecha">Mesmo com 8 pessoas a mais a simulação não fecha — revise o mínimo ou os dias de funcionamento.</span>');
    }
    return h + '</div>';
  }).join('');
}

function gerar() {
  var ano = parseInt(el('#ano').value, 10);
  var mes = parseInt(el('#mes').value, 10);
  if (!ano || ano < 2000 || ano > 2100) { aviso('Informe um ano entre 2000 e 2100.', 'err'); return; }
  if (!ST.equipe.length) { aviso('Cadastre pelo menos um funcionário na aba Equipe.', 'err'); irPara('equipe'); return; }

  var semNome = ST.equipe.filter(function (f) { return !String(f.nome || '').trim(); });
  if (semNome.length) { aviso('Há ' + semNome.length + ' funcionário(s) sem nome.', 'err'); irPara('equipe'); return; }

  if (ST.atual && ST.atual.ano === ano && ST.atual.mes === mes && ST.atual.revStatus === 'revisada'
      && !confirm('A escala de ' + MESES[mes - 1] + '/' + ano + ' já foi revisada (rev. ' + ST.atual.rev + '). Gerar cria uma NOVA revisão em rascunho; a revisada continua no histórico. Continuar?')) return;
  gerarAssincrono(ano, mes, function (res, cobertura, almoco) { concluirGeracao(ano, mes, res, cobertura, almoco); });
}
function concluirGeracao(ano, mes, res, cobertura, almoco) {
  var feriados = res.feriados, dias = res.dias, linhas = res.linhas, setorRes = res.setorRes;

  var anterior = ST.atual;
  var nova = { ano: ano, mes: mes, dias: dias, feriados: feriados, linhas: linhas, geradoEm: new Date(),
               regime: resumoRegime(ano, mes), cobertura: cobertura, almoco: almoco,
               setor: { movidas: setorRes.movidos.length, conflitos: setorRes.conflitos.length },
               status: res.status, setores: res.setores, almocoTemporal: res.almocoTemporal,
               simulacao: !!CONFIG.modoSimulacao, log: [], digital: '', coletivo: res.coletivo, gerais: res.gerais,
               cfgEfetiva: retratoConfig(res.coletivo), base: { versao: VERSAO, normas: NORMAS_VERSAO, geradoEm: new Date().toISOString() } };
  var eG = transacao(function () {
    ST.atual = nova;
    gravarHistorico(ST.atual);
    // A impressão digital é tirada DEPOIS de gravar o mês (o histórico do mês anterior entra nela).
    ST.atual.digital = impressaoDigital(ano, mes);
    if (!novaRevisao(ST.atual, 'gerada')) return 'limite de ' + LIM_REV_DURO + ' revisões confirmadas nesta competência atingido: salve um backup em arquivo antes de gerar outra';
    return '';
  }, 'a escala gerada');
  if (eG && !soMemoria(eG)) { ST.atual = anterior; aviso('Escala não gerada: ' + eG + '.', 'err'); return; }

  desenharGrade();
  desenharAuditoria();
  desenharMeses();
  desenharResumo();
  irPara('escala');
  if (res.tempoMs) ST.atual.tempoMs = res.tempoMs;

  var comProblema = linhas.filter(function (l) { return l.problemas.length; }).length;
  aviso(comProblema
    ? 'Escala gerada. ' + comProblema + ' de ' + linhas.length + ' funcionário(s) com ponto de atenção — veja a aba Pendências.'
    : 'Escala de ' + MESES[mes - 1] + '/' + ano + ' gerada. Nenhuma violação estrutural detectada.',
    comProblema ? '' : 'ok');
}


/**
 * B10 — Retrato da configuração EFETIVA usada na geração (CONFIG + o que o
 * instrumento coletivo realmente habilitou). Planilha e relatórios leem daqui,
 * nunca do CONFIG atual, que pode ter mudado depois.
 */
function retratoConfig(col) {
  var c = JSON.parse(JSON.stringify(CONFIG));
  if (col) { c.regimeCompensatorioCCT = !!col.regimeCompensatorioCCT; c.jornadaEtapa1 = col.jornadaEtapa1 || c.jornadaEtapa1; c.base84 = col.base84 || ''; c.intervaloReduzidoCCT = !!col.intervaloReduzido; c.feriadoAutorizadoCCT = !!col.feriadoAutorizado; c.jornadaMaxCCT = col.jornadaMaxCCT || 0; c.domingoCCT = col.domingoAutorizado || 'nao_informado'; c.prazoCompensacaoCCT = col.prazoCompensacao || 0; }
  return c;
}
