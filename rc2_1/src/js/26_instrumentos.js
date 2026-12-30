/* ========================================================================
   INSTRUMENTOS COLETIVOS (CCT / ACT / ADITIVOS) — UX-12, U05, U06, U20
   O app é offline: o DP consulta o Mediador (MTE) por conta própria e
   cadastra aqui os parâmetros aprovados. Nada é consultado na internet.
   Regra de ouro: exceção coletiva (regime compensatório, 8h24, prazo de
   divulgação) só vale com instrumento VALIDADO pelo DP e VIGENTE em toda a
   competência. Vencido, em revisão, parcial ou em conflito = não aplica.
   ======================================================================== */
var TIPOS_INSTR = { CCT: 'Convenção coletiva (CCT)', ACT: 'Acordo coletivo (ACT)', ADITIVO: 'Termo aditivo' };
var ALERTA_VENCIMENTO = [60, 30, 15, 7];
var EM_COLETIVO = false;   // true enquanto o CONFIG está ajustado às regras coletivas efetivas

function novoInstrumento(o) {
  o = o || {};
  return {
    id: o.id || novoId(), tipo: TIPOS_INSTR[o.tipo] ? o.tipo : 'CCT', registro: o.registro || '', processo: o.processo || '',
    sindLaboral: o.sindLaboral || '', sindPatronal: o.sindPatronal || '', territorio: o.territorio || '', categoria: o.categoria || '',
    ini: o.ini || '', fim: o.fim || '', dataBase: o.dataBase || '', fonte: o.fonte || '', clausulas: o.clausulas || '',
    versao: o.versao || '1', consultadoEm: o.consultadoEm || '', status: o.status === 'validado' ? 'validado' : 'em_revisao',
    validador: o.validador || '', validadoEm: o.validadoEm || '', paiId: o.paiId || '', fixture: !!o.fixture,
    params: {
      regimeCompensatorio: !!(o.params && o.params.regimeCompensatorio),
      jornadaDiariaMax: o.params && +o.params.jornadaDiariaMax ? +o.params.jornadaDiariaMax : 0,
      prazoDivulgacaoDias: o.params && +o.params.prazoDivulgacaoDias ? +o.params.prazoDivulgacaoDias : 0,
      domingoAutorizado: !!(o.params && o.params.domingoAutorizado),
      feriadoAutorizado: !!(o.params && o.params.feriadoAutorizado),
      obs: (o.params && o.params.obs) || ''
    }
  };
}

/** Fixture histórica (demonstração): CCT do comércio varejista de Tangará da Serra e região + 3º aditivo. */
function fixtureCCTTangara() {
  var pai = novoInstrumento({
    tipo: 'CCT', registro: 'MT000067/2025', processo: '47997.212373/2025-86',
    sindLaboral: 'Sindicato laboral do comércio (a confirmar no Mediador)', sindPatronal: 'Sindicato patronal do comércio varejista (a confirmar)',
    territorio: 'Tangará da Serra e região, inclusive Campo Novo do Parecis/MT', categoria: 'Comércio varejista',
    ini: '2025-01-01', fim: '2026-12-31', dataBase: '01/01', fonte: 'Mediador MTE; índice Fecomércio MT',
    clausulas: 'jornada, intervalos, banco de horas, 12x36 — conferir no texto registrado', versao: '2025/2026',
    consultadoEm: '2026-12-30', status: 'validado', validador: 'DP (demonstração)', validadoEm: '2026-12-30', fixture: true,
    params: { prazoDivulgacaoDias: 10, domingoAutorizado: true, obs: 'FIXTURE HISTÓRICA DE DEMONSTRAÇÃO — validar no Mediador antes de qualquer uso real.' }
  });
  var adit = novoInstrumento({
    tipo: 'ADITIVO', paiId: pai.id, registro: 'Terceiro termo aditivo (divulgado em 10/12/2026)',
    territorio: pai.territorio, categoria: pai.categoria, ini: '2026-12-16', fim: '2026-12-31',
    fonte: 'Fecomércio MT — termo aditivo assinado', clausulas: 'cl. 3 §8 e cl. 4 §2 (divulgação 10 dias); cl. 8 (feriados); 42h em 5 dias de até 8h24; 2º repouso reorganizável no mês',
    versao: '3º aditivo', consultadoEm: '2026-12-30', status: 'validado', validador: 'DP (demonstração)', validadoEm: '2026-12-30', fixture: true,
    params: { regimeCompensatorio: true, jornadaDiariaMax: 8.4, prazoDivulgacaoDias: 10, domingoAutorizado: true,
              obs: 'Vigência só de 16 a 31/12/2026. NÃO se aplica a janeiro/2027.' }
  });
  return [pai, adit];
}

