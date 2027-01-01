/* ========================================================================
   OPERAÇÃO DO GERENTE — visão geral, barra de competência, filtros da
   escala, revisões, visão diária do setor, lista do dia no celular,
   geração sem congelar a tela e empresa de demonstração.
   (Ordem complementar: UX-02, UX-08, UX-09, UX-11, UX-13; seções 5.2 a 5.4)
   ======================================================================== */

function compSelecionada() { return { ano: parseInt(el('#ano').value, 10), mes: parseInt(el('#mes').value, 10) }; }
function ativosNaCompetencia(ano, mes) { return ST.equipe.filter(function (f) { return periodoContrato(f, ano, mes); }); }

/* ------------------------------------------------ barra de competência */
function desenharBarraComp() {
  var b = el('#barraComp'); if (!b) return;
  var c = compSelecionada(); if (!c.ano || !c.mes) { b.innerHTML = ''; return; }
  var a = ST.atual, sit = situacaoInstrumentos(c.ano, c.mes);
  var mesmo = a && a.ano === c.ano && a.mes === c.mes;
  var st = mesmo ? statusEfetivo(a) : '';
  b.innerHTML = '<span>Empresa: <b>' + esc(EMPRESA.nome || '—') + '</b>' + (ST.demo ? ' <span class="pill pill-al">DEMONSTRAÇÃO — dados fictícios</span>' : '') + '</span>'
    + '<span>Competência: <select id="barMes" aria-label="Mês da competência">' + MESES.map(function (m, i) { return '<option value="' + (i + 1) + '"' + (i + 1 === c.mes ? ' selected' : '') + '>' + m + '</option>'; }).join('') + '</select>'
        + ' <input id="barAno" type="number" min="2000" max="2100" value="' + c.ano + '" style="width:80px" aria-label="Ano da competência"></span>'
    + '<span>Escala: ' + (mesmo ? '<span class="pill ' + ({ apto: 'pill-ok', pendente: 'pill-pend', conflito: 'pill-al' }[st] || 'pill-vi') + '">' + esc(STATUS_ROTULO[st] || st) + '</span>'
        + ' <span class="pill ' + (marcaPrincipal(a) ? 'pill-pend' : 'pill-ok') + '" title="Estado da revisão">rev. ' + (a.rev || '—') + ' · ' + esc(rotuloDivulgacao(a)) + '</span>' : '<span class="pill pill-neutro">não gerada</span>') + '</span>'
    + '<span>Instrumento coletivo: <span class="pill ' + (enquadramentoOk(sit) ? 'pill-ok' : 'pill-pend') + '">' + esc(ROTULO_ENQ[sit.estado]) + '</span></span>'
    + '<button class="bt ambar acao" data-gerar="1">' + (mesmo ? 'Gerar nova revisão' : 'Gerar escala') + '</button>';
  b.onchange = function (ev) {
    var t = ev.target, alvo = t.id === 'barMes' ? el('#mes') : t.id === 'barAno' ? el('#ano') : null;
    if (!alvo) return;
    alvo.value = t.value; alvo.dispatchEvent(new Event('change', { bubbles: true }));
    desenharBarraComp();
  };
}

/* ------------------------------------------------ visão geral (cartões com ação) */
/**
 * Assistente curto de primeiro uso (UX RC2.3): oito passos com estado real
 * calculado do cadastro — nada é marcado como feito sem o dado existir.
 */
