/* ========================================================================
   IMPORTAR PACOTE DE CONVENÇÃO COLETIVA (N10) — offline, assinado
   Um pacote é um arquivo JSON com os dados de UM instrumento coletivo,
   assinado com ECDSA P-256 / SHA-256 pela chave privada do emissor (fora do
   app). O app só VERIFICA, com a chave pública embutida, usando a WebCrypto
   do navegador (crypto.subtle) — nenhuma criptografia própria, nenhum
   código executado, nenhuma URL carregada, nada enviado.
   - Chave embutida nesta versão: SOMENTE DE TESTE ("NTW-TESTE-2026"). A
     importação produtiva fica DESABILITADA até existir chave oficial
     autorizada; com a chave de teste, SÓ na empresa de demonstração (Y04:
     o modo simulação de uma empresa comum não é exceção). Nenhuma chave
     privada fica no HTML, no pacote de homologação ou nos testes.
   - O pacote vira um instrumento EM REVISÃO: nunca valida sozinho, nunca
     apaga histórico; o DP confere e valida pelo nome, como no cadastro manual.
   - Catálogo legal nacional (05_normas) é separado dos dados de CCT: o pacote
     não altera regra legal. Não há atualização automática.
   ======================================================================== */
var PACOTE_FORMATO = 'ntw-cct-pacote', PACOTE_SCHEMA = 1;
var CHAVES_PACOTE = {
  'NTW-TESTE-2026': { teste: true, jwk: { kty: 'EC', crv: 'P-256', x: '1eKBEPpMfYAi-ZycyKEXzyYGXgQ-cvmMLwHqZQ-Iqz8', y: 'erYR7J84JAGPJpVKGZlRTqApXTGdjjAuRFBPGDVsQZQ' } }
  // chave OFICIAL: ainda não existe — a importação produtiva fica desabilitada.
};
var PACOTE_CAMPOS = ['schemaVersion', 'id', 'versao', 'tipo', 'paiId', 'registro', 'processo', 'categoria', 'territorio', 'sindLaboral', 'sindPatronal', 'ini', 'fim', 'dataBase', 'fonte', 'origem', 'emitidoEm', 'clausulas', 'params', 'revoga'];
var PACOTE_USOS = { rege: 'rege (aplicada pelo app)', informativa: 'informativa', nao_suportada: 'não suportada (bloqueia a validação)' };

function b64urlBytes(s) {
  var a = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', t = String(s || '').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  if (/[^A-Za-z0-9_-]/.test(t)) return null;
  var out = [], buf = 0, bits = 0;
  for (var i = 0; i < t.length; i++) { buf = (buf << 6) | a.indexOf(t[i]); bits += 6; if (bits >= 8) { bits -= 8; out.push((buf >> bits) & 255); } }
  return new Uint8Array(out);
}
function cryptoSubtle() {
  var c = (typeof window !== 'undefined' && window.crypto) || (typeof self !== 'undefined' && self.crypto) || null;
  return c && c.subtle ? c.subtle : null;
}

