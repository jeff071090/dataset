/* ========================================================================
   TELA REGRAS/CCT — enquadramento, instrumentos coletivos e plano EC 141
   ======================================================================== */
var INSTR_EDIT = '';   // id em edição ('' = novo)

function desenharRegras() {
  var pe = el('#painelEnquadramento'); if (!pe) return;
  var c = compSelecionada(), loc = ST.local || {}, enq = ST.enquadramento || {}, sit = situacaoInstrumentos(c.ano, c.mes);
  pe.innerHTML = '<div class="linha">'
    + '<label class="campo" style="width:140px">CNAE principal <input id="rgCnae" maxlength="20" value="' + esc(loc.cnae || '') + '" placeholder="0000-0/00"></label>'
    + '<label class="campo" style="flex:1;min-width:200px">Atividade efetiva <input id="rgAtiv" maxlength="80" value="' + esc(loc.atividade || '') + '" placeholder="Ex.: supermercado"></label>'
    + '<label class="campo" style="width:80px">UF <input id="rgUF" maxlength="2" value="' + esc(loc.uf || '') + '"></label>'
    + '<label class="campo" style="flex:1;min-width:200px">Município <input id="rgMun" maxlength="80" value="' + esc(loc.municipio || '') + '"></label></div>'
    + '<div class="cartao-acao" style="margin-top:10px"><h3>Situação em ' + MESES[c.mes - 1] + '/' + c.ano + '</h3>'
    + '<div><span class="pill ' + (enquadramentoOk(sit) ? 'pill-ok' : 'pill-pend') + '">' + esc(ROTULO_ENQ[sit.estado]) + '</span></div>'
    + '<p>' + esc(sit.texto) + '</p>'
    + (enq.semInstrumento ? '<p class="mini-txt">Registro do DP: sem instrumento aplicável — ' + esc(enq.validador) + (enq.validadoEm ? ', ' + brIso(enq.validadoEm) : '') + (enq.nota ? ' · ' + esc(enq.nota) : '') + ' <button class="mini" data-enq="desfazer">desfazer</button></p>'
                          : '<button class="bt linha2" data-enq="sem">DP confirmou: não há instrumento coletivo aplicável</button>')
    + '</div>'
    + htmlRegistrosDP(enq)
    + '<p class="mini-txt">Estados: não informada → rascunho; em revisão → só simulação; validada e vigente → aplica o que foi aprovado; vencida ou parcial → nunca aplica exceção expirada; conflito, aditivo sem vínculo ou sem evidência → nenhuma exceção, decisão do DP. <b>Esta versão aplica um único instrumento principal à empresa inteira</b> (mais os aditivos vinculados a ele); empresas com mais de uma categoria ou estabelecimento precisam de revisão especializada do DP. Aviso de vencimento com 60, 30, 15 e 7 dias.</p>';

  var pi = el('#painelInstrumentos'), L = ST.instrumentos || [];
  var h = '';
  if (ST.demo && !L.some(function (x) { return x.fixture; })) h += '<p><button class="bt linha2" data-instr="fixture">Carregar fixture histórica (CCT Tangará da Serra e região + 3º aditivo, dez/2026)</button></p>';
  if (!L.length) h += '<p class="vazio">Nenhum instrumento cadastrado.</p>';
  else {
    h += '<div class="rolagem" style="max-height:none"><table><thead><tr><th>Tipo / registro</th><th>Categoria e território</th><th>Vigência</th><th>Parâmetros aprovados</th><th>Situação</th><th></th></tr></thead><tbody>';
    L.forEach(function (x) {
      var p = x.params, ps = [];
      if (p.regimeCompensatorio) ps.push('regime compensatório (§ 2º)');
      if (p.jornadaDiariaMax) ps.push('jornada diária até ' + fmtHoras(p.jornadaDiariaMax));
      if (p.prazoDivulgacaoDias) ps.push('divulgar com ' + p.prazoDivulgacaoDias + ' dia(s)');
      if (p.domingoAutorizado) ps.push('domingo autorizado');
      if (p.feriadoAutorizado) ps.push('feriado autorizado');
      if (p.intervaloReduzido) ps.push('intervalo de 30 min');
      var pai = x.tipo === 'ADITIVO' ? L.filter(function (i) { return i.id === x.paiId; })[0] : null, fe = faltasEvidencia(x);
      h += '<tr><td><b>' + esc(TIPOS_INSTR[x.tipo]) + '</b><br>' + esc(x.registro) + (x.fixture ? '<br><span class="pill pill-al">fixture de demonstração</span>' : '')
        + (x.tipo === 'ADITIVO' ? '<br><span class="mini-txt">' + (pai ? 'aditivo de ' + esc(pai.registro || '?') : '<b style="color:var(--erro-tx)">sem instrumento principal vinculado</b>') + '</span>' : '')
        + (x.status === 'validado' && fe.length ? '<br><span class="mini-txt" style="color:var(--erro-tx)">falta: ' + esc(fe.join(', ')) + '</span>' : '') + '</td>'
        + '<td class="mini-txt">' + esc(x.categoria) + '<br>' + esc(x.territorio) + '</td>'
        + '<td>' + brIso(x.ini) + ' a ' + brIso(x.fim) + '</td>'
        + '<td class="mini-txt">' + (ps.length ? esc(ps.join(' · ')) : 'nenhuma exceção') + (p.obs ? '<br>' + esc(p.obs) : '') + '<br>Cláusulas: ' + esc(x.clausulas || '—') + '<br>Fonte: ' + esc(x.fonte || '—') + ' · consultado em ' + brIso(x.consultadoEm) + '</td>'
        + '<td>' + (x.status === 'validado' ? '<span class="pill pill-ok">Validado</span><div class="mini-txt">' + esc(x.validador) + ', ' + brIso(x.validadoEm) + '</div>' : '<span class="pill pill-pend">Em revisão</span>') + '</td>'
        + '<td>' + (x.status === 'validado' ? '<button class="mini" data-instr="revisar" data-id="' + x.id + '">voltar p/ revisão</button>' : '<button class="mini" data-instr="validar" data-id="' + x.id + '">validar (DP)</button>')
        + ' <button class="mini" data-instr="editar" data-id="' + x.id + '">editar</button> <button class="mini" data-instr="remover" data-id="' + x.id + '">remover</button></td></tr>';
    });
    h += '</tbody></table></div>';
  }
  var e = INSTR_EDIT ? L.filter(function (x) { return x.id === INSTR_EDIT; })[0] : null;
  e = e || novoInstrumento({});
  function campo(id, rot, val, extra) { return '<label class="campo" ' + (extra || '') + '>' + rot + ' <input id="' + id + '" value="' + esc(val || '') + '"></label>'; }
  h += '<h3 style="font-size:15px;margin:16px 0 6px">' + (INSTR_EDIT ? 'Editar instrumento' : 'Cadastrar instrumento') + '</h3>'
    + '<div class="linha">'
    + '<label class="campo">Tipo <select id="inTipo">' + Object.keys(TIPOS_INSTR).map(function (k) { return '<option value="' + k + '"' + (e.tipo === k ? ' selected' : '') + '>' + TIPOS_INSTR[k] + '</option>'; }).join('') + '</select></label>'
    + '<label class="campo">Instrumento principal (só p/ aditivo) <select id="inPai"><option value="">—</option>' + L.filter(function (i) { return i.tipo !== 'ADITIVO' && i.id !== e.id; }).map(function (i) { return '<option value="' + esc(i.id) + '"' + (e.paiId === i.id ? ' selected' : '') + '>' + esc((i.registro || '?') + ' — ' + (i.categoria || '')) + '</option>'; }).join('') + '</select></label>'
    + campo('inReg', 'Registro (Mediador)', e.registro, 'style="width:170px"') + campo('inCat', 'Categoria abrangida', e.categoria, 'style="flex:1;min-width:180px"')
    + campo('inTer', 'Território', e.territorio, 'style="flex:1;min-width:200px"') + '</div><div class="linha">'
    + '<label class="campo">Início <input type="date" id="inIni" value="' + esc(e.ini) + '"></label><label class="campo">Fim <input type="date" id="inFim" value="' + esc(e.fim) + '"></label>'
    + campo('inSL', 'Sindicato laboral', e.sindLaboral, 'style="flex:1;min-width:180px"') + campo('inSP', 'Sindicato patronal', e.sindPatronal, 'style="flex:1;min-width:180px"') + '</div><div class="linha">'
    + campo('inFonte', 'Fonte / arquivo local', e.fonte, 'style="flex:1;min-width:200px"') + campo('inCl', 'Cláusulas de referência', e.clausulas, 'style="flex:1;min-width:200px"')
    + '<label class="campo">Consultado em <input type="date" id="inCons" value="' + esc(e.consultadoEm) + '"></label></div>'
    + '<div class="linha" style="align-items:center">'
    + '<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="inReg2"' + (e.params.regimeCompensatorio ? ' checked' : '') + '> Regime compensatório de repousos (art. 7º, § 2º)</label>'
    + '<label class="campo" style="width:170px">Jornada diária máx. (h) <input id="inJor" type="number" step="0.1" min="0" max="12" value="' + (e.params.jornadaDiariaMax || '') + '"></label>'
    + '<label class="campo" style="width:170px">Prazo de divulgação (dias) <input id="inPrazo" type="number" min="0" max="60" value="' + (e.params.prazoDivulgacaoDias || '') + '"></label>'
    + '<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="inDom"' + (e.params.domingoAutorizado ? ' checked' : '') + '> Trabalho aos domingos autorizado</label>'
    + '<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="inFer"' + (e.params.feriadoAutorizado ? ' checked' : '') + '> Trabalho em feriados autorizado</label>'
    + '<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="inIntv"' + (e.params.intervaloReduzido ? ' checked' : '') + '> Intervalo reduzido a 30 min (art. 611-A, III)</label></div>'
    + campo('inObs', 'Observações do DP', e.params.obs, 'style="width:100%"')
    + '<div class="linha"><button class="bt ambar" data-instr="salvar">' + (INSTR_EDIT ? 'Salvar alterações (volta para revisão)' : 'Cadastrar (em revisão)') + '</button>'
    + (INSTR_EDIT ? '<button class="bt linha2" data-instr="cancelar">Cancelar edição</button>' : '') + '</div>'
    + '<p class="mini-txt">Todo cadastro ou alteração entra "em revisão". Só o DP valida, informando o nome; a validação exige vigência, categoria, território, fonte e cláusulas (e, no aditivo, o instrumento principal). O nome digitado é um registro, não uma assinatura nem autenticação. Aditivo vale só dentro da própria vigência e não apaga o histórico do instrumento principal.</p>';
  pi.innerHTML = h;
}
function lerFormInstrumento() {
  function v(id) { return el('#' + id).value; }
  return novoInstrumento({ id: INSTR_EDIT || undefined, tipo: v('inTipo'), paiId: v('inTipo') === 'ADITIVO' ? sId(v('inPai')) || '' : '', registro: sTxt(v('inReg'), 80), categoria: sTxt(v('inCat'), 120), territorio: sTxt(v('inTer'), 200),
    ini: sData(v('inIni')), fim: sData(v('inFim')), sindLaboral: sTxt(v('inSL'), 160), sindPatronal: sTxt(v('inSP'), 160), fonte: sTxt(v('inFonte'), 300),
    clausulas: sTxt(v('inCl'), 600), consultadoEm: sData(v('inCons')), status: 'em_revisao',
    params: { regimeCompensatorio: el('#inReg2').checked, jornadaDiariaMax: sNum(v('inJor'), 0, 12, 0), prazoDivulgacaoDias: sNum(v('inPrazo'), 0, 60, 0),
              domingoAutorizado: el('#inDom').checked, feriadoAutorizado: el('#inFer').checked, intervaloReduzido: el('#inIntv').checked, obs: sTxt(v('inObs'), 300) } });
}
function acaoInstrumento(acao, id) {
  var L = ST.instrumentos, x = L.filter(function (i) { return i.id === id; })[0], nome;
  if (acao === 'salvar') {
    var n = lerFormInstrumento();
    if (n.ini && n.fim && n.ini > n.fim) return 'a vigência termina antes de começar';
    if (INSTR_EDIT) { var old = L.filter(function (i) { return i.id === INSTR_EDIT; })[0]; if (old) { n.fixture = old.fixture; n.versao = String((+old.versao || 1) + 1); } ST.instrumentos = L.map(function (i) { return i.id === INSTR_EDIT ? n : i; }); }
    else ST.instrumentos.push(n);
    INSTR_EDIT = '';
  } else if (acao === 'cancelar') INSTR_EDIT = '';
  else if (acao === 'editar') INSTR_EDIT = id;
  else if (acao === 'remover') { if (!confirm('Remover este instrumento?')) return ''; ST.instrumentos = L.filter(function (i) { return i.id !== id; }); }
  else if (acao === 'revisar' && x) { x.status = 'em_revisao'; x.validador = ''; x.validadoEm = ''; }
  else if (acao === 'validar' && x) {
    if (!x.ini || !x.fim) return 'informe início e fim da vigência antes de validar';
    var fe = faltasEvidencia(Object.assign({}, x, { validador: 'x' }));
    if (fe.length) return 'evidência mínima incompleta: ' + fe.join(', ');
    if (x.tipo === 'ADITIVO' && !L.some(function (i) { return i.id === x.paiId && i.tipo !== 'ADITIVO'; })) return 'vincule o aditivo ao instrumento principal antes de validar';
    nome = prompt('Nome do responsável do DP que validou os parâmetros deste instrumento:');
    if (!nome || !String(nome).trim()) return 'validação cancelada: o nome do responsável é obrigatório';
    x.status = 'validado'; x.validador = sTxt(String(nome).trim(), 80); x.validadoEm = hojeIso();
  } else if (acao === 'fixture') { if (!ST.demo) return 'a fixture só pode ser carregada na empresa de demonstração'; ST.instrumentos = ST.instrumentos.concat(fixtureCCTTangara()); }
  salvar(); desenharRegras(); desenharBarraComp();
  return '';
}

