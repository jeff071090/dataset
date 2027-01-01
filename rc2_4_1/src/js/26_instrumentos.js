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
var STATUS_INSTR = { em_revisao: 'Em revisão', validado: 'Validado', substituido: 'Substituído por nova versão', retirado: 'Retirado pelo DP', nao_aplicavel: 'Não aplicável (DP)' };
var PARAMS_BOOL = ['regimeCompensatorio', 'domingoAutorizado', 'feriadoAutorizado', 'intervaloReduzido'];
/**
 * N02 — Catálogo de parâmetros coletivos: o que o app APLICA de fato, o que é só
 * informativo e o que NÃO é suportado (bloqueia a validação). É a lista mostrada
 * na tela e usada na importação de pacote (chave fora desta lista = recusa).
 */
var PARAMS_CCT = [
  { k: 'regimeCompensatorio', t: 'Regime compensatório de repousos (art. 7º, § 2º, CF)', uso: 'aplicado', como: 'permite distribuir os 2 repousos em regime compensatório (mínimo mensal) em vez de 2 por semana' },
  { k: 'jornadaDiariaMax', t: 'Jornada diária máxima (h)', uso: 'aplicado', como: 'limita a jornada de cada dia na geração; horário real acima do limite bloqueia (P10); ≥ 8h24 autoriza 8h24 na 1ª etapa' },
  { k: 'prazoDivulgacaoDias', t: 'Prazo de divulgação da escala (dias)', uso: 'aplicado', como: 'data limite mostrada na revisão e no Resumo' },
  { k: 'prazoCompensacaoDias', t: 'Prazo de compensação de feriado (dias)', uso: 'aplicado', como: 'folga compensatória fora do prazo bloqueia (P04); sem prazo informado, feriado compensado fica pendente' },
  { k: 'domingoAutorizado', t: 'Trabalho aos domingos autorizado', uso: 'aplicado', como: 'registra a autorização; não dispensa a regra de domingos de repouso' },
  { k: 'domingoVedado', t: 'Trabalho aos domingos vedado', uso: 'aplicado', como: 'domingo trabalhado bloqueia (P07)' },
  { k: 'feriadoAutorizado', t: 'Trabalho em feriados autorizado (comércio)', uso: 'aplicado', como: 'libera o comércio em feriado com alerta (R14) SÓ em convenção coletiva (CCT) validada e com a lei municipal informada (Lei 10.101, art. 6º-A); em ACT ou sem lei municipal, bloqueia' },
  { k: 'intervaloReduzido', t: 'Intervalo reduzido a 30 min (art. 611-A, III)', uso: 'aplicado', como: 'aceita intervalo de 30 a 59 min com alerta (R10)' },
  { k: 'obs', t: 'Observações', uso: 'informativo', como: 'só aparece no cadastro' }
];
var CLAUSULAS_NAO_SUPORTADAS = ['banco de horas', 'jornada 12x36 por norma coletiva', 'escala diferente de 5x2/6x1/12x36', 'compensação semanal de horas', 'trabalho em turnos ininterruptos de revezamento', 'sobreaviso/prontidão', 'redução de interjornada'];

