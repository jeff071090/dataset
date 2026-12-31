/* ========================================================================
   FERIADOS NACIONAIS  (calculados, não "chutados")
   ======================================================================== */

/** Domingo de Páscoa — algoritmo de Meeus/Jones/Butcher. */
function pascoa(ano) {
  var a = ano % 19, b = Math.floor(ano / 100), c = ano % 100;
  var d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  var g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  var i = Math.floor(c / 4), k = c % 4;
  var l = (32 + 2 * e + 2 * i - h - k) % 7;
  var m = Math.floor((a + 11 * h + 22 * l) / 451);
  var mes = Math.floor((h + l - 7 * m + 114) / 31);
  var dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(ano, mes - 1, dia);
}
function somaDias(dt, n) { var x = new Date(dt.getTime()); x.setDate(x.getDate() + n); return x; }
function iso(dt) { return fmtData(dt.getFullYear(), dt.getMonth() + 1, dt.getDate()); }

/**
 * Feriados nacionais do ano. `certo:true` = feriado nacional por lei federal.
 * `certo:false` = ponto facultativo — só vira feriado por lei local ou CCT,
 * então entra desmarcado.
 */
function feriadosNacionais(ano) {
  var p = pascoa(ano);
  var lista = [
    { data: fmtData(ano, 1, 1),   desc: 'Confraternização Universal',    certo: true,  lei: 'Lei 662/1949' },
    { data: iso(somaDias(p, -2)), desc: 'Sexta-feira Santa',             certo: true,  lei: 'Lei 9.093/1995, art. 2º (feriado religioso por lei municipal)', tipo: 'religioso_local' },
    { data: fmtData(ano, 4, 21),  desc: 'Tiradentes',                    certo: true,  lei: 'Lei 662/1949' },
    { data: fmtData(ano, 5, 1),   desc: 'Dia do Trabalho',               certo: true,  lei: 'Lei 662/1949' },
    { data: fmtData(ano, 9, 7),   desc: 'Independência',                 certo: true,  lei: 'Lei 662/1949' },
    { data: fmtData(ano, 10, 12), desc: 'N. Sra. Aparecida',             certo: true,  lei: 'Lei 6.802/1980' },
    { data: fmtData(ano, 11, 2),  desc: 'Finados',                       certo: true,  lei: 'Lei 662/1949' },
    { data: fmtData(ano, 11, 15), desc: 'Proclamação da República',      certo: true,  lei: 'Lei 662/1949' },
    { data: fmtData(ano, 12, 25), desc: 'Natal',                         certo: true,  lei: 'Lei 662/1949' },
    { data: iso(somaDias(p, -48)),desc: 'Carnaval (segunda)',            certo: false, lei: 'ponto facultativo na Administração Pública Federal', tipo: 'ponto_facultativo' },
    { data: iso(somaDias(p, -47)),desc: 'Carnaval (terça)',              certo: false, lei: 'ponto facultativo na Administração Pública Federal', tipo: 'ponto_facultativo' },
    { data: iso(somaDias(p, -46)),desc: 'Quarta-feira de Cinzas (até 14h)', certo: false, lei: 'ponto facultativo na Administração Pública Federal', tipo: 'ponto_facultativo' },
    { data: iso(somaDias(p, 60)), desc: 'Corpus Christi',                certo: false, lei: 'ponto facultativo federal; feriado só por lei municipal (Lei 9.093/1995)', tipo: 'ponto_facultativo' }
  ];
  if (ano >= 2024) {
    lista.push({ data: fmtData(ano, 11, 20), desc: 'Consciência Negra', certo: true, lei: 'Lei 14.759/2023' });
  }
  return lista;
}

/** Sugestões de feriado que caem no mês selecionado. */
function sugestoesDoMes(ano, mes) {
  var pre = ano + '-' + (mes < 10 ? '0' + mes : mes);
  return feriadosNacionais(ano)
    .filter(function (f) { return f.data.indexOf(pre) === 0; })
    .sort(function (a, b) { return a.data < b.data ? -1 : 1; });
}

/**
 * Lista final de datas que valem como feriado no mês.
 * - nacional: vale, salvo desmarcado COM justificativa (ST.ferJustificativas);
 * - ponto facultativo público: NUNCA entra automaticamente; só se a empresa
 *   o registrar como feriado local/CCT (com fonte) ou fechamento;
 * - feriado local/CCT acrescentado: só entra se a situação for "confirmado";
 * - fechamento decidido pela empresa: entra (todos em FER), não é repouso.
 */
function feriadosAtivos(ano, mes) {
  var out = [];
  sugestoesDoMes(ano, mes).forEach(function (f) {
    if (!f.certo) return;
    if (ST.ferDesmarcados.indexOf(f.data) !== -1 && (ST.ferJustificativas || {})[f.data]) return;
    out.push(f.data);
  });
  var pre = ano + '-' + (mes < 10 ? '0' + mes : mes);
  ST.feriadosExtras.forEach(function (f) {
    if (f.data.indexOf(pre) === 0 && out.indexOf(f.data) === -1 && (f.situacao || 'confirmado') === 'confirmado') out.push(f.data);
  });
  (ST.fechamentos || []).forEach(function (f) {
    if (f.data.indexOf(pre) === 0 && out.indexOf(f.data) === -1) out.push(f.data);
  });
  return out.sort();
}
function ehFechamentoEmpresa(data) {
  var fs = ST.fechamentos || [];
  for (var i = 0; i < fs.length; i++) if (fs[i].data === data) return true;
  return false;
}
/** Pendências de calendário do mês (P06): religioso local a confirmar, feriado local pendente. */
function pendenciasCalendario(ano, mes) {
  var out = [], pre = ano + '-' + (mes < 10 ? '0' + mes : mes), loc = ST.local || {};
  sugestoesDoMes(ano, mes).forEach(function (f) {
    if (f.tipo === 'religioso_local' && !(loc.confirmados || {})[f.data] && ST.ferDesmarcados.indexOf(f.data) === -1)
      out.push({ data: f.data, txt: f.desc + ' (' + brIso(f.data) + ') aplicada como feriado; confirme a lei municipal de ' + (loc.municipio || 'o município') + ' (Lei 9.093/1995).' });
  });
  ST.feriadosExtras.forEach(function (f) {
    if (f.data.indexOf(pre) === 0 && f.situacao === 'pendente')
      out.push({ data: f.data, txt: (f.desc || 'Feriado local') + ' (' + brIso(f.data) + ') cadastrado como PENDENTE: não foi aplicado. Confirme a norma e marque como confirmado.' });
  });
  return out;
}
function descricaoFeriado(data) {
  var ano = parseInt(data.slice(0, 4), 10);
  var achou = null;
  feriadosNacionais(ano).forEach(function (f) { if (f.data === data && f.certo) achou = f.desc; });
  ST.feriadosExtras.forEach(function (f) { if (f.data === data) achou = f.desc; });
  (ST.fechamentos || []).forEach(function (f) { if (f.data === data) achou = 'Fechamento da empresa' + (f.desc ? ' — ' + f.desc : ''); });
  return achou || 'Feriado';
}