function primeirosPassos(c) {
  var eq = ST.equipe, k = chaveComp(c.ano, c.mes), a = ST.atual, mesmo = a && a.ano === c.ano && a.mes === c.mes;
  var pa = c.mes === 1 ? { ano: c.ano - 1, mes: 12 } : { ano: c.ano, mes: c.mes - 1 };
  var precisa = ativosNaCompetencia(c.ano, c.mes).filter(function (f) { return precisaBase(f, c.ano, c.mes); }).length;
  var ref = precisa ? historicoReferencia(pa.ano, pa.mes) : null, histOk = !precisa || (ref && (ref.origem === 'revisada' || ref.origem === 'base_real'));
  var sit = situacaoInstrumentos(c.ano, c.mes), revs = revisoesDe(c.ano, c.mes), ult = revs[revs.length - 1];
  return [
    { t: 'Empresa', acao: 'Informar empresa e cidade', d: 'nome da empresa e cidade/UF (feriados locais)', ok: !!(EMPRESA.nome && ST.local && ST.local.uf), ir: 'cadastro' },
    { t: 'Setores', acao: 'Cadastrar os setores', d: 'dias de funcionamento, mínimo de pessoas, almoço', ok: Object.keys(ST.setores).length > 0, ir: 'setores' },
    { t: 'Equipe', acao: 'Cadastrar ou importar a equipe', d: 'cadastrar ou importar a planilha modelo', ok: eq.length > 0, ir: 'equipe' },
    { t: 'Histórico anterior', acao: 'Informar/confirmar histórico anterior', d: precisa ? precisa + ' pessoa(s) já trabalhavam antes de ' + MESES[c.mes - 1] + ': confirme a revisão de ' + MESES[pa.mes - 1] + ' ou registre a base real (aba Equipe) — nunca invente escala passada' : 'ninguém com contrato anterior ao mês', ok: eq.length > 0 && !!histOk, ir: 'equipe' },
    { t: 'CCT/ACT, local e feriados', acao: 'Informar CCT/ACT e feriados', d: 'convenção (ou "sem instrumento" confirmado pelo DP) e calendário do mês', ok: ['vigente', 'sem_instrumento'].indexOf(sit.estado) !== -1, ir: 'regras' },
    { t: 'Gerar a escala', acao: 'Gerar a escala', d: 'aba Escala → Gerar escala', ok: !!mesmo, ir: 'gerar' },
    { t: 'Resolver pendências', acao: 'Ver o que impede a revisão', d: 'violação, pendência e conflito impedem a revisão', ok: !!(mesmo && !bloqueioRevisao(a)), ir: 'escala' },
    { t: 'Revisar e divulgar', acao: 'Revisar e registrar a divulgação', d: 'DP marca como revisada e registra a divulgação', ok: !!(ult && ult.status === 'revisada' && ult.divulgadaEm && !ult.importada), ir: 'escala' }
  ];
}
/* Y09: assistente COMPACTO — mostra só o passo atual e o progresso; a lista completa fica sob demanda. */
function htmlPrimeirosPassos(pp, vazio) {
  var prox = pp.filter(function (x) { return !x.ok; })[0], feitos = pp.filter(function (x) { return x.ok; }).length, n = pp.indexOf(prox) + 1;
  return '<div class="cartao-acao passos" style="max-width:820px"><h3>' + (vazio ? 'Primeiro acesso' : 'Próximo passo') + ' — ' + feitos + ' de ' + pp.length + ' concluídos</h3>'
    + '<div class="pp-barra" role="progressbar" aria-valuemin="0" aria-valuemax="' + pp.length + '" aria-valuenow="' + feitos + '" aria-label="Passos concluídos"><span style="width:' + Math.round(feitos / pp.length * 100) + '%"></span></div>'
    + '<p class="pp-atual"><b>Passo ' + n + ': ' + esc(prox.t) + '</b><br><span class="mini-txt">' + esc(prox.d) + '</span></p>'
    + '<button class="bt ambar" ' + (prox.ir === 'gerar' ? 'data-gerar="1"' : 'data-ir="' + prox.ir + '"') + '>' + esc(prox.acao || prox.t) + '</button>'
    + '<details class="pp-todos"><summary>Ver todos os passos</summary><ol class="lista-passos">'
    + pp.map(function (x) { return '<li class="' + (x.ok ? 'ok' : x === prox ? 'prox' : '') + '"><span class="pp-m" aria-hidden="true">' + (x.ok ? '✓' : x === prox ? '›' : '·') + '</span><b>' + esc(x.t) + '</b> <span class="mini-txt">' + esc(x.d) + '</span>' + (x.ok ? '<span class="sr">(feito)</span>' : '') + '</li>'; }).join('')
    + '</ol></details></div>';
}
/* Y09: depois da preparação, o Resumo guia o gerente para o trabalho do dia a dia. */
function htmlDiaADia(c) {
  return '<div class="cartao-acao passos dia-a-dia" style="max-width:820px"><h3>Dia a dia</h3><ol class="lista-passos">'
    + '<li><span class="pp-m">1</span><b>Quem trabalha hoje</b> <span class="mini-txt">aba Escala → clique no dia (lista por setor)</span></li>'
    + '<li><span class="pp-m">2</span><b>Imprevisto (falta, troca)</b> <span class="mini-txt">copie a revisão como rascunho, ajuste o dia com o motivo e peça a revisão do DP</span></li>'
    + '<li><span class="pp-m">3</span><b>Mural</b> <span class="mini-txt">Relatórios → Mural da empresa ou do setor (sem dados pessoais sensíveis)</span></li>'
    + '<li><span class="pp-m">4</span><b>Próximo mês</b> <span class="mini-txt">gere ' + esc(MESES[c.mes % 12]) + ' com antecedência; a continuidade usa este mês revisado</span></li>'
    + '<li><span class="pp-m">5</span><b>Backup</b> <span class="mini-txt">salve um backup em arquivo toda semana (Parâmetros → Salvar backup). Ele contém dados pessoais: guarde em pasta restrita.</span></li>'
    + '</ol><button class="bt linha2" data-ir="escala">Abrir a escala</button></div>';
}
function desenharResumo() {
  if (!el('#painelResumo')) return;
  var c = compSelecionada(), a = ST.atual, eq = ST.equipe;
  var mesmo = a && a.ano === c.ano && a.mes === c.mes;
  var h = '<div class="res-topo"><h2>Visão geral</h2>'
    + '<button class="bt linha2" data-demo="1" title="Cria uma empresa separada, só com dados fictícios, para ver como fica. Depois pode excluir.">Ver empresa exemplo</button>'
    + '</div>';
  if (!EMPRESA.nome) h += '<div class="cartao-acao" style="max-width:820px;border-left:4px solid var(--ambar)"><h3>Comece cadastrando a empresa</h3>'
    + '<p class="mini-txt">O app está em branco. Informe nome, CNPJ, cidade/UF e responsável e clique em <b>Salvar empresa</b>. Depois cadastre setores e equipe (ou importe a planilha modelo). '
    + 'Quer só ver como fica? Use <b>Ver empresa exemplo</b>: ela é separada, com dados fictícios, e pode ser excluída depois.</p>'
    + '<button class="bt ambar" data-cadastro="1">Cadastrar empresa</button></div>';
  var pp = primeirosPassos(c);
  if (pp.some(function (x) { return !x.ok; })) h += htmlPrimeirosPassos(pp, !eq.length && !Object.keys(ST.setores).length);
  else h += htmlDiaADia(c);
  var uA = usoArmazenamento();
  if (uA.pct >= 50) h += '<div class="cartao-acao" style="max-width:820px;border-left:4px solid var(' + (uA.pct >= 70 ? '--erro-tx' : '--alerta-tx') + ')"><h3>Armazenamento do navegador ' + (uA.pct >= 70 ? 'perto do limite' : 'na metade') + ' (' + uA.pct + '%, todas as empresas)</h3><p class="mini-txt">Salve e verifique um backup. Esta versão não arquiva competências e apagar meses guardados libera pouco espaço. ' + (uA.pct >= 70 ? 'Não cadastre mais pessoas, empresas ou competências neste navegador; acima do limite nenhuma alteração é gravada (o app desfaz e avisa).' : 'Planeje com a NTW antes de passar do limite do piloto.') + '</p><button class="bt linha2" data-ir="params">Ir para Backup</button></div>';
  if (!eq.length && !Object.keys(ST.setores).length) { el('#painelResumo').innerHTML = h; return; }
  var ativos = ativosNaCompetencia(c.ano, c.mes), sit = situacaoInstrumentos(c.ano, c.mes);
  h += '<div class="cartoes-acao">';
  h += cartaoAcao('Pessoas ativas em ' + MESES[c.mes - 1] + '/' + c.ano, ativos.length, ativos.length + ' com contrato no período · ' + Object.keys(ST.setores).length + ' setor(es) cadastrado(s)', 'equipe', 'Ver equipe');
  if (mesmo) {
    var hojeD = new Date(), dRef = (hojeD.getFullYear() === a.ano && hojeD.getMonth() + 1 === a.mes) ? hojeD.getDate() : 1;
    var folg = 0, pres = 0;
    a.linhas.forEach(function (l) { var x = l.codigos[dRef - 1]; if (x && !ehDescanso(x)) pres++; else if (x !== COD.FORA && x !== COD.AUSENTE) folg++; });
    h += cartaoAcao((dRef === hojeD.getDate() && hojeD.getMonth() + 1 === a.mes ? 'Hoje' : 'Dia ' + dRef) + ' (' + ddmm(dataDoDia(a, dRef)) + ')', pres,
      pres + ' escalado(s) para trabalhar · ' + folg + ' de folga/descanso', 'dia:' + dRef, 'Ver quem trabalha');
    var cob = (a.setores || []).filter(function (s) { return s.falta && s.falta.length; });
    h += cartaoAcao('Setores com cobertura insuficiente', cob.length, cob.length ? cob.map(function (s) { return esc(s.setor) + ' (' + s.falta.length + ' dia(s))'; }).join(', ') : 'Nenhum setor abaixo do mínimo cadastrado.', 'escala', 'Ver cobertura');
    var g = contarGraus(a), ger = (a.gerais || []).filter(function (p) { return p.grau === 'pend'; }).length;
    h += cartaoAcao('Pendências de revisão', g.vi + g.pend + g.op + ger, g.vi + ' violação(ões) · ' + (g.pend + ger) + ' pendência(s) de informação · ' + g.op + ' conflito(s) operacional(is) · ' + g.al + ' alerta(s)', 'auditoria', 'Abrir pendências');
  } else {
    h += cartaoAcao('Escala de ' + MESES[c.mes - 1] + '/' + c.ano, '—', 'Ainda não gerada nesta competência.', 'gerar', 'Gerar escala');
  }
  var prox = new Date(c.ano, c.mes, 1), pz = prazoDivulgacao(prox.getFullYear(), prox.getMonth() + 1);
  var pzAtual = prazoDivulgacao(c.ano, c.mes), revA = mesmo ? revisaoAberta(a) : null;
  h += cartaoAcao('Divulgação da escala', pzAtual ? brIso(pzAtual) : '—',
    (pzAtual ? 'Prazo do instrumento validado para ' + MESES[c.mes - 1] + ': divulgar até ' + brIso(pzAtual) + '. ' : 'Nenhum prazo de divulgação cadastrado para ' + MESES[c.mes - 1] + ' (vem da CCT/ACT validada). ')
    + (revA && revA.divulgadaEm ? 'Divulgada em ' + brIso(revA.divulgadaEm) + '.' : (revA && revA.status === 'revisada' ? 'Revisada — registre a divulgação.' : 'Escala ainda não revisada.'))
    + (pz ? ' Próximo mês: até ' + brIso(pz) + '.' : ''), 'relatorios', 'Relatórios e histórico');
  h += cartaoAcao('Instrumento coletivo', ROTULO_ENQ[sit.estado], esc(sit.texto) + ' · Base normativa do app revisada em ' + brIso(NORMAS_CORTE) + '.', 'regras', 'Regras/CCT');
  var lemb = lembretesDatas();
  h += cartaoAcao('Próximas datas', lemb.length ? lemb[0].quando : '—', lemb.map(function (x) { return '<b>' + x.quando + '</b> — ' + esc(x.t); }).join('<br>') || 'Nenhum lembrete.', 'regras', 'Ver plano');
  h += '</div>';
  el('#painelResumo').innerHTML = h;
}
function cartaoAcao(tit, num, txt, alvo, rot) {
  var data = alvo === 'gerar' ? 'data-gerar="1"' : alvo.indexOf('dia:') === 0 ? 'data-dia-setor="' + alvo.slice(4) + '"' : 'data-ir="' + alvo + '"';
  return '<div class="cartao-acao"><h3>' + esc(tit) + '</h3><div class="num">' + esc(String(num)) + '</div><p>' + txt + '</p><button class="bt linha2" ' + data + '>' + esc(rot) + '</button></div>';
}
/** Lembretes informativos (sem transmissão automática). */
function lembretesDatas() {
  var hoje = hojeIso(), out = [];
  if (hoje <= '2027-01-15') out.push({ d: '2027-01-15', quando: '15/01/2027', t: 'eSocial: atualizar os horários contratuais dos vínculos ativos (informativo — o app não transmite nada).' });
  var dP = datasPEC(CONFIG);
  if (dP) { var f2 = fmtData(dP.fase2.getFullYear(), dP.fase2.getMonth() + 1, dP.fase2.getDate()); if (hoje < f2) out.push({ d: f2, quando: brIso(f2), t: 'EC 141, 2ª etapa: limite de 40h semanais.' }); }
  (ST.instrumentos || []).forEach(function (x) { if (x.status === 'validado' && x.fim && x.fim >= hoje && diasEntre(hoje, x.fim) <= 60) out.push({ d: x.fim, quando: brIso(x.fim), t: 'Fim da vigência: ' + (x.registro || TIPOS_INSTR[x.tipo]) + '.' }); });
  return out.sort(function (a, b) { return a.d < b.d ? -1 : 1; });
}