/** Valida o formato do envelope e do conteúdo (tipos, limites, chaves desconhecidas). Devolve { erros, p }. */
function validarConteudoPacote(env) {
  var e = [];
  if (!ehObj(env) || env.formato !== PACOTE_FORMATO) return { erros: ['não é um pacote de convenção coletiva deste app'] };
  if (env.schemaVersion !== PACOTE_SCHEMA) return { erros: ['versão de esquema ' + sTxt(String(env.schemaVersion), 10) + ' não suportada (esperado ' + PACOTE_SCHEMA + ')'] };
  var extras = Object.keys(env).filter(function (k) { return ['formato', 'schemaVersion', 'keyId', 'payload', 'assinatura'].indexOf(k) === -1; });
  if (extras.length) e.push('campos desconhecidos no envelope: ' + extras.join(', '));
  if (typeof env.payload !== 'string' || env.payload.length > 200000) return { erros: e.concat(['conteúdo ausente ou grande demais']) };
  if (typeof env.assinatura !== 'string' || !b64urlBytes(env.assinatura)) return { erros: e.concat(['assinatura ausente ou malformada']) };
  var p; try { p = JSON.parse(env.payload); } catch (x) { return { erros: e.concat(['conteúdo não é JSON válido']) }; }
  if (!ehObj(p)) return { erros: e.concat(['conteúdo inválido']) };
  var desc = Object.keys(p).filter(function (k) { return PACOTE_CAMPOS.indexOf(k) === -1; });
  if (desc.length) e.push('campos desconhecidos: ' + desc.join(', '));
  if (p.schemaVersion !== PACOTE_SCHEMA) e.push('schemaVersion do conteúdo diferente do envelope');
  if (typeof p.id !== 'string' || !/^[a-z0-9][a-z0-9._-]{2,79}$/.test(p.id)) e.push('id inválido');
  if (!(Number.isInteger(p.versao) && p.versao >= 1 && p.versao <= 9999)) e.push('versão deve ser inteiro de 1 a 9999');
  if (!TIPOS_INSTR[p.tipo]) e.push('tipo inválido (CCT, ACT ou ADITIVO)');
  if (p.tipo === 'ADITIVO' && (typeof p.paiId !== 'string' || !p.paiId)) e.push('aditivo sem o id do pacote principal (paiId)');
  ['registro', 'categoria', 'territorio', 'fonte', 'origem'].forEach(function (k) { if (typeof p[k] !== 'string' || !p[k].trim() || p[k].length > 300) e.push(k + ' obrigatório (texto até 300)'); });
  ['processo', 'sindLaboral', 'sindPatronal', 'dataBase', 'emitidoEm', 'paiId'].forEach(function (k) { if (p[k] != null && (typeof p[k] !== 'string' || p[k].length > 300)) e.push(k + ' deve ser texto'); });
  if (!sData(p.ini) || !sData(p.fim) || p.ini > p.fim) e.push('vigência inválida (ini/fim AAAA-MM-DD, ini ≤ fim)');
  if (!Array.isArray(p.clausulas) || !p.clausulas.length || p.clausulas.length > 200) e.push('cláusulas: lista de 1 a 200');
  else p.clausulas.forEach(function (c, i) {
    if (!ehObj(c) || typeof c.num !== 'string' || typeof c.titulo !== 'string' || !PACOTE_USOS[c.uso] || c.titulo.length > 200 || c.num.length > 20) e.push('cláusula ' + (i + 1) + ' inválida (num, titulo, uso)');
    else if (c.param != null && !PARAMS_CCT.some(function (q) { return q.k === c.param; })) e.push('cláusula ' + c.num + ': parâmetro desconhecido "' + sTxt(String(c.param), 40) + '"');
    var ck = ehObj(c) ? Object.keys(c).filter(function (k) { return ['num', 'titulo', 'uso', 'param'].indexOf(k) === -1; }) : [];
    if (ck.length) e.push('cláusula ' + (i + 1) + ': campos desconhecidos ' + ck.join(', '));
  });
  if (!ehObj(p.params)) e.push('params obrigatório');
  else Object.keys(p.params).forEach(function (k) {
    var v = p.params[k], def = PARAMS_CCT.filter(function (q) { return q.k === k; })[0];
    if (!def) { e.push('parâmetro não suportado: ' + k); return; }
    if (k === 'obs') { if (typeof v !== 'string' || v.length > 300) e.push('obs deve ser texto até 300'); return; }
    if (PARAMS_BOOL.indexOf(k) !== -1 || k === 'domingoVedado') { if (typeof v !== 'boolean') e.push(k + ' deve ser verdadeiro/falso'); return; }
    var lim = { jornadaDiariaMax: [0, 12], prazoDivulgacaoDias: [0, 60], prazoCompensacaoDias: [0, 365] }[k];
    if (typeof v !== 'number' || !isFinite(v) || v < lim[0] || v > lim[1]) e.push(k + ' fora do limite ' + lim[0] + '–' + lim[1]);
  });
  if (ehObj(p.params) && p.params.domingoAutorizado && p.params.domingoVedado) e.push('domingo autorizado e vedado ao mesmo tempo');
  if (p.revoga != null && (!Array.isArray(p.revoga) || p.revoga.some(function (k) { return PARAMS_BOOL.indexOf(k) === -1; }))) e.push('revoga: lista de parâmetros conhecidos');
  if (p.revoga && p.revoga.length && p.tipo !== 'ADITIVO') e.push('só aditivo pode revogar parâmetros');
  return { erros: e, p: p };
}

