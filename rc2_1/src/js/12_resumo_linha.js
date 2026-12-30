/* ========================================================================
   RESUMO DA LINHA — fonte única de verdade (UX-04)
   Ficha, grade, XLSX, relatórios e murais usam SÓ esta função. Conta a
   partir dos códigos finais (inclusive edições manuais), separando
   trabalho, repouso semanal, folga adicional, feriado, compensação, ausência
   e fora do contrato — "fora do contrato" nunca vira descanso.
   ======================================================================== */
function resumoLinha(l, a) {
  var r = { dias: l.codigos.length, trabalho: 0, feriadoTrab: 0, dsr: 0, folga: 0, folgaComp: 0,
            feriadoNaoTrab: 0, ausente: 0, fora: 0, descansos: 0, noContrato: 0,
            horasNormais: 0, horasDobro: 0, domingosFolga: 0, domingosTrab: 0, maxDomSeq: 0, maxDiasSeq: 0 };
  var seqD = 0, seqT = 0, horas = l.horasDia || [];
  for (var i = 0; i < l.codigos.length; i++) {
    var c = l.codigos[i], dom = a ? diaSemana(a.ano, a.mes, i + 1) === 0 : false;
    if (c === COD.FORA) { r.fora++; seqT = 0; continue; }
    r.noContrato++;
    if (c === COD.AUSENTE) { r.ausente++; seqT = 0; continue; }
    if (c === COD.DSR) r.dsr++;
    else if (c === COD.FOLGA_ESCALA) r.folga++;
    else if (c === COD.FOLGA_COMP) r.folgaComp++;
    else if (c === COD.FER) r.feriadoNaoTrab++;
    var trab = c && !ehDescanso(c);
    if (trab) {
      r.trabalho++;
      if (c === COD.FER_COMP || c === COD.FER_DOBRO || c === COD.FER_59A) r.feriadoTrab++;
      if (c === COD.FER_DOBRO) r.horasDobro += +horas[i] || 0; else r.horasNormais += +horas[i] || 0;
      seqT++; if (seqT > r.maxDiasSeq) r.maxDiasSeq = seqT;
    } else seqT = 0;
    if (dom) {
      if (trab) { r.domingosTrab++; seqD++; if (seqD > r.maxDomSeq) r.maxDomSeq = seqD; }
      else { r.domingosFolga++; seqD = 0; }
    }
  }
  r.descansos = r.dsr + r.folga + r.folgaComp;          // repousos e folgas (sem feriado e sem fora)
  r.horasNormais = Math.round(r.horasNormais * 100) / 100;
  r.horasDobro = Math.round(r.horasDobro * 100) / 100;
  return r;
}

/** Recalcula as horas de um dia depois de uma edição manual. */
function recalcularHorasLinha(l) {
  var hLiq = l.horario && !l.horario.vazio ? (+l.horario.liq || 0) : 0;
  l.horasDia = l.codigos.map(function (c, i) {
    return (!c || ehDescanso(c)) ? 0 : (hLiq || jornadaDoDia(l.escalaDia[i], CONFIG, l.fases[i], l.carga));
  });
  var rs = resumoLinha(l, null);
  l.horasNormais = rs.horasNormais; l.horasDobro = rs.horasDobro;
  l.totalDSR = rs.dsr; l.totalFolgas = rs.descansos;
}
