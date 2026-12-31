/* ========================================================================
   BASE HISTÓRICA REAL — PRIMEIRA COMPETÊNCIA (N05)
   Empresa que já existe: antes do primeiro mês gerado no app, o DP informa,
   a partir de uma fonte REAL (ponto eletrônico, folha de ponto, escala de
   outro sistema), o mínimo para comprovar a continuidade na virada:
     - os 7 últimos dias do mês anterior (o que foi: trabalho, DSR, folga,
       feriado, folga compensatória, ausência) com entrada e saída de cada
       dia trabalhado — dá o último fim de jornada, os repousos e as horas
       da semana que cruza a virada;
     - dias trabalhados seguidos e domingos trabalhados seguidos até o
       último dia do mês anterior;
     - feriados compensados ainda sem folga (obrigações em aberto);
     - a escala em que a pessoa estava.
   Com fonte, tipo de base, responsável e data. O app confere a coerência,
   NÃO completa nada sozinho e NÃO gera escala retroativa: pessoa sem base
   completa continua pendente (P01). Admitido no dia 1 não precisa de base.
   ======================================================================== */
var TIPOS_BASE = { ponto_eletronico: 'Ponto eletrônico (relatório)', folha_ponto: 'Folha/cartão de ponto', escala_outro_sistema: 'Escala de outro sistema já cumprida', outro: 'Outra fonte documental' };
var COD_BASE = { T: 'Trabalhou', DSR: 'DSR', F: 'Folga', FER: 'Feriado (não trabalhou)', FC: 'Folga compensatória', AUS: 'Ausência/afastamento' };
var BH_ABERTA = '';   // competência ANTERIOR em edição ('YYYY-MM')

function basesHist() { return (ST.basesHist = ST.basesHist || {}); }
function ultimos7(ano, mes) { var n = diasNoMes(ano, mes), o = []; for (var d = n - 6; d <= n; d++) o.push(d); return o; }

/** Quem precisa de base para a competência (ano, mes): ativo no dia 1, admitido ANTES do dia 1. */
function precisaBase(f, ano, mes) {
  var p = periodoContrato(f, ano, mes);
  if (!p || p.ini !== 1) return false;
  return !(f.admissao && f.admissao >= fmtData(ano, mes, 1));
}

/** Confere uma base. Devolve a lista de erros (vazia = coerente). Nunca corrige.
 *  Y01: função PURA — a equipe vem por parâmetro (a do estado candidato na abertura/importação). */
function validarBaseHist(k, b, equipe) {
  equipe = equipe || ST.equipe || [];
  var e = [], ano = +k.slice(0, 4), mes = +k.slice(5, 7);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(k)) return ['competência inválida'];
  if (!b || !b.meta) return ['base vazia'];
  var m = b.meta;
  if (!TIPOS_BASE[m.tipo]) e.push('tipo de base não informado');
  if (!m.fonte) e.push('fonte (documento) não informada');
  if (!m.dataConferencia) e.push('data da conferência não informada');
  var dias = ultimos7(ano, mes), ids = Object.keys(b.pessoas || {});
  if (!ids.length) e.push('nenhuma pessoa informada');
  ids.forEach(function (id) {
    var p = b.pessoas[id], nm = (p && p.nome) || id;
    if (!p || !Array.isArray(p.tail) || p.tail.length !== 7) { e.push(nm + ': informe os 7 últimos dias'); return; }
    var fq = equipe.filter(function (f) { return f.id === id; })[0];
    if (!fq) e.push(nm + ': não está na equipe (ID ' + id + ')');
    else if (fq.admissao && fq.admissao > fmtData(ano, mes, diasNoMes(ano, mes))) e.push(nm + ': admitido(a) depois de ' + MESES[mes - 1] + '/' + ano + ' — não pertencia ao período da base');
    var trail = 0, fimT = true;
    for (var i = 6; i >= 0; i--) { if (fimT && p.tail[i].c === 'T') trail++; else fimT = false; }
    p.tail.forEach(function (t, i) {
      if (!COD_BASE[t.c]) e.push(nm + ': dia ' + dias[i] + ' sem informação');
      else if (t.c === 'T') {
        if (!/^\d{2}:\d{2}$/.test(t.ini || '') || !/^\d{2}:\d{2}$/.test(t.fim || '')) e.push(nm + ': dia ' + dias[i] + ' trabalhado sem entrada e saída');
        else if (t.ini === t.fim) e.push(nm + ': dia ' + dias[i] + ' com entrada igual à saída');
        else if ((+t.intervalo || 0) >= duracaoMin(t) ) e.push(nm + ': dia ' + dias[i] + ' com intervalo maior que a jornada');
      }
    });
    if (!(p.seqDias >= 0)) e.push(nm + ': informe os dias trabalhados seguidos até o último dia');
    else if (trail < 7 && p.seqDias !== trail) e.push(nm + ': dias seguidos (' + p.seqDias + ') não confere com os 7 últimos dias (terminam com ' + trail + ' trabalhado(s))');
    else if (trail === 7 && p.seqDias < 7) e.push(nm + ': trabalhou os 7 últimos dias, então os dias seguidos são pelo menos 7');
    var iDom = -1; dias.forEach(function (d, i) { if (new Date(ano, mes - 1, d).getDay() === 0) iDom = i; });
    if (!(p.seqDomingos >= 0)) e.push(nm + ': informe os domingos trabalhados seguidos');
    else if (iDom >= 0 && p.tail[iDom].c === 'T' && p.seqDomingos < 1) e.push(nm + ': o último domingo foi trabalhado, então os domingos seguidos são pelo menos 1');
    else if (iDom >= 0 && p.tail[iDom].c !== 'T' && p.seqDomingos !== 0) e.push(nm + ': o último domingo não foi trabalhado, então os domingos seguidos são 0');
    if (!(p.fcAbertos >= 0 && p.fcAbertos <= 31)) e.push(nm + ': informe os feriados compensados em aberto (0 se nenhum)');
    if (ESCALAS_OK.indexOf(p.escala) === -1 || !p.escala) e.push(nm + ': informe a escala em que estava');
  });
  return e;
}
function duracaoMin(t) { var i = minutosDe(t.ini), f = minutosDe(t.fim); if (f <= i) f += 1440; return f - i; }

