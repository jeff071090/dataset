/* ========================================================================
   RESUMO (tela inicial)
   ======================================================================== */
function desenharResumo() {
  if (!el('#painelResumo')) return;
  var a = ST.atual, eq = ST.equipe, hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  var porEscala = {};
  eq.forEach(function (f) {
    var e = f.escala || escalaSugeridaDoSetor(f.setor) || definirEscalaPorCargo(f.cargo, hoje.getFullYear(), hoje.getMonth() + 1);
    porEscala[e] = (porEscala[e] || 0) + 1;
  });
  var meio = eq.filter(function (f) { return horasDoDiaFunc(f) && horasDoDiaFunc(f) <= 6; }).length;
  var art8 = eq.filter(isentoArt8).length;
  var setores = {}; eq.forEach(function (f) { var k = chaveSetor(f.setor); if (k) setores[k] = true; });
  var nSet = Object.keys(setores).length, nSetCfg = Object.keys(setores).filter(function (k) { return ST.setores[k]; }).length;
  var meses = Object.keys(ST.meses).sort();

  var h = '<div class="res-topo"><h2>Resumo da empresa</h2>'
    + '<button class="bt linha2" data-zerar="1">Começar do zero</button>'
    + '<button class="bt ambar" data-ir="equipe">Gerar ou revisar escala</button></div>'
    + (eq.length ? '' : '<div class="dica-clique" style="margin-bottom:16px"><span class="seta"></span><span><b>Tudo em branco.</b> Comece pela aba <b>Equipe</b>: cadastre os funcionários um a um ou use <b>Importar planilha</b> (a planilha modelo está no mesmo lugar). Depois escolha o mês e clique em <b>Gerar escala</b>.</span></div>')
    + '<div class="res-grid">';

  h += '<div class="res-card"><h3>Funcionários</h3><div class="res-num">' + eq.length + '<small>cadastrados</small></div><ul class="res-lista">'
    + Object.keys(porEscala).sort().map(function (e) { return '<li><span>' + esc(ROTULO_ESCALA[e] || e) + '</span><b>' + porEscala[e] + '</b></li>'; }).join('')
    + (meio ? '<li><span>Meio período</span><b>' + meio + '</b></li>' : '')
    + (art8 ? '<li><span>Exceção do art. 8º (sem controle de jornada)</span><b>' + art8 + '</b></li>' : '')
    + '<li><span>Setores (com atividade definida)</span><b>' + nSet + ' (' + nSetCfg + ')</b></li></ul>'
    + '<button class="bt linha2 acao" data-ir="equipe">Ver equipe</button></div>';

  h += '<div class="res-card"><h3>Escalas geradas</h3><div class="res-num">' + meses.length + '<small>' + (meses.length === 1 ? 'mês guardado' : 'meses guardados') + '</small></div><ul class="res-lista">'
    + (meses.length ? meses.slice(-4).reverse().map(function (k) { var p = k.split('-'); return '<li><span>' + MESES[+p[1] - 1] + '/' + p[0] + '</span><b>' + ST.meses[k].length + ' pessoa(s)</b></li>'; }).join('')
                    : '<li><span>Nenhuma escala gerada ainda.</span></li>')
    + '</ul>' + (a ? '<button class="bt linha2 acao" data-ir="escala">Abrir ' + MESES[a.mes - 1] + '/' + a.ano + '</button>' : '') + '</div>';

  if (a) {
    var vi = 0, al = 0, pessoas = 0, tipos = {}, stR = statusEfetivo(a);
    a.linhas.forEach(function (l) {
      if (l.problemas.length) pessoas++;
      l.problemas.forEach(function (p) {
        if (p.grau === 'vi') vi++; else al++;
        var t = (p.lei || '').split(' — ')[0].split(';')[0];
        tipos[t] = (tipos[t] || 0) + 1;
      });
    });
    var topo = Object.keys(tipos).sort(function (x, y) { return tipos[y] - tipos[x]; }).slice(0, 4);
    h += '<div class="res-card"><h3>Alertas — ' + MESES[a.mes - 1] + '/' + a.ano + '</h3><div class="res-num">' + (vi + al)
      + '<small>' + vi + ' violação(ões) · ' + al + ' pendência(s), conflito(s) e alerta(s)</small></div>'
      + '<div><span class="pill ' + ({ apto: 'ok', pendente: 'pend', conflito: 'op' }[stR] || 'vi') + '">' + esc(STATUS_ROTULO[stR] || '') + '</span> '
      + '<span style="font-size:12px;color:var(--tinta-fraca)">' + pessoas + ' de ' + a.linhas.length + ' funcionário(s)</span></div>'
      + (topo.length ? '<ul class="res-lista">' + topo.map(function (t) { return '<li><span>' + esc(t) + '</span><b>' + tipos[t] + '</b></li>'; }).join('') + '</ul>' : '')
      + '<button class="bt linha2 acao" data-ir="auditoria">Ver auditoria</button></div>';
  } else {
    h += '<div class="res-card"><h3>Alertas</h3><div class="res-num">—</div><p style="margin:0;font-size:12.5px;color:var(--tinta-fraca)">Gere a escala de um mês para ver as violações e os pontos de atenção.</p>'
      + '<button class="bt linha2 acao" data-ir="equipe">Gerar escala</button></div>';
  }

  var cob = a ? (a.cobertura || []) : [], falta = cob.filter(function (c) { return c.falta.length; });
  var almVazio = a ? (a.almoco || []).filter(function (x) { return x.vazios.length; }) : [];
  h += '<div class="res-card"><h3>Cobertura dos setores</h3>';
  if (!a) h += '<p style="margin:0;font-size:12.5px;color:var(--tinta-fraca)">Aparece depois de gerar a escala.</p>';
  else if (!cob.length) h += '<p style="margin:0;font-size:12.5px;color:var(--tinta-fraca)">Defina o mínimo de pessoas por dia em Equipe → Setores e atividades para o app dizer se precisa contratar.</p>';
  else {
    h += '<div class="res-num">' + falta.length + '<small>de ' + cob.length + ' setor(es) com falta de gente</small></div><ul class="res-lista">'
      + cob.map(function (c) {
          return '<li><span>' + esc(c.setor) + '</span>' + (c.falta.length
            ? '<b style="color:var(--erro-tx)">falta em ' + c.falta.length + ' dia(s)' + (c.fechaCom ? ' · fecha com ' + c.fechaCom : '') + '</b>'
            : '<b style="color:var(--ok-tx)">ok</b>') + '</li>';
        }).join('') + '</ul>';
  }
  if (almVazio.length) h += '<div style="font-size:12px;color:var(--alerta-tx)">Almoço: ' + almVazio.map(function (x) { return esc(x.setor); }).join(', ') + ' fica(m) vazio(s) em algum dia.</div>';
  h += (a ? '<button class="bt linha2 acao" data-ir="escala">Ver cobertura</button>' : '') + '</div>';

  var passos = passosDoPlano(), prox = passos.filter(function (p) { return !(p.auto ? hoje >= p.data : ST.plano[p.id]) && p.data >= hoje; }).slice(0, 4);
  var atrasados = passos.filter(function (p) { return !p.auto && !ST.plano[p.id] && p.data < hoje; });
  h += '<div class="res-card"><h3>Próximas datas</h3><ul class="res-lista">'
    + (prox.length ? prox.map(function (p) { var dd = Math.round((p.data - hoje) / 864e5);
        return '<li><span><b>' + fmtBR(p.data) + '</b> · ' + esc(p.t) + '</span><span class="pill ' + (dd <= 7 ? 'al' : 'ok') + '">' + (dd === 0 ? 'hoje' : 'em ' + dd + ' dia(s)') + '</span></li>'; }).join('')
                   : '<li><span>Nenhuma data pendente.</span></li>')
    + '</ul>' + (atrasados.length ? '<div><span class="pill vi">' + atrasados.length + ' passo(s) atrasado(s)</span></div>' : '')
    + '<button class="bt linha2 acao" data-ir="plano">' + (momentoEC() === 'preparo' ? 'Ver plano EC 141' : 'Ver próximos passos') + '</button></div>';

  var dP = datasPEC(CONFIG), feitos = passos.filter(function (p) { return p.auto ? hoje >= p.data : ST.plano[p.id]; }).length;
  var pct = passos.length ? Math.round(100 * feitos / passos.length) : 0;
  var mom = momentoEC();
  // Antes da vigência: o mês em que a EC começa. Depois: o mês de hoje.
  var refMes = mom === 'preparo' && dP ? dP.fase1 : hoje;
  var chave1 = refMes.getFullYear() + '-' + ('0' + (refMes.getMonth() + 1)).slice(-2);
  var em6x1 = eq.filter(function (f) { return f.escala === '6x1'; }).length;
  var temVi = a && a.linhas.some(function (l) { return l.problemas.some(function (p) { return p.grau === 'vi'; }); });
  var itens = [
    [ST.meses[chave1] ? 'ok' : 'no', 'Escala de ' + MESES[refMes.getMonth()] + '/' + refMes.getFullYear() + (mom === 'preparo' ? ' (mês em que a EC 141 começa)' : ' (mês atual)') + (ST.meses[chave1] ? ' gerada' : ' ainda não gerada')],
    [em6x1 ? (CONFIG.converter6x1 ? 'al' : 'no') : 'ok', em6x1 ? em6x1 + ' pessoa(s) com 6x1 escolhida à mão' + (CONFIG.converter6x1 ? ' (o app converte na vigência)' : ' — sem conversão') : 'Ninguém fixado na 6x1'],
    [nSet && nSetCfg < nSet ? 'al' : 'ok', nSet ? nSetCfg + ' de ' + nSet + ' setor(es) com atividade e dias definidos' : 'Sem setores cadastrados'],
    [a ? (temVi ? 'no' : 'ok') : 'al', a ? 'Última escala gerada ' + (temVi ? 'tem violações' : 'sem violações') : 'Nenhuma escala gerada nesta sessão'],
    [falta.length ? 'no' : (cob.length ? 'ok' : 'al'), falta.length ? falta.length + ' setor(es) precisam de contratação' : (cob.length ? 'Cobertura dos setores fechada' : 'Mínimo por setor não definido')],
    (function () { var n = eq.filter(function (f) { return conferirHorarioCadastro(f); }).length;
      return [n ? 'al' : 'ok', n ? n + ' pessoa(s) com horário de entrada/saída diferente da jornada da escala (veja a aba Equipe)' : 'Horários de entrada e saída batem com a jornada']; })()
  ];
  if (!eq.length) itens = [];   // sem equipe, a lista de checagens não diz nada
  var ruins = itens.filter(function (x) { return x[0] === 'no'; }).length, medios = itens.filter(function (x) { return x[0] === 'al'; }).length;
  var sit = ruins ? ['vi', 'Pendências'] : medios ? ['al', 'Atenção'] : ['ok', 'Em dia'];
  h += '<div class="res-card"><h3>' + (mom === 'preparo' ? 'Situação da adequação à EC 141' : 'Situação da empresa na EC 141') + '</h3>'
    + (mom !== 'preparo' && dP ? '<div><span class="pill ok">' + (mom === 'etapa1' ? '1ª etapa em vigor desde ' + fmtBR(dP.fase1) : 'EC 141 totalmente em vigor') + '</span></div>' : '')
    + (!eq.length ? '<p style="margin:0;font-size:12.5px;color:var(--tinta-fraca)">Cadastre a equipe e gere a escala do mês para acompanhar aqui a situação da empresa.</p>' : '<div style="display:flex;align-items:center;gap:10px"><span class="pill ' + sit[0] + '" style="font-size:13px">' + sit[1] + '</span>'
    + '<span style="font-size:12px;color:var(--tinta-fraca)">' + (mom === 'preparo' ? 'plano' : 'próxima etapa') + ': ' + feitos + ' de ' + passos.length + ' passos (' + pct + '%)</span></div>')
    + '<div class="barra" role="img" aria-label="' + pct + '% do plano concluído"><span style="width:' + pct + '%"></span></div>'
    + itens.map(function (x) { return '<div class="chk ' + x[0] + '"><i>' + (x[0] === 'ok' ? '✓' : x[0] === 'al' ? '!' : '✗') + '</i><span>' + esc(x[1]) + '</span></div>'; }).join('')
    + (dP ? '<div style="font-size:12px;color:var(--tinta-fraca)">' + (mom === 'preparo' ? '2 DSR e 42h a partir de <b>' + fmtBR(dP.fase1) + '</b> · 40h a partir de <b>' + fmtBR(dP.fase2) + '</b>'
         : mom === 'etapa1' ? 'Hoje: até 42h e 2 DSR por semana · próxima etapa: <b>40h em ' + fmtBR(dP.fase2) + '</b>' : 'Até 40h e 2 DSR por semana') + '</div>' : '')
    + '</div>';
  h += '</div>';
  el('#painelResumo').innerHTML = h;
}