function cobre(inst, ini, fim) { return inst.ini && inst.fim && inst.ini <= ini && inst.fim >= fim; }
function sobrepoe(inst, ini, fim) { return inst.ini && inst.fim && inst.ini <= fim && inst.fim >= ini; }

/**
 * Situação do enquadramento coletivo na competência.
 * estado: nao_informada | sem_instrumento | em_revisao | vigente | parcial | vencida | conflito
 */
function situacaoInstrumentos(ano, mes, hoje) {
  var ini = fmtData(ano, mes, 1), fim = fmtData(ano, mes, diasNoMes(ano, mes));
  var lista = ST.instrumentos || [], enq = ST.enquadramento || {};
  var sobre = lista.filter(function (x) { return sobrepoe(x, ini, fim); });
  var valid = sobre.filter(function (x) { return x.status === 'validado'; });
  var principais = valid.filter(function (x) { return x.tipo !== 'ADITIVO' && cobre(x, ini, fim); });
  var aditivosTotais = valid.filter(function (x) { return x.tipo === 'ADITIVO' && cobre(x, ini, fim); });
  var parciais = valid.filter(function (x) { return !cobre(x, ini, fim); });
  var r = { estado: '', principal: null, aditivos: aditivosTotais, parciais: parciais, emRevisao: sobre.filter(function (x) { return x.status !== 'validado'; }),
            vencendo: null, texto: '' };
  if (principais.length > 1) {
    var cats = {}; principais.forEach(function (p) { cats[p.categoria || '?'] = (cats[p.categoria || '?'] || 0) + 1; });
    if (Object.keys(cats).some(function (k) { return cats[k] > 1; })) { r.estado = 'conflito'; r.texto = 'Dois instrumentos validados para a mesma categoria na competência — o DP precisa decidir o enquadramento.'; return r; }
  }
  if (principais.length) {
    r.estado = 'vigente'; r.principal = principais[0];
    var h = hoje || hojeIso(), dias = diasEntre(h, r.principal.fim);
    ALERTA_VENCIMENTO.forEach(function (lim) { if (dias >= 0 && dias <= lim) r.vencendo = dias; });
    r.texto = (TIPOS_INSTR[r.principal.tipo] || '') + ' ' + r.principal.registro + ' — vigente até ' + brIso(r.principal.fim)
      + (r.vencendo != null ? ' (vence em ' + r.vencendo + ' dia(s): consulte a renovação)' : '');
    return r;
  }
  if (enq.semInstrumento && enq.validador) { r.estado = 'sem_instrumento'; r.texto = 'DP confirmou: sem instrumento coletivo aplicável (só regras legais) — ' + enq.validador + (enq.validadoEm ? ', ' + brIso(enq.validadoEm) : '') + '.'; return r; }
  if (parciais.length) { r.estado = 'parcial'; r.texto = 'Há instrumento validado só para parte do mês (' + parciais.map(function (x) { return brIso(x.ini) + '–' + brIso(x.fim); }).join(', ') + '): as regras coletivas não são aplicadas na competência.'; return r; }
  if (r.emRevisao.length) { r.estado = 'em_revisao'; r.texto = 'Instrumento em revisão pelo DP: simulação permitida, sem escala final.'; return r; }
  var antes = lista.filter(function (x) { return x.status === 'validado' && x.fim && x.fim < ini; });
  if (antes.length) { r.estado = 'vencida'; r.texto = 'O último instrumento validado venceu em ' + brIso(antes.map(function (x) { return x.fim; }).sort().pop()) + '. Exceções coletivas expiradas não são aplicadas. Consulte o Mediador (MTE) e o sindicato.'; return r; }
  r.estado = 'nao_informada'; r.texto = 'Enquadramento sindical não informado. Cadastre a CCT/ACT em Regras/CCT ou registre que não há instrumento aplicável.';
  return r;
}
var ROTULO_ENQ = { nao_informada: 'CCT não informada', sem_instrumento: 'Sem CCT (DP confirmou)', em_revisao: 'CCT em revisão', vigente: 'CCT vigente',
                   parcial: 'CCT parcial', vencida: 'CCT vencida', conflito: 'Conflito de CCT' };
function enquadramentoOk(sit) { return sit.estado === 'vigente' || sit.estado === 'sem_instrumento'; }

function hojeIso() { var d = new Date(); return fmtData(d.getFullYear(), d.getMonth() + 1, d.getDate()); }
function diasEntre(a, b) {
  var pa = String(a).split('-'), pb = String(b).split('-');
  return Math.round((Date.UTC(+pb[0], +pb[1] - 1, +pb[2]) - Date.UTC(+pa[0], +pa[1] - 1, +pa[2])) / 864e5);
}