/** Registros nominais do DP (8h24 na transição, instituição da 12x36, exceção de comércio em feriado). */
function htmlRegistrosDP(enq) {
  var itens = [['r84', 'confirma8h24', 'Jornada de 8h24 na 1ª etapa (16/12/2026–15/12/2027) sem instrumento coletivo', 'FAQ MTE item 15: 42h em 5 dias iguais de 8h24, se não houver CCT/ACT com outra distribuição. O DP confirma contrato, categoria e condições. Não é aplicada automaticamente.'],
               ['r1236', 'inst12x36', 'Instituição da 12x36', 'Acordo individual escrito, CCT ou ACT (art. 59-A da CLT). Sem este registro, quem está na 12x36 fica pendente (P09).'],
               ['rfer', 'excFeriadoComercio', 'Comércio em feriado sem cláusula de CCT', 'Só para exceção específica conferida pelo DP (ex.: atividade autorizada e lei municipal). Pagar em dobro não autoriza abrir.']];
  return '<div class="cartao-acao" style="margin-top:10px"><h3>Registros do DP</h3><ul style="margin:0;padding-left:18px">' + itens.map(function (i) {
    var r = enq[i[1]];
    return '<li style="margin:6px 0"><b>' + esc(i[2]) + ':</b> ' + (r && r.validador ? '<span class="pill pill-ok">registrado</span> ' + esc(r.validador) + (r.validadoEm ? ', ' + brIso(r.validadoEm) : '') + (r.base ? ' · ' + esc(r.base) : '') + ' <button class="mini" data-enq="des' + i[0] + '">desfazer</button>'
      : '<span class="pill pill-neutro">não registrado</span> <button class="mini" data-enq="' + i[0] + '">registrar…</button>') + '<div class="mini-txt">' + esc(i[3]) + '</div></li>';
  }).join('') + '</ul></div>';
}