function desenharEquipe() {
  var tb = el('#tbEquipe tbody');
  desenharResumo();
  if (!ST.equipe.length) {
    tb.innerHTML = '<tr><td colspan="11" class="vazio">Nenhum funcionário cadastrado.</td></tr>';
    desenharSetores();
    return;
  }
  var setores = [];
  ST.equipe.forEach(function (f) { var x = String(f.setor || '').trim(); if (x && setores.indexOf(x) === -1) setores.push(x); });
  desenharSetores();
  el('#listaSetores').innerHTML = setores.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('');
  tb.innerHTML = ST.equipe.map(function (f, i) {
    var auto = escalaSugeridaDoSetor(f.setor) || definirEscalaPorCargo(f.cargo, parseInt(el('#ano').value, 10), parseInt(el('#mes').value, 10));
    var escalaAtual = f.escala || auto;
    var ehSeisPorUm = (escalaAtual === '6x1');
    return '<tr>'
      + '<td>' + f.matricula + '</td>'
      + '<td><input type="text" data-i="' + i + '" data-c="nome" value="' + esc(f.nome) + '" placeholder="Nome completo"></td>'
      + '<td><input type="text" data-i="' + i + '" data-c="cargo" value="' + esc(f.cargo) + '" placeholder="Cargo"></td>'
      + '<td><input type="text" data-i="' + i + '" data-c="setor" value="' + esc(f.setor || '') + '" placeholder="Ex.: Caixa" list="listaSetores"></td>'
      + '<td><select data-i="' + i + '" data-c="sexo"' + (f.sexo ? '' : ' style="border-color:var(--pend-tx);background:var(--pend-bg)" title="Sexo não informado: a escala dessa pessoa sai pendente"') + '>'
        + ['', 'M', 'F'].map(function (s) {
            return '<option value="' + s + '"' + ((f.sexo || '') === s ? ' selected' : '') + '>' + (s ? SEXOS[s] : '— informar —') + '</option>';
          }).join('')
      + '</select></td>'
      + '<td><select data-i="' + i + '" data-c="turno">'
        + ['M', 'T', 'N', 'D'].map(function (t) {
            return '<option value="' + t + '"' + ((f.turno || 'M') === t ? ' selected' : '') + '>' + t + ' — ' + TURNOS[t] + '</option>';
          }).join('')
      + '</select></td>'
      + '<td>' + (function () {
          var tb2 = CONFIG.turnos[f.turno || 'M'];
          return '<div class="hora-func">'
            + '<select data-i="' + i + '" data-c="carga" title="Jornada" aria-label="Jornada" style="width:auto;padding:4px 5px;font-size:12px">'
            + [['', 'Integral'], ['4', 'Meio período 4h'], ['5', 'Meio período 5h'], ['6', 'Meio período 6h']].map(function (o) {
                return '<option value="' + o[0] + '"' + (String(f.carga || '') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
              }).join('') + '</select>'
            + '<input type="time" data-i="' + i + '" data-c="hIni" value="' + esc(f.hIni || '') + '" title="Entrada (vazio = ' + tb2.ini + ')" aria-label="Entrada">'
            + '<input type="time" data-i="' + i + '" data-c="hFim" value="' + esc(f.hFim || '') + '" title="Saída (vazio = ' + tb2.fim + ')" aria-label="Saída">'
            + '<input type="time" data-i="' + i + '" data-c="hAlmoco" value="' + esc(f.hAlmoco || '') + '" title="Início do almoço (vazio = o app define)" aria-label="Início do almoço">'
            + '<input type="number" class="int" min="0" max="240" step="5" data-i="' + i + '" data-c="intervalo" value="' + esc(f.intervalo != null ? f.intervalo : '') + '" placeholder="' + tb2.intervalo + '" title="Intervalo em minutos (vazio = ' + tb2.intervalo + ')" aria-label="Intervalo em minutos">'
            + '</div><div style="font-size:10.5px;color:var(--tinta-fraca);margin-top:2px">'
            + (function () {
                var cf = conferirHorarioCadastro(f);
                if (cf) return '<b style="color:var(--alerta-tx)">⚠ ' + esc(cf.txt) + (cf.curto && !cargaDe(f) ? ' (ou escolha Meio período)' : '') + '</b>';
                return cargaDe(f) ? 'meio período: ' + horarioBase(f).ini + '–' + horarioBase(f).fim + ' · ' + fmtHoras(cargaDe(f)) + '/dia ✓'
                  : (f.hIni || f.hFim ? 'horário próprio · bate com a escala ✓' : 'em branco = turno ' + tb2.ini + '–' + tb2.fim);
              })() + '</div>';
        })() + '</td>'
      + '<td><select data-i="' + i + '" data-c="escala">'
        + ['', '5x2', '5x2r', '6x1', '12x36'].map(function (e2) {
            var rot = e2 === '' ? 'auto (' + ROTULO_ESCALA[auto] + ')' : ROTULO_ESCALA[e2];
            return '<option value="' + e2 + '"' + ((f.escala || '') === e2 ? ' selected' : '') + '>' + rot + '</option>';
          }).join('')
      + '</select></td>'
      + '<td>' + (ehSeisPorUm
          ? '<select data-i="' + i + '" data-c="tipoFolga">'
            + [['fixa', 'dia fixo'], ['variavel', 'variável']].map(function (o) {
                return '<option value="' + o[0] + '"' + ((f.tipoFolga || 'fixa') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
              }).join('')
            + '</select>'
          : '<span style="color:var(--tinta-fraca)">—</span>') + '</td>'
      + '<td><div class="hora-func">'
        + '<input type="date" data-i="' + i + '" data-c="admissao" value="' + esc(f.admissao || '') + '" title="Admissão (em branco = já trabalhava)" aria-label="Admissão" style="width:138px">'
        + '<input type="date" data-i="' + i + '" data-c="desligamento" value="' + esc(f.desligamento || '') + '" title="Desligamento (em branco = segue na empresa)" aria-label="Desligamento" style="width:138px">'
        + '<label style="display:flex;gap:4px;align-items:center;font-size:11.5px;white-space:nowrap"><input type="checkbox" data-i="' + i + '" data-c="superior"' + (f.superior === true || /^(s|sim|true|1)/.test(normTxt(f.superior)) ? ' checked' : '') + '> nível superior</label>'
        + '<input type="text" inputmode="decimal" data-i="' + i + '" data-c="remuneracao" value="' + esc(f.remuneracao || '') + '" placeholder="Remuneração R$" title="Remuneração mensal (para o art. 8º)" aria-label="Remuneração mensal" style="width:120px">'
        + '</div><div style="font-size:10.5px;color:var(--tinta-fraca);margin-top:2px">'
        + (isentoArt8(f) ? '<b style="color:var(--azul-700)">exceção do art. 8º — sem controle de jornada</b>' : (f.admissao || f.desligamento ? 'contrato com datas' : 'em branco = mês inteiro'))
        + '</div></td>'
      + '<td><button class="mini" data-rm="' + i + '">remover</button></td>'
      + '</tr>';
  }).join('');
}

function desenharRegime() {
  var ano = parseInt(el('#ano').value, 10), mes = parseInt(el('#mes').value, 10);
  if (!ano || !mes || ano < 2000 || ano > 2100) { el('#infoRegime').textContent = ''; return; }
  var d = datasPEC(CONFIG);
  el('#infoRegime').innerHTML = '<b>Regime da competência:</b> ' + esc(resumoRegime(ano, mes))
    + (d ? '<br><span style="color:var(--tinta-fraca)">EC 141/2026 publicada em ' + fmtBR(d.promulgacao)
      + ' · 2 dias de repouso remunerado e 42h a partir de ' + fmtBR(d.fase1)
      + ' · 40h a partir de ' + fmtBR(d.fase2) + '. Ajuste na aba Parâmetros.</span>' : '');
}

function desenharFeriados() {
  var ano = parseInt(el('#ano').value, 10);
  var mes = parseInt(el('#mes').value, 10);
  if (!ano || !mes) return;
  var sug = sugestoesDoMes(ano, mes);
  var pre = ano + '-' + (mes < 10 ? '0' + mes : mes);
  var extras = ST.feriadosExtras.filter(function (f) { return f.data.indexOf(pre) === 0; });

  var h = '';
  if (!sug.length && !extras.length) {
    h += '<p class="vazio">Nenhum feriado nacional em ' + MESES[mes - 1] + '/' + ano
       + '. Se a sua cidade tiver feriado municipal neste mês, acrescente abaixo.</p>';
  } else {
    h += '<table><thead><tr><th style="width:52px">Vale?</th><th style="width:120px">Data</th><th style="width:74px">Dia</th><th>Descrição</th><th style="width:230px">Base</th><th style="width:60px"></th></tr></thead><tbody>';
    sug.forEach(function (f) {
      var marcado = f.certo ? ST.ferDesmarcados.indexOf(f.data) === -1
                            : ST.ferDesmarcados.indexOf('+' + f.data) !== -1;
      var p = f.data.split('-');
      var w = diaSemana(+p[0], +p[1], +p[2]);
      h += '<tr><td style="text-align:center"><input type="checkbox" data-fer="' + f.data + '" data-certo="' + (f.certo ? 1 : 0) + '"' + (marcado ? ' checked' : '') + '></td>'
        + '<td>' + p[2] + '/' + p[1] + '/' + p[0] + '</td>'
        + '<td>' + DS_CURTO[w] + '</td>'
        + '<td>' + esc(f.desc) + '</td>'
        + '<td style="font-size:11.5px;color:var(--tinta-fraca)">' + esc(f.lei) + '</td><td></td></tr>';
    });
    extras.forEach(function (f) {
      var p2 = f.data.split('-');
      var w2 = diaSemana(+p2[0], +p2[1], +p2[2]);
      h += '<tr><td style="text-align:center"><input type="checkbox" checked disabled></td>'
        + '<td>' + p2[2] + '/' + p2[1] + '/' + p2[0] + '</td>'
        + '<td>' + DS_CURTO[w2] + '</td>'
        + '<td>' + esc(f.desc) + '</td>'
        + '<td style="font-size:11.5px;color:var(--tinta-fraca)">acrescentado por você</td>'
        + '<td><button class="mini" data-rmfer="' + f.data + '">remover</button></td></tr>';
    });
    h += '</tbody></table>';
  }
  el('#listaFeriados').innerHTML = h;

  var ativos = feriadosAtivos(ano, mes);
  el('#infoMes').textContent = MESES[mes - 1] + '/' + ano + ' — ' + diasNoMes(ano, mes)
    + ' dias, ' + ativos.length + ' feriado(s) considerado(s).';
}

var DEF_PARAMS = [
  { k: 'dataPromulgacaoPEC', legal: true, rot: 'EC 141/2026 (fim da 6x1): data de publicação no DOU', tipo: 'data',
    ajuda: 'A Emenda Constitucional 141 foi promulgada e publicada em edição extra do Diário Oficial da União em 16/10/2026. Todas as datas de vigência saem desta — só mude se houver retificação.' },
  { k: 'mesesAteFase1', legal: true, rot: 'Meses entre a publicação e a 1ª etapa (2 dias de repouso remunerado, 42h)', tipo: 'num', min: 0, max: 24,
    ajuda: 'A emenda diz: 2 meses após a publicação. Com publicação em 16/10/2026, vale a partir de 16/12/2026 — jornada de até 42h semanais e 2 dias de repouso semanal remunerado, sem redução de salário.' },
  { k: 'mesesAteFase2', legal: true, rot: 'Meses entre a 1ª e a 2ª etapa (40h semanais)', tipo: 'num', min: 0, max: 60,
    ajuda: 'A emenda diz: 1 ano depois da 1ª etapa. Com os padrões, a jornada cai para 40h semanais em 16/12/2027.' },
  { k: 'regimeCompensatorioCCT', rot: 'Convenção ou acordo coletivo com regime compensatório (art. 7º, § 2º)', tipo: 'sel',
    ops: [['false', 'Não — exigir 2 dias de repouso remunerado em toda semana'], ['true', 'Sim — exigir ao menos 1 por semana e média de 2 por semana no mês']],
    ajuda: 'O novo § 2º do art. 7º permite, excepcionalmente e só por convenção ou acordo coletivo, um regime compensatório: na média do mês, 2 dias de repouso por semana, com pelo menos 1 em cada semana. Marque "Sim" apenas se a CCT/ACT da categoria prever isso.' },
  { k: 'jornadaEtapa1', rot: 'Jornada diária na 1ª etapa (42h semanais)', tipo: 'sel',
    ops: [['8', '8h por dia — 40h na semana (padrão)'], ['8.4', '8h24 por dia — usa as 42h inteiras (liminar do STF ou acordo coletivo)']],
    ajuda: 'Vale para 5x2 e 5x2 com rodízio entre 16/12/2026 e 15/12/2027. A liminar do ministro Flávio Dino (STF, 12/11/2026) permite distribuir as 42h em 5 dias, com até 8h24 por dia; o tema ainda será julgado no plenário. Com 8h por dia a escala já fica dentro do limite em qualquer cenário.' },
  { k: 'excedente12x36', rot: '12x36 acima da média semanal permitida', tipo: 'sel',
    ops: [['apontar', 'Manter os plantões e apontar as horas excedentes para compensar ou pagar (Decreto 13.173/2026)'], ['suprimir', 'Suprimir plantões até o teto de horas da 12x36']],
    ajuda: 'O Decreto 13.173/2026 manteve a 12x36 e prevê compensação ou pagamento de horas extras quando a média mensal passa do limite semanal da etapa (42h, depois 40h). O padrão mantém a alternância dia sim, dia não e mostra quantas horas excedem: limite semanal × dias do mês ÷ 7. Suprimir plantões fica como opção para quem prefere fechar no teto.' },
  { k: 'tetoRGPS', rot: 'Teto do RGPS (INSS) em R$ — exceção do art. 8º da EC 141', tipo: 'dec', min: 0, max: 100000,
    ajuda: 'O art. 8º da EC 141 tira das regras de duração e controle da jornada quem tem diploma de nível superior e remuneração de pelo menos 2,5 vezes o teto do RGPS (2026: R$ 8.475,55 → R$ 21.188,88), salvo liberalidade do empregador ou norma coletiva. Os 2 dias de repouso continuam valendo. Atualize o teto quando sair a portaria do ano.' },
  { k: 'converter6x1', rot: 'Funcionário em 6x1 na vigência da EC 141', tipo: 'sel',
    ops: [['true', 'Converter automaticamente para 5x2 com rodízio'], ['false', 'Manter 6x1 (só para simular o impacto — a auditoria aponta violação)']],
    ajuda: 'Na conversão, os dias de folga passam a ser dois por semana, em dias que variam por funcionário para a operação seguir coberta, e o rodízio de domingos (art. 386 da CLT e Lei 10.101/2000) continua valendo. A jornada diária fica em 8h, o que dá 40h por semana — dentro do limite das duas fases.' },
  { k: 'maxFolgaMesmoSetor', rot: 'Máximo de pessoas do mesmo setor de folga no mesmo dia', tipo: 'num', min: 1, max: 20,
    ajuda: 'Regra da empresa, não da CLT. Com 1, duas pessoas do mesmo setor nunca folgam juntas — é o caso de setor com dois colaboradores que precisa de alguém todo dia. O app já distribui as folgas por setor e, quando duas coincidem (feriado compensado, rodízio de domingo), desloca uma delas em até 3 dias sem quebrar as demais regras. Se não houver troca possível, aponta na auditoria. Vale para 5x2 rodízio, 6x1 e 12x36; a 5x2 fixa (seg–sex) fica de fora porque nela o setor fecha no fim de semana.' },
  { k: 'limiteDiasConsecutivos', legal: true, rot: 'Máximo de dias consecutivos de trabalho', tipo: 'num', min: 1, max: 7,
    ajuda: 'Art. 67 da CLT. Conceder o DSR só após o 7º dia consecutivo viola o art. 7º, XV, da CF e é devido em dobro (OJ 410 da SBDI-1 do TST). Aumentar daqui é assumir risco.' },
  { k: 'girarFolgaACadaSemanas', rot: 'Folga variável: girar o dia a cada N semanas', tipo: 'num', min: 1, max: 8,
    ajuda: 'Só vale para quem está com folga variável. A folga fica N semanas no mesmo dia e então anda um dia da semana para trás — a semana do giro tem 5 dias trabalhados em vez de 6, e é ela que desloca a fase. Com 3, o total de horas do mês fica praticamente igual ao da folga fixa. Com 1 a folga gira toda semana, mas aí são sempre 5 dias trabalhados e o mês perde cerca de uma jornada. Não existe girar para a frente: isso abriria 7 dias seguidos de trabalho, que viola o art. 67 da CLT.' },
  { k: 'politicaFeriado', rot: 'Feriado trabalhado', tipo: 'sel',
    ops: [['compensar', 'Procurar folga compensatória no mês; se não achar, pagar em dobro'], ['dobro', 'Sempre pagar em dobro, nunca compensar']],
    ajuda: 'Art. 9º da Lei 605/1949: feriado trabalhado sem folga compensatória é pago em dobro. Nunca os dois ao mesmo tempo — isso seria pagamento em duplicidade.' },
  { k: 'feriado12x36ConformeArt59A', rot: 'Feriado na escala 12x36', tipo: 'sel',
    ops: [[ 'true', 'Já coberto pelo salário mensal (art. 59-A, p. único, da CLT)'], ['false', 'Pago em dobro (Súmula 444 do TST)']],
    ajuda: 'CONTROVÉRSIA VIVA. O art. 59-A, parágrafo único, da CLT (Lei 13.467/2017) diz que a remuneração mensal da 12x36 já abrange o DSR e o descanso em feriados. A Súmula 444 do TST, anterior à reforma, assegura o dobro. Para contrato posterior a novembro de 2017 a leitura corrente é a do art. 59-A — mas confirme com o jurídico antes de rodar a folha.' },
  { k: 'janelaCompensacao', rot: 'Janela de busca da folga compensatória (dias)', tipo: 'num', min: 1, max: 60,
    ajuda: 'Quantos dias para frente o app procura um dia livre para virar folga compensatória. Não atravessa o mês.' }
];

function desenharParams() {
  var sim = !!CONFIG.modoSimulacao;
  var h = '<div class="status-faixa ' + (sim ? 'violacao' : 'apto') + '"><label style="display:flex;gap:8px;align-items:flex-start;cursor:pointer">'
     + '<input type="checkbox" data-sim="1"' + (sim ? ' checked' : '') + ' style="margin-top:3px"><span><b>Modo simulação</b> — libera as constantes legais (datas da EC 141, dias seguidos) para testar cenários. '
     + 'Toda escala gerada nele sai marcada como <b>SIMULAÇÃO</b> e nunca fica apta para revisão. Desligado, as constantes vêm do catálogo normativo (' + esc(NORMAS_VERSAO) + ').</span></label></div>';
  DEF_PARAMS.forEach(function (p) {
    var trava = p.legal && !sim ? ' disabled title="Constante legal — só muda no modo simulação"' : '';
    h += '<div style="padding:13px 0;border-bottom:1px solid var(--linha)' + (p.legal && !sim ? ';opacity:.75' : '') + '">';
    h += '<div class="linha" style="align-items:center">';
    h += '<label class="campo" style="flex:1;min-width:280px"><span style="font-size:13px;color:var(--tinta)">' + p.rot + '</span>';
    if (p.tipo === 'dec') {
      h += '<input type="number" step="0.01" data-p="' + p.k + '" value="' + esc(CONFIG[p.k]) + '" min="' + p.min + '" max="' + p.max + '" style="width:140px"' + trava + '>';
    } else if (p.tipo === 'num') {
      h += '<input type="number" data-p="' + p.k + '" value="' + esc(CONFIG[p.k]) + '" min="' + p.min + '" max="' + p.max + '" style="width:120px"' + trava + '>';
    } else if (p.tipo === 'data') {
      h += '<input type="date" data-p="' + p.k + '" value="' + esc(CONFIG[p.k]) + '" style="width:170px"' + trava + '>';
    } else {
      h += '<select data-p="' + p.k + '" style="max-width:560px"' + trava + '>' + p.ops.map(function (o) {
        var sel = String(CONFIG[p.k]) === o[0] ? ' selected' : '';
        return '<option value="' + esc(o[0]) + '"' + sel + '>' + esc(o[1]) + '</option>';
      }).join('') + '</select>';
    }
    h += '</label></div>';
    h += '<p style="margin:7px 0 0;font-size:12px;color:var(--tinta-fraca);max-width:900px">' + (p.legal ? '<b>Constante legal (' + (sim ? 'liberada: SIMULAÇÃO' : 'travada') + ').</b> ' : '') + esc(p.ajuda) + '</p>';
    h += '</div>';
  });

  h += '<div style="padding:13px 0;border-bottom:1px solid var(--linha)"><h3 style="margin:0 0 8px;font-size:13px;color:var(--azul-700)">Rodízio de domingos (regra legal, travada)</h3>'
     + '<p style="margin:0;font-size:12px;color:var(--tinta-fraca);max-width:900px">Vem do catálogo normativo, pela pessoa e pela atividade do setor: '
     + '<b>mulher</b> — nunca 2 domingos seguidos trabalhados (R04); <b>comércio</b> — no máximo 2 seguidos, ou seja, 1 domingo de repouso a cada 3 semanas, para todos os sexos (R05); '
     + '<b>demais atividades</b> — preferencialmente 1 a cada 4 semanas (R06). Sexo não informado fica <b>pendente</b> e o app aplica a regra mais protetiva enquanto isso. '
     + 'A janela é contínua: usa os domingos do mês anterior guardado da mesma pessoa.</p></div>';

  h += '<div style="padding:13px 0;border-bottom:1px solid var(--linha)"><h3 style="margin:0 0 8px;font-size:13px;color:var(--azul-700)">Horário de cada turno</h3>'
     + '<p style="margin:0 0 10px;font-size:12px;color:var(--tinta-fraca);max-width:900px">Aparece na escala e na ficha de cada funcionário. '
     + 'O app avisa quando o horário, tirando o intervalo, passa da jornada diária da escala (8h, 8h24 ou 7h20 na 6x1) — a diferença seria hora extra todo dia. '
     + 'Trabalho noturno: na cidade, das 22h às 5h; no campo (Lei 5.889/1973), das 21h às 5h na lavoura e das 20h às 4h na pecuária, com adicional de 25%.</p>'
     + '<div class="rolagem" style="max-height:none"><table><thead><tr><th>Turno</th><th>Entrada</th><th>Saída</th><th>Intervalo (min)</th><th>Horas de trabalho</th></tr></thead><tbody>';
  ['M', 'T', 'N', 'D'].forEach(function (t) {
    var tt = CONFIG.turnos[t];
    h += '<tr><td><b>' + t + '</b> — ' + TURNOS[t] + '</td>'
       + '<td><input type="time" data-turno="' + t + '" data-campo="ini" value="' + esc(tt.ini) + '"></td>'
       + '<td><input type="time" data-turno="' + t + '" data-campo="fim" value="' + esc(tt.fim) + '"></td>'
       + '<td><input type="number" min="0" max="240" step="5" style="width:90px" data-turno="' + t + '" data-campo="intervalo" value="' + tt.intervalo + '"></td>'
       + '<td class="tot">' + fmtHoras(horasLiquidasTurno(tt)) + '</td></tr>';
  });
  h += '</tbody></table></div></div>';

  h += '<div style="padding:13px 0"><h3 style="margin:0 0 8px;font-size:13px;color:var(--azul-700)">Teto contratual de horas por escala (CCT/ACT)</h3>';
  h += '<p style="margin:0 0 10px;font-size:12px;color:var(--tinta-fraca);max-width:900px">Referência contratual da empresa, <b>não é limite legal</b>: a lei confere o limite semanal (44h, 42h, 40h; 30h no tempo parcial), semana de segunda a domingo, inclusive a que cruza o mês. '
     + 'Os divisores 220/210/200 do Decreto 13.173/2026 são referência de salário-hora. Na 12x36 o valor só é usado se você escolher "suprimir plantões" acima; o padrão é apontar o excedente da média mensal para compensar ou pagar (Decreto 13.173, art. 3º).</p><div class="linha">';
  ['5x2', '5x2r', '6x1', '12x36'].forEach(function (e2) {
    h += '<label class="campo">' + ROTULO_ESCALA[e2] + '<input type="number" data-teto="' + e2 + '" value="' + CONFIG.tetoContratualPorEscala[e2] + '" min="1" max="400" style="width:110px"></label>';
  });
  h += '</div></div>';
  el('#formParams').innerHTML = h;
}

function desenharMeses() {
  var chaves = Object.keys(ST.meses).sort();
  if (!chaves.length) {
    el('#listaMeses').innerHTML = '<p class="vazio">Nenhum mês guardado ainda.</p>';
    return;
  }
  el('#listaMeses').innerHTML = chaves.map(function (k) {
    var p = k.split('-');
    return '<span class="chip"><b>' + MESES[+p[1] - 1] + '/' + p[0] + '</b>'
      + '<span class="op">' + ST.meses[k].length + ' pessoa(s)</span>'
      + '<button class="mini" data-rmmes="' + k + '">remover</button></span>';
  }).join('');
}

function desenharAjuda() {
  var passos = [
    ['Comece pelo Resumo', 'A aba <b>Resumo</b> abre primeiro e mostra a situação da empresa: funcionários por escala, meses de escala gerados, violações e pontos de atenção da última escala, setores com falta de gente, próximas datas do plano e a situação da adequação à EC 141. Cada cartão tem um botão que leva à aba certa.'],
    ['Entenda cada dia com um clique', 'Na aba Escala, <b>clique em qualquer dia da grade</b> (ou no calendário da ficha). Abre um painel ao lado com: o que aquele código significa (DSR, folga, folga compensatória, feriado…), por que caiu naquele dia, a semana da pessoa com a contagem de DSR, por que há 2 ou 3 dias de descanso seguidos e por que o colega do setor está diferente. A linha azul na grade marca o começo de cada semana (segunda-feira).'],
    ['Relatório para o cliente', 'O botão <b>Relatório para o cliente</b>, na aba Escala, monta um PDF com uma página de “como ler esta escala” (o que é DSR, folga, feriado e por que folgas ficam seguidas) e uma página por funcionário, com o calendário do mês, o motivo das folgas, os blocos de folgas seguidas e a conferência. Na janela de impressão, escolha “Salvar como PDF”.'],
    ['Horário x jornada da escala', 'Na aba Equipe, abaixo do horário de cada pessoa, o app confere na hora se entrada, saída e intervalo dão a jornada da escala (8h na 5x2, 7h20 na 6x1, ou a do meio período escolhido). Se não batem, aparece o aviso com a saída certa — por exemplo, “horário dá 5h45/dia; a escala 5x2 é de 8h — para 8h, saída às 15:15”. O mesmo aviso aparece na auditoria e no Resumo.'],
    ['Cadastre a equipe', 'Na aba <b>Equipe</b>, o jeito mais rápido é a planilha: clique em <b>Baixar planilha modelo</b>, preencha a aba <b>Equipe</b> (uma pessoa por linha: nome, cargo, turno, sexo, setor, entrada, saída, início do almoço, intervalo e escala) e, se quiser, a aba <b>Setores</b> (atividade, dias que funciona, mínimo por dia e almoço). Salve e clique em <b>Importar planilha</b> — aceita .xlsx e .csv. Também dá para copiar as linhas do Excel e colar em <b>Colar lista…</b>, adicionar uma a uma ou usar <b>Carregar exemplo</b> / <b>Exemplo de fazenda</b>.'],
    ['Confira cada coluna', '<b>Setor</b>: preencha quando pessoas do mesmo setor não puderem folgar no mesmo dia (ex.: dois caixas). <b>Sexo</b>: define o mínimo de domingos de folga. <b>Turno</b>: só o rótulo do dia trabalhado (M, T, N, D). <b>Escala</b>: “auto” sugere pelo cargo; troque se precisar. <b>Folga semanal</b>: só na 6x1 — dia fixo ou variável.'],
    ['Configure os setores', 'Logo abaixo da lista, em <b>Setores e atividades</b>, escolha a <b>atividade</b> de cada setor (leite, gado, café, lavoura, comércio, escritório, portaria…) e marque os <b>dias em que o setor funciona</b> — dia desmarcado vira folga fixa de todos. Informe o <b>mínimo de pessoas trabalhando por dia</b> para o app dizer se precisa contratar, e marque <b>“não fecha no almoço”</b> para o app intercalar o almoço da equipe. Na lista de funcionários, preencha entrada, saída e almoço de quem tiver horário próprio.'],
    ['Escolha o mês e o ano', 'No topo da aba Equipe. Logo abaixo aparece o <b>regime da competência</b>: antes da EC 141, 1ª etapa (2 dias de repouso remunerado, 42h) ou 2ª etapa (40h). Se a vigência começar no meio do mês, o app mostra os dois períodos e troca as regras no dia certo.'],
    ['Confira os feriados', 'Na aba <b>Feriados</b> os nacionais já vêm calculados. Carnaval e Corpus Christi vêm desmarcados (ponto facultativo). <b>Acrescente os feriados municipais e estaduais</b> — o app não tem como saber os da sua cidade.'],
    ['Revise os parâmetros', 'Na aba <b>Parâmetros</b>: data de publicação da EC 141 (16/10/2026), se a convenção coletiva prevê regime compensatório (§ 2º), quantas pessoas do mesmo setor podem folgar juntas, conversão automática da 6x1, domingos de folga, feriados e tetos de horas. Cada campo explica a consequência.'],
    ['Gere a escala', 'Clique em <b>Gerar escala</b>. A aba <b>Escala</b> mostra o mês dia a dia, com horas, folgas, domingos de folga e o status de cada pessoa.'],
    ['Veja se precisa contratar', 'Na aba Escala, o cartão <b>Cobertura dos setores</b> mostra, para cada setor com mínimo definido, os dias em que falta gente (“falta gente em 4 de 5 semanas: até 2 dias por semana”) e simula novas contratações até achar <b>com quantos funcionários a escala fecha</b>.'],
    ['Acompanhe a EC 141', 'A aba <b>Plano EC 141</b> se ajusta à data de hoje: antes de 16/12/2026 mostrava a preparação; com a 1ª etapa em vigor, mostra os passos até as 40h (16/12/2027) — volta para 8h por dia, convenção coletiva, escalas de dezembro/2027, contratos e ponto. Marque cada passo quando terminar. Para apagar tudo e começar de novo, use <b>Começar do zero</b> no Resumo ou em Parâmetros.'],
    ['Abra a ficha de cada funcionário', '<b>Clique no nome</b> na grade da aba Escala. Abre uma ficha com nome, cargo, setor e escala, um <b>calendário do mês em quadradinhos</b> (segunda a domingo) mostrando trabalho, DSR, folgas e feriados, a contagem de repouso de cada semana e o texto <b>“Por que a escala ficou assim”</b>. Clique em um dia para ver o motivo dele. Use <b>Anterior / Próximo</b> (ou as setas do teclado) para passar de um funcionário a outro e <b>Imprimir / PDF</b> para gerar só a ficha — útil para entregar ao cliente ou ao colaborador.'],
    ['Leia a auditoria', 'A aba <b>Auditoria</b> lista, por funcionário, cada <b>violação</b> (vermelho — corrija antes da folha) e cada <b>atenção</b> (amarelo — confira), com a base legal. Mostra também as folgas que o app deslocou para respeitar o setor.'],
    ['Exporte e guarde', '<b>Exportar .xlsx</b> gera planilha com três abas (escala, auditoria e parâmetros). <b>Imprimir / PDF</b> para afixar. Em Parâmetros, <b>Salvar backup</b> leva equipe, feriados e histórico para outro computador.'],
    ['Gere os meses em sequência', 'O app guarda cada mês gerado neste navegador e usa o mês anterior para emendar dias e domingos seguidos na virada. Gere outubro antes de novembro, e assim por diante.']
  ];
  var codigos = [
    ['M / T / N / D', 'dia trabalhado no turno indicado', 'pago normal'],
    ['P12', 'plantão de 12h (12x36)', 'pago normal'],
    ['DSR', 'descanso semanal remunerado — 1 por semana antes da EC 141, 2 por semana depois', 'remunerado'],
    ['F', 'folga da escala que não é DSR (sábado da 5x2 antes da EC 141, descanso da 12x36)', 'sem efeito na folha'],
    ['FER', 'feriado não trabalhado', 'remunerado'],
    ['FER_COMP', 'feriado trabalhado e compensado com folga', 'pago simples'],
    ['FOLGA_COMP', 'folga compensatória do feriado trabalhado', 'sem efeito na folha'],
    ['FER_DOBRO', 'feriado trabalhado sem folga compensatória', 'pagar em dobro'],
    ['FER_59A', 'feriado na 12x36 já coberto pelo salário (art. 59-A)', 'pago normal']
  ];
  var dP = datasPEC(CONFIG);
  var h = '';
  h += '<h3 style="margin:4px 0 10px;color:var(--azul-700)">1. Passo a passo</h3><ol style="padding-left:20px;margin:0">';
  passos.forEach(function (p) { h += '<li style="margin:0 0 10px"><b>' + p[0] + '.</b> ' + p[1] + '</li>'; });
  h += '</ol>';

  h += '<h3 style="margin:22px 0 10px;color:var(--azul-700)">2. Como ler a escala</h3>'
     + '<div class="rolagem" style="max-height:none"><table><thead><tr><th>Código</th><th>Significado</th><th>Na folha</th></tr></thead><tbody>';
  codigos.forEach(function (c) { h += '<tr><td><b>' + c[0] + '</b></td><td>' + c[1] + '</td><td>' + c[2] + '</td></tr>'; });
  h += '</tbody></table></div>'
     + '<p style="font-size:12.5px;margin:8px 0 0">Colunas de totais: <b>Horas normais</b> e <b>Horas dobro</b> (feriado a pagar em dobro), <b>DSR</b>, <b>Folgas</b>, <b>Máx. dias</b> seguidos de trabalho e <b>Dom. de folga</b> (folgados / mínimo). O <b>Status</b> resume as violações e atenções.</p>';

  h += '<h3 style="margin:22px 0 10px;color:var(--azul-700)">3. EC 141/2026 — o que a emenda promulgada mudou</h3>'
     + '<p style="font-size:13px;margin:0 0 8px">A PEC 221/2019 virou a <b>Emenda Constitucional 141</b>, promulgada e publicada no DOU em '
     + (dP ? fmtBR(dP.promulgacao) : '—') + '. Ela muda o art. 7º da Constituição em três pontos:</p>'
     + '<ul style="padding-left:20px;margin:0 0 10px;font-size:13px">'
     + '<li><b>Inciso XIII — jornada:</b> até 8h por dia e 40h por semana (era 44h), sem redução de salário.</li>'
     + '<li><b>Inciso XV — repouso:</b> 2 dias de repouso semanal remunerado (era 1), um deles preferencialmente no domingo. Os dois são DSR e não precisam ser seguidos.</li>'
     + '<li><b>§ 2º — exceção por negociação:</b> convenção ou acordo coletivo pode adotar regime compensatório com média de 2 dias de repouso por semana no mês, com ao menos 1 em cada semana — inclusive para regimes diferenciados.</li></ul>'
     + '<div class="rolagem" style="max-height:none"><table><thead><tr><th>Período</th><th>Repouso remunerado</th><th>Jornada máxima</th><th>Escalas possíveis</th><th>Referência mensal</th></tr></thead><tbody>'
     + '<tr><td>até ' + (dP ? fmtBR(new Date(dP.fase1.getTime() - 864e5)) : '—') + '</td><td>1 dia por semana</td><td>44h semanais</td><td>5x2, 6x1 ou 12x36</td><td>220h</td></tr>'
     + '<tr><td>' + (dP ? 'de ' + fmtBR(dP.fase1) + ' a ' + fmtBR(new Date(dP.fase2.getTime() - 864e5)) : '—') + '</td><td>2 dias por semana</td><td>42h semanais</td><td>5x2 (fixa ou rodízio), 12x36</td><td>210h</td></tr>'
     + '<tr><td>' + (dP ? 'a partir de ' + fmtBR(dP.fase2) : '—') + '</td><td>2 dias por semana</td><td>40h semanais</td><td>5x2 (fixa ou rodízio); 12x36 em aberto</td><td>200h</td></tr>'
     + '</tbody></table></div>'
     + '<p style="font-size:12.5px;margin:8px 0 0"><b>O fim da 6x1 vem do repouso, não só das horas:</b> com 2 dias de repouso por semana, sobram no máximo 5 dias de trabalho. '
     + 'Por isso, na vigência, quem está na 6x1 passa automaticamente para a <b>5x2 com rodízio</b>. A auditoria confere semana a semana (seg–dom) os 2 DSR e o limite de horas da etapa. '
     + 'Pontos ainda em discussão: a 12x36 na etapa de 40h e o alcance do § 2º — confira a convenção coletiva da categoria e a redação oficial no site do Planalto.</p>';

  h += '<h3 style="margin:22px 0 10px;color:var(--azul-700)">4. Setores — quem não pode folgar junto</h3>'
     + '<p style="font-size:13px;margin:0">Preencha a coluna <b>Setor</b> na aba Equipe com o mesmo nome para quem divide a mesma função (ex.: “Caixa”). '
     + 'Ao gerar, o app: (1) coloca as pessoas do mesmo setor em posições vizinhas do rodízio, que já caem em folgas diferentes; '
     + '(2) se ainda assim duas folgas coincidirem — feriado compensado, domingo de folga, semana de transição da EC 141 —, desloca uma delas em até 3 dias, '
     + 'para um dia em que o setor tem cobertura, sem quebrar dias seguidos, limite de horas nem domingos de folga; '
     + '(3) o que não tiver solução aparece como atenção na auditoria, para ajuste manual. O limite (padrão 1 pessoa por dia) fica em Parâmetros. '
     + 'Vale para 5x2 rodízio, 6x1 e 12x36. A 5x2 fixa (segunda a sexta) fica de fora porque nela o setor fecha no fim de semana — se o setor abre aos sábados e domingos, use a 5x2 rodízio.</p>';

  h += '<h3 style="margin:22px 0 10px;color:var(--azul-700)">5. Catálogo normativo (' + esc(NORMAS_VERSAO) + ')</h3>'
     + '<p style="font-size:12.5px;margin:0 0 8px">Cada aviso da auditoria traz o ID da regra. Severidade: <b>violação</b> bloqueia; <b>pendência</b> bloqueia a versão final até a informação faltante; '
     + '<b>conflito operacional</b> é regra interna da empresa (não é norma); <b>alerta</b> pede conferência. Corte jurídico: ' + fmtBR(new Date(NORMAS_CORTE + 'T12:00:00')) + '.</p>'
     + '<div class="rolagem" style="max-height:none"><table class="catalogo"><thead><tr><th>ID</th><th>Regra</th><th>Perfil</th><th>O que é conferido</th><th>Base</th><th>Severidade</th></tr></thead><tbody>'
     + REGRAS.map(function (r) {
         return '<tr><td><b>' + r.id + '</b></td><td>' + esc(r.t) + '</td><td>' + esc(r.perfil) + '</td><td>' + esc(r.v) + '</td><td>' + esc(r.ref) + '</td><td>' + esc(rotuloGrau(r.sev)) + '</td></tr>';
       }).join('') + '</tbody></table></div>'
     + '<h4 style="margin:14px 0 6px">Fontes primárias consultadas</h4><ul style="padding-left:20px;margin:0;font-size:12.5px">'
     + Object.keys(FONTES).map(function (k) { return '<li>' + esc(FONTES[k].t) + ' — <span style="word-break:break-all">' + esc(FONTES[k].u) + '</span></li>'; }).join('') + '</ul>'
     + '<h4 style="margin:14px 0 6px">Leituras adotadas que dependem de decisão do DP/jurídico</h4><ul style="padding-left:20px;margin:0;font-size:12.5px">'
     + '<li><b>Mulheres (R04):</b> "revezamento quinzenal" lido como nunca 2 domingos seguidos trabalhados (art. 386 CLT; Portaria 2.041, art. 5º, § 3º).</li>'
     + '<li><b>Comércio (R05):</b> 1 domingo de repouso a cada 3 semanas vale para todos os sexos; no cadastro, setor sem atividade definida é tratado como comércio (mais protetivo).</li>'
     + '<li><b>35h/59h (R09):</b> o FAQ do MTE dá como exemplo; o app confere 11h + 24h por repouso semanal.</li>'
     + '<li><b>8h24 sem CCT:</b> o art. 7º da EC 141 fala em instrumento coletivo para ampliar a jornada diária; a opção existe em Parâmetros com essa ressalva.</li>'
     + '<li><b>Divisores 210/200:</b> referência de salário-hora (Decreto 13.173, art. 5º), nunca teto de horas.</li></ul>';
  h += '<h3 style="margin:22px 0 10px;color:var(--azul-700)">6. O que o app não faz</h3><ul style="padding-left:20px;margin:0;font-size:13px">'
     + '<li>Não calcula folha, não controla ponto, não envia eSocial e não emite parecer jurídico. O melhor status é <b>"apto para revisão do DP"</b> — nunca "conforme".</li>'
     + '<li>Não conhece a convenção coletiva (CCT/ACT) da categoria: o regime compensatório do § 2º, a 12x36 e o comércio em feriados dependem dela.</li>'
     + '<li>Regimes especiais (turnos ininterruptos, permanência rural, categorias diferenciadas, opção transitória do art. 6º-A da Portaria 2.141) ficam como pendência para o DP.</li>'
     + '<li>A interjornada é conferida pelo horário cadastrado, igual em todos os dias trabalhados; trocas pontuais de horário não entram na conta.</li></ul>';
  h += '<div class="nota"><b>Como este arquivo funciona.</b> É um arquivo único de HTML. Não faz nenhuma requisição de rede, '
     + 'não usa CDN e não envia dado nenhum para fora — dá para rodar com a máquina desconectada. '
     + 'Os dados de cada empresa ficam separados no armazenamento local <i>deste</i> navegador, nesta máquina. '
     + 'Para levar os dados, use <b>Parâmetros &rarr; Salvar backup</b>.</div>';
  el('#textoAjuda').innerHTML = h;
}