/* ------------------------------------------------ filtros da escala */
var FILTRO = { busca: '', setor: '', turno: '', status: '', periodo: 'mes', visao: 'op' };
function preencherFiltros(a) {
  var setores = {}, turnos = {};
  a.linhas.forEach(function (l) { if (l.setor) setores[l.setor] = true; turnos[l.turno] = true; });
  function opts(sel, mapa, rot, atual) {
    var e = el(sel); if (!e) return;
    e.innerHTML = '<option value="">todos</option>' + Object.keys(mapa).sort().map(function (k) { return '<option value="' + esc(k) + '"' + (k === atual ? ' selected' : '') + '>' + esc(rot ? rot(k) : k) + '</option>'; }).join('');
  }
  opts('#fSetor', setores, null, FILTRO.setor);
  opts('#fTurno', turnos, function (k) { return TURNOS[k] || k; }, FILTRO.turno);
  var semanas = semanasDoMes(a), ep = el('#fPeriodo');
  if (ep) ep.innerHTML = '<option value="mes">mês inteiro</option>' + semanas.map(function (s, i) {
    return '<option value="s' + i + '"' + (FILTRO.periodo === 's' + i ? ' selected' : '') + '>semana ' + (i + 1) + ' (' + s.ini + ' a ' + s.fim + ')</option>'; }).join('');
}
/** Semanas seg–dom dentro do mês: [{ini, fim, dIni, dFim}] (dias do mês). */
function semanasDoMes(a) {
  var out = [], d = 1;
  while (d <= a.dias) {
    var w = diaSemana(a.ano, a.mes, d), fim = Math.min(a.dias, d + ((7 - w) % 7));
    out.push({ dIni: d, dFim: fim, ini: ddmm(dataDoDia(a, d)), fim: ddmm(dataDoDia(a, fim)) });
    d = fim + 1;
  }
  return out;
}
function linhaPassaFiltro(l) {
  if (FILTRO.busca && normTxt(l.nome).indexOf(normTxt(FILTRO.busca)) === -1) return false;
  if (FILTRO.setor && l.setor !== FILTRO.setor) return false;
  if (FILTRO.turno && l.turno !== FILTRO.turno) return false;
  if (FILTRO.status === 'prob' && !l.problemas.length) return false;
  if (FILTRO.status && FILTRO.status !== 'prob' && l.status !== FILTRO.status) return false;
  return true;
}
function diasDoFiltro(a) {
  if (FILTRO.periodo === 'mes') return { ini: 1, fim: a.dias };
  var s = semanasDoMes(a)[+FILTRO.periodo.slice(1)] || null;
  return s ? { ini: s.dIni, fim: s.dFim } : { ini: 1, fim: a.dias };
}