/** Linhas de histórico (formato do auditor) a partir de uma base CONFIRMADA. */
function linhasDeBase(k) {
  var b = basesHist()[k]; if (!b || !b.confirmada) return null;
  var ano = +k.slice(0, 4), mes = +k.slice(5, 7), n = diasNoMes(ano, mes);
  var map = { T: 'M', DSR: 'DSR', F: 'F', FER: 'FER', FC: 'FOLGA_COMP', AUS: 'AUS' };
  return Object.keys(b.pessoas).map(function (id) {
    var p = b.pessoas[id], cod = [], tur = [], hrs = [];
    for (var d = 1; d <= n - 7; d++) { cod.push('FORA'); tur.push(null); hrs.push(0); }   // antes dos 7 dias: não informado (não é descanso nem trabalho)
    p.tail.forEach(function (t) {
      cod.push(map[t.c]);
      if (t.c === 'T') { var i = minutosDe(t.ini), dur = duracaoMin(t); tur.push([i, i + dur]); hrs.push(Math.round((dur - (+t.intervalo || 0)) / 60 * 100) / 100); }
      else { tur.push(null); hrs.push(0); }
    });
    return { id: id, matricula: p.matricula || '', nome: p.nome || '', escala: p.escala, folgaDiaSemana: null, tipoFolga: 'fixa', ciclosFolga: 0,
             codigos: cod, turnos: tur, horas: hrs, carga: 0, status: '', versao: VERSAO, seqDias: p.seqDias, seqDomingos: p.seqDomingos, fcAbertos: p.fcAbertos, compensacoes: null };
  });
}