/**
 * Parâmetros coletivos efetivos da competência. Fora do modo simulação,
 * só o que o instrumento validado e vigente autoriza.
 */
function coletivoEfetivo(ano, mes) {
  var sit = situacaoInstrumentos(ano, mes), reqReg = !!CONFIG.regimeCompensatorioCCT, req84 = String(CONFIG.jornadaEtapa1) === '8.4';
  var fontes = sit.principal ? [sit.principal].concat(sit.aditivos) : [];
  var temReg = fontes.some(function (x) { return x.params.regimeCompensatorio; });
  var tem84 = fontes.some(function (x) { return x.params.jornadaDiariaMax >= 8.4; });
  var prazo = 0; fontes.forEach(function (x) { prazo = Math.max(prazo, x.params.prazoDivulgacaoDias || 0); });
  var sim = !!CONFIG.modoSimulacao;
  var ef = { regimeCompensatorioCCT: sim ? reqReg : (reqReg && temReg), jornadaEtapa1: (sim ? req84 : (req84 && tem84)) ? '8.4' : '8',
             prazoDivulgacao: prazo, sit: sit, bloqueados: [] };
  if (!sim && reqReg && !temReg) ef.bloqueados.push('regime compensatório (art. 7º, § 2º)');
  if (!sim && req84 && !tem84) ef.bloqueados.push('jornada de 8h24');
  return ef;
}
/** Executa fn com o CONFIG ajustado às regras coletivas efetivas da competência. */
function comColetivo(ano, mes, fn) {
  var ef = coletivoEfetivo(ano, mes), bkR = CONFIG.regimeCompensatorioCCT, bkJ = CONFIG.jornadaEtapa1;
  var bkE = EM_COLETIVO;
  CONFIG.regimeCompensatorioCCT = ef.regimeCompensatorioCCT; CONFIG.jornadaEtapa1 = ef.jornadaEtapa1; EM_COLETIVO = true;
  try { return fn(ef); } finally { CONFIG.regimeCompensatorioCCT = bkR; CONFIG.jornadaEtapa1 = bkJ; EM_COLETIVO = bkE; }
}

/** Pendências gerais da competência (P06 calendário, P07 enquadramento) e alertas (A01 divulgação, A02 eSocial). */
function pendenciasGerais(ano, mes, ef) {
  var out = [];
  ef = ef || coletivoEfetivo(ano, mes);
  if (!enquadramentoOk(ef.sit))
    out.push({ regra: 'P07', grau: 'pend', txt: ef.sit.texto, lei: 'enquadramento sindical / art. 7º, XXVI, da CF' });
  if (ef.bloqueados.length)
    out.push({ regra: 'P07', grau: 'pend', txt: 'Parâmetro pedido sem instrumento validado e vigente: ' + ef.bloqueados.join(' e ') + ' — NÃO aplicado; a escala usa a regra legal.', lei: 'art. 7º, §§ 1º e 2º, da CF (EC 141)' });
  if (ef.sit.vencendo != null)
    out.push({ regra: 'A01', grau: 'al', txt: 'O instrumento coletivo vence em ' + ef.sit.vencendo + ' dia(s). Consulte o Mediador e o sindicato antes de planejar o próximo mês.', lei: 'vigência do instrumento' });
  var ant = new Date(ano, mes - 2, 1), revAnt = revisoesDe(ant.getFullYear(), ant.getMonth() + 1);
  if (revAnt.length && !revAnt.some(function (r) { return r.status === 'revisada' || r.status === 'substituida'; }))
    out.push({ regra: 'P08', grau: 'pend', txt: 'A escala de ' + MESES[ant.getMonth()] + '/' + ant.getFullYear() + ' ainda é rascunho: a continuidade usa histórico não revisado. Revise o mês anterior (Relatórios → Histórico).', lei: 'continuidade' });
  pendenciasCalendario(ano, mes).forEach(function (p) { out.push({ regra: 'P06', grau: 'pend', txt: p.txt, lei: 'Lei 9.093/1995; Lei 662/1949', dias: [+p.data.slice(8, 10)] }); });
  return out;
}

/** Data limite de divulgação da escala (prazo do instrumento validado), ou ''. */
function prazoDivulgacao(ano, mes, ef) {
  ef = ef || coletivoEfetivo(ano, mes);
  if (!ef.prazoDivulgacao) return '';
  var d = new Date(ano, mes - 1, 1); d.setDate(d.getDate() - ef.prazoDivulgacao);
  return fmtData(d.getFullYear(), d.getMonth() + 1, d.getDate());
}