/* ------------------------------------------------ barra de revisão */
function desenharBarraRev() {
  var b = el('#barraRev'), a = ST.atual; if (!b || !a) return;
  var r = revisaoAberta(a), ro = somenteLeitura(a), mot = ro ? [] : motivosBloqueio(a), bloq = mot.map(function (x) { return x.txt; }).join('; ');
  var soOp = mot.length && mot.every(function (x) { return x.tipo === 'op'; });
  var h = '<span class="rev-tag">Revisão ' + (a.rev || '—') + ' · ' + esc(ROTULO_REV[a.revStatus] || 'Rascunho') + '</span>';
  if (r && r.responsavel) h += '<span class="mini-txt">revisada por ' + esc(r.responsavel) + ' em ' + esc(String(r.revisadoEm).slice(0, 10).split('-').reverse().join('/')) + '</span>';
  if (r && r.divulgadaEm) h += '<span class="mini-txt">divulgada em ' + brIso(r.divulgadaEm) + '</span>';
  if (!ro) h += '<button class="bt linha2" data-rev="revisar"' + (bloq ? ' disabled title="' + esc('Não pode: ' + bloq) + '"' : '') + '>Marcar como revisada</button>'
             + (soOp ? '<button class="bt linha2" data-rev="aceitar">Registrar aceite dos conflitos operacionais…</button>' : '')
             + (a.aceiteOp ? '<span class="mini-txt">aceite operacional: ' + esc(a.aceiteOp.responsavel) + ' — ' + esc(a.aceiteOp.motivo) + (aceiteOperacionalValido(a, conflitosOperacionais(a)) ? '' : ' (não vale mais: os conflitos mudaram)') + '</span>' : '')
             + (mot.length ? '<div class="mini-txt motivos-bloq"><b>Para revisar, falta resolver (' + mot.length + '):</b><ul>' + mot.map(function (x) { return '<li>' + esc(x.txt) + '</li>'; }).join('') + '</ul></div>' : '');
  else h += '<span class="pill pill-neutro">Somente leitura</span><button class="bt linha2" data-rev="copiar">Copiar como rascunho</button>';
  if (r && r.importada) h += '<span class="pill pill-pend">importada de backup — não reconfirmada</span>' + (r.status === 'revisada' ? '<button class="bt linha2" data-rev="reconfirmar">Reconfirmar revisão (DP)…</button>' : '');
  if (r && r.hashInvalido) h += '<span class="pill pill-vi">histórico não confere com o hash</span>';
  if (r && r.status === 'revisada' && !r.divulgadaEm && !r.importada) h += '<button class="bt linha2" data-rev="divulgar">Registrar divulgação</button>';
  b.innerHTML = h;
}
function desenharRevisoes() {
  var e = el('#listaRevisoes'); if (!e) return;
  var ks = Object.keys(ST.revisoes || {}).sort().reverse();
  if (!ks.length) { e.innerHTML = '<p class="vazio">Nenhuma revisão ainda. Gere uma escala.</p>'; return; }
  var h = '<table><thead><tr><th>Competência</th><th>Rev.</th><th>Situação</th><th>Criada</th><th>Revisão/divulgação</th><th>Status do auditor</th><th></th></tr></thead><tbody>';
  ks.forEach(function (k) {
    var p = k.split('-');
    ST.revisoes[k].slice().reverse().forEach(function (r) {
      var aberta = ST.atual && ST.atual.ano === +p[0] && ST.atual.mes === +p[1] && ST.atual.rev === r.rev;
      h += '<tr' + (aberta ? ' style="background:#f4f7fc"' : '') + '><td>' + MESES[+p[1] - 1] + '/' + p[0] + '</td><td>' + r.rev + '</td>'
        + '<td><span class="pill ' + ({ revisada: 'pill-ok', substituida: 'pill-neutro' }[r.status] || 'pill-al') + '">' + ROTULO_REV[r.status] + '</span></td>'
        + '<td class="mini-txt">' + esc(String(r.criadoEm).slice(0, 16).replace('T', ' ')) + '<br>' + esc(r.origem || '') + '</td>'
        + '<td class="mini-txt">' + (r.responsavel ? esc(r.responsavel) + ', ' + esc(String(r.revisadoEm).slice(0, 10)) : '—') + (r.divulgadaEm ? '<br>divulgada ' + brIso(r.divulgadaEm) : '') + '</td>'
        + '<td>' + esc(STATUS_ROTULO[r.snap.status] || r.snap.status || '') + '</td>'
        + '<td>' + (aberta ? '<span class="mini-txt">aberta</span>' : '<button class="mini" data-abrir-rev="' + k + '|' + r.rev + '">Abrir</button>') + '</td></tr>';
    });
  });
  var pod = Object.keys(ST.revPodadas || {}).filter(function (k) { return ST.revPodadas[k]; });
  e.innerHTML = h + '</tbody></table><p class="mini-txt">Retenção: revisadas e substituídas nunca são apagadas automaticamente (até ' + LIM_REV_DURO + ' por competência; acima disso a operação é recusada antes de perder dado). Rascunhos antigos: ficam os ' + LIM_REV_POR_MES + ' mais recentes por competência e os descartados são contados aqui. O armazenamento do navegador tem cota e depende do perfil e do caminho do arquivo: guarde backups em arquivo (eles contêm dados pessoais).'
    + (pod.length ? ' Rascunhos antigos descartados: ' + pod.map(function (k) { return k + ' (' + ST.revPodadas[k] + ')'; }).join(', ') + '.' : '') + '</p>';
}