function sanitizarBasesHist(m, erros, equipe) {
  var out = {};
  if (!ehObj(m)) return out;
  Object.keys(m).slice(0, 24).forEach(function (k) {
    var b = m[k];
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(k) || !ehObj(b) || !ehObj(b.meta) || !ehObj(b.pessoas)) { erros.push('base histórica "' + sTxt(k, 12) + '" ignorada'); return; }
    var ps = {};
    Object.keys(b.pessoas).slice(0, LIM.pessoas).forEach(function (id) {
      var p = b.pessoas[id]; if (!chaveSegura(id) || !ehObj(p) || !Array.isArray(p.tail) || p.tail.length !== 7) return;
      ps[sId(id)] = { matricula: sTxt(p.matricula, 20), nome: sTxt(p.nome), escala: ESCALAS_OK.indexOf(p.escala) !== -1 ? p.escala : '',
        tail: p.tail.map(function (t) { return ehObj(t) ? { c: COD_BASE[t.c] ? t.c : '', ini: /^\d{2}:\d{2}$/.test(t.ini || '') ? t.ini : '', fim: /^\d{2}:\d{2}$/.test(t.fim || '') ? t.fim : '', intervalo: sNum(t.intervalo, 0, 600, 0) } : { c: '' }; }),
        seqDias: p.seqDias == null || p.seqDias === '' ? null : sNum(p.seqDias, 0, 400, null), seqDomingos: p.seqDomingos == null || p.seqDomingos === '' ? null : sNum(p.seqDomingos, 0, 60, null),
        fcAbertos: p.fcAbertos == null || p.fcAbertos === '' ? null : sNum(p.fcAbertos, 0, 31, null) };
    });
    var base = { meta: { tipo: TIPOS_BASE[b.meta.tipo] ? b.meta.tipo : '', fonte: sTxt(b.meta.fonte, 200), responsavel: sTxt(b.meta.responsavel, 80), dataConferencia: sData(b.meta.dataConferencia) || '', obs: sTxt(b.meta.obs, 300) },
                 pessoas: ps, confirmada: !!b.confirmada, confirmadaEm: sTxt(b.confirmadaEm, 30), hash: sTxt(b.hash, 40) };
    // confirmada só continua confirmada se ainda for coerente e o hash conferir (adulteração = volta para rascunho)
    if (base.confirmada && (!base.meta.responsavel || validarBaseHist(k, base, equipe).length || base.hash !== hashBase(base))) { base.confirmada = false; erros.push('base histórica de ' + k + ' não confere (coerência/hash): voltou para rascunho e precisa ser reconfirmada pelo DP'); }
    if (IMPORTANDO_BACKUP && base.confirmada) { base.confirmada = false; erros.push('base histórica de ' + k + ' veio de backup: reconfirme no app (DP)'); }
    out[k] = base;
  });
  return out;
}
function hashBase(b) { return hashTxt(jsonCanonico([b.meta, b.pessoas])); }

/** Confirmação pelo DP: só com a base coerente. O nome é registro, não assinatura. */
function confirmarBaseHist(k, responsavel) {
  var b = basesHist()[k]; if (!b) return 'base não encontrada';
  responsavel = sTxt(String(responsavel || '').trim(), 80); if (!responsavel) return 'informe o responsável do DP';
  var e = validarBaseHist(k, b); if (e.length) return 'base incompleta ou incoerente: ' + e.slice(0, 6).join('; ') + (e.length > 6 ? ' (+' + (e.length - 6) + ')' : '');
  // Y01: o hash é tirado da forma CANÔNICA (a mesma que a releitura produz: tipos e campos normalizados pelo validador);
  // assim a confirmação sobrevive a reabrir em outra sessão/máquina. Gravação transacional: nada de "confirmada" só na memória.
  var e2 = transacao(function () {
    var tmp = {}; tmp[k] = Object.assign({}, copiaJSON(b), { confirmada: false });
    var can = sanitizarBasesHist(tmp, [], ST.equipe)[k]; if (!can) return 'base inválida';
    can.meta.responsavel = responsavel; can.confirmada = true; can.confirmadaEm = new Date().toISOString(); can.hash = hashBase(can);
    ST.basesHist[k] = can; return '';
  }, 'a confirmação da base');
  return e2 ? (/NÃO foi registrada/.test(e2) ? 'não foi possível guardar: a base NÃO foi confirmada (' + e2 + ')' : e2) : '';
}

