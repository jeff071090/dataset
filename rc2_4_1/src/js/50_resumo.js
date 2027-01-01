/* ========================================================================
   RESUMO (tela inicial)
   ======================================================================== */
function desenharEquipe() {
  var tb = el('#tbEquipe tbody');
  // RC2.4.1: cadastro ambíguo (manual, edição ou backup antigo) fica visível — nunca fundido sozinho
  var dv = el('#dupEquipe');
  if (dv) { var dg = duplicatasEquipe(ST.equipe); dv.hidden = !dg.length; dv.innerHTML = dg.length ? '<b>Cadastro ambíguo:</b> ' + dg.map(function (g) { return esc(g.txt); }).join(' · ') + '. Corrija a matrícula ou o nome; a importação fica bloqueada para essas pessoas até lá.' : ''; }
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
  setTimeout(filtrarEquipe, 0);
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
            + '<input type="number" class="int" min="1" max="44" step="1" data-i="' + i + '" data-c="cargaSemanal" value="' + esc(f.cargaSemanal || '') + '" placeholder="h/sem" title="Carga semanal do contrato em horas (vazio = a da escala). Ex.: 40. Nunca é elevada automaticamente." aria-label="Carga semanal do contrato">'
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

var TIPO_FER = { nacional: 'Feriado nacional (lei federal)', religioso_local: 'Religioso — depende de lei municipal', ponto_facultativo: 'Ponto facultativo público',
                 estadual: 'Feriado estadual (lei)', municipal: 'Feriado municipal (lei)', religioso_municipal: 'Religioso municipal (Lei 9.093/1995)', cct: 'Previsto em CCT/ACT' };
function desenharFeriados() {
  var ano = parseInt(el('#ano').value, 10), mes = parseInt(el('#mes').value, 10);
  if (!ano || !mes) return;
  var loc = ST.local || (ST.local = { uf: '', municipio: '', cnae: '', atividade: '', confirmados: {} });
  var sug = sugestoesDoMes(ano, mes), pre = ano + '-' + (mes < 10 ? '0' + mes : mes);
  var extras = ST.feriadosExtras.filter(function (f) { return f.data.indexOf(pre) === 0; });
  var fech = (ST.fechamentos || []).filter(function (f) { return f.data.indexOf(pre) === 0; });
  var ativos = feriadosAtivos(ano, mes);
  function dataCel(d) { var p = d.split('-'); return '<td>' + p[2] + '/' + p[1] + '</td><td>' + DS_CURTO[diaSemana(+p[0], +p[1], +p[2])] + '</td>'; }
  var h = '<table class="tab-fer"><thead><tr><th>Data</th><th>Dia</th><th>Descrição</th><th>Tipo e fundamento</th><th>Situação no app</th><th>Ação</th></tr></thead><tbody>';
  sug.forEach(function (f) {
    var tipo = f.tipo || 'nacional', vale = ativos.indexOf(f.data) !== -1, sit, acao = '';
    if (tipo === 'ponto_facultativo') {
      sit = '<span class="pill pill-neutro">Não aplicado</span><div class="mini-txt">Ponto facultativo vale para repartições públicas, não para a empresa privada.</div>';
      acao = '<button class="mini" data-fer-registrar="' + f.data + '" data-desc="' + esc(f.desc) + '">Registrar como feriado local/CCT…</button> '
           + '<button class="mini" data-fer-fechar="' + f.data + '" data-desc="' + esc(f.desc) + '">Empresa vai fechar…</button>';
    } else if (vale) {
      var pend = tipo === 'religioso_local' && !(loc.confirmados || {})[f.data];
      sit = pend ? '<span class="pill pill-pend">Aplicado — pendente de confirmação</span><div class="mini-txt">Confirme a lei municipal' + (loc.municipio ? ' de ' + esc(loc.municipio) : '') + '.</div>'
                 : '<span class="pill pill-ok">Aplicado</span>';
      acao = (pend ? '<button class="mini" data-fer-confirmar="' + f.data + '">DP confirmou a lei</button> ' : '')
           + '<button class="mini" data-fer-desmarcar="' + f.data + '">Não se aplica…</button>';
    } else {
      sit = '<span class="pill pill-al">Desmarcado</span><div class="mini-txt">Justificativa: ' + esc((ST.ferJustificativas || {})[f.data] || '') + '</div>';
      acao = '<button class="mini" data-fer-reativar="' + f.data + '">Voltar a aplicar</button>';
    }
    h += '<tr>' + dataCel(f.data) + '<td><b>' + esc(f.desc) + '</b></td><td class="mini-txt">' + esc(TIPO_FER[tipo]) + '<br>' + esc(f.lei) + '</td><td>' + sit + '</td><td>' + acao + '</td></tr>';
  });
  extras.forEach(function (f) {
    var conf = (f.situacao || 'confirmado') === 'confirmado';
    h += '<tr>' + dataCel(f.data) + '<td><b>' + esc(f.desc) + '</b></td><td class="mini-txt">' + esc(TIPO_FER[f.tipo] || 'Feriado local') + '<br>' + esc(f.fonte || 'fonte não informada') + '</td>'
      + '<td>' + (conf ? '<span class="pill pill-ok">Aplicado</span>' : '<span class="pill pill-pend">Pendente — não aplicado</span>') + '</td>'
      + '<td>' + (conf ? '' : '<button class="mini" data-fer-ok="' + f.data + '">Confirmar (DP)</button> ') + '<button class="mini" data-rmfer="' + f.data + '">remover</button></td></tr>';
  });
  fech.forEach(function (f) {
    h += '<tr>' + dataCel(f.data) + '<td><b>Fechamento da empresa</b>' + (f.desc ? ' — ' + esc(f.desc) : '') + '</td><td class="mini-txt">Decisão da empresa: todos ficam em "feriado não trabalhado" (FER). Não substitui os repousos da semana.<br>' + esc(f.motivo || '') + '</td>'
      + '<td><span class="pill pill-ok">Aplicado</span></td><td><button class="mini" data-rmfech="' + f.data + '">remover</button></td></tr>';
  });
  if (!sug.length && !extras.length && !fech.length) h += '<tr><td colspan="6" class="vazio">Nenhuma data em ' + MESES[mes - 1] + '/' + ano + '. Acrescente os feriados estaduais e municipais abaixo.</td></tr>';
  h += '</tbody></table>';
  el('#listaFeriados').innerHTML = h;
  el('#infoMes').textContent = MESES[mes - 1] + '/' + ano + ' — ' + diasNoMes(ano, mes) + ' dias, ' + ativos.length + ' data(s) aplicada(s) como feriado ou fechamento.';
  if (el('#locUF')) { el('#locUF').value = loc.uf || ''; el('#locMun').value = loc.municipio || ''; }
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
  { k: 'maxFolgaMesmoSetor', rot: 'Máximo de pessoas do mesmo setor de folga no mesmo dia (0 = sem limite)', tipo: 'num', min: 0, max: 20,
    ajuda: 'Regra da empresa, não da CLT. 0 desliga a regra (sem limite — decisão explícita da empresa). Com 1, duas pessoas do mesmo setor nunca folgam juntas — é o caso de setor com dois colaboradores que precisa de alguém todo dia. O app já distribui as folgas por setor e, quando duas coincidem (feriado compensado, rodízio de domingo), desloca uma delas em até 3 dias sem quebrar as demais regras. Se não houver troca possível, aponta na auditoria. Vale para todas as escalas, inclusive 5x2 fixa: se o setor funciona no sábado ou domingo e duas pessoas de 5x2 fixa folgam juntas, a auditoria aponta. Dia em que o setor realmente fecha (dias desmarcados no setor, fechamento da empresa) não conta.' },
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
  try { mostrarUsoArmazenamento(); } catch (x) {}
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
    ['1. Visão geral', 'A primeira aba mostra o que precisa de ação: pessoas ativas no mês, quem trabalha hoje, setores abaixo do mínimo, pendências de revisão, prazo de divulgação, situação da CCT/ACT e próximas datas. Cada cartão tem um botão que leva à tela certa. <b>Usar demonstração</b> cria uma empresa separada, só com dados fictícios.'],
    ['2. Setores', 'Crie os setores antes da equipe (o setor existe mesmo sem ninguém). Para cada um: <b>atividade</b>, <b>dias em que funciona</b> (dia desmarcado = folga fixa de todos), <b>mínimo de pessoas trabalhando</b> e se <b>não fecha no almoço</b>. Marcar domingo ou feriado como "funciona" não autoriza trabalho nesses dias: a autorização vem da lei, da CCT/ACT ou do MTE.'],
    ['3. Equipe', 'Cadastre uma a uma, cole do Excel (<b>Colar lista</b>) ou use <b>Baixar planilha modelo</b> e <b>Importar planilha</b>. Só o nome é obrigatório; sexo, setor, escala, admissão/desligamento, horário e jornada (integral ou meio período) refinam a escala. Embaixo do horário, o app avisa se entrada, saída e intervalo não dão a jornada da escala.'],
    ['4. Calendário', 'Os feriados nacionais vêm calculados. <b>Pontos facultativos</b> (Carnaval, Quarta de Cinzas, Corpus Christi) nunca entram sozinhos: viram feriado só com fundamento (lei local ou CCT). A Sexta-feira Santa fica pendente até o DP confirmar. Informe UF e município, acrescente feriados locais com fonte e registre fechamentos da empresa.'],
    ['5. Regras/CCT', 'O DP cadastra a convenção ou o acordo coletivo (registro no Mediador, vigência, categoria, território, cláusulas) e só os parâmetros aprovados. Tudo entra "em revisão"; vale só depois de validado pelo DP com nome. Sem instrumento aplicável, registre isso. CCT vencida, em revisão, parcial ou em conflito nunca libera exceção. O plano da EC 141 fica nesta aba.'],
    ['6. Gerar', 'Escolha mês e ano (aba Equipe ou barra do topo) e clique em <b>Gerar escala</b>. Equipes grandes mostram o progresso e podem ser canceladas sem perder a escala anterior. Cada geração cria uma <b>revisão em rascunho</b>.'],
    ['7. Escala', 'Filtre por nome, setor, turno, situação e semana. A visão <b>operacional</b> mostra o que o gerente precisa; a visão <b>técnica (DP)</b> mostra sexo, horas em dobro e o texto dos achados. Clique no número do dia para ver <b>quem trabalha e quem descansa em cada setor</b>; clique numa célula para ver o motivo daquele dia; clique no nome para a ficha com calendário. No celular aparece a lista do dia.'],
    ['8. Pendências', 'Lista, por pessoa, as <b>violações</b> (corrigir), <b>pendências de informação</b> (completar), <b>conflitos operacionais</b> (decidir) e <b>alertas</b>, cada um com o ID da regra e a base legal, mais as pendências gerais (calendário, CCT, mês anterior não revisado).'],
    ['9. Ajustes e revisão', 'Troca manual só no rascunho, com motivo obrigatório; a escala é reauditada na hora. <b>Marcar como revisada</b> pede o nome do responsável e fica bloqueado enquanto houver violação, pendência, falta de cobertura, simulação ou escala desatualizada. Revisada não muda mais: para ajustar, use <b>Copiar como rascunho</b>. Depois, registre a data de divulgação.'],
    ['10. Relatórios', 'A <b>central de impressão</b> tem seis modelos: mural da empresa, mural por setor, semanal detalhada, individual, lista diária e relatório restrito do DP. Cada página traz empresa, competência, revisão, emissão, legenda e paginação, em A4 retrato, A4 paisagem ou A3, colorido ou preto e branco. Mural e individual não mostram sexo, matrícula, motivos nem achados. Rascunho sai com marca d\'água. O histórico de revisões fica na mesma aba.'],
    ['11. Exportar e guardar', '<b>Exportar .xlsx</b> gera escala, auditoria e parâmetros (marcado RASCUNHO enquanto não revisado); há versão pseudonimizada de uso restrito (nomes, matrículas e empresa trocados por códigos, textos livres omitidos) e escolha de escopo (empresa ou um setor). Em Parâmetros, <b>Salvar backup</b> leva tudo para outro computador. Gere os meses em sequência: o mês anterior emenda dias e domingos seguidos.']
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


/** Seção 5 — busca/filtro da lista da equipe (só esconde linhas; não muda dados). */
function filtrarEquipe() {
  var q = normTxt((el('#buscaEquipe') || {}).value || ''), tb = el('#tbEquipe tbody'); if (!tb || !tb.querySelectorAll) return;
  var vis = 0, tot = 0;
  Array.prototype.forEach.call(tb.querySelectorAll('tr'), function (tr) {
    var i = tr.querySelector('[data-i]'); if (!i) return;
    var f = ST.equipe[+i.dataset.i]; if (!f) return; tot++;
    var ok = !q || normTxt([f.nome, f.cargo, f.setor, f.matricula].join(' ')).indexOf(q) !== -1;
    tr.style.display = ok ? '' : 'none'; if (ok) vis++;
  });
  var c = el('#contaBusca'); if (c) c.textContent = q ? vis + ' de ' + tot + ' pessoa(s)' : '';
}