function novoInstrumento(o) {
  o = o || {};
  return {
    id: o.id || novoId(), tipo: TIPOS_INSTR[o.tipo] ? o.tipo : 'CCT', registro: o.registro || '', processo: o.processo || '',
    sindLaboral: o.sindLaboral || '', sindPatronal: o.sindPatronal || '', territorio: o.territorio || '', categoria: o.categoria || '',
    ini: o.ini || '', fim: o.fim || '', dataBase: o.dataBase || '', fonte: o.fonte || '', clausulas: o.clausulas || '',
    versao: o.versao || '1', consultadoEm: o.consultadoEm || '',
    validador: o.validador || '', validadoEm: o.validadoEm || '', paiId: o.paiId || '', fixture: !!o.fixture,
    status: STATUS_INSTR[o.status] ? o.status : 'em_revisao',
    // N10: confirmação POSITIVA do DP de que o instrumento abrange todos os trabalhadores e estabelecimentos (enquadramento único)
    escopoTotal: !!o.escopoTotal, criadoEm: o.criadoEm || new Date().toISOString(), versaoDe: o.versaoDe || '', substituidoPor: o.substituidoPor || '',
    origem: o.origem || 'manual', pacoteId: o.pacoteId || '',
    // Y02: substituição retroativa só a partir desta data (antes dela o instrumento anterior continua valendo)
    substituidoDesde: o.substituidoDesde || '',
    // Y03: DP declarou o candidato NÃO aplicável (justificativa, data, escopo)
    naoAplicavel: o.naoAplicavel || null,
    // Y04: proveniência do pacote assinado (não editável, segue em nova versão e backup)
    proveniencia: o.proveniencia || null,
    retroativo: o.retroativo || null,   // Y02: decisão motivada do DP quando a nova versão substitui a anterior dentro da vigência dela
    // cláusulas que mexem em jornada/descanso e que esta versão NÃO suporta: com qualquer uma, o instrumento não pode ser validado (só simulação)
    naoSuportados: Array.isArray(o.naoSuportados) ? o.naoSuportados.slice(0, 20) : [],
    // aditivo: parâmetros que ele REVOGA do instrumento principal (nunca herdar permissão revogada)
    revoga: Array.isArray(o.revoga) ? o.revoga.filter(function (k) { return PARAMS_BOOL.indexOf(k) !== -1; }) : [],
    params: {
      regimeCompensatorio: !!(o.params && o.params.regimeCompensatorio),
      jornadaDiariaMax: o.params && +o.params.jornadaDiariaMax ? +o.params.jornadaDiariaMax : 0,
      prazoDivulgacaoDias: o.params && +o.params.prazoDivulgacaoDias ? +o.params.prazoDivulgacaoDias : 0,
      prazoCompensacaoDias: o.params && +o.params.prazoCompensacaoDias ? +o.params.prazoCompensacaoDias : 0,
      domingoAutorizado: !!(o.params && o.params.domingoAutorizado),
      domingoVedado: !!(o.params && o.params.domingoVedado) && !(o.params && o.params.domingoAutorizado),
      feriadoAutorizado: !!(o.params && o.params.feriadoAutorizado),
      leiMunicipalFeriado: String((o.params && o.params.leiMunicipalFeriado) || '').slice(0, 160),   // W12: evidência local exigida pelo art. 6º-A
      intervaloReduzido: !!(o.params && o.params.intervaloReduzido),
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
    clausulas: 'jornada, intervalos, banco de horas, 12x36 — conferir no texto registrado', versao: '2025/2026', escopoTotal: true,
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

/** Evidências mínimas para um instrumento valer (B05): categoria, território, fonte e cláusulas. */
function faltasEvidencia(x) {
  var f = [];
  if (x.tipo !== 'ADITIVO' && !x.escopoTotal) f.push('confirmação de que abrange todos os trabalhadores e estabelecimentos');
  if (x.naoSuportados && x.naoSuportados.length) f.push('cláusula não suportada nesta versão (' + x.naoSuportados.join(', ') + ') — só simulação');
  if (!x.categoria) f.push('categoria'); if (!x.territorio) f.push('território'); if (!x.fonte) f.push('fonte'); if (!x.clausulas) f.push('cláusulas');
  if (!x.ini || !x.fim) f.push('vigência'); if (!x.validador) f.push('responsável');
  return f;
}
/**
 * Situação do enquadramento coletivo na competência (B05 — MVP de enquadramento ÚNICO).
 * O app aplica no máximo UM instrumento principal (CCT ou ACT) a toda a empresa,
 * confirmado pelo DP, mais os aditivos VINCULADOS a ele. Qualquer outro cenário
 * (dois principais, aditivo órfão ou de outro instrumento, evidência incompleta,
 * vigência parcial) não aplica exceção nenhuma e fica pendente para o DP.
 * estado: nao_informada | sem_instrumento | em_revisao | vigente | parcial | vencida | conflito | incompleto
 */
/** Y04: instrumento vindo de pacote de TESTE (ou de pacote sem proveniência conferida) em empresa comum: nunca vale. */
function instrumentoDeTeste(x) { return !!(x && x.proveniencia && x.proveniencia.teste); }
/**
 * Y02: vigência EFETIVA de um instrumento. Validado: a própria. Substituído:
 * só até a véspera de substituidoDesde (renovação/correção a partir de uma
 * data); sem essa data (dado antigo), até a véspera do início do sucessor.
 * Assim a renovação não apaga o passado.
 */
function fimEfetivo(x) {
  if (x.status !== 'substituido') return x.fim;
  var desde = x.substituidoDesde;
  if (!desde) { var suc = (ST.instrumentos || []).filter(function (o) { return o.id === x.substituidoPor; })[0]; desde = suc ? suc.ini : ''; }
  if (!desde) return '';
  var p = desde.split('-').map(Number), v = new Date(p[0], p[1] - 1, p[2] - 1), vf = fmtData(v.getFullYear(), v.getMonth() + 1, v.getDate());
  return vf < x.fim ? vf : x.fim;
}
function situacaoInstrumentos(ano, mes, hoje) {
  var ini = fmtData(ano, mes, 1), fim = fmtData(ano, mes, diasNoMes(ano, mes)), k = chaveComp(ano, mes);
  var todos = ST.instrumentos || [];
  // Z01: instrumento de teste já RETIRADO ou declarado NÃO APLICÁVEL pelo DP fica só na trilha (não bloqueia de novo)
  var teste = ST.demo ? [] : todos.filter(function (x) { return instrumentoDeTeste(x) && x.status !== 'retirado' && x.status !== 'nao_aplicavel'; });
  var lista = todos.filter(function (x) { return (!x.fixture || ST.demo) && (ST.demo || !instrumentoDeTeste(x)); });   // fixture e pacote de TESTE só na empresa de demonstração
  var enq = ST.enquadramento || {};
  // validado, em revisão e substituído (na parte da vigência anterior à substituição) — retirado / não aplicável = só histórico
  var ativos = lista.filter(function (x) { return x.status === 'validado' || x.status === 'em_revisao' || (x.status === 'substituido' && fimEfetivo(x) >= x.ini); })
    .map(function (x) { return x.status === 'substituido' ? Object.assign({}, x, { status: 'validado', fim: fimEfetivo(x), fimOriginal: x.fim, substituido: true }) : x; });
  var sobre = ativos.filter(function (x) { return sobrepoe(x, ini, fim); });
  var valid = sobre.filter(function (x) { return x.status === 'validado'; });
  var princSobre = valid.filter(function (x) { return x.tipo !== 'ADITIVO'; });
  var principais = princSobre.filter(function (x) { return cobre(x, ini, fim); });
  var parciais = valid.filter(function (x) { return !cobre(x, ini, fim); });
  var r = { estado: '', principal: null, aditivos: [], aditivoParcial: null, orfaos: [], incompletos: [], parciais: parciais,
            emRevisao: sobre.filter(function (x) { return x.status === 'em_revisao'; }), vencendo: null, texto: '', semCCTIgnorado: false,
            teste: teste.filter(function (x) { return sobrepoe(x, ini, fim); }) };
  // N04: o registro "sem CCT" só vale se NENHUM instrumento (validado ou em revisão) alcança a competência
  var notaSem = '';
  if (enq.semInstrumento && enq.validador && sobre.length) { r.semCCTIgnorado = true; notaSem = ' O registro "sem instrumento aplicável" (' + enq.validador + (enq.validadoEm ? ', ' + brIso(enq.validadoEm) : '') + ') não vale para esta competência: há instrumento cadastrado que a alcança — o DP precisa reconfirmar o enquadramento.'; }
  if (princSobre.length > 1) {
    r.estado = 'conflito';
    r.texto = princSobre.length + ' instrumentos principais validados na competência (' + princSobre.map(function (x) { return (x.registro || '?') + ' — ' + (x.categoria || 'sem categoria') + ' (' + brIso(x.ini) + '–' + brIso(x.fim) + ')'; }).join('; ')
      + '). Esta versão aplica um único enquadramento para a empresa inteira e não troca de instrumento no meio do mês: o DP precisa decidir qual vale. Nenhuma exceção coletiva é aplicada até lá.' + notaSem;
    return r;
  }
  if (principais.length) {
    var p = principais[0], falta = faltasEvidencia(p);
    if (falta.length) { r.estado = 'incompleto'; r.incompletos = [p]; r.texto = (p.registro || 'Instrumento') + ' validado sem evidência mínima (' + falta.join(', ') + '): nenhuma exceção coletiva é aplicada.'; return r; }
    r.principal = p;
    var parcAd = [];
    valid.filter(function (x) { return x.tipo === 'ADITIVO'; }).forEach(function (a) {
      if (a.paiId !== p.id) r.orfaos.push(a);
      else if (faltasEvidencia(a).length) r.incompletos.push(a);
      else if (cobre(a, ini, fim)) r.aditivos.push(a);
      else parcAd.push(a);   // N03: aditivo que começa ou termina DENTRO da competência
    });
    r.aditivos.sort(function (x, y) { return (x.ini + x.criadoEm) < (y.ini + y.criadoEm) ? -1 : 1; });
    var h = hoje || hojeIso(), dias = diasEntre(h, p.fim);
    ALERTA_VENCIMENTO.forEach(function (lim) { if (dias >= 0 && dias <= lim) r.vencendo = dias; });
    if (parcAd.length) {
      var ad = parcAd[0], conf = (enq.parciais || {})[k + '|' + ad.id];
      r.aditivoParcial = ad;
      if (parcAd.length > 1 || !(conf && conf.validador)) {
        r.estado = 'parcial';
        r.texto = 'Aditivo ' + parcAd.map(function (x) { return (x.registro || '?') + ' (vigência ' + brIso(x.ini) + '–' + brIso(x.fim) + ')'; }).join(', ') + ' muda as regras no meio de ' + MESES[mes - 1] + '/' + ano
          + '. Mudança parcial não é aplicada em silêncio: a competência fica bloqueada até o DP confirmar (Regras/CCT). Com a confirmação, vale a regra MAIS RESTRITIVA dos dois períodos (nenhuma permissão revogada é herdada).';
        return r;
      }
      r.parcialConfirmado = conf;
    }
    r.estado = 'vigente';
    r.texto = (TIPOS_INSTR[p.tipo] || '') + ' ' + p.registro + ' — vigente até ' + brIso(p.fim) + ', aplicado à empresa inteira (abrangência total confirmada pelo DP)'
      + (r.parcialConfirmado ? '; aditivo ' + (r.aditivoParcial.registro || '?') + ' a partir de ' + brIso(r.aditivoParcial.ini) + ': aplicada a regra mais restritiva do mês (confirmado por ' + r.parcialConfirmado.validador + ')' : '')
      + (r.vencendo != null ? ' (vence em ' + r.vencendo + ' dia(s): consulte a renovação)' : '') + '.';
    return r;
  }
  if (parciais.length) { r.estado = 'parcial'; r.texto = 'Há instrumento validado só para parte do mês (' + parciais.map(function (x) { return (x.registro || '?') + ' ' + brIso(x.ini) + '–' + brIso(x.fim); }).join(', ') + '): as regras coletivas não são aplicadas e a competência fica pendente até o DP decidir.' + notaSem; return r; }
  if (r.emRevisao.length) { r.estado = 'em_revisao'; r.texto = 'Instrumento em revisão pelo DP (' + r.emRevisao.map(function (x) { return x.registro || '?'; }).join(', ') + '): simulação permitida, sem escala final.' + notaSem; return r; }
  if (enq.semInstrumento && enq.validador) { r.estado = 'sem_instrumento'; r.texto = 'DP confirmou: sem instrumento coletivo aplicável (só regras legais) — ' + enq.validador + (enq.validadoEm ? ', ' + brIso(enq.validadoEm) : '') + '.'; return r; }
  var antes = lista.filter(function (x) { return (x.status === 'validado' || x.status === 'substituido') && x.fim && x.fim < ini; });
  if (antes.length) { r.estado = 'vencida'; r.texto = 'Não vigente para ' + MESES[mes - 1] + '/' + ano + ': o último instrumento validado terminou em ' + brIso(antes.map(function (x) { return x.fim; }).sort().pop()) + '. Exceções coletivas expiradas não são aplicadas. Consulte o Mediador (MTE) e o sindicato.'; return r; }
  r.estado = 'nao_informada'; r.texto = 'Enquadramento sindical não informado. Cadastre a CCT/ACT em Regras/CCT ou registre que não há instrumento aplicável.';
  return r;
}
/**
 * Parâmetros efetivos de uma sequência de instrumentos (principal + aditivos em
 * ordem): aditivo concede o que marca e REVOGA o que lista em "revoga"; valores
 * numéricos do aditivo (> 0) substituem os do principal.
 */
function paramsEfetivos(fontes) {
  var e = { regimeCompensatorio: false, jornadaDiariaMax: 0, prazoDivulgacaoDias: 0, prazoCompensacaoDias: 0, domingoAutorizado: false, domingoVedado: false, feriadoAutorizado: false, intervaloReduzido: false };
  fontes.forEach(function (x) {
    PARAMS_BOOL.forEach(function (b) { if (x.params[b]) e[b] = true; });
    if (x.params.domingoVedado) { e.domingoVedado = true; e.domingoAutorizado = false; }
    if (x.params.domingoAutorizado) e.domingoVedado = false;
    (x.revoga || []).forEach(function (b) { e[b] = false; });
    ['jornadaDiariaMax', 'prazoDivulgacaoDias', 'prazoCompensacaoDias'].forEach(function (n) { if (x.params[n] > 0) e[n] = x.params[n]; });
  });
  return e;
}
/** N03: a regra mais restritiva entre dois conjuntos de parâmetros (mudança no meio do mês confirmada pelo DP). */
function maisRestritivo(a, b) {
  // jornada: 0 = não informado (regra legal de 8h, sem limite nem permissão de 8h24); o mais restritivo dos dois
  var jd = function (x, y) { var m = Math.min(x || 8, y || 8); return m === 8 && x !== 8 && y !== 8 ? 0 : m; };
  // prazo de compensação: sem prazo comprovado em um dos períodos = não comprovado
  var mn = function (x, y) { return x > 0 && y > 0 ? Math.min(x, y) : 0; };
  return { regimeCompensatorio: a.regimeCompensatorio && b.regimeCompensatorio, feriadoAutorizado: a.feriadoAutorizado && b.feriadoAutorizado,
           intervaloReduzido: a.intervaloReduzido && b.intervaloReduzido, domingoAutorizado: a.domingoAutorizado && b.domingoAutorizado,
           domingoVedado: a.domingoVedado || b.domingoVedado, jornadaDiariaMax: jd(a.jornadaDiariaMax, b.jornadaDiariaMax),
           prazoDivulgacaoDias: Math.max(a.prazoDivulgacaoDias, b.prazoDivulgacaoDias), prazoCompensacaoDias: mn(a.prazoCompensacaoDias, b.prazoCompensacaoDias) };
}
/**
 * N04 — Registro nominal do DP (8h24, 12x36, feriado no comércio): vale só
 * dentro da própria vigência (cobrindo a competência inteira) e do escopo
 * (empresa inteira ou setores listados). O nome é registro, não prova de autenticidade.
 */
function registroDPValido(r, ano, mes, setor) {
  if (!r || !r.validador || !r.base || !r.ini || !r.fim) return false;
  if (!(r.ini <= fmtData(ano, mes, 1) && r.fim >= fmtData(ano, mes, diasNoMes(ano, mes)))) return false;
  if (r.setores && r.setores.length && setor !== undefined) return r.setores.indexOf(String(setor || '').trim().toLowerCase()) !== -1;
  return true;
}
var ROTULO_ENQ = { nao_informada: 'CCT não informada', sem_instrumento: 'Sem CCT (DP confirmou)', em_revisao: 'CCT em revisão', vigente: 'CCT vigente',
                   parcial: 'CCT parcial', vencida: 'CCT não vigente', conflito: 'Conflito de CCT', incompleto: 'CCT sem evidência' };
function enquadramentoOk(sit) { return sit.estado === 'vigente' || sit.estado === 'sem_instrumento'; }

function hojeIso() { var d = new Date(); return fmtData(d.getFullYear(), d.getMonth() + 1, d.getDate()); }
function diasEntre(a, b) {
  var pa = String(a).split('-'), pb = String(b).split('-');
  return Math.round((Date.UTC(+pb[0], +pb[1] - 1, +pb[2]) - Date.UTC(+pa[0], +pa[1] - 1, +pa[2])) / 864e5);
}

/**
 * Parâmetros coletivos efetivos da competência. Fora do modo simulação, só o
 * que o instrumento principal validado (e seus aditivos vinculados) autoriza.
 * 8h24 (1ª etapa, 16/12/2026–15/12/2027): pelo FAQ do MTE (item 15) as 42h
 * podem ser distribuídas em 5 dias iguais de 8h24 sem novo acordo, se não
 * houver instrumento com distribuição diferente — o app NÃO presume isso:
 * vale com instrumento que preveja a jornada ou com confirmação nominal do DP
 * (contrato, categoria, norma existente e requisitos como insalubridade).
 */
function coletivoEfetivo(ano, mes) {
  var sit = situacaoInstrumentos(ano, mes), reqReg = !!CONFIG.regimeCompensatorioCCT, req84 = String(CONFIG.jornadaEtapa1) === '8.4';
  var fontes = sit.principal ? [sit.principal].concat(sit.aditivos) : [];
  var pe = paramsEfetivos(fontes);
  if (sit.principal && sit.parcialConfirmado && sit.aditivoParcial) pe = maisRestritivo(pe, paramsEfetivos(fontes.concat([sit.aditivoParcial])));
  var temReg = pe.regimeCompensatorio, tem84 = pe.jornadaDiariaMax >= 8.4;
  // Y05 (MVP): a confirmação de 8h24 sem instrumento só vale se cobrir a EMPRESA TODA; registro setorial não é suportado (bloqueia)
  var enq = ST.enquadramento || {}, r84 = enq.confirma8h24, setorial84 = !!(r84 && r84.setores && r84.setores.length);
  var dp84 = !setorial84 && registroDPValido(r84, ano, mes) && enquadramentoOk(sit);
  var sim = !!CONFIG.modoSimulacao;
  var ef = { regimeCompensatorioCCT: sim ? reqReg : (reqReg && temReg), jornadaEtapa1: (sim ? req84 : (req84 && (tem84 || dp84))) ? '8.4' : '8',
             base84: tem84 ? 'instrumento coletivo' : dp84 ? 'transição da EC 141 (FAQ MTE item 15) confirmada pelo DP — ' + enq.confirma8h24.validador : '',
             intervaloReduzido: pe.intervaloReduzido, feriadoAutorizado: false, feriadoMotivo: '',
             // N02: domingo em três estados — 'autorizado' | 'vedado' | 'nao_informado'
             domingoAutorizado: pe.domingoVedado ? 'vedado' : pe.domingoAutorizado ? 'autorizado' : 'nao_informado',
             jornadaMaxCCT: pe.jornadaDiariaMax > 0 && pe.jornadaDiariaMax < 8.4 ? pe.jornadaDiariaMax : 0,
             prazoCompensacao: pe.prazoCompensacaoDias || 0,
             prazoDivulgacao: pe.prazoDivulgacaoDias || 0, sit: sit, bloqueados: [] };
  // W12 — Lei 10.101/2000, art. 6º-A: comércio em feriado exige CONVENÇÃO coletiva (não ACT) e a legislação municipal.
  // Nenhuma autorização é inferida: sem CCT principal validada com a cláusula E a lei municipal informada, não vale.
  if (pe.feriadoAutorizado) {
    var leiMun = fontes.map(function (x) { return String(x.params.leiMunicipalFeriado || '').trim(); }).filter(Boolean)[0] || '';
    if (!sit.principal || sit.principal.tipo !== 'CCT') ef.feriadoMotivo = 'o instrumento principal é ' + (sit.principal ? (TIPOS_INSTR[sit.principal.tipo] || sit.principal.tipo) : 'inexistente') + ': o art. 6º-A da Lei 10.101/2000 exige CONVENÇÃO coletiva (CCT) para o comércio em feriado';
    else if (!leiMun) ef.feriadoMotivo = 'a CCT autoriza, mas a lei municipal que permite o comércio em feriado não foi informada no cadastro do instrumento (art. 6º-A: "observada a legislação municipal")';
    else { ef.feriadoAutorizado = true; ef.leiMunicipalFeriado = leiMun; }
  }
  if (!sim && reqReg && !temReg) ef.bloqueados.push('regime compensatório (art. 7º, § 2º)');
  if (!sim && req84 && !tem84 && setorial84) ef.bloqueados.push('jornada de 8h24 (o registro do DP alcança só parte dos setores — ' + r84.setores.join(', ') + '; esta versão só aceita a confirmação para a empresa inteira, para não transportar a permissão entre setores)');
  else if (!sim && req84 && !tem84 && !dp84) ef.bloqueados.push('jornada de 8h24 (transição: o DP precisa confirmar em Regras/CCT que não há instrumento com outra distribuição e que contrato e categoria permitem — FAQ MTE item 15)');
  return ef;
}
/** Executa fn com o CONFIG ajustado às regras coletivas efetivas da competência. */
var EF_EM_USO = null;   // efetivo da competência durante comColetivo (a configuração pedida pelo usuário fica preservada para as pendências)
function comColetivo(ano, mes, fn) {
  var ef = coletivoEfetivo(ano, mes), bkEf = EF_EM_USO, bkR = CONFIG.regimeCompensatorioCCT, bkJ = CONFIG.jornadaEtapa1;
  var bkE = EM_COLETIVO, bkI = CONFIG.intervaloReduzidoCCT, bkF = CONFIG.feriadoAutorizadoCCT;
  var bkX = { jornadaMaxCCT: CONFIG.jornadaMaxCCT, domingoCCT: CONFIG.domingoCCT, prazoCompensacaoCCT: CONFIG.prazoCompensacaoCCT };
  CONFIG.regimeCompensatorioCCT = ef.regimeCompensatorioCCT; CONFIG.jornadaEtapa1 = ef.jornadaEtapa1; EM_COLETIVO = true;
  CONFIG.intervaloReduzidoCCT = !!ef.intervaloReduzido; CONFIG.feriadoAutorizadoCCT = !!ef.feriadoAutorizado; CONFIG.__feriadoMotivo = ef.feriadoMotivo || ''; CONFIG.__leiMunFeriado = ef.leiMunicipalFeriado || '';
  CONFIG.jornadaMaxCCT = ef.jornadaMaxCCT || 0; CONFIG.domingoCCT = ef.domingoAutorizado; CONFIG.prazoCompensacaoCCT = ef.prazoCompensacao || 0;
  EF_EM_USO = { ano: ano, mes: mes, ef: ef };
  try { return fn(ef); } finally {
    EF_EM_USO = bkEf;
    Object.keys(bkX).forEach(function (q) { if (bkX[q] === undefined) delete CONFIG[q]; else CONFIG[q] = bkX[q]; });
    CONFIG.regimeCompensatorioCCT = bkR; CONFIG.jornadaEtapa1 = bkJ; EM_COLETIVO = bkE;
    if (bkI === undefined) delete CONFIG.intervaloReduzidoCCT; else CONFIG.intervaloReduzidoCCT = bkI;
    if (bkF === undefined) delete CONFIG.feriadoAutorizadoCCT; else CONFIG.feriadoAutorizadoCCT = bkF;
    delete CONFIG.__feriadoMotivo; delete CONFIG.__leiMunFeriado;
  }
}

/** Pendências gerais da competência (P06 calendário, P07 enquadramento) e alertas (A01 divulgação, A02 eSocial). */
function pendenciasGerais(ano, mes, ef) {
  var out = [];
  // dentro de comColetivo, CONFIG já tem os valores EFETIVOS: recalcular aqui esconderia o que foi pedido e bloqueado (Y05)
  ef = ef || (EF_EM_USO && EF_EM_USO.ano === ano && EF_EM_USO.mes === mes ? EF_EM_USO.ef : null) || coletivoEfetivo(ano, mes);
  if (!enquadramentoOk(ef.sit))
    out.push({ regra: 'P07', grau: 'pend', txt: ef.sit.texto, lei: 'enquadramento sindical / art. 7º, XXVI, da CF' });
  // Y03: instrumento candidato (em revisão) que alcança a competência, com principal vigente: bloqueia até o DP decidir
  if (ef.sit.estado === 'vigente' && ef.sit.emRevisao && ef.sit.emRevisao.length)
    out.push({ regra: 'P07', grau: 'pend', txt: 'Instrumento em revisão alcança ' + MESES[mes - 1] + '/' + ano + ' (' + ef.sit.emRevisao.map(function (x) { return (TIPOS_INSTR[x.tipo] || '') + ' ' + (x.registro || '?') + ' ' + brIso(x.ini) + '–' + brIso(x.fim); }).join('; ')
      + '): ele pode mudar as regras do mês. O DP precisa validá-lo ou declará-lo NÃO aplicável (Regras/CCT, com justificativa). Até lá, só as regras do instrumento vigente são usadas e a escala não pode ser revisada.', lei: 'enquadramento sindical / art. 7º, XXVI, da CF' });
  // Y04: pacote de TESTE em empresa comum nunca vale e bloqueia (inclusive dado antigo)
  if (ef.sit.teste && ef.sit.teste.length)
    out.push({ regra: 'P07', grau: 'pend', txt: 'Instrumento vindo de pacote de TESTE (' + ef.sit.teste.map(function (x) { return x.registro || '?'; }).join(', ') + ') nesta empresa: não vale aqui e bloqueia a escala final. Pacote de teste só na empresa de demonstração; retire-o ou declare-o não aplicável.', lei: 'integridade do enquadramento' });
  if (ef.sit.orfaos && ef.sit.orfaos.length)
    out.push({ regra: 'P07', grau: 'pend', txt: 'Aditivo validado sem vínculo com o instrumento principal aplicado (' + ef.sit.orfaos.map(function (x) { return x.registro || '?'; }).join(', ') + '): não é aplicado. Vincule ao instrumento certo ou volte para revisão.', lei: 'enquadramento sindical' });
  if (ef.sit.incompletos && ef.sit.incompletos.length && ef.sit.estado === 'vigente')
    out.push({ regra: 'P07', grau: 'pend', txt: 'Aditivo sem evidência mínima (' + ef.sit.incompletos.map(function (x) { return (x.registro || '?') + ': ' + faltasEvidencia(x).join(', '); }).join('; ') + '): não é aplicado.', lei: 'enquadramento sindical' });
  if (ef.bloqueados.length)
    out.push({ regra: 'P07', grau: 'pend', txt: 'Parâmetro pedido sem instrumento validado e vigente: ' + ef.bloqueados.join(' e ') + ' — NÃO aplicado; a escala usa a regra legal.', lei: 'art. 7º, §§ 1º e 2º, da CF (EC 141)' });
  if (ef.sit.vencendo != null)
    out.push({ regra: 'A01', grau: 'al', txt: 'O instrumento coletivo vence em ' + ef.sit.vencendo + ' dia(s). Consulte o Mediador e o sindicato antes de planejar o próximo mês.', lei: 'vigência do instrumento' });
  var ant = new Date(ano, mes - 2, 1), aA = ant.getFullYear(), mA = ant.getMonth() + 1, ref = historicoReferencia(aA, mA), nomeAnt = MESES[mA - 1] + '/' + aA;
  if (ref.linhas && ref.origem !== 'revisada' && ref.origem !== 'base_real') {
    var tx = { projecao: 'A escala de ' + nomeAnt + ' não tem revisão confirmada: a continuidade usa a PROJEÇÃO do último rascunho. Revise o mês anterior (Relatórios → Histórico) antes de finalizar este.',
               legado: 'O histórico de ' + nomeAnt + ' não tem revisão confirmada neste app: a continuidade usa um histórico não revisado. Gere e revise o mês anterior.',
               importada: 'A revisão de ' + nomeAnt + ' veio de um backup: o app não aceita o status do arquivo como aprovação. Abra a revisão e use "Reconfirmar revisão (DP)" ou copie como rascunho e revise de novo.',
               hash_divergente: 'A revisão de ' + nomeAnt + ' não confere com o hash guardado (arquivo alterado ou corrompido): não é usada como base confirmada. Gere e revise o mês anterior de novo ou restaure um backup íntegro.' }[ref.origem];
    out.push({ regra: 'P08', grau: 'pend', txt: tx, lei: 'continuidade' });
  } else if (ref.origem === 'revisada') {
    var maisNovo = revisoesDe(aA, mA).some(function (r) { return r.status === 'rascunho' && r.rev > ref.rev; });
    if (maisNovo) out.push({ regra: 'A03', grau: 'al', txt: 'Há rascunho mais novo de ' + nomeAnt + ', mas a continuidade usa a revisão confirmada (rev. ' + ref.rev + '). Se o rascunho for o certo, revise-o: este mês ficará desatualizado.', lei: 'continuidade' });
  }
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