/* ---------------- tela (aba Equipe) ---------------- */
function desenharBaseHist() {
  var e = el('#painelBaseHist'); if (!e) return;
  var c = compSelecionada(), ant = new Date(c.ano, c.mes - 2, 1), kA = chaveComp(ant.getFullYear(), ant.getMonth() + 1);
  var ref = historicoReferencia(ant.getFullYear(), ant.getMonth() + 1);
  var quem = (ST.equipe || []).filter(function (f) { return f.nome && precisaBase(f, c.ano, c.mes); });
  var h = '<h3 style="font-size:15px;margin:0 0 4px">Primeira competência — base histórica real de ' + MESES[ant.getMonth()] + '/' + ant.getFullYear() + '</h3>';
  if (ref.origem === 'revisada') { e.innerHTML = h + '<p class="mini-txt">O mês anterior já tem revisão confirmada neste app: a continuidade usa essa revisão. Não é preciso informar base.</p>'; return; }
  var b = basesHist()[kA];
  h += '<p class="mini-txt">Para a empresa que já funcionava antes de usar o app: informe, a partir de um documento real (ponto, folha de ponto, escala de outro sistema), o que aconteceu nos 7 últimos dias de ' + MESES[ant.getMonth()] + ' para cada pessoa que já trabalhava no dia 1 de ' + MESES[c.mes - 1] + '. <b>Não invente nem reconstrua escala</b>: o que não tiver documento fica em branco e a pessoa continua pendente (P01). Admitidos no dia 1 não precisam de base.</p>';
  if (!quem.length) { e.innerHTML = h + '<p class="vazio">Ninguém precisa de base para ' + MESES[c.mes - 1] + '/' + c.ano + '.</p>'; return; }
  if (BH_ABERTA !== kA) {
    h += b ? '<p><span class="pill ' + (b.confirmada ? 'pill-ok' : 'pill-pend') + '">' + (b.confirmada ? 'base confirmada por ' + esc(b.meta.responsavel) + ' em ' + brIso(String(b.confirmadaEm).slice(0, 10)) : 'base em rascunho (não vale até o DP confirmar)') + '</span> '
             + Object.keys(b.pessoas).length + ' de ' + quem.length + ' pessoa(s) · fonte: ' + esc(b.meta.fonte || '—') + ' <button class="bt linha2" data-bh="abrir" data-k="' + kA + '">' + (b.confirmada ? 'ver / corrigir' : 'continuar preenchendo') + '</button></p>'
           : '<button class="bt linha2" data-bh="abrir" data-k="' + kA + '">Informar base histórica real de ' + MESES[ant.getMonth()] + '/' + ant.getFullYear() + '</button>';
    e.innerHTML = h; return;
  }
  b = b || { meta: { tipo: '', fonte: '', responsavel: '', dataConferencia: '', obs: '' }, pessoas: {}, confirmada: false };
  var dias = ultimos7(ant.getFullYear(), ant.getMonth() + 1);
  h += '<div class="linha">'
    + '<label class="campo">Tipo de base <select id="bhTipo"><option value="">—</option>' + Object.keys(TIPOS_BASE).map(function (t) { return '<option value="' + t + '"' + (b.meta.tipo === t ? ' selected' : '') + '>' + TIPOS_BASE[t] + '</option>'; }).join('') + '</select></label>'
    + '<label class="campo" style="flex:1;min-width:200px">Fonte (documento, arquivo, período) <input id="bhFonte" maxlength="200" value="' + esc(b.meta.fonte) + '"></label>'
    + '<label class="campo">Data da conferência <input type="date" id="bhData" value="' + esc(b.meta.dataConferencia) + '"></label></div>'
    + '<div class="rolagem" style="max-height:480px"><table class="mini-txt"><thead><tr><th>Pessoa</th><th>Escala em ' + MESES[ant.getMonth()].slice(0, 3) + '</th>'
    + dias.map(function (d) { return '<th>' + ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][new Date(ant.getFullYear(), ant.getMonth(), d).getDay()] + ' ' + ('0' + d).slice(-2) + '</th>'; }).join('')
    + '<th>Dias seguidos até o fim</th><th>Domingos seguidos</th><th>Feriados compensados em aberto</th></tr></thead><tbody>';
  quem.forEach(function (f) {
    var p = b.pessoas[f.id] || { tail: [{}, {}, {}, {}, {}, {}, {}], escala: '', seqDias: null, seqDomingos: null, fcAbertos: null };
    h += '<tr data-bhp="' + esc(f.id) + '"><td><b>' + esc(f.nome) + '</b><br>' + esc(f.matricula || '') + '</td>'
      + '<td><select class="bhEsc"><option value="">—</option>' + ['5x2', '5x2r', '6x1', '12x36'].map(function (x) { return '<option value="' + x + '"' + (p.escala === x ? ' selected' : '') + '>' + (ROTULO_ESCALA[x] || x) + '</option>'; }).join('') + '</select></td>'
      + p.tail.map(function (t, i) { return '<td><select class="bhC" data-i="' + i + '"><option value="">—</option>' + Object.keys(COD_BASE).map(function (q) { return '<option value="' + q + '"' + (t.c === q ? ' selected' : '') + '>' + COD_BASE[q] + '</option>'; }).join('') + '</select>'
          + '<br><input class="bhI" data-i="' + i + '" type="time" value="' + esc(t.ini || '') + '" title="entrada"><br><input class="bhF" data-i="' + i + '" type="time" value="' + esc(t.fim || '') + '" title="saída"><br><input class="bhV" data-i="' + i + '" type="number" min="0" max="600" style="width:60px" value="' + (t.intervalo || '') + '" placeholder="interv." title="intervalo (min)"></td>'; }).join('')
      + '<td><input class="bhSD" type="number" min="0" max="400" style="width:60px" value="' + (p.seqDias == null ? '' : p.seqDias) + '"></td>'
      + '<td><input class="bhSM" type="number" min="0" max="60" style="width:60px" value="' + (p.seqDomingos == null ? '' : p.seqDomingos) + '"></td>'
      + '<td><input class="bhFC" type="number" min="0" max="31" style="width:60px" value="' + (p.fcAbertos == null ? '' : p.fcAbertos) + '"></td></tr>';
  });
  h += '</tbody></table></div>'
    + '<div class="linha"><button class="bt linha2" data-bh="salvar" data-k="' + kA + '">Guardar rascunho da base</button><button class="bt ambar" data-bh="confirmar" data-k="' + kA + '">Conferir e confirmar (DP)…</button><button class="bt linha2" data-bh="fechar">Fechar</button></div>'
    + '<div id="bhErros" class="mini-txt motivos-bloq"></div>'
    + '<p class="mini-txt">Entrada e saída só para os dias trabalhados (saída menor que a entrada = virou a noite). O app confere: os dias seguidos têm de bater com o fim dos 7 dias; o último domingo trabalhado exige ao menos 1 domingo seguido; nada é completado automaticamente. A base confirmada vale como referência só para a virada para ' + MESES[c.mes - 1] + '. Ao importar um backup, a base volta para rascunho e precisa ser reconfirmada.</p>';
  e.innerHTML = h;
}
function lerBaseHistForm(k) {
  var b = { meta: { tipo: el('#bhTipo').value, fonte: sTxt(el('#bhFonte').value, 200), responsavel: '', dataConferencia: sData(el('#bhData').value) || '', obs: '' }, pessoas: {}, confirmada: false };
  els('#painelBaseHist tr[data-bhp]').forEach(function (tr) {
    var id = tr.getAttribute('data-bhp'), f = (ST.equipe || []).filter(function (x) { return x.id === id; })[0] || {};
    var tail = []; for (var i = 0; i < 7; i++) {
      var cc = tr.querySelector('.bhC[data-i="' + i + '"]').value;
      tail.push({ c: cc, ini: cc === 'T' ? tr.querySelector('.bhI[data-i="' + i + '"]').value : '', fim: cc === 'T' ? tr.querySelector('.bhF[data-i="' + i + '"]').value : '', intervalo: cc === 'T' ? sNum(tr.querySelector('.bhV[data-i="' + i + '"]').value, 0, 600, 0) : 0 });
    }
    var num = function (q, mx) { var v = tr.querySelector(q).value; return v === '' ? null : sNum(v, 0, mx, null); };
    var vazio = tail.every(function (t) { return !t.c; }) && num('.bhSD', 400) == null;
    if (!vazio) b.pessoas[id] = { matricula: f.matricula || '', nome: f.nome || '', escala: tr.querySelector('.bhEsc').value, tail: tail, seqDias: num('.bhSD', 400), seqDomingos: num('.bhSM', 60), fcAbertos: num('.bhFC', 31) };
  });
  return b;
}
function acaoBaseHist(acao, k) {
  if (acao === 'abrir') { BH_ABERTA = k; desenharBaseHist(); return; }
  if (acao === 'fechar') { BH_ABERTA = ''; desenharBaseHist(); return; }
  var b = lerBaseHistForm(k), bases = basesHist(), antes = bases[k];
  if (acao === 'salvar') {
    bases[k] = b;
    if (salvar() === false) { if (antes === undefined) delete bases[k]; else bases[k] = antes; aviso('Não foi possível guardar a base.', 'err'); return; }
    aviso('Rascunho da base guardado (ainda não vale: falta a confirmação do DP).', 'ok'); desenharBaseHist(); return;
  }
  if (acao === 'confirmar') {
    var er = validarBaseHist(k, b);
    if (er.length) { el('#bhErros').innerHTML = '<b>Não dá para confirmar (' + er.length + '):</b><ul>' + er.slice(0, 30).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>'; return; }
    var rp = prompt('Confirmar a base histórica real de ' + k.slice(5) + '/' + k.slice(0, 4) + ' (' + Object.keys(b.pessoas).length + ' pessoa(s)), conferida no documento "' + b.meta.fonte + '".\nO nome fica registrado (não é assinatura).\n\nResponsável do DP:');
    if (rp == null) return;
    bases[k] = b;
    var e2 = confirmarBaseHist(k, rp);
    if (e2) { if (antes === undefined) delete bases[k]; else bases[k] = antes; aviso('Base não confirmada: ' + e2 + '.', 'err'); return; }
    BH_ABERTA = ''; aviso('Base histórica confirmada. Gere a competência de novo para usar a base.', 'ok'); desenharBaseHist(); desenharBarraComp();
  }
}