/* ------------------------------------------------ visão diária do setor */
function htmlDiaSetores(a, d) {
  var dataIso = fmtData(a.ano, a.mes, d), fer = a.feriados.indexOf(dataIso) !== -1;
  var grupos = {}, ordem = [];
  a.linhas.forEach(function (l) { var k = l.setor || '(sem setor)'; if (!grupos[k]) { grupos[k] = []; ordem.push(k); } grupos[k].push(l); });
  var h = '<p class="mini-txt">' + DIAS_SEMANA[diaSemana(a.ano, a.mes, d)] + ', ' + ddmm(dataDoDia(a, d)) + (fer ? ' — ' + esc(descricaoFeriado(dataIso)) : '') + '. Projeção da escala: não comprova presença.</p>';
  ordem.sort().forEach(function (k) {
    var g = grupos[k], trab = [], desc = [], ind = [];
    g.forEach(function (l) {
      var c = l.codigos[d - 1];
      if (c === COD.FORA) ind.push(esc(l.nome) + ' — fora do período do contrato');
      else if (c === COD.AUSENTE) ind.push(esc(l.nome) + ' — indisponível');
      else if (c && !ehDescanso(c)) trab.push('<b>' + esc(l.nome) + '</b> — ' + (l.horario && l.escala !== '12x36' ? esc(l.horario.ini + '–' + l.horario.fim) + (l.horario.almoco ? ' · intervalo ' + esc(l.horario.almoco) : '') : esc(TURNOS[c] || c)));
      else desc.push(esc(l.nome) + ' — ' + esc((ROTULO_COD[c] || [c])[0]));
    });
    var cs = configDoSetor(k), min = cs ? (+cs.min || 0) : 0;
    var alm = (a.almocoTemporal || []).filter(function (x) { return x.setor === k && x.dias && x.dias.indexOf(d) !== -1; });
    h += '<div class="dia-setor"><h4>' + esc(k) + ' · ' + trab.length + ' trabalhando' + (min ? ' de ' + min + ' exigido(s)' : '')
      + (min && trab.length < min ? ' <span class="pill pill-vi">falta ' + (min - trab.length) + '</span>' : (min ? ' <span class="pill pill-ok">mínimo atendido</span>' : '')) + '</h4>'
      + '<div class="mini-txt"><b>Quem trabalha</b></div><ul>' + (trab.length ? trab.map(function (x) { return '<li>' + x + '</li>'; }).join('') : '<li>ninguém</li>') + '</ul>'
      + '<div class="mini-txt"><b>Quem descansa</b></div><ul>' + (desc.length ? desc.map(function (x) { return '<li>' + x + '</li>'; }).join('') : '<li>ninguém</li>') + '</ul>'
      + (ind.length ? '<div class="mini-txt"><b>Indisponíveis</b></div><ul>' + ind.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' : '')
      + (alm.length ? '<p class="mini-txt" style="color:var(--alerta-tx)">Almoço: ' + esc(alm.map(function (x) { return x.txt || 'setor sem cobertura em parte do intervalo'; }).join(' ')) + '</p>' : '')
      + '</div>';
  });
  return h;
}
function abrirDiaSetores(d) {
  var a = ST.atual; if (!a) return;
  d = Math.max(1, Math.min(a.dias, d));
  var p = el('#painelDia');
  p.innerHTML = '<div class="pd-topo"><h2 id="pdTitulo">Dia ' + ddmm(dataDoDia(a, d)) + ' por setor</h2>'
    + '<div><button class="mini" data-dia-setor="' + (d - 1) + '"' + (d === 1 ? ' disabled' : '') + ' aria-label="Dia anterior">‹</button> '
    + '<button class="mini" data-dia-setor="' + (d + 1) + '"' + (d === a.dias ? ' disabled' : '') + ' aria-label="Próximo dia">›</button> '
    + '<button class="mini" data-fechar-dia="1" aria-label="Fechar painel">Fechar ×</button></div></div><div class="pd-corpo">' + htmlDiaSetores(a, d) + '</div>';
  abrirPainelLateral(p);
}
function abrirPainelLateral(p) {
  if (!p.classList.contains('aberto')) ULTIMO_FOCO = document.activeElement;
  p.classList.add('aberto'); p.setAttribute('aria-hidden', 'false'); p.setAttribute('role', 'dialog'); p.setAttribute('aria-labelledby', 'pdTitulo');
  var f = p.querySelector('[data-fechar-dia]') || p.querySelector('button'); if (f) f.focus();
}

/* ------------------------------------------------ lista do dia no celular */
var DIA_MOBILE = 1;
function desenharListaMobile() {
  var e = el('#listaDiaMobile'), a = ST.atual; if (!e || !a) return;
  DIA_MOBILE = Math.max(1, Math.min(a.dias, DIA_MOBILE));
  e.innerHTML = '<div class="linha" style="align-items:center;gap:8px"><button class="bt linha2" data-dia-mob="' + (DIA_MOBILE - 1) + '"' + (DIA_MOBILE === 1 ? ' disabled' : '') + ' aria-label="Dia anterior">‹</button>'
    + '<b style="flex:1;text-align:center">' + DS_CURTO[diaSemana(a.ano, a.mes, DIA_MOBILE)] + ' ' + ddmm(dataDoDia(a, DIA_MOBILE)) + '</b>'
    + '<button class="bt linha2" data-dia-mob="' + (DIA_MOBILE + 1) + '"' + (DIA_MOBILE === a.dias ? ' disabled' : '') + ' aria-label="Próximo dia">›</button></div>'
    + htmlDiaSetores(a, DIA_MOBILE);
}

/* ------------------------------------------------ geração sem congelar a tela */
var GER_WORKER = null;
/** Cria um Web Worker a partir do próprio código do app (blob: funciona em file://, sem rede). */
function criarWorker() {
  var s = document.querySelector('script:not([src])'); if (!s || typeof Worker === 'undefined' || typeof Blob === 'undefined') return null;
  var stub = 'var __el=function(){return{value:"",textContent:"",innerHTML:"",hidden:false,style:{},dataset:{},classList:{add:function(){},remove:function(){},toggle:function(){},contains:function(){return false}},addEventListener:function(){},querySelectorAll:function(){return[]},querySelector:function(){return null},setAttribute:function(){},appendChild:function(){}}};'
    + 'var document={addEventListener:function(){},querySelector:__el,querySelectorAll:function(){return[]},createElement:__el,body:__el(),documentElement:__el()};var window=self;var localStorage=null;var navigator=self.navigator||{};\n';
  var fim = '\n;self.onmessage=function(ev){var m=ev.data;try{var est=Object.assign({},m.ST,{config:m.CONFIG});aplicarEstado(est);ST.atual=null;'
    + 'Object.keys(CONFIG).forEach(function(k){delete CONFIG[k];});Object.keys(m.CONFIG).forEach(function(k){CONFIG[k]=m.CONFIG[k];});'
    + 'PROGRESSO=function(i,n,t){self.postMessage({prog:i/n,txt:t});};'
    + 'var res=calcularCompetencia(m.ano,m.mes,ST.equipe);delete res.itens;if(res.setorRes)res.setorRes={movidos:new Array(res.setorRes.movidos.length),conflitos:new Array(res.setorRes.conflitos.length)};self.postMessage({prog:0.9,txt:"Analisando cobertura"});'
    + 'var cob=analisarCobertura(res,m.ano,m.mes);var alm=analisarAlmoco(res,m.ano,m.mes);self.postMessage({ok:true,res:JSON.parse(JSON.stringify(res)),cobertura:cob,almoco:alm});}'
    + 'catch(e){self.postMessage({erro:String(e&&e.stack||e)});}};';
  try {
    var url = URL.createObjectURL(new Blob([stub + s.textContent + fim], { type: 'text/javascript' }));
    var w = new Worker(url); URL.revokeObjectURL(url); return w;
  } catch (e) { return null; }
}
/** Gera a competência no worker (com progresso e cancelamento); sem worker, roda direto. */
/**
 * W01/W02/W10 — operação assíncrona com identidade: empresa + impressão do estado + competência.
 * O Worker e o caminho direto usam o MESMO retrato completo (serializarEstado → validarEstado →
 * aplicarEstado), com basesHist, demo, instrumentos, revisões e tudo o que é persistido. Resultado que
 * volta depois de trocar de empresa, mudar dados, cancelar ou iniciar outra geração é DESCARTADO.
 */
var OP_SEQ = 0, OP_ATUAL = null;
function retratoOperacao() { var txt = serializarEstado(); return { txt: txt, digital: hashTxt(txt), empresa: EMPRESA.id }; }
function novaOperacao(tipo, ano, mes) { var r = retratoOperacao(); OP_ATUAL = { id: ++OP_SEQ, tipo: tipo, ano: ano, mes: mes, empresa: r.empresa, digital: r.digital, txt: r.txt }; return OP_ATUAL; }
/** '' = a operação ainda vale; senão o motivo do descarte. */
function operacaoObsoleta(op) {
  if (!op || !OP_ATUAL || OP_ATUAL.id !== op.id) return 'outra operação começou ou esta foi cancelada';
  if (EMPRESA.id !== op.empresa) return 'a empresa aberta mudou';
  if (retratoOperacao().digital !== op.digital) return 'os dados mudaram durante a geração';
  return '';
}
function cancelarOperacoesPendentes() { OP_ATUAL = null; if (GER_WORKER) { try { GER_WORKER.terminate(); } catch (x) {} GER_WORKER = null; } var ov = el('#progressoGer'); if (ov) ov.hidden = true; }
/** Caminho direto (sem Worker): calcula sobre o mesmo retrato, sem efeito colateral no estado vivo. */
function calcularSobreRetrato(est, ano, mes) {
  var vivo = serializarEstado(), atual = ST.atual, cfgVivo = copiaJSON(CONFIG);
  try { aplicarEstado(est); ST.atual = null; var res = calcularCompetencia(ano, mes, ST.equipe); return { res: res, cob: analisarCobertura(res, ano, mes), alm: analisarAlmoco(res, ano, mes) }; }
  finally { aplicarEstado(JSON.parse(vivo)); Object.keys(CONFIG).forEach(function (k) { delete CONFIG[k]; }); Object.assign(CONFIG, cfgVivo); ST.atual = atual; }
}
function gerarAssincrono(ano, mes, pronto) {
  if (GER_WORKER) { try { GER_WORKER.terminate(); } catch (x) {} GER_WORKER = null; }
  var op = novaOperacao('gerar', ano, mes);
  var est = validarEstado(JSON.parse(op.txt)).estado;
  var entrega = function (res, cob, alm) {
    var mot = operacaoObsoleta(op);
    if (mot) { aviso('Resultado da geração DESCARTADO (' + mot + '). Nada foi gravado; gere de novo se precisar.', 'err'); return; }
    OP_ATUAL = null; pronto(res, cob, alm);
  };
  var w = criarWorker();
  if (!w) { var d0 = calcularSobreRetrato(est, ano, mes); entrega(d0.res, d0.cob, d0.alm); return; }
  GER_WORKER = w;
  var ov = el('#progressoGer'); ov.hidden = false; el('#progBarra').style.width = '3%'; el('#progTxt').textContent = 'Preparando ' + ST.equipe.length + ' pessoa(s)…';
  var t0 = Date.now();
  el('#btCancelarGer').focus();
  w.onmessage = function (ev) {
    var m = ev.data;
    if (m.prog != null && !m.ok) { el('#progBarra').style.width = Math.round(m.prog * 100) + '%'; el('#progTxt').textContent = m.txt || ''; return; }
    try { w.terminate(); } catch (x) {} if (GER_WORKER === w) GER_WORKER = null; ov.hidden = true;
    if (m.erro) { if (OP_ATUAL && OP_ATUAL.id === op.id) OP_ATUAL = null; aviso('Falha ao gerar: ' + m.erro.split('\n')[0], 'err'); return; }
    m.res.tempoMs = Date.now() - t0;
    entrega(m.res, m.cobertura, m.almoco);
  };
  w.onerror = function (e) {
    // worker bloqueado pelo navegador: gera no próprio thread
    try { w.terminate(); } catch (x) {}
    if (GER_WORKER === w) GER_WORKER = null; ov.hidden = true;
    if (operacaoObsoleta(op)) return;
    var d1 = calcularSobreRetrato(est, ano, mes); entrega(d1.res, d1.cob, d1.alm);
  };
  // W01/W02: o MESMO retrato completo do caminho direto (EST) — nada de lista parcial de campos
  var stW = Object.assign({}, est); delete stW.config;
  w.postMessage({ ano: ano, mes: mes, opId: op.id, ST: stW, CONFIG: est.config });
}
function cancelarGeracao() {
  cancelarOperacoesPendentes();
  aviso('Geração cancelada. A escala anterior continua como estava.', '');
}

/* ------------------------------------------------ setores independentes */
function criarSetor(nome) {
  nome = sTxt(String(nome || '').trim(), 60);
  if (!nome) return 'informe o nome do setor';
  var k = chaveSetor(nome);
  if (ST.setores[k]) return 'esse setor já existe';
  return transacao(function () { ST.setores[k] = { nome: nome, modelo: '', abertos: [1, 2, 3, 4, 5, 6, 0], min: 0 }; return ''; }, 'o novo setor');
}
function removerSetor(k) {
  if (ST.equipe.some(function (f) { return chaveSetor(f.setor) === k; })) return 'há funcionários neste setor: mude-os de setor antes';
  return transacao(function () { delete ST.setores[k]; return ''; }, 'a remoção do setor');
}

/* ------------------------------------------------ empresa de demonstração */
function usarDemonstracao() {
  var ja = listaEmpresas().filter(function (e) { return /demonstra|empresa exemplo/i.test(e.nome); })[0];
  if (ja) { trocarEmpresa(ja.id); aviso('Empresa exemplo aberta (dados fictícios).', 'ok'); return; }
  salvar();
  var e = novaEmpresa('Empresa exemplo (fictícia)');
  trocarEmpresa(e.id);
  ST.demo = true;
  ST.local = { uf: 'MT', municipio: 'Campo Novo do Parecis (perfil demonstrativo)', cnae: '4711-3/02', atividade: 'Supermercado (fictício)', confirmados: {} };
  ST.instrumentos = fixtureCCTTangara();
  var nomes = ['Ana Demo', 'Bruno Demo', 'Carla Demo', 'Diego Demo', 'Elisa Demo', 'Fábio Demo', 'Gabi Demo', 'Hugo Demo', 'Íris Demo'];
  [['Caixa', 'supermercado', 2], ['Reposição', 'supermercado', 1], ['Administrativo', 'escritorio', 0]].forEach(function (s) {
    ST.setores[chaveSetor(s[0])] = { nome: s[0], modelo: s[1], abertos: abertosDe(modeloSetor(s[1]).dias), min: s[2] };
  });
  nomes.forEach(function (n, i) {
    var setor = i < 4 ? 'Caixa' : i < 7 ? 'Reposição' : 'Administrativo';
    ST.equipe.push({ id: novoId(), matricula: 9001 + i, nome: n, cargo: setor === 'Caixa' ? 'Operador(a) de caixa' : setor === 'Reposição' ? 'Repositor(a)' : 'Assistente administrativo',
                     turno: i % 2 ? 'T' : 'M', sexo: i % 3 === 0 ? 'M' : 'F', setor: setor, escala: setor === 'Administrativo' ? '5x2' : '5x2r', tipoFolga: 'fixa' });
  });
  salvar(); desenharEquipe(); desenharFeriados(); desenharResumo(); desenharBarraComp(); desenharRegras();
  aviso('Empresa de demonstração criada (separada das suas empresas). A CCT de Tangará da Serra entra só como fixture histórica de dezembro/2026.', 'ok');
}

/* ------------------------------------------------ ações de revisão */
function aposTrocarRevisao() {
  var a = ST.atual; if (!a) return;
  el('#mes').value = a.mes; el('#ano').value = a.ano;
  desenharGrade(); desenharAuditoria(); desenharResumo(); desenharRevisoes(); desenharBarraComp(); desenharFeriados();
}
function acaoRevisao(x) {
  var a = ST.atual, e;
  if (!a) return;
  if (x === 'revisar') {
    var nome = prompt('Nome de quem revisou esta escala (DP ou gestor responsável):');
    if (nome == null) return;
    e = marcarRevisada(a, nome);
    if (e) { aviso('Não marcada como revisada: ' + e + '.', 'err'); return; }
    aviso('Revisão ' + a.rev + ' marcada como revisada. Ela não muda mais; para ajustar, copie como rascunho.', 'ok');
  } else if (x === 'aceitar') {
    var resp = prompt('Aceite formal de exceção OPERACIONAL (regra interna da empresa — nunca regra legal).\nNome do DP/gestor responsável:');
    if (resp == null) return;
    var mot = prompt('Motivo e escopo do aceite (ex.: "2 caixas de folga em 03/01 — loja com movimento baixo"):');
    if (mot == null) return;
    e = aceitarConflitosOperacionais(a, resp, mot);
    if (e) { aviso('Aceite não registrado: ' + e + '.', 'err'); return; }
    aviso('Aceite registrado. Se a escala mudar, o aceite deixa de valer.', 'ok');
  } else if (x === 'copiar') {
    copiarComoRascunho(a); aviso('Cópia criada como rascunho (rev. ' + ST.atual.rev + ').', 'ok');
  } else if (x === 'reconfirmar') {
    var rp = prompt('Reconfirmar esta revisão importada como base válida neste app.\nO nome fica registrado (não é assinatura).\n\nResponsável do DP:');
    if (rp == null) return;
    e = reconfirmarImportada(a, rp);
    if (e) { aviso('Não reconfirmada: ' + e + '.', 'err'); return; }
    aviso('Revisão reconfirmada.', 'ok');
  } else if (x === 'divulgar') {
    var d = prompt('Data em que a escala foi divulgada aos trabalhadores (dd/mm/aaaa):', hojeIso().split('-').reverse().join('/'));
    if (d == null) return;
    var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(d).trim());
    e = registrarDivulgacao(a, m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : '');
    if (e) { aviso('Divulgação não registrada: ' + e + '.', 'err'); return; }
    aviso('Divulgação registrada.', 'ok');
  }
  aposTrocarRevisao();
}
function acaoEnquadramento(x) {
  var e = transacao(function () { acaoEnquadramentoAlterar(x); return ''; }, 'o registro do DP', true);
  if (e) aviso('Registro não gravado: ' + e + '.', 'err');
  desenharRegras(); desenharBarraComp(); desenharResumo();
}
function acaoEnquadramentoAlterar(x) {
  if (x === 'sem') {
    var nome = prompt('O DP conferiu o Sistema Mediador e o sindicato e concluiu que NÃO há CCT/ACT aplicável. Nome do responsável:');
    if (!nome || !String(nome).trim()) { aviso('Registro cancelado: o nome é obrigatório.', 'err'); return; }
    var nota = prompt('Observação (opcional: onde foi conferido):', '') || '';
    ST.enquadramento = Object.assign({}, ST.enquadramento, { semInstrumento: true, validador: sTxt(String(nome).trim(), 80), validadoEm: hojeIso(), nota: sTxt(nota, 200) });
  } else if (x === 'desfazer') ST.enquadramento = Object.assign({}, ST.enquadramento, { semInstrumento: false, validador: '', validadoEm: '', nota: '' });
  else if (x === 'parcial') {
    var c1 = compSelecionada(), sit1 = situacaoInstrumentos(c1.ano, c1.mes), ad = sit1.aditivoParcial;
    if (!ad) return;
    var rp = prompt('O aditivo ' + (ad.registro || '?') + ' começa/termina dentro de ' + MESES[c1.mes - 1] + '/' + c1.ano + ' (' + brIso(ad.ini) + '–' + brIso(ad.fim) + ').\nConfirmar faz a competência usar a regra MAIS RESTRITIVA dos dois períodos (nenhuma permissão revogada é herdada).\n\nNome do responsável do DP:');
    if (!rp || !String(rp).trim()) { aviso('Confirmação cancelada: o nome é obrigatório.', 'err'); return; }
    var bs = prompt('Base / onde foi conferido (obrigatório):', ''); if (!bs || !String(bs).trim()) { aviso('Confirmação cancelada: informe a base.', 'err'); return; }
    var kp = chaveComp(c1.ano, c1.mes) + '|' + ad.id, ps = Object.assign({}, ST.enquadramento.parciais || {});
    ps[kp] = { validador: sTxt(String(rp).trim(), 80), validadoEm: hojeIso(), base: sTxt(String(bs).trim(), 200), ini: fmtData(c1.ano, c1.mes, 1), fim: fmtData(c1.ano, c1.mes, diasNoMes(c1.ano, c1.mes)) };
    ST.enquadramento = Object.assign({}, ST.enquadramento, { parciais: ps });
  }
  else {
    // registros nominais do DP: 8h24 na transição, instituição da 12x36, exceção de comércio em feriado
    var cfgReg = { r84: ['confirma8h24', 'Confirmação da jornada de 8h24 na 1ª etapa (FAQ MTE item 15): não há CCT/ACT com distribuição diferente, o contrato prevê 44h/42h e a categoria e as condições (ex.: insalubridade) permitem.'],
                   r1236: ['inst12x36', 'Instituição da 12x36 conferida (acordo individual escrito, CCT ou ACT — art. 59-A da CLT).'],
                   rfer: ['excFeriadoComercio', 'Exceção para comércio em feriado sem cláusula de CCT (ex.: atividade da Portaria MTE 1.316/2026 e lei municipal).'],
                   rprz: ['prazoFeriado', 'Prazo de compensação de feriado conferido pelo DP (quando a CCT/ACT não traz o prazo).'] };
    var m = /^(des)?(r84|r1236|rfer|rprz)$/.exec(x); if (!m) return;
    var campo = cfgReg[m[2]][0];
    if (m[1]) ST.enquadramento = Object.assign({}, ST.enquadramento, (function () { var o = {}; o[campo] = null; return o; })());
    else {
      var resp = prompt(cfgReg[m[2]][1] + '\n\nNome do responsável do DP:');
      if (!resp || !String(resp).trim()) { aviso('Registro cancelado: o nome é obrigatório.', 'err'); return; }
      var base = prompt('Base / onde foi conferido (obrigatório):', '');
      if (!base || !String(base).trim()) { aviso('Registro cancelado: informe a base.', 'err'); return; }
      // N04: vigência e escopo obrigatórios — nada de registro eterno para a empresa inteira por padrão
      var lerData = function (t, pad) { var v = prompt(t, pad || ''); if (v == null) return null; var mm = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(v).trim()); return mm ? mm[3] + '-' + ('0' + mm[2]).slice(-2) + '-' + ('0' + mm[1]).slice(-2) : ''; };
      var vi = lerData('Início da vigência deste registro (dd/mm/aaaa):'); if (!vi) { aviso('Registro cancelado: informe o início da vigência.', 'err'); return; }
      var vf = lerData('Fim da vigência (dd/mm/aaaa) — obrigatório; o registro deixa de valer depois:'); if (!vf || vf < vi) { aviso('Registro cancelado: informe um fim de vigência válido.', 'err'); return; }
      var st = prompt('Escopo: setores abrangidos separados por vírgula (deixe em branco para a empresa inteira):', '');
      if (st == null) return;
      var cond = prompt('Condições/observações (opcional):', '') || '';
      var dz = 0;
      if (campo === 'prazoFeriado') { dz = parseInt(prompt('Prazo de compensação (dias corridos a partir do feriado):', ''), 10); if (!(dz > 0 && dz <= 365)) { aviso('Registro cancelado: informe o prazo em dias.', 'err'); return; } }
      var o2 = {}; o2[campo] = { validador: sTxt(String(resp).trim(), 80), validadoEm: hojeIso(), base: sTxt(String(base).trim(), 200), ini: vi, fim: vf,
        setores: String(st).split(',').map(function (q) { return sTxt(q.trim(), 60).toLowerCase(); }).filter(Boolean), condicoes: sTxt(cond, 200), dias: dz };
      ST.enquadramento = Object.assign({}, ST.enquadramento, o2);
    }
  }
}