/**
 * Verifica um pacote (assíncrono: WebCrypto). Devolve Promise de
 * { ok, erros, p, chave, previa }. Nada é alterado aqui.
 */
function verificarPacote(texto) {
  var falha = function (er) { return Promise.resolve({ ok: false, erros: er }); };
  if (typeof texto !== 'string' || texto.length > 300000) return falha(['arquivo vazio ou grande demais']);
  var env; try { env = JSON.parse(texto); } catch (x) { return falha(['o arquivo não é JSON']); }
  var v = validarConteudoPacote(env);
  if (v.erros.length) return falha(v.erros);
  var ch = CHAVES_PACOTE[env.keyId];
  if (!ch) return falha(['chave "' + sTxt(String(env.keyId), 40) + '" desconhecida: o pacote não é de um emissor reconhecido por esta versão']);
  var sub = cryptoSubtle();
  if (!sub) return falha(['este navegador não oferece verificação de assinatura (WebCrypto): importação indisponível']);
  var sig = b64urlBytes(env.assinatura), dados = new TextEncoder().encode(env.payload);
  return sub.importKey('jwk', ch.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'])
    .then(function (k) { return sub.verify({ name: 'ECDSA', hash: { name: 'SHA-256' } }, k, sig, dados); })
    .then(function (ok) {
      if (!ok) return { ok: false, erros: ['assinatura NÃO confere: o arquivo foi alterado ou não foi assinado por esta chave'] };
      var er = conflitosPacote(v.p);
      if (er.length) return { ok: false, erros: er };
      return sub.digest('SHA-256', dados).then(function (hb) {
        var hex = Array.prototype.map.call(new Uint8Array(hb), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
        // Y04: proveniência estrutural (não é texto editável): chave, teste, pacote, versão, digest do conteúdo assinado, esquema
        var prov = { keyId: env.keyId, teste: !!ch.teste, pacoteId: v.p.id, versao: v.p.versao, digest: hex, verificadoEm: new Date().toISOString(), schema: PACOTE_SCHEMA, legado: false };
        return { ok: true, erros: [], p: v.p, chave: env.keyId, teste: !!ch.teste, proveniencia: prov, previa: previaPacote(v.p) };
      });
    }, function (x) { return { ok: false, erros: ['falha na verificação da assinatura: ' + sTxt(String(x && x.message || x), 120)] }; });
}

/** Regras de consistência com o que já está cadastrado (versão, duplicado, categoria/território, vínculo). */
function conflitosPacote(p) {
  var e = [], L = ST.instrumentos || [];
  var mesmos = L.filter(function (x) { return x.origem === 'pacote' && String(x.pacoteId).split('@')[0] === p.id; });
  mesmos.forEach(function (x) {
    var v = parseInt(String(x.pacoteId).split('@')[1], 10) || 0;
    if (v === p.versao) e.push('pacote ' + p.id + ' versão ' + p.versao + ' já importado (duplicado)');
    else if (v > p.versao) e.push('versão ' + p.versao + ' é anterior à já importada (' + v + '): não é aceita');
    if (x.categoria !== p.categoria || x.territorio !== p.territorio) e.push('categoria/território diferente da versão já importada (' + x.categoria + ' — ' + x.territorio + ')');
  });
  if (L.some(function (x) { return x.registro === p.registro && x.origem !== 'pacote' && x.status !== 'retirado' && x.status !== 'substituido'; })) e.push('já existe instrumento cadastrado manualmente com o registro ' + p.registro + ': retire-o ou crie nova versão manual (conflito)');
  if (p.tipo === 'ADITIVO' && !L.some(function (x) { return x.origem === 'pacote' && String(x.pacoteId).split('@')[0] === p.paiId && x.status !== 'retirado'; })) e.push('aditivo de um pacote principal (' + p.paiId + ') que não foi importado');
  return e;
}
function instrumentoDePacote(p, ant) {
  var paiInst = p.tipo === 'ADITIVO' ? (ST.instrumentos || []).filter(function (x) { return x.origem === 'pacote' && String(x.pacoteId).split('@')[0] === p.paiId && (x.status === 'validado' || x.status === 'em_revisao'); }).pop() : null;
  return novoInstrumento({ tipo: p.tipo, registro: p.registro, processo: p.processo || '', sindLaboral: p.sindLaboral || '', sindPatronal: p.sindPatronal || '',
    territorio: p.territorio, categoria: p.categoria, ini: p.ini, fim: p.fim, dataBase: p.dataBase || '', fonte: p.fonte + ' · origem: ' + p.origem,
    clausulas: p.clausulas.map(function (c) { return c.num + ' ' + c.titulo + ' [' + c.uso + ']'; }).join('; ').slice(0, 600),
    versao: String(p.versao), status: 'em_revisao', origem: 'pacote', pacoteId: p.id + '@' + p.versao, versaoDe: ant ? ant.id : '', paiId: paiInst ? paiInst.id : '',
    naoSuportados: p.clausulas.filter(function (c) { return c.uso === 'nao_suportada'; }).map(function (c) { return c.num + ' ' + c.titulo; }),
    revoga: p.revoga || [], params: p.params, consultadoEm: hojeIso() });
}
/** Prévia comparativa: antes (versão anterior do mesmo pacote, se houver) × depois, e competências afetadas. */
function previaPacote(p) {
  var ant = (ST.instrumentos || []).filter(function (x) { return x.origem === 'pacote' && String(x.pacoteId).split('@')[0] === p.id; }).pop() || null;
  var novo = instrumentoDePacote(p, ant), dif = [];
  PARAMS_CCT.forEach(function (q) {
    var a = ant ? ant.params[q.k] : undefined, b = novo.params[q.k];
    if (JSON.stringify(a || null) !== JSON.stringify(b || null)) dif.push({ k: q.k, t: q.t, antes: a == null ? '—' : String(a), depois: b == null ? '—' : String(b), uso: q.uso });
  });
  return { anterior: ant ? { registro: ant.registro, versao: ant.versao, ini: ant.ini, fim: ant.fim, status: ant.status } : null, novo: novo, diferencas: dif,
           impacto: impactoInstrumento(novo), naoSuportadas: novo.naoSuportados, rege: p.clausulas.filter(function (c) { return c.uso === 'rege'; }).length, informativas: p.clausulas.filter(function (c) { return c.uso === 'informativa'; }).length };
}
/**
 * Importa um pacote JÁ verificado: cria o instrumento EM REVISÃO (nunca
 * validado), sem apagar nada. Com chave de teste, SÓ na empresa de demonstração.
 */
function importarPacoteVerificado(res) {
  if (!res || !res.ok) return 'pacote não verificado';
  // Y04: pacote de TESTE só na empresa de demonstração dedicada — o modo simulação NÃO é exceção
  if (res.teste && !ST.demo) return 'pacote assinado com a chave de TESTE: só pode ser importado na empresa de demonstração (a importação produtiva está desabilitada até existir chave oficial autorizada)';
  if (!res.proveniencia) return 'pacote sem proveniência verificada';
  var er = conflitosPacote(res.p); if (er.length) return er.join('; ');
  var antes = (ST.instrumentos || []).slice();
  var ant = (ST.instrumentos || []).filter(function (x) { return x.origem === 'pacote' && String(x.pacoteId).split('@')[0] === res.p.id; }).pop() || null;
  var inst = instrumentoDePacote(res.p, ant);
  inst.proveniencia = res.proveniencia;
  return transacao(function () {
    if (antes.length + 1 > LIM.instrumentos) return 'limite de ' + LIM.instrumentos + ' instrumentos coletivos atingido';
    ST.instrumentos = antes.concat([inst]); return '';
  }, 'a importação do pacote');
}

/* ---------------- tela (Regras/CCT) ---------------- */
var PACOTE_VERIF = null;
function htmlPacoteCCT() {
  var h = '<div class="cartao-acao" style="margin-top:12px"><h3>Importar pacote de convenção coletiva (arquivo assinado)</h3>'
    + '<p class="mini-txt">Arquivo .json assinado digitalmente. O app confere a assinatura no próprio navegador, sem internet, e mostra o que muda antes de importar. O pacote entra <b>em revisão</b>: o DP confere e valida como no cadastro manual. '
    + '<b>Nesta versão só existe a chave de TESTE</b>: a importação produtiva está desabilitada até haver chave oficial; com a chave de teste, <b>só na empresa de demonstração</b>. A origem de teste fica gravada no instrumento e nunca se perde.</p>'
    + '<label class="bt linha2" style="display:inline-block">Escolher pacote… <input type="file" id="arqPacote" accept=".json,application/json" hidden></label>';
  var r = PACOTE_VERIF;
  if (r && !r.ok) h += '<div class="mini-txt motivos-bloq"><b>Pacote recusado:</b><ul>' + r.erros.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>';
  if (r && r.ok) {
    var pv = r.previa, n = pv.novo;
    h += '<div class="mini-txt" style="margin-top:8px"><span class="pill pill-ok">assinatura confere</span> ' + (r.teste ? '<span class="pill pill-al">chave de TESTE</span> ' : '')
      + '<b>' + esc(TIPOS_INSTR[n.tipo]) + ' ' + esc(n.registro) + '</b> — ' + esc(n.categoria) + ' · ' + esc(n.territorio) + ' · vigência ' + brIso(n.ini) + ' a ' + brIso(n.fim) + ' · versão ' + esc(n.versao)
      + (pv.anterior ? '<br>Substitui (quando validado) a versão ' + esc(pv.anterior.versao) + ' (' + esc(STATUS_INSTR[pv.anterior.status] || pv.anterior.status) + ').' : '<br>Primeira versão deste pacote.')
      + '<br>Cláusulas: ' + pv.rege + ' regem, ' + pv.informativas + ' informativas' + (pv.naoSuportadas.length ? ', <b>' + pv.naoSuportadas.length + ' não suportada(s)</b> (' + esc(pv.naoSuportadas.join('; ')) + ') — o instrumento ficará só para simulação' : '') + '.'
      + '<table style="margin-top:6px"><thead><tr><th>Parâmetro</th><th>Antes</th><th>Depois</th><th>Uso</th></tr></thead><tbody>'
      + (pv.diferencas.length ? pv.diferencas.map(function (d) { return '<tr><td>' + esc(d.t) + '</td><td>' + esc(d.antes) + '</td><td><b>' + esc(d.depois) + '</b></td><td>' + esc(d.uso) + '</td></tr>'; }).join('') : '<tr><td colspan="4">sem mudança de parâmetros</td></tr>')
      + '</tbody></table>' + esc(pv.impacto)
      + '<div class="linha"><button class="bt ambar" data-pac="importar">Importar como rascunho (em revisão)</button><button class="bt linha2" data-pac="descartar">Descartar</button></div></div>';
  }
  return h + '</div>';
}
function lerArquivoPacote(arq) {
  if (!arq) return;
  if (arq.size > 300000) { PACOTE_VERIF = { ok: false, erros: ['arquivo grande demais'] }; desenharRegras(); return; }
  var fr = new FileReader();
  fr.onload = function () { verificarPacote(String(fr.result)).then(function (r) { PACOTE_VERIF = r; desenharRegras(); }); };
  fr.readAsText(arq);
}
function acaoPacote(x) {
  if (x === 'descartar') { PACOTE_VERIF = null; desenharRegras(); return; }
  if (x === 'importar') {
    var e = importarPacoteVerificado(PACOTE_VERIF);
    if (e) { aviso('Pacote não importado: ' + e + '.', 'err'); return; }
    PACOTE_VERIF = null; aviso('Pacote importado como rascunho (em revisão). Confira e valide em Regras/CCT.', 'ok'); desenharRegras(); desenharBarraComp();
  }
}
