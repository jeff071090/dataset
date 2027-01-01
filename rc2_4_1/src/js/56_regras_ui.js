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
    + (sit.estado === 'parcial' && sit.aditivoParcial ? '<button class="bt linha2" data-enq="parcial" data-id="' + esc(sit.aditivoParcial.id) + '">DP confirma esta competência com a regra mais restritiva…</button>' : '')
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
      if (p.prazoCompensacaoDias) ps.push('compensar feriado em até ' + p.prazoCompensacaoDias + ' dia(s)');
      if (p.domingoAutorizado) ps.push('domingo autorizado');
      if (p.domingoVedado) ps.push('domingo VEDADO');
      if (x.revoga && x.revoga.length) ps.push('revoga: ' + x.revoga.join(', '));
      if (x.naoSuportados && x.naoSuportados.length) ps.push('NÃO SUPORTADO: ' + x.naoSuportados.join(', '));
      if (p.feriadoAutorizado) ps.push('feriado autorizado');
      if (p.intervaloReduzido) ps.push('intervalo de 30 min');
      var pai = x.tipo === 'ADITIVO' ? L.filter(function (i) { return i.id === x.paiId; })[0] : null, fe = faltasEvidencia(x);
      // H02/Y09: situação do instrumento NO MÊS SELECIONADO (em revisão, vigente no mês, encerrada, substituição retroativa)
      var cS = compSelecionada(), mIni = fmtData(cS.ano, cS.mes, 1), mFim = fmtData(cS.ano, cS.mes, diasNoMes(cS.ano, cS.mes));
      var noMes = x.status === 'em_revisao' ? 'em revisão' : x.status === 'nao_aplicavel' ? 'não aplicável' : x.status === 'retirado' ? 'retirado'
        : (x.ini > mFim ? 'ainda não vigente no mês' : (fimEfetivo(x) < mIni ? (x.status === 'substituido' ? 'substituído (retroativo desde ' + brIso(x.substituidoDesde || '') + ')' : 'encerrada') : 'vigente no mês selecionado'));
      h += '<tr><td><b>' + esc(TIPOS_INSTR[x.tipo]) + '</b><br>' + esc(x.registro) + (x.fixture ? '<br><span class="pill pill-al">fixture de demonstração</span>' : '')
        + (instrumentoDeTeste(x) ? '<br><span class="pill pill-al">pacote de TESTE' + (x.proveniencia.legado ? ' (origem antiga sem verificação)' : ' · ' + esc(x.proveniencia.keyId)) + '</span>' + (ST.demo ? '' : ' <span class="mini-txt" style="color:var(--erro-tx)">não vale nesta empresa</span>') : '')
        + '<br><span class="mini-txt"><b>' + esc(noMes) + '</b> (' + MESES[cS.mes - 1] + '/' + cS.ano + ')</span>'
        + (x.retroativo ? '<br><span class="mini-txt">substituiu a versão anterior a partir de ' + brIso(x.retroativo.desde) + ' — motivo: ' + esc(x.retroativo.motivo) + ' (' + esc(x.retroativo.por) + ')</span>' : '')
        + (x.naoAplicavel ? '<br><span class="mini-txt">não aplicável: ' + esc(x.naoAplicavel.motivo) + ' (' + esc(x.naoAplicavel.validador) + ', ' + brIso(x.naoAplicavel.em) + ')</span>' : '')
        + (x.tipo === 'ADITIVO' ? '<br><span class="mini-txt">' + (pai ? 'aditivo de ' + esc(pai.registro || '?') : '<b style="color:var(--erro-tx)">sem instrumento principal vinculado</b>') + '</span>' : '')
        + (x.status === 'validado' && fe.length ? '<br><span class="mini-txt" style="color:var(--erro-tx)">falta: ' + esc(fe.join(', ')) + '</span>' : '')
        + '<br><span class="mini-txt">versão ' + esc(x.versao) + (x.versaoDe ? ' (nova versão de ' + esc((L.filter(function (i) { return i.id === x.versaoDe; })[0] || {}).registro || '?') + ')' : '') + (x.origem === 'pacote' ? ' · importado de pacote ' + esc(x.pacoteId) : '') + '</span>'
        + (x.status === 'em_revisao' ? '<br><span class="mini-txt">' + esc(impactoInstrumento(x)) + '</span>' : '') + '</td>'
        + '<td class="mini-txt">' + esc(x.categoria) + '<br>' + esc(x.territorio) + '</td>'
        + '<td>' + brIso(x.ini) + ' a ' + brIso(x.fim) + '</td>'
        + '<td class="mini-txt">' + (ps.length ? esc(ps.join(' · ')) : 'nenhuma exceção') + (p.obs ? '<br>' + esc(p.obs) : '') + '<br>Cláusulas: ' + esc(x.clausulas || '—') + '<br>Fonte: ' + esc(x.fonte || '—') + ' · consultado em ' + brIso(x.consultadoEm) + '</td>'
        + '<td>' + (x.status === 'validado' ? '<span class="pill pill-ok">Validado</span><div class="mini-txt">' + esc(x.validador) + ', ' + brIso(x.validadoEm) + (x.escopoTotal ? '<br>abrangência total confirmada' : '') + '</div>'
                    : x.status === 'em_revisao' ? '<span class="pill pill-pend">Em revisão</span>' : '<span class="pill pill-neutro">' + esc(STATUS_INSTR[x.status]) + '</span>') + '</td>'
        // N10: instrumento validado NÃO é editado no lugar — cria-se nova versão (a antiga fica no histórico)
        + '<td>' + (x.status === 'validado' ? '<button class="mini" data-instr="novaversao" data-id="' + x.id + '">nova versão / vigência</button> <button class="mini" data-instr="retirar" data-id="' + x.id + '">retirar</button>'
                    : x.status === 'em_revisao' ? '<button class="mini" data-instr="validar" data-id="' + x.id + '">validar (DP)</button> <button class="mini" data-instr="naoaplicavel" data-id="' + x.id + '">não aplicável (DP)</button> <button class="mini" data-instr="editar" data-id="' + x.id + '">editar</button> <button class="mini" data-instr="remover" data-id="' + x.id + '">remover</button>'
                    : '<span class="mini-txt">só histórico</span>') + '</td></tr>';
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
    + '<label class="campo" style="width:190px">Prazo p/ compensar feriado (dias) <input id="inPrzC" type="number" min="0" max="365" value="' + (e.params.prazoCompensacaoDias || '') + '"></label>'
    + '<label class="campo">Trabalho aos domingos <select id="inDom"><option value="">não informado</option><option value="sim"' + (e.params.domingoAutorizado ? ' selected' : '') + '>autorizado</option><option value="nao"' + (e.params.domingoVedado ? ' selected' : '') + '>vedado</option></select></label>'
    + '<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="inFer"' + (e.params.feriadoAutorizado ? ' checked' : '') + '> Trabalho em feriados autorizado (só CCT)</label>'
    + campo('inLeiMun', 'Lei/decreto municipal do comércio em feriado', e.params.leiMunicipalFeriado, 'style="min-width:240px"')
    + '<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="inIntv"' + (e.params.intervaloReduzido ? ' checked' : '') + '> Intervalo reduzido a 30 min (art. 611-A, III)</label></div>'
    + '<div class="linha mini-txt" id="inRevogaBox"><b>Só para aditivo — revoga do principal:</b> ' + PARAMS_BOOL.map(function (k) { return '<label style="display:inline-flex;gap:4px;align-items:center;margin-right:10px"><input type="checkbox" class="inRevoga" value="' + k + '"' + ((e.revoga || []).indexOf(k) !== -1 ? ' checked' : '') + '> ' + esc((PARAMS_CCT.filter(function (p) { return p.k === k; })[0] || {}).t || k) + '</label>'; }).join('') + '</div>'
    + '<div class="linha mini-txt"><b>Cláusulas de jornada/descanso que esta versão NÃO suporta</b> (marque se o instrumento tiver; com qualquer uma, ele fica só para simulação): ' + CLAUSULAS_NAO_SUPORTADAS.map(function (t) { return '<label style="display:inline-flex;gap:4px;align-items:center;margin-right:10px"><input type="checkbox" class="inNS" value="' + esc(t) + '"' + ((e.naoSuportados || []).indexOf(t) !== -1 ? ' checked' : '') + '> ' + esc(t) + '</label>'; }).join('') + '</div>'
    + campo('inObs', 'Observações do DP', e.params.obs, 'style="width:100%"')
    + '<div class="linha"><button class="bt ambar" data-instr="salvar">' + (INSTR_EDIT ? 'Salvar alterações (volta para revisão)' : 'Cadastrar (em revisão)') + '</button>'
    + (INSTR_EDIT ? '<button class="bt linha2" data-instr="cancelar">Cancelar edição</button>' : '') + '</div>'
    + '<p class="mini-txt">Todo cadastro entra "em revisão". A validação registra o nome de quem conferiu (registro declarativo: esta versão offline não tem login nem perfis de acesso; combine internamente que só o DP faça isso) e exige confirmar que o instrumento abrange <b>todos</b> os trabalhadores e estabelecimentos (sem isso, só simulação). A validação exige vigência, categoria, território, fonte e cláusulas (e, no aditivo, o instrumento principal). Instrumento validado não é editado: crie uma <b>nova versão</b> — a antiga fica no histórico e passa a "substituído" quando a nova for validada. O nome digitado é um registro, não uma assinatura nem autenticação. Aditivo que começa ou termina no meio do mês bloqueia a competência até o DP confirmar.</p>'
    + htmlCatalogoParams() + htmlPacoteCCT();
  pi.innerHTML = h;
}
function lerFormInstrumento() {
  function v(id) { return el('#' + id).value; }
  return novoInstrumento({ id: INSTR_EDIT || undefined, tipo: v('inTipo'), paiId: v('inTipo') === 'ADITIVO' ? sId(v('inPai')) || '' : '', registro: sTxt(v('inReg'), 80), categoria: sTxt(v('inCat'), 120), territorio: sTxt(v('inTer'), 200),
    ini: sData(v('inIni')), fim: sData(v('inFim')), sindLaboral: sTxt(v('inSL'), 160), sindPatronal: sTxt(v('inSP'), 160), fonte: sTxt(v('inFonte'), 300),
    clausulas: sTxt(v('inCl'), 600), consultadoEm: sData(v('inCons')), status: 'em_revisao',
    params: { regimeCompensatorio: el('#inReg2').checked, jornadaDiariaMax: sNum(v('inJor'), 0, 12, 0), prazoDivulgacaoDias: sNum(v('inPrazo'), 0, 60, 0),
              prazoCompensacaoDias: sNum(v('inPrzC'), 0, 365, 0),
              domingoAutorizado: v('inDom') === 'sim', domingoVedado: v('inDom') === 'nao', feriadoAutorizado: el('#inFer').checked, leiMunicipalFeriado: sTxt(v('inLeiMun'), 160), intervaloReduzido: el('#inIntv').checked, obs: sTxt(v('inObs'), 300) },
    revoga: v('inTipo') === 'ADITIVO' ? Array.prototype.filter.call(document.querySelectorAll('.inRevoga'), function (x) { return x.checked; }).map(function (x) { return x.value; }) : [],
    naoSuportados: Array.prototype.filter.call(document.querySelectorAll('.inNS'), function (x) { return x.checked; }).map(function (x) { return x.value; }) });
}
function acaoInstrumento(acao, id) {
  // Y06: toda alteração de instrumento é transacional (nada de "validado" só na memória)
  if (['cancelar', 'editar'].indexOf(acao) !== -1) { INSTR_EDIT = acao === 'editar' ? id : ''; desenharRegras(); return ''; }
  var editAntes = INSTR_EDIT;
  var final = ['validar', 'naoaplicavel', 'retirar'].indexOf(acao) !== -1;
  var e = transacao(function () { return acaoInstrumentoAlterar(acao, id); }, acao === 'validar' ? 'a validação do instrumento' : acao === 'salvar' || acao === 'novaversao' || acao === 'remover' ? 'a alteração do instrumento' : 'a decisão do DP sobre o instrumento', final);
  if (e) INSTR_EDIT = editAntes;
  desenharRegras(); desenharBarraComp();
  return e;
}
function acaoInstrumentoAlterar(acao, id) {
  ST.instrumentos = (ST.instrumentos || []).map(copiaJSON);   // estado candidato: os objetos anteriores ficam intactos se a transação for desfeita
  var L = ST.instrumentos, x = L.filter(function (i) { return i.id === id; })[0], nome;
  if (acao === 'salvar') {
    var n = lerFormInstrumento();
    if (n.ini && n.fim && n.ini > n.fim) return 'a vigência termina antes de começar';
    if (INSTR_EDIT) {
      var old = L.filter(function (i) { return i.id === INSTR_EDIT; })[0];
      if (old && old.status !== 'em_revisao') return 'instrumento validado ou substituído não é editado no lugar: use "nova versão"';
      if (old) { n.fixture = old.fixture; n.versao = old.versao; n.versaoDe = old.versaoDe; n.criadoEm = old.criadoEm; n.origem = old.origem; n.pacoteId = old.pacoteId; n.proveniencia = old.proveniencia; n.id = old.id; }
      ST.instrumentos = L.map(function (i) { return i.id === INSTR_EDIT ? n : i; });
    } else ST.instrumentos.push(n);
    INSTR_EDIT = '';
  } else if (acao === 'cancelar') INSTR_EDIT = '';
  else if (acao === 'editar') INSTR_EDIT = id;
  else if (acao === 'remover') { if (x && x.status !== 'em_revisao') return 'instrumento validado fica no histórico: use "retirar"'; if (!confirm('Remover este rascunho de instrumento?')) return ''; ST.instrumentos = L.filter(function (i) { return i.id !== id; }); }
  else if (acao === 'novaversao' && x) {
    var nv = novoInstrumento(JSON.parse(JSON.stringify(Object.assign({}, x, { id: novoId(), status: 'em_revisao', validador: '', validadoEm: '', escopoTotal: false, versaoDe: x.id, substituidoPor: '', versao: String((parseInt(x.versao, 10) || 1) + 1), criadoEm: new Date().toISOString(), fixture: false }))));
    ST.instrumentos.push(nv); INSTR_EDIT = nv.id;
  } else if (acao === 'retirar' && x) {
    nome = prompt('Retirar este instrumento (ele deixa de valer e fica no histórico). Nome do responsável do DP:');
    if (!nome || !String(nome).trim()) return 'retirada cancelada: o nome é obrigatório';
    x.status = 'retirado'; x.params.obs = sTxt((x.params.obs ? x.params.obs + ' · ' : '') + 'retirado por ' + String(nome).trim() + ' em ' + brIso(hojeIso()), 300);
  }
  else if (acao === 'naoaplicavel' && x) {
    // Y03: o DP declara que o candidato NÃO se aplica a esta empresa (sem cancelar o instrumento vigente)
    if (x.status !== 'em_revisao' && !(instrumentoDeTeste(x) && !ST.demo)) return 'só um instrumento em revisão (ou de pacote de teste) pode ser declarado não aplicável';
    var mot = prompt('Por que ' + (x.registro || 'este instrumento') + ' NÃO se aplica a esta empresa? (obrigatório — ex.: categoria ou território diferente, conferido no Mediador)');
    if (!mot || !String(mot).trim()) return 'declaração cancelada: a justificativa é obrigatória';
    nome = prompt('Nome do responsável do DP:');
    if (!nome || !String(nome).trim()) return 'declaração cancelada: o nome é obrigatório';
    x.status = 'nao_aplicavel'; x.naoAplicavel = { validador: sTxt(String(nome).trim(), 80), motivo: sTxt(String(mot).trim(), 200), em: hojeIso(), escopo: 'empresa inteira, toda a vigência do instrumento' };
  }
  else if (acao === 'validar' && x) {
    if (instrumentoDeTeste(x) && !ST.demo) return 'instrumento vindo de pacote de TESTE não pode ser validado numa empresa comum (só na empresa de demonstração)';
    if (!x.ini || !x.fim) return 'informe início e fim da vigência antes de validar';
    if (x.naoSuportados && x.naoSuportados.length) return 'o instrumento tem cláusula não suportada nesta versão (' + x.naoSuportados.join(', ') + '): fica só para simulação';
    var fe = faltasEvidencia(Object.assign({}, x, { validador: 'x', escopoTotal: true }));
    if (fe.length) return 'evidência mínima incompleta: ' + fe.join(', ');
    if (x.tipo === 'ADITIVO' && !L.some(function (i) { return i.id === x.paiId && i.tipo !== 'ADITIVO'; })) return 'vincule o aditivo ao instrumento principal antes de validar';
    if (x.naoSuportados && x.naoSuportados.length) return 'o instrumento tem cláusula não suportada nesta versão (' + x.naoSuportados.join(', ') + '): fica só para simulação';
    if (x.tipo !== 'ADITIVO') {
      if (!confirm('Abrangência (enquadramento único): o DP confirma que ' + (x.registro || 'este instrumento') + ' (' + x.categoria + ' — ' + x.territorio + ') abrange TODOS os trabalhadores e TODOS os estabelecimentos desta empresa?\n\nSe houver outra categoria ou estabelecimento fora dele, clique em Cancelar: o instrumento fica em revisão e só serve para simulação.')) return 'abrangência não confirmada: o instrumento continua em revisão (só simulação)';
      x.escopoTotal = true;
    }
    var imp = impactoInstrumento(x);
    nome = prompt((imp ? imp + '\n\n' : '') + 'Nome do responsável do DP que validou os parâmetros deste instrumento:');
    if (!nome || !String(nome).trim()) { if (x.tipo !== 'ADITIVO') x.escopoTotal = false; return 'validação cancelada: o nome do responsável é obrigatório'; }
    // Y02: renovação (a nova começa depois do fim da anterior) NÃO mexe na anterior — ela continua valendo na própria vigência.
    // Substituição dentro da vigência da anterior só com decisão motivada do DP, e só a partir do início da nova.
    var ant = x.versaoDe ? L.filter(function (o) { return o.id === x.versaoDe && o.status === 'validado'; })[0] : null;
    if (ant && x.ini <= ant.fim) {
      var desde = x.ini > ant.ini ? x.ini : ant.ini;
      if (!confirm('SUBSTITUIÇÃO RETROATIVA: a nova versão começa em ' + brIso(x.ini) + ', dentro da vigência da anterior (' + brIso(ant.ini) + '–' + brIso(ant.fim) + ').\n\n'
          + 'A anterior deixará de valer a partir de ' + brIso(desde) + '; os meses antes disso continuam com ela. ' + (imp || '') + '\n\nConfirmar a substituição a partir de ' + brIso(desde) + '?')) return 'substituição retroativa não confirmada: a nova versão continua em revisão';
      var motR = prompt('Motivo da substituição retroativa (obrigatório — ex.: correção do registro no Mediador):');
      if (!motR || !String(motR).trim()) return 'substituição retroativa cancelada: o motivo é obrigatório';
      x.retroativo = { motivo: sTxt(String(motR).trim(), 200), desde: desde, por: sTxt(String(nome).trim(), 80), em: hojeIso() };
      ant.status = 'substituido'; ant.substituidoPor = x.id; ant.substituidoDesde = desde;
    } else if (ant) ant.substituidoPor = '';   // renovação: anterior intacta (encerra no próprio fim)
    x.status = 'validado'; x.validador = sTxt(String(nome).trim(), 80); x.validadoEm = hojeIso();
  } else if (acao === 'fixture') { if (!ST.demo) return 'a fixture só pode ser carregada na empresa de demonstração'; ST.instrumentos = ST.instrumentos.concat(fixtureCCTTangara()); }
  if ((ST.instrumentos || []).length > LIM.instrumentos) return 'limite de ' + LIM.instrumentos + ' instrumentos coletivos por empresa atingido: salve um backup e remova rascunhos antigos antes de criar outro';
  return '';
}

/** N10: competências já geradas/revisadas que a vigência do instrumento alcança (impacto antes de validar). */
function impactoInstrumento(x) {
  if (!x.ini || !x.fim) return '';
  var ks = {}; Object.keys(ST.meses || {}).concat(Object.keys(ST.revisoes || {})).forEach(function (k) { var a = fmtData(+k.slice(0, 4), +k.slice(5, 7), 1), b = fmtData(+k.slice(0, 4), +k.slice(5, 7), diasNoMes(+k.slice(0, 4), +k.slice(5, 7))); if (a <= x.fim && b >= x.ini) ks[k] = true; });
  var l = Object.keys(ks).sort();
  if (!l.length) return 'Impacto: nenhuma competência gerada dentro da vigência.';
  return 'Impacto: ' + l.length + ' competência(s) já gerada(s) na vigência (' + l.map(function (k) { var rv = revisoesDe(+k.slice(0, 4), +k.slice(5, 7)).filter(function (r) { return r.status === 'revisada'; }).length; return k.slice(5, 7) + '/' + k.slice(0, 4) + (rv ? ' revisada' : ''); }).join(', ') + '): elas ficarão DESATUALIZADAS e precisarão ser geradas e revisadas de novo.';
}
/** N02: o que o app aplica de cada parâmetro coletivo. */
function htmlCatalogoParams() {
  return '<details style="margin-top:8px"><summary class="mini-txt"><b>O que o app aplica de cada parâmetro</b></summary><table class="mini-txt" style="margin-top:6px"><thead><tr><th>Parâmetro</th><th>Uso</th><th>Efeito</th></tr></thead><tbody>'
    + PARAMS_CCT.map(function (p) { return '<tr><td>' + esc(p.t) + '</td><td>' + (p.uso === 'aplicado' ? '<span class="pill pill-ok">aplicado</span>' : '<span class="pill pill-neutro">informativo</span>') + '</td><td>' + esc(p.como) + '</td></tr>'; }).join('')
    + CLAUSULAS_NAO_SUPORTADAS.map(function (t) { return '<tr><td>' + esc(t) + '</td><td><span class="pill pill-vi">não suportado</span></td><td>instrumento com esta cláusula não pode ser validado (só simulação)</td></tr>'; }).join('')
    + '</tbody></table></details>';
}
/** Registros nominais do DP (8h24 na transição, instituição da 12x36, exceção de comércio em feriado, prazo de compensação). */
function htmlRegistrosDP(enq) {
  var itens = [['r84', 'confirma8h24', 'Jornada de 8h24 na 1ª etapa (16/12/2026–15/12/2027) sem instrumento coletivo', 'FAQ MTE item 15: 42h em 5 dias iguais de 8h24, se não houver CCT/ACT com outra distribuição. O DP confirma contrato, categoria e condições. Não é aplicada automaticamente.'],
               ['r1236', 'inst12x36', 'Instituição da 12x36', 'Acordo individual escrito, CCT ou ACT (art. 59-A da CLT). Sem este registro, quem está na 12x36 fica pendente (P09).'],
               ['rfer', 'excFeriadoComercio', 'Comércio em feriado sem cláusula de CCT', 'Só para exceção específica conferida pelo DP (ex.: atividade autorizada e lei municipal). Pagar em dobro não autoriza abrir.'],
               ['rprz', 'prazoFeriado', 'Prazo de compensação de feriado', 'Quando a CCT/ACT validada não traz o prazo: o DP informa o prazo (dias) e a base. Sem prazo comprovado, feriado compensado fica pendente (P04).']];
  return '<div class="cartao-acao" style="margin-top:10px"><h3>Registros do DP</h3><ul style="margin:0;padding-left:18px">' + itens.map(function (i) {
    var r = enq[i[1]];
    var vig = r && r.ini && r.fim, c0 = compSelecionada(), vale = registroDPValido(r, c0.ano, c0.mes);
    return '<li style="margin:6px 0"><b>' + esc(i[2]) + ':</b> ' + (r && r.validador ? '<span class="pill ' + (vale ? 'pill-ok' : 'pill-pend') + '">' + (vale ? 'registrado' : vig ? 'fora da vigência nesta competência' : 'sem vigência — não vale') + '</span> ' + esc(r.validador) + (r.validadoEm ? ', ' + brIso(r.validadoEm) : '') + (vig ? ' · vigência ' + brIso(r.ini) + '–' + brIso(r.fim) : '') + (r.setores && r.setores.length ? ' · setores: ' + esc(r.setores.join(', ')) : ' · empresa inteira') + (r.dias ? ' · ' + r.dias + ' dia(s)' : '') + (r.base ? ' · ' + esc(r.base) : '') + ' <button class="mini" data-enq="des' + i[0] + '">desfazer</button>'
      : '<span class="pill pill-neutro">não registrado</span> <button class="mini" data-enq="' + i[0] + '">registrar…</button>') + '<div class="mini-txt">' + esc(i[3]) + '</div></li>';
  }).join('') + '</ul></div>';
}
