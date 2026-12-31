/* ========================================================================
   IMPORTAÇÃO DA EQUIPE  (planilha .xlsx, .csv ou texto colado)
   ======================================================================== */

var COLUNAS_EQUIPE = ['Nome', 'Cargo', 'Turno', 'Sexo', 'Setor', 'Entrada', 'Saída', 'Início do almoço', 'Intervalo (min)', 'Escala', 'Jornada',
                      'Admissão', 'Desligamento', 'Nível superior', 'Remuneração (R$)', 'Matrícula', 'Ausências', 'Carga semanal (h)'];
var CAMPOS_EQUIPE = ['nome', 'cargo', 'turno', 'sexo', 'setor', 'hIni', 'hFim', 'hAlmoco', 'intervalo', 'escala', 'carga',
                     'admissao', 'desligamento', 'superior', 'remuneracao', 'matricula', 'ausencias', 'cargaSemanal'];
var LIM_IMPORT = { bytes: 10 * 1024 * 1024, membros: 300, texto: 40 * 1024 * 1024, linhas: 3000 };

function normTxt(x) {
  return String(x == null ? '' : x).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}
/** Cabeçalho -> campo. Aceita variações ("Saida", "Hora de entrada", "Intervalo em minutos"…). */
function campoDoCabecalho(h) {
  var t = normTxt(h).replace(/[^a-z0-9]/g, '');
  if (!t) return null;
  if (/matric|registro|codigo/.test(t)) return 'matricula';
  if (/ausenc|ferias|afast|licenc/.test(t)) return 'ausencias';
  if (/admiss/.test(t)) return 'admissao';
  if (/deslig|demiss|rescis/.test(t)) return 'desligamento';
  if (/superior|diploma|graduac/.test(t)) return 'superior';
  if (/remunera|salario/.test(t)) return 'remuneracao';
  if (/^nome|funcionario|colaborador/.test(t)) return 'nome';
  if (/cargo|funcao/.test(t)) return 'cargo';
  if (/setor|area|departamento/.test(t)) return 'setor';
  if (/turno/.test(t)) return 'turno';
  if (/sexo|genero/.test(t)) return 'sexo';
  if (/almoco/.test(t)) return 'hAlmoco';
  if (/intervalo/.test(t)) return 'intervalo';
  if (/entrada|inicio/.test(t)) return 'hIni';
  if (/saida|fim|termino/.test(t)) return 'hFim';
  if (/semanal/.test(t)) return 'cargaSemanal';
  if (/jornada|carga|periodo/.test(t)) return 'carga';
  if (/escala/.test(t)) return 'escala';
  return null;
}
/** "7:00", "07h30", "7h", 0.2916 (hora do Excel) -> "07:00". Vazio se não reconhecer. */
function normHora(v) {
  if (v == null || v === '') return '';
  if (typeof v === 'number' || /^0?\.\d+$/.test(String(v).trim())) {
    var fr = +v; if (fr >= 1) fr = fr % 1;
    var m = Math.round(fr * 1440); return hhmm(m);
  }
  var t = String(v).trim().toLowerCase().replace(/\s/g, '');
  // W03: forma estrita (nada de texto sobrando: "7:00abc" e "25:00" são recusados); a saída passa pelo validador único
  var r = t.match(/^(\d{1,2})(?:[:h](\d{2})?(?:h|min)?)?$/);
  if (!r) return '';
  var h = +r[1], mi = +(r[2] || 0);
  if (h > 23 || mi > 59) return '';
  return sHora((h < 10 ? '0' : '') + h + ':' + (mi < 10 ? '0' : '') + mi);
}
/** 15/03/2027, 2027-03-15 ou número de série do Excel -> "2027-03-15". */
function normData(v) {
  if (v == null || v === '') return '';
  // W09: toda saída passa pelo validador único sData (mês 13/00, dia 30/02 etc. são recusados)
  if (typeof v === 'number' || /^\d{5}(\.\d+)?$/.test(String(v).trim())) {
    var ns = +v; if (!(ns >= 1 && ns <= 2958465)) return '';
    var dt = new Date(Date.UTC(1899, 11, 30) + Math.floor(ns) * 864e5);
    return sData(dt.getUTCFullYear() + '-' + ('0' + (dt.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + dt.getUTCDate()).slice(-2));
  }
  var t = String(v).trim(), m = t.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2}|\d{4})$/);
  if (m) { var y = +m[3]; if (m[3].length === 2) y += 2000; return sData(y + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2)); }
  m = t.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ][\d:.]+Z?)?$/);
  return m ? sData(m[1] + '-' + m[2] + '-' + m[3]) : '';
}
function normTurno(v) {
  var t = normTxt(v);
  if (!t) return 'M';
  if (/^d|integral|dia todo|comercial/.test(t)) return 'D';
  if (/^n|noite|noturno/.test(t)) return 'N';
  if (/^t|tarde/.test(t)) return 'T';
  return 'M';
}
// Sexo: nunca presumir. Vazio ou desconhecido fica '' e a escala sai pendente.
function normSexo(v) { var t = normTxt(v); return /^(f|fem|feminino|mulher)$/.test(t) || /^fem/.test(t) ? 'F' : /^(m|masc|masculino|homem)$/.test(t) || /^masc/.test(t) ? 'M' : ''; }
function normEscala(v) {
  var t = normTxt(v).replace(/\s/g, '');
  if (!t || /auto/.test(t)) return '';
  if (/12x36|12por36/.test(t)) return '12x36';
  if (/6x1/.test(t)) return '6x1';
  if (/rodizio|5x2r/.test(t)) return '5x2r';
  if (/5x2/.test(t)) return '5x2';
  return '';
}

/**
 * Lê linhas (arrays de células) e monta a equipe SEM mexer no estado: devolve
 * { lista, msgs }. Se a primeira linha tem "Nome", usa os cabeçalhos; senão,
 * a ordem padrão de COLUNAS_EQUIPE. Quem já existe (mesma matrícula e mesmo
 * nome) mantém o ID — e o histórico continua ligado a essa pessoa.
 */
function prepararImportacao(linhas) {
  var msgs = [], lista = [];
  linhas = linhas.filter(function (l) { return l && l.some(function (c) { return String(c == null ? '' : c).trim(); }); });
  if (!linhas.length) return { lista: lista, msgs: msgs };
  var mapa = CAMPOS_EQUIPE.slice(), base = 1;
  var cab = linhas[0].map(campoDoCabecalho);
  if (cab.indexOf('nome') !== -1) { mapa = cab; linhas = linhas.slice(1); base = 2; }
  if (linhas.length > LIM_IMPORT.linhas) { msgs.push('mais de ' + LIM_IMPORT.linhas + ' linhas: só as primeiras foram lidas'); linhas = linhas.slice(0, LIM_IMPORT.linhas); }
  // W04 — vínculo ESTÁVEL: a matrícula identifica a pessoa (corrigir o nome mantém o ID e o histórico).
  // Sem matrícula, só reaproveita o ID se houver exatamente uma pessoa com o mesmo nome e também sem matrícula.
  var porMat = {}, porNome = {}, vistosMat = {}, novos = 0, atual = 0, conflitos = [];
  ST.equipe.forEach(function (f) {
    var m0 = String(f.matricula == null ? '' : f.matricula).trim();
    if (m0) porMat[m0] = f; else { var kn = normTxt(f.nome); porNome[kn] = porNome[kn] ? 'ambiguo' : f; }
  });
  var cols = mapa.filter(Boolean);
  linhas.forEach(function (l, li) {
    var r = {}, ln = 'linha ' + (li + base);
    l.forEach(function (c, i) { if (mapa[i]) r[mapa[i]] = c; });
    var nome = sTxt(String(r.nome == null ? '' : r.nome).trim());
    if (!nome || /^exemplo:?$/i.test(nome)) { if (l.some(function (c) { return String(c == null ? '' : c).trim(); }) && !nome) msgs.push(ln + ': sem nome — ignorada'); return; }
    var mat = sTxt(String(r.matricula == null ? '' : r.matricula).trim(), 20);
    if (mat && vistosMat[mat]) { msgs.push(ln + ' (' + nome + '): matrícula ' + mat + ' repetida na planilha (já usada na ' + vistosMat[mat] + ') — linha IGNORADA'); conflitos.push(ln); return; }
    if (mat) vistosMat[mat] = ln;
    var ex = null;
    if (mat && porMat[mat]) {
      ex = porMat[mat];
      if (normTxt(ex.nome) !== normTxt(nome)) msgs.push(ln + ': matrícula ' + mat + ' — nome alterado de "' + sTxt(ex.nome, 60) + '" para "' + nome + '" (mesma pessoa: histórico e revisões continuam ligados)');
    } else if (!mat && porNome[normTxt(nome)] && porNome[normTxt(nome)] !== 'ambiguo') ex = porNome[normTxt(nome)];
    else if (!mat && porNome[normTxt(nome)] === 'ambiguo') msgs.push(ln + ' (' + nome + '): há mais de uma pessoa com esse nome e sem matrícula — entra como pessoa NOVA; informe a matrícula para atualizar a pessoa certa');
    else if (mat && ST.equipe.some(function (o) { return normTxt(o.nome) === normTxt(nome) && String(o.matricula || '').trim() && String(o.matricula).trim() !== mat; })) { msgs.push(ln + ' (' + nome + '): já existe pessoa com esse nome e OUTRA matrícula — entra como pessoa nova; confira se não é a mesma'); conflitos.push(ln); }
    if (ex) atual++; else novos++;
    var f = { id: ex ? ex.id : novoId(), matricula: mat, nome: nome, cargo: sTxt(String(r.cargo || '').trim()),
              setor: sTxt(String(r.setor || '').trim()), turno: normTurno(r.turno), sexo: normSexo(r.sexo), escala: normEscala(r.escala), tipoFolga: 'fixa' };
    if (!f.sexo) msgs.push(ln + ' (' + nome + '): sexo ' + (String(r.sexo || '').trim() ? '"' + sTxt(r.sexo, 20) + '" não reconhecido' : 'vazio') + ' — a escala dessa pessoa sairá pendente');
    if (String(r.escala || '').trim() && !f.escala && !/auto/.test(normTxt(r.escala))) msgs.push(ln + ' (' + nome + '): escala "' + sTxt(r.escala, 20) + '" não reconhecida — ficou como sugestão (pendente de confirmação)');
    var hi = normHora(r.hIni), hf = normHora(r.hFim), ha = normHora(r.hAlmoco);
    [['hIni', hi, 'entrada'], ['hFim', hf, 'saída'], ['hAlmoco', ha, 'início do almoço']].forEach(function (x) {
      if (x[1]) f[x[0]] = x[1]; else if (r[x[0]] != null && String(r[x[0]]).trim()) msgs.push(ln + ' (' + nome + '): ' + x[2] + ' "' + sTxt(r[x[0]], 20) + '" inválida — ignorada');
    });
    if (r.intervalo !== '' && r.intervalo != null && !isNaN(+r.intervalo)) {
      var iv = +r.intervalo;
      f.intervalo = String(iv > 0 && iv < 1 ? Math.round(iv * 1440) : Math.max(0, Math.min(240, iv)));
    }
    var da = normData(r.admissao), dd = normData(r.desligamento);
    if (da) f.admissao = da; else if (String(r.admissao || '').trim()) msgs.push(ln + ' (' + nome + '): admissão inválida — ignorada');
    if (dd) f.desligamento = dd; else if (String(r.desligamento || '').trim()) msgs.push(ln + ' (' + nome + '): desligamento inválido — ignorado');
    if (/^(s|sim|x|true|1)/.test(normTxt(r.superior))) f.superior = true;
    if (r.remuneracao !== '' && r.remuneracao != null && numeroBR(r.remuneracao) > 0) f.remuneracao = String(numeroBR(r.remuneracao));
    var cg = normTxt(r.carga), mn = String(cg).match(/(\d+(?:[.,]\d+)?)/), num = mn ? parseFloat(mn[1].replace(',', '.')) : NaN;
    if (/meio|parcial/.test(cg) || (num > 0 && num < 8)) f.carga = String([4, 5, 6].indexOf(Math.round(num)) !== -1 ? Math.round(num) : 4);
    // W08: carga semanal do CONTRATO (h/semana) — importada, validada (1–44h), guardada e auditada
    if (r.cargaSemanal != null && String(r.cargaSemanal).trim()) {
      var cs = numeroBR(r.cargaSemanal);
      if (cs >= 1 && cs <= 44) f.cargaSemanal = cs;
      else msgs.push(ln + ' (' + nome + '): carga semanal "' + sTxt(r.cargaSemanal, 20) + '" inválida (use de 1 a 44 horas) — IGNORADA; a pessoa fica sem contrato semanal informado');
    }
    if (r.ausencias != null && String(r.ausencias).trim()) {
      f.ausencias = sTxt(r.ausencias, 500);
      if (!periodosAusencia(f).length) msgs.push(ln + ' (' + nome + '): ausências "' + sTxt(r.ausencias, 40) + '" não reconhecidas (use 05/01/2027-19/01/2027 férias)');
    }
    var ok = sanitizarFuncionario(f);
    if (ok) { ok.__existe = !!ex; lista.push(ok); }
  });
  return { lista: lista, msgs: msgs, cols: cols, novos: novos, atualizados: atual, conflitos: conflitos.length };
}
/** Aplica a importação preparada (substituir ou acrescentar). */
function aplicarImportacao(prep, substituir) {
  var lista = prep.lista.map(function (f) { var g = Object.assign({}, f); delete g.__existe; return g; });
  if (substituir) ST.equipe = lista.slice();
  else {
    // W04: acrescentar NÃO duplica — quem já existe (mesmo ID estável) é ATUALIZADO só nas colunas presentes na planilha
    var cols = prep.cols && prep.cols.length ? prep.cols : CAMPOS_EQUIPE;
    lista.forEach(function (f) {
      var ex = null; for (var i = 0; i < ST.equipe.length; i++) if (ST.equipe[i].id === f.id) { ex = i; break; }
      if (ex === null) { ST.equipe.push(f); return; }
      var m = Object.assign({}, ST.equipe[ex]);
      cols.forEach(function (c) { if (c in f) m[c] = f[c]; else if (c !== 'nome') delete m[c]; });
      m.nome = f.nome; m.matricula = f.matricula || m.matricula;
      ST.equipe[ex] = sanitizarFuncionario(m) || ST.equipe[ex];
    });
  }
  return lista.length;
}
/** Compatível com a API antiga (usada no colar lista e nos testes). */
function importarEquipe(linhas, substituir) { return aplicarImportacao(prepararImportacao(linhas), substituir); }

/** Aba Setores do modelo: Setor | Atividade | Dias que funciona | Mínimo por dia | Não fecha no almoço. */
function normDias(v) {
  var t = normTxt(v);
  if (!t || /todos|seg.*dom|7 dias/.test(t)) return [1, 2, 3, 4, 5, 6, 0];
  var cod = { seg: 1, ter: 2, qua: 3, qui: 4, sex: 5, sab: 6, dom: 0 };
  var faixa = t.match(/(seg|ter|qua|qui|sex|sab|dom)\w*\s*(?:a|ate|-)\s*(seg|ter|qua|qui|sex|sab|dom)/);
  if (faixa) {
    var ordem = [1, 2, 3, 4, 5, 6, 0], i = ordem.indexOf(cod[faixa[1]]), j = ordem.indexOf(cod[faixa[2]]);
    if (i <= j) return ordem.slice(i, j + 1);
  }
  var out = [];
  (t.match(/seg|ter|qua|qui|sex|sab|dom/g) || []).forEach(function (x) { if (out.indexOf(cod[x]) === -1) out.push(cod[x]); });
  return out.length ? out : [1, 2, 3, 4, 5, 6, 0];
}
function importarSetores(linhas) {
  linhas = linhas.filter(function (l) { return l && l.some(function (c) { return String(c == null ? '' : c).trim(); }); });
  if (linhas.length && /setor/.test(normTxt(linhas[0][0]))) linhas = linhas.slice(1);
  var n = 0;
  linhas.forEach(function (l) {
    var nome = String(l[0] == null ? '' : l[0]).trim(), k = chaveSetor(nome);
    if (!k) return;
    var at = normTxt(l[1]), m = null;
    MODELOS_SETOR.forEach(function (x) {
      if (!m && at && (normTxt(x.nome).indexOf(at) !== -1 || at.indexOf(normTxt(x.nome).split(' ')[0]) !== -1 || at === x.k)) m = x;
    });
    m = m || modeloSetor('outro');
    var alm = normTxt(l[4]);
    ST.setores[k] = { modelo: m.k, abertos: l[2] ? normDias(l[2]) : abertosDe(m.dias),
                      min: Math.max(0, parseInt(l[3], 10) || 0), intercalarAlmoco: /^s|sim|x|nao fecha/.test(alm) };
    n++;
  });
  return n;
}

/* ---- leitura de .csv ---- */
function lerCsv(txt) {
  txt = txt.replace(/^﻿/, '');
  var prim = txt.split(/\r?\n/)[0] || '';
  var sep = [';', '\t', ','].map(function (c) { return [c, prim.split(c).length]; }).sort(function (a, b) { return b[1] - a[1]; })[0][0];
  var linhas = [], lin = [], cel = '', aspas = false;
  for (var i = 0; i < txt.length; i++) {
    var ch = txt[i];
    if (aspas) {
      if (ch === '"' && txt[i + 1] === '"') { cel += '"'; i++; }
      else if (ch === '"') aspas = false;
      else cel += ch;
    } else if (ch === '"') aspas = true;
    else if (ch === sep) { lin.push(cel); cel = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && txt[i + 1] === '\n') i++;
      lin.push(cel); linhas.push(lin); lin = []; cel = '';
    } else cel += ch;
  }
  if (cel !== '' || lin.length) { lin.push(cel); linhas.push(lin); }
  return linhas;
}

/* ---- leitura de .xlsx (ZIP + XML, sem biblioteca) ---- */
function lerZip(buf) {
  if (buf.byteLength > LIM_IMPORT.bytes) throw new Error('arquivo maior que 10 MB');
  var u8 = new Uint8Array(buf), dv = new DataView(buf), fim = -1;
  for (var i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { fim = i; break; }
  }
  if (fim < 0) throw new Error('arquivo não é um .xlsx válido');
  var total = dv.getUint16(fim + 10, true), off = dv.getUint32(fim + 16, true), arqs = Object.create(null);
  if (total > LIM_IMPORT.membros) throw new Error('planilha com arquivos internos demais');
  var dec = new TextDecoder();
  for (var n = 0; n < total; n++) {
    if (dv.getUint32(off, true) !== 0x02014b50) break;
    var metodo = dv.getUint16(off + 10, true), tamC = dv.getUint32(off + 20, true);
    var lNome = dv.getUint16(off + 28, true), lExtra = dv.getUint16(off + 30, true), lCom = dv.getUint16(off + 32, true);
    var local = dv.getUint32(off + 42, true);
    var nome = dec.decode(u8.subarray(off + 46, off + 46 + lNome));
    if (local + 30 > u8.length) throw new Error('arquivo .xlsx corrompido');
    var ini = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
    if (ini + tamC > u8.length) throw new Error('arquivo .xlsx corrompido');
    arqs[nome] = { metodo: metodo, dado: u8.subarray(ini, ini + tamC) };
    off += 46 + lNome + lExtra + lCom;
  }
  return arqs;
}
function textoDoZip(arqs, nome) {
  var a = arqs[nome];
  if (!a) return Promise.resolve(null);
  if (a.metodo === 0) return Promise.resolve(new TextDecoder().decode(a.dado));
  if (typeof DecompressionStream === 'undefined') return Promise.reject(new Error('este navegador não abre .xlsx — salve a planilha como CSV'));
  // Descompressão com limite: protege contra "zip bomb".
  var rd = new Blob([a.dado]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), partes = [], total = 0;
  function passo() {
    return rd.read().then(function (r) {
      if (r.done) { var u = new Uint8Array(total), o = 0; partes.forEach(function (p) { u.set(p, o); o += p.length; }); return new TextDecoder().decode(u); }
      total += r.value.length;
      if (total > LIM_IMPORT.texto) { try { rd.cancel(); } catch (e) {} throw new Error('conteúdo descompactado grande demais'); }
      partes.push(r.value); return passo();
    });
  }
  return passo();
}
function colIndex(ref) {
  var l = (ref.match(/^[A-Z]+/) || ['A'])[0], n = 0;
  for (var i = 0; i < l.length; i++) n = n * 26 + (l.charCodeAt(i) - 64);
  return n - 1;
}
function lerXlsx(buf) {
  var arqs = lerZip(buf), xml = function (t) { return new DOMParser().parseFromString(t, 'application/xml'); };
  return Promise.all([textoDoZip(arqs, 'xl/workbook.xml'), textoDoZip(arqs, 'xl/_rels/workbook.xml.rels'), textoDoZip(arqs, 'xl/sharedStrings.xml')])
    .then(function (r) {
      var wb = xml(r[0]), rels = xml(r[1]), comp = [];
      if (r[2]) Array.prototype.forEach.call(xml(r[2]).getElementsByTagName('si'), function (si) {
        comp.push(Array.prototype.map.call(si.getElementsByTagName('t'), function (t) { return t.textContent; }).join(''));
      });
      var alvo = {};
      Array.prototype.forEach.call(rels.getElementsByTagName('Relationship'), function (x) { alvo[x.getAttribute('Id')] = x.getAttribute('Target'); });
      var abas = Array.prototype.map.call(wb.getElementsByTagName('sheet'), function (sh) {
        var id = sh.getAttribute('r:id') || sh.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
        var t = (alvo[id] || '').replace(/^\/?xl\//, '').replace(/^\//, '');
        return { nome: sh.getAttribute('name'), arq: 'xl/' + t };
      });
      return Promise.all(abas.map(function (a) { return textoDoZip(arqs, a.arq); })).then(function (txts) {
        var out = {};
        abas.forEach(function (a, i) {
          if (!txts[i]) return;
          var linhas = [];
          Array.prototype.forEach.call(xml(txts[i]).getElementsByTagName('row'), function (row) {
            var lin = [];
            Array.prototype.forEach.call(row.getElementsByTagName('c'), function (c) {
              var tipo = c.getAttribute('t'), v = c.getElementsByTagName('v')[0], val = '';
              if (tipo === 's') val = comp[+(v ? v.textContent : 0)] || '';
              else if (tipo === 'inlineStr') val = Array.prototype.map.call(c.getElementsByTagName('t'), function (t) { return t.textContent; }).join('');
              else if (v) val = (tipo === 'str' || tipo === 'b') ? v.textContent : (isNaN(+v.textContent) ? v.textContent : +v.textContent);
              lin[colIndex(c.getAttribute('r') || colLetra(lin.length) + '1')] = val;
            });
            linhas.push(lin);
          });
          out[a.nome] = linhas;
        });
        return out;
      });
    });
}

/* RC 2.3.2: formulário da empresa (nova ou dados da aberta) */
function abrirFormEmpresa(modo) {
  var m = el('#modalEmpresa'), nova = modo === 'nova', cad = ST.cadastro || {}, loc = ST.local || {};
  m.dataset.modo = nova ? 'nova' : 'editar';
  el('#empTitulo').textContent = nova ? 'Cadastrar nova empresa' : (EMPRESA.nome ? 'Dados da empresa' : 'Cadastrar empresa');
  el('#empNome').value = nova ? '' : (EMPRESA.nome || '');
  el('#empCnpj').value = nova ? '' : formatarCnpj(cad.cnpj || '');
  el('#empCidade').value = nova ? '' : (loc.municipio || '');
  el('#empUF').value = nova ? '' : (loc.uf || '');
  el('#empResp').value = nova ? '' : (cad.responsavel || '');
  el('#empContato').value = nova ? '' : (cad.contato || '');
  el('#empErro').hidden = true;
  FOCO_ANTES = document.activeElement; m.hidden = false; document.body.classList.add('modal-aberto');
  setTimeout(function () { el('#empNome').focus(); }, 0);
}
function fecharFormEmpresa() {
  el('#modalEmpresa').hidden = true; document.body.classList.remove('modal-aberto');
  if (FOCO_ANTES && FOCO_ANTES.focus) try { FOCO_ANTES.focus(); } catch (x) {}
}

function importarArquivo(f) {
  var ehXlsx = /\.xlsx$/i.test(f.name);
  var leitura = ehXlsx
    ? f.arrayBuffer().then(lerXlsx)
    : f.text().then(function (t) { return { 'Equipe': lerCsv(t) }; });
  leitura.then(function (abas) {
    var nomes = Object.keys(abas);
    var semEx = nomes.filter(function (n) { return !/exemplo|instruc|listas/.test(normTxt(n)); });
    var abaEq = semEx.filter(function (n) { return /equipe|funcion|colabor/.test(normTxt(n)); })[0] || semEx[0];
    var abaSet = semEx.filter(function (n) { return /setor/.test(normTxt(n)); })[0];
    var prep = prepararImportacao(abas[abaEq] || []);
    if (!prep.lista.length) { aviso('Nenhum funcionário encontrado em "' + f.name + '". Use a planilha modelo: a coluna Nome é obrigatória. Nada foi alterado.', 'err'); return; }
    // Prévia antes de mudar qualquer coisa.
    var resumo = prep.lista.length + ' pessoa(s) lida(s) de "' + f.name + '": ' + (prep.novos || 0) + ' nova(s), ' + (prep.atualizados || 0) + ' já cadastrada(s) (atualizadas pela matrícula, sem duplicar)' + (prep.conflitos ? ', ' + prep.conflitos + ' conflito(s)' : '') + '.' + (prep.msgs.length ? '\n\nAvisos (' + prep.msgs.length + '):\n- ' + prep.msgs.slice(0, 8).join('\n- ') + (prep.msgs.length > 8 ? '\n- …' : '') : '');
    if (!confirm(resumo + '\n\nContinuar com a importação?')) { aviso('Importação cancelada. Nada foi alterado.', ''); return; }
    var substituir = ST.equipe.length ? confirm('Substituir os ' + ST.equipe.length + ' funcionário(s) que já estão na lista?\n\nOK = substituir · Cancelar = acrescentar') : false;
    var n = 0, ns = 0;
    var eI = transacao(function () { n = aplicarImportacao(prep, substituir); ns = abaSet ? importarSetores(abas[abaSet]) : 0; return ''; }, 'a importação da planilha');
    desenharEquipe(); desenharSetores();
    if (eI && !soMemoria(eI)) { aviso('Planilha NÃO importada: ' + eI + '.', 'err'); return; }
    aviso(n + ' funcionário(s) importado(s)' + (ns ? ' e ' + ns + ' setor(es) configurado(s)' : '') + ' de "' + f.name + '".' + (prep.msgs.length ? ' ' + prep.msgs.length + ' aviso(s) — confira sexo, horários e escalas.' : ''), prep.msgs.length ? '' : 'ok');
  }).catch(function (e) {
    aviso('Não consegui ler "' + f.name + '": ' + (e && e.message ? e.message : e) + '.', 'err');
  });
}

/** Planilha modelo para preencher a equipe e os setores, com listas de opções. */
var LISTAS_MODELO = {
  turno: ['Manhã', 'Tarde', 'Noite', 'Dia todo'],
  sexo: ['Masculino', 'Feminino'],
  escala: ['auto', '5x2', '5x2 rodízio', '6x1', '12x36'],
  jornada: ['Integral', 'Meio período 4h', 'Meio período 5h', 'Meio período 6h'],
  intervalo: ['0', '15', '30', '60', '90', '120'],
  dias: ['todos', 'seg a sab', 'seg a sex', 'seg a qui', 'ter a dom', 'ter a sab'],
  almoco: ['não', 'sim'],
  superior: ['não', 'sim']
};
function baixarModelo() {
  var L = LISTAS_MODELO, atividades = MODELOS_SETOR.map(function (m) { return m.nome; });
  var listas = [['Turno', L.turno], ['Sexo', L.sexo], ['Escala', L.escala], ['Jornada', L.jornada],
                ['Intervalo', L.intervalo], ['Atividade', atividades], ['Dias', L.dias], ['Almoço', L.almoco], ['Superior', L.superior]];
  // Aba oculta "Listas": uma coluna por lista; as caixinhas apontam para ela.
  var maxL = Math.max.apply(null, listas.map(function (x) { return x[1].length; }));
  var lLis = [];
  for (var i = 0; i < maxL; i++) lLis.push(listas.map(function (x) { return x[1][i] != null ? x[1][i] : ''; }));
  var ref = function (k) {
    var idx = listas.map(function (x) { return x[0]; }).indexOf(k), col = colLetra(idx);
    return 'Listas!$' + col + '$2:$' + col + '$' + (listas[idx][1].length + 1);
  };
  var N_EQ = 300, N_SET = 40;

  var cEq = COLUNAS_EQUIPE.map(function (t, i) { return { t: t, w: [28, 24, 12, 13, 18, 10, 10, 16, 14, 14, 18, 13, 14, 14, 17][i] }; });
  // RC 2.3.2: linhas TOTALMENTE em branco (só as caixinhas de opção). Em branco, o app usa o padrão ao importar.
  var lEqVazia = [];
  for (var r = 0; r < N_EQ; r++) lEqVazia.push(['', '', '', '', '', '', '', '', '', '', '', '', '', '', '']);
  var valEq = function (fim) {
    return [
      { col: 2, ini: 2, fim: fim, lista: ref('Turno'), titulo: 'Turno', dica: 'Manhã, Tarde, Noite ou Dia todo.' },
      { col: 3, ini: 2, fim: fim, lista: ref('Sexo'), titulo: 'Sexo', dica: 'Usado na regra de domingos (art. 386 da CLT para mulheres).' },
      { col: 8, ini: 2, fim: fim, lista: ref('Intervalo'), livre: true, titulo: 'Intervalo (min)', dica: 'Minutos de almoço ou pausa. Em branco = o do turno.' },
      { col: 9, ini: 2, fim: fim, lista: ref('Escala'), titulo: 'Escala', dica: 'auto = o app escolhe pelo setor ou cargo.' },
      { col: 10, ini: 2, fim: fim, lista: ref('Jornada'), titulo: 'Jornada', dica: 'Integral ou meio período (sem almoço).' },
      { col: 13, ini: 2, fim: fim, lista: ref('Superior'), titulo: 'Nível superior', dica: 'Para a exceção do art. 8º da EC 141 (com remuneração ≥ 2,5x o teto do INSS).' }
    ];
  };
  var lEq = [
    ['João Batista', 'Ordenhador', 'Manhã', 'Masculino', 'Ordenha', '04:30', '13:30', '08:30', 60, 'auto', 'Integral', '', '', 'não', ''],
    ['Maria Aparecida', 'Ordenhadora', 'Manhã', 'Feminino', 'Ordenha', '04:30', '13:30', '09:30', 60, 'auto', 'Integral', '15/01/2027', '', 'não', ''],
    ['Ana Paula Silva', 'Analista Contábil', 'Dia todo', 'Feminino', 'Escritório', '08:00', '17:00', '12:00', 60, '5x2', 'Integral', '', '', 'não', ''],
    ['Júlia Castro', 'Recepcionista', 'Tarde', 'Feminino', 'Escritório', '13:00', '17:00', '', 0, '5x2', 'Meio período 4h', '', '', 'não', ''],
    ['Débora Lima', 'Analista DP', 'Manhã', 'Feminino', 'Escritório', '07:00', '13:15', '10:00', 15, '5x2', 'Meio período 6h', '', '', 'não', ''],
    ['Carla Mendes', 'Diretora financeira', 'Dia todo', 'Feminino', 'Escritório', '08:00', '18:00', '12:00', 60, '5x2', 'Integral', '', '', 'sim', '25.000,00'],
    ['Marcos Souza', 'Porteiro', 'Noite', 'Masculino', 'Portaria', '19:00', '07:00', '', 60, '12x36', 'Integral', '', '20/01/2027', 'não', '']
  ];
  var cSet = [{ t: 'Setor', w: 18 }, { t: 'Atividade', w: 32 }, { t: 'Dias que funciona', w: 22 }, { t: 'Mínimo trabalhando por dia', w: 16 }, { t: 'Não fecha no almoço', w: 16 }];
  var lSetVazia = [];
  for (var q = 0; q < N_SET; q++) lSetVazia.push(['', '', '', '', '']);
  var valSet = function (fim) {
    return [
      { col: 1, ini: 2, fim: fim, lista: ref('Atividade'), titulo: 'Atividade', dica: 'Define os dias e a escala padrão do setor.' },
      { col: 2, ini: 2, fim: fim, lista: ref('Dias'), livre: true, titulo: 'Dias que funciona', dica: 'Escolha ou escreva os dias, ex.: seg, ter, qui, sex, sab. Dia que não aparece vira folga fixa.' },
      { col: 4, ini: 2, fim: fim, lista: ref('Almoço'), titulo: 'Não fecha no almoço', dica: 'sim = o app intercala o almoço da equipe.' }
    ];
  };
  var lSet = [
    ['Ordenha', 'Leite (ordenha)', 'todos', 2, 'sim'],
    ['Lavoura', 'Grãos e lavoura', 'seg a sab', 1, 'não'],
    ['Escritório', 'Escritório / administrativo', 'seg a sex', 1, 'não'],
    ['Portaria', 'Portaria / vigilância (plantão)', 'todos', 1, 'não']
  ];
  var cIn = [{ t: 'Coluna', w: 26 }, { t: 'Como preencher', w: 110 }];
  var lIn = [
    ['Como usar', 'Preencha uma pessoa por linha na aba Equipe (' + N_EQ + ' linhas com caixinhas de opção) e, se quiser, os setores na aba Setores. As abas vêm em branco: o que ficar vazio o app completa com o padrão (turno Manhã, escala auto, jornada Integral, intervalo do turno, setor funcionando todos os dias). As abas "EXEMPLO" só mostram como fica preenchido e NÃO são importadas. No app: Equipe → Importar planilha.'],
    ['Nome', 'Obrigatório. Linhas sem nome são ignoradas, mesmo com as caixinhas preenchidas.'],
    ['Cargo', 'Livre. Com escala "auto", o app sugere a escala pela atividade do setor ou pelo cargo.'],
    ['Turno', 'Lista: Manhã, Tarde, Noite ou Dia todo. Define o horário padrão (aba Parâmetros do app) quando entrada e saída ficam em branco.'],
    ['Sexo', 'Lista: Masculino ou Feminino. Usado na regra de domingos: para mulheres, nunca dois domingos seguidos trabalhados (art. 386 da CLT). Não aparece nos murais.'],
    ['Setor', 'Pessoas com o mesmo setor não folgam no mesmo dia. Escreva o nome igual para todos do setor.'],
    ['Entrada / Saída', 'Horário, ex.: 07:00. Em branco = horário do turno. O app calcula as horas do dia por aqui: 07:00 às 13:00 sem almoço = 6h; com pausa de 15 min = 5h45 (o intervalo não conta como hora trabalhada).'],
    ['Início do almoço', 'Ex.: 12:00. Em branco = o app define (e intercala, se o setor não fecha no almoço).'],
    ['Intervalo (min)', 'Lista com 0, 15, 30, 60, 90 ou 120 (aceita outro valor). Em branco = o do turno. Acima de 6h de trabalho o mínimo é 60 min; de 4h a 6h, 15 min (art. 71 da CLT).'],
    ['Escala', 'Lista: auto, 5x2, 5x2 rodízio, 6x1 ou 12x36. "auto" = o app escolhe pelo setor ou pelo cargo.'],
    ['Jornada', 'Lista: Integral, Meio período 4h, 5h ou 6h. Meio período não tem almoço (até 4h sem intervalo; acima de 4h, pausa de 15 min) e limite de 30h por semana (art. 58-A da CLT). Com "Integral" e um horário de menos de 8h, o app usa as horas do horário.'],
    ['Admissão / Desligamento', 'Data, ex.: 15/01/2027. Em branco = trabalha o mês inteiro. Os dias fora do contrato aparecem como "—" e não contam como trabalho nem folga; o mínimo de domingos de folga fica proporcional.'],
    ['Nível superior / Remuneração', 'Para a exceção do art. 8º da EC 141: com diploma de nível superior ("sim") e remuneração mensal de pelo menos 2,5 vezes o teto do INSS (2026: R$ 21.188,88), o app não confere limites de horas nem controle de jornada — só os 2 dias de repouso remunerado. Salvo liberalidade do empregador ou norma coletiva.'],
    ['Aba Setores — Atividade', 'Lista com as ' + atividades.length + ' atividades do app. Define os dias que o setor funciona e a escala padrão.'],
    ['Aba Setores — Dias', 'Lista: todos, seg a sab, seg a sex… ou escreva os dias, ex.: "seg, ter, qui, sex, sab". Dia que não aparece vira folga fixa do setor.'],
    ['Aba Setores — Mínimo', 'Quantas pessoas do setor precisam estar trabalhando em cada dia. O app avisa se precisa contratar.'],
    ['Aba Setores — Almoço', 'Lista: sim ou não. "sim" quando o setor não pode ficar vazio no almoço: o app intercala o horário de almoço da equipe.'],
    ['Parâmetros da empresa', 'Feriados municipais, horário de cada turno, regra de domingos, feriado trabalhado e tetos de horas ficam no app (abas Feriados e Parâmetros), não na planilha.']
  ];
  var blob = pacoteXlsx([
    { nome: 'Equipe', xml: planilhaXml(cEq, lEqVazia, 1, valEq(N_EQ + 1)) },
    { nome: 'Setores', xml: planilhaXml(cSet, lSetVazia, 1, valSet(N_SET + 1)) },
    { nome: 'EXEMPLO equipe (não importa)', xml: planilhaXml(cEq, lEq, 1, valEq(lEq.length + 1)) },
    { nome: 'EXEMPLO setores (não importa)', xml: planilhaXml(cSet, lSet, 1, valSet(lSet.length + 1)) },
    { nome: 'Instrucoes', xml: planilhaXml(cIn, lIn, 1) },
    { nome: 'Listas', oculta: true, xml: planilhaXml(listas.map(function (x) { return { t: x[0], w: 30 }; }), lLis, 0) }
  ]);
  baixar(blob, 'Modelo_Equipe_Escala_CLT_NTW.xlsx');
  aviso('Planilha modelo baixada. Preencha, salve e use "Importar planilha".', 'ok');
}

function iniciar() {
  // seletor de mês/ano
  el('#mes').innerHTML = MESES.map(function (m, i) {
    return '<option value="' + (i + 1) + '">' + m.charAt(0).toUpperCase() + m.slice(1) + '</option>';
  }).join('');
  var hoje = new Date();
  el('#mes').value = hoje.getMonth() + 1;
  el('#ano').value = hoje.getFullYear();

  carregar();
  desenharEmpresas();
  desenharEquipe();
  desenharFeriados();
  desenharRegime();
  desenharParams();
  desenharMeses();
  desenharAjuda();
  desenharPlano();
  desenharResumo();
  desenharSetores(); desenharBarraComp();
  // ações comuns a todas as telas
  document.addEventListener('click', function (ev) {
    var t = ev.target;
    if (t.closest('[data-zerar]')) { comecarDoZero(); return; }
    if (t.closest('[data-demo]')) { usarDemonstracao(); return; }
    if (t.closest('[data-cadastro]') || t.closest('[data-ir="cadastro"]')) { abrirFormEmpresa('editar'); return; }
    if (t.closest('[data-gerar]')) { gerar(); return; }
    var ds = t.closest('[data-dia-setor]'); if (ds) { abrirDiaSetores(+ds.dataset.diaSetor); return; }
    var dm = t.closest('[data-dia-mob]'); if (dm) { DIA_MOBILE = +dm.dataset.diaMob; desenharListaMobile(); return; }
    var b = t.closest('[data-ir]'); if (b) { irPara(b.dataset.ir); return; }
    var rs = t.closest('[data-rm-setor]'); if (rs) { var e1 = removerSetor(rs.dataset.rmSetor); if (e1) aviso('Não removido: ' + e1 + '.', 'err'); desenharSetores(); return; }
    var ar = t.closest('[data-abrir-rev]'); if (ar) { var pr = ar.dataset.abrirRev.split('|'), p2 = pr[0].split('-'); if (!abrirRevisao(+p2[0], +p2[1], +pr[1])) { aviso('Revisão não encontrada.', 'err'); return; } aposTrocarRevisao(); irPara('escala'); return; }
    var rv = t.closest('[data-rev]'); if (rv) { acaoRevisao(rv.dataset.rev); return; }
    var ins = t.closest('[data-instr]'); if (ins) { var e3 = acaoInstrumento(ins.dataset.instr, ins.dataset.id); if (e3) aviso(e3 + '.', 'err'); return; }
    var en = t.closest('[data-enq]'); if (en) { acaoEnquadramento(en.dataset.enq); return; }
    var bh = t.closest('[data-bh]'); if (bh) { acaoBaseHist(bh.dataset.bh, bh.dataset.k); return; }
    var pc = t.closest('[data-pac]'); if (pc) { acaoPacote(pc.dataset.pac); return; }
    var im = t.closest('[data-imprimir]'); if (im) { imprimirModelo(im.dataset.imprimir); return; }
  });
  el('#btAddSetor').addEventListener('click', function () {
    var e = criarSetor(el('#novoSetorNome').value);
    if (e) { aviso('Setor não criado: ' + e + '.', 'err'); return; }
    el('#novoSetorNome').value = ''; desenharSetores(); desenharEquipe(); aviso('Setor criado. Escolha a atividade para definir dias e mínimo.', 'ok');
  });
  el('#novoSetorNome').addEventListener('keydown', function (ev) { if (ev.key === 'Enter') el('#btAddSetor').click(); });
  el('#btCancelarGer').addEventListener('click', cancelarGeracao);
  ['#fBusca', '#fSetor', '#fTurno', '#fStatus', '#fPeriodo', '#fVisao'].forEach(function (s) {
    el(s).addEventListener(s === '#fBusca' ? 'input' : 'change', function () {
      FILTRO = { busca: el('#fBusca').value, setor: el('#fSetor').value, turno: el('#fTurno').value, status: el('#fStatus').value, periodo: el('#fPeriodo').value, visao: el('#fVisao').value };
      desenharGrade();
    });
  });
  el('#aba-regras').addEventListener('change', function (ev) {
    var t = ev.target, m = { rgCnae: 'cnae', rgAtiv: 'atividade', rgUF: 'uf', rgMun: 'municipio' }[t.id];
    if (!m) return;
    ST.local[m] = m === 'uf' ? sTxt(t.value, 2).toUpperCase() : sTxt(t.value, 80);
    salvar(); desenharFeriados(); desenharRegras();
  });
  el('#grade').addEventListener('keydown', function (ev) {
    var td = ev.target.closest && ev.target.closest('td[data-dia]'); if (!td) return;
    if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); abrirDia(+td.dataset.lin, +td.dataset.dia); return; }
    var mov = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] }[ev.key]; if (!mov) return;
    ev.preventDefault();
    var tr = td.parentNode, rows = Array.prototype.slice.call(tr.parentNode.children), ri = rows.indexOf(tr) + mov[0];
    var cells = Array.prototype.slice.call(tr.querySelectorAll('td[data-dia]')), ci = cells.indexOf(td) + mov[1];
    var alvo = rows[ri] ? rows[ri].querySelectorAll('td[data-dia]')[Math.max(0, ci)] : null;
    if (alvo) alvo.focus();
  });
  el('#btZerar').addEventListener('click', comecarDoZero);
  Array.prototype.forEach.call(document.querySelectorAll('.versao-app'), function (x) { x.textContent = VERSAO; });
  document.addEventListener('change', function (ev) { if (ev.target && ev.target.id === 'arqPacote') { lerArquivoPacote(ev.target.files && ev.target.files[0]); ev.target.value = ''; } });   // versão sempre da constante, nunca texto fixo
  el('#buscaEquipe').addEventListener('input', filtrarEquipe);

  // navegação
  els('nav button').forEach(function (b) {
    b.addEventListener('click', function () { irPara(b.dataset.aba); });
  });

  // período
  el('#mes').addEventListener('change', function () { desenharFeriados(); desenharRegime(); desenharEquipe(); desenharBarraComp(); desenharResumo(); desenharRegras(); });
  el('#ano').addEventListener('input', function () { desenharFeriados(); desenharRegime(); desenharEquipe(); desenharBarraComp(); desenharResumo(); desenharRegras(); });
  el('#btGerar').addEventListener('click', gerar);

  // equipe
  el('#btAddFunc').addEventListener('click', function () {
    addFuncionario(); desenharEquipe(); salvar();
    var ins = els('#tbEquipe input[data-c="nome"]');
    if (ins.length) ins[ins.length - 1].focus();
  });
  el('#btLimparEquipe').addEventListener('click', function () {
    if (!ST.equipe.length) return;
    if (!confirm('Remover todos os ' + ST.equipe.length + ' funcionários da lista?')) return;
    ST.equipe = []; desenharEquipe(); salvar();
  });
  el('#tbEquipe').addEventListener('input', function (ev) {
    var t = ev.target;
    if (t.dataset.i == null || t.type === 'checkbox') return;
    ST.equipe[+t.dataset.i][t.dataset.c] = t.value;
    salvar();
  });
  el('#tbEquipe').addEventListener('change', function (ev) {
    var t = ev.target;
    if (t.dataset.i == null) return;
    ST.equipe[+t.dataset.i][t.dataset.c] = t.type === 'checkbox' ? t.checked : t.value;
    salvar();
    if (['cargo', 'escala', 'carga', 'cargaSemanal', 'hIni', 'hFim', 'turno', 'superior', 'remuneracao', 'admissao', 'desligamento'].indexOf(t.dataset.c) !== -1) desenharEquipe();
  });
  el('#tbEquipe').addEventListener('click', function (ev) {
    var i = ev.target.dataset.rm;
    if (i == null) return;
    ST.equipe.splice(+i, 1); desenharEquipe(); salvar();
  });

  // colar lista
  el('#btColar').addEventListener('click', function () { el('#areaColar').hidden = false; el('#txColar').focus(); });
  el('#btCancelarColar').addEventListener('click', function () { el('#areaColar').hidden = true; });
  el('#btImportar').addEventListener('click', function () {
    var linhas = el('#txColar').value.split(/\r?\n/).map(function (ln) { return ln.split(/[;\t]/); });
    var n = importarEquipe(linhas, false);
    el('#txColar').value = '';
    el('#areaColar').hidden = true;
    desenharEquipe(); salvar();
    aviso(n ? n + ' funcionário(s) importado(s).' : 'Nada foi importado — confira o formato.', n ? 'ok' : 'err');
  });
  el('#btModelo').addEventListener('click', baixarModelo);
  el('#btImportarArq').addEventListener('click', function () { el('#arqEquipe').click(); });
  el('#arqEquipe').addEventListener('change', function (ev) {
    var f = ev.target.files && ev.target.files[0];
    ev.target.value = '';
    if (f) importarArquivo(f);
  });

  // feriados (tipos, justificativa, fechamento, confirmação do DP)
  el('#listaFeriados').addEventListener('click', function (ev) {
    var t = ev.target.closest ? ev.target.closest('button') : ev.target; if (!t) return;
    var ds = t.dataset, j;
    if (ds.rmfer) ST.feriadosExtras = ST.feriadosExtras.filter(function (f) { return f.data !== ds.rmfer; });
    else if (ds.rmfech) ST.fechamentos = (ST.fechamentos || []).filter(function (f) { return f.data !== ds.rmfech; });
    else if (ds.ferOk) ST.feriadosExtras.forEach(function (f) { if (f.data === ds.ferOk) f.situacao = 'confirmado'; });
    else if (ds.ferConfirmar) { ST.local.confirmados = ST.local.confirmados || {}; ST.local.confirmados[ds.ferConfirmar] = true; }
    else if (ds.ferDesmarcar) {
      j = prompt('Por que este feriado NÃO se aplica à empresa? (obrigatório — ex.: lei municipal não prevê; decisão do DP)');
      if (!j || !String(j).trim()) { aviso('Sem justificativa o feriado continua aplicado.', 'err'); return; }
      ST.ferJustificativas = ST.ferJustificativas || {}; ST.ferJustificativas[ds.ferDesmarcar] = sTxt(String(j).trim(), 160);
      if (ST.ferDesmarcados.indexOf(ds.ferDesmarcar) === -1) ST.ferDesmarcados.push(ds.ferDesmarcar);
    } else if (ds.ferReativar) {
      ST.ferDesmarcados = ST.ferDesmarcados.filter(function (x) { return x !== ds.ferReativar; });
      if (ST.ferJustificativas) delete ST.ferJustificativas[ds.ferReativar];
    } else if (ds.ferRegistrar) {
      j = prompt('Fundamento (lei municipal/estadual nº, ou cláusula da CCT/ACT) para tratar ' + ds.desc + ' como feriado:');
      if (!j || !String(j).trim()) { aviso('Sem fundamento o ponto facultativo não é aplicado.', 'err'); return; }
      ST.feriadosExtras.push({ data: ds.ferRegistrar, desc: ds.desc, tipo: /cct|act|cl[aá]usula|conven/i.test(j) ? 'cct' : 'municipal', fonte: sTxt(String(j).trim(), 160), situacao: 'confirmado' });
    } else if (ds.ferFechar) {
      j = prompt('Motivo do fechamento da empresa em ' + brIso(ds.ferFechar) + ' (ex.: decisão da diretoria):');
      if (j === null) return;
      ST.fechamentos = ST.fechamentos || [];
      ST.fechamentos.push({ data: ds.ferFechar, desc: ds.desc, motivo: sTxt(String(j || 'decisão da empresa').trim(), 160) });
    } else return;
    salvar(); desenharFeriados(); if (typeof marcarDesatualizada === 'function') marcarDesatualizada();
  });
  ['locUF', 'locMun'].forEach(function (id) {
    var e = el('#' + id); if (!e) return;
    e.addEventListener('change', function () { ST.local.uf = sTxt(el('#locUF').value, 2).toUpperCase(); ST.local.municipio = sTxt(el('#locMun').value, 80); salvar(); desenharFeriados(); });
  });
  el('#btAddFer').addEventListener('click', function () {
    var data = el('#novoFerData').value;
    var desc = el('#novoFerDesc').value.trim();
    if (!data) { aviso('Informe a data do feriado.', 'err'); return; }
    if (ST.feriadosExtras.some(function (f) { return f.data === data; })) {
      aviso('Esse feriado já está na lista.', 'err'); return;
    }
    var tipo = el('#novoFerTipo').value, fonte = el('#novoFerFonte').value.trim(), sit = el('#novoFerSit').value;
    if (sit === 'confirmado' && !fonte) { aviso('Informe a lei ou a cláusula para marcar como confirmado — ou cadastre como pendente.', 'err'); return; }
    ST.feriadosExtras.push({ data: data, desc: desc || TIPO_FER[tipo] || 'Feriado local', tipo: tipo, fonte: sTxt(fonte, 160), situacao: sit === 'confirmado' ? 'confirmado' : 'pendente' });
    el('#novoFerData').value = ''; el('#novoFerDesc').value = ''; el('#novoFerFonte').value = '';
    salvar(); desenharFeriados();
    var p = data.split('-');
    if (+p[1] !== +el('#mes').value || +p[0] !== +el('#ano').value) {
      aviso('Feriado guardado. Ele é de ' + MESES[+p[1] - 1] + '/' + p[0] + ', então só aparece ao selecionar esse mês.');
    } else {
      aviso('Feriado acrescentado.', 'ok');
    }
  });

  // plano EC 141
  el('#listaPlano').addEventListener('change', function (ev) {
    var id = ev.target.dataset.plano;
    if (!id) return;
    if (ev.target.checked) ST.plano[id] = true; else delete ST.plano[id];
    salvar(); desenharPlano(); desenharResumo();
  });

  // setores e atividades
  el('#tbSetores').addEventListener('change', function (ev) {
    var t = ev.target, k = t.dataset.setor;
    if (!k) return;
    if (t.dataset.campo === 'modelo') {
      var c0 = ST.setores[k] || {};
      if (!t.value) ST.setores[k] = { nome: c0.nome || nomeDoSetor(k), modelo: '', abertos: [1, 2, 3, 4, 5, 6, 0], min: 0 };
      else {
        var m = modeloSetor(t.value);
        ST.setores[k] = { nome: c0.nome || nomeDoSetor(k), modelo: t.value, abertos: abertosDe(m.dias), min: c0.min ? c0.min : 1, intercalarAlmoco: !!c0.intercalarAlmoco };
      }
    } else if (t.dataset.dia && ST.setores[k]) {
      var w = +t.dataset.dia, ab = diasDoSetor(ST.setores[k]).slice(), pos = ab.indexOf(w);
      if (t.checked && pos === -1) ab.push(w);
      if (!t.checked && pos !== -1) {
        if (ab.length === 1) { aviso('O setor precisa funcionar em pelo menos um dia.', 'err'); desenharSetores(); return; }
        ab.splice(pos, 1);
      }
      ST.setores[k].abertos = ab;
      delete ST.setores[k].dias;
    } else if (ST.setores[k] && t.dataset.campo === 'intercalarAlmoco') {
      ST.setores[k].intercalarAlmoco = t.checked;
    } else if (ST.setores[k]) {
      ST.setores[k][t.dataset.campo] = t.dataset.campo === 'min' ? Math.max(0, parseInt(t.value, 10) || 0) : t.value;
    }
    salvar(); desenharEquipe(); desenharSetores();
    aviso('Setor atualizado. Gere a escala de novo para aplicar.');
  });

  // parâmetros
  el('#formParams').addEventListener('change', function (ev) {
    var t = ev.target;
    if (t.dataset.sim) {
      if (t.checked && !confirm('Ligar o modo simulação?\n\nAs constantes legais (datas da EC 141, dias seguidos) ficam editáveis e toda escala gerada sai marcada como SIMULAÇÃO, sem uso real.')) { t.checked = false; return; }
      CONFIG.modoSimulacao = t.checked;
      if (!t.checked) { var pd = JSON.parse(JSON.stringify(PADRAO)); ['dataPromulgacaoPEC', 'mesesAteFase1', 'mesesAteFase2', 'limiteDiasConsecutivos'].forEach(function (k) { CONFIG[k] = pd[k]; }); }
      salvar(); desenharParams(); desenharRegime(); desenharPlano();
      aviso(t.checked ? 'Modo simulação ligado.' : 'Modo simulação desligado: constantes legais restauradas.', t.checked ? 'err' : 'ok');
      return;
    }
    if (t.dataset.p) {
      var defP = DEF_PARAMS.filter(function (x) { return x.k === t.dataset.p; })[0];
      if (!defP || (defP.legal && !CONFIG.modoSimulacao)) { desenharParams(); return; }
      var v = t.value;
      if (t.type === 'number') v = (String(t.step).indexOf('.') !== -1) ? parseFloat(v) : parseInt(v, 10);
      else if (v === 'true' || v === 'false') v = (v === 'true');
      if (t.type === 'number' && (isNaN(v) || v < +t.min || v > +t.max)) { aviso('Valor fora do intervalo permitido (' + t.min + ' a ' + t.max + ').', 'err'); desenharParams(); return; }
      CONFIG[t.dataset.p] = v;
      salvar();
      desenharRegime(); desenharEquipe(); desenharAjuda(); desenharPlano();
      aviso('Parâmetro atualizado. Gere a escala de novo para aplicar.');
    }
    if (t.dataset.teto) {
      CONFIG.tetoContratualPorEscala[t.dataset.teto] = parseInt(t.value, 10) || 220;
      salvar();
      aviso('Teto atualizado. Gere a escala de novo para aplicar.');
    }
    if (t.dataset.turno) {
      var tt = CONFIG.turnos[t.dataset.turno];
      tt[t.dataset.campo] = t.dataset.campo === 'intervalo' ? (parseInt(t.value, 10) || 0) : t.value;
      salvar(); desenharParams();
      aviso('Horário do turno atualizado. Gere a escala de novo para aplicar.');
    }

  });
  el('#btRestaurar').addEventListener('click', function () {
    CONFIG = JSON.parse(JSON.stringify(PADRAO));
    var gP = salvar();
    desenharParams(); desenharRegime(); desenharEquipe(); desenharAjuda(); desenharPlano();
    if (gP === false && ultimoErroSalvar !== 'MEMORIA') return;   // salvar já desfez e avisou
    aviso('Parâmetros restaurados ao padrão.', 'ok');
  });

  // meses guardados
  el('#listaMeses').addEventListener('click', function (ev) {
    var k = ev.target.dataset.rmmes;
    if (!k) return;
    delete ST.meses[k]; salvar(); desenharMeses();
  });
  el('#btLimparMeses').addEventListener('click', function () {
    var n = Object.keys(ST.meses).length;
    if (!n) return;
    if (!confirm('Apagar o histórico de ' + n + ' mês(es)? A emenda dos contadores na virada do mês deixa de funcionar.')) return;
    ST.meses = {}; salvar(); desenharMeses();
  });

  // exportação
  el('#btXlsx').addEventListener('click', function () { exportarXlsx(false); });
  el('#btXlsxAnon').addEventListener('click', function () { exportarXlsx(true); });
  el('#btImprimir').addEventListener('click', function () { irPara('relatorios'); aviso('Escolha o modelo de impressão: a tela da escala não é impressa diretamente.'); });

  // ficha do funcionário: clique no nome abre o calendário
  el('#grade').addEventListener('click', function (ev) {
    var b = ev.target.closest('.lnk-func');
    if (b) { abrirFicha(+b.dataset.func); return; }
    var td = ev.target.closest('td[data-dia]');
    if (td) abrirDia(+td.dataset.lin, +td.dataset.dia);
  });
  el('#painelDia').addEventListener('click', function (ev) {
    if (ev.target.closest('[data-fechar-dia]')) fecharDia();
    var ed = ev.target.closest('[data-editar-dia]');
    if (ed) {
      var pr = ed.dataset.editarDia.split('|'), erro = editarDia(+pr[0], +pr[1], el('#edCod').value, el('#edMotivo').value);
      if (erro) { aviso('Ajuste não aplicado: ' + erro + '.', 'err'); return; }
      desenharGrade(); desenharAuditoria(); desenharResumo(); abrirDia(+pr[0], +pr[1]);
      aviso('Ajuste registrado e escala reauditada: ' + STATUS_ROTULO[statusEfetivo(ST.atual)] + '.', statusEfetivo(ST.atual) === 'apto' ? 'ok' : '');
      return;
    }
    var x = ev.target.closest('[data-ir-dia]');
    if (x) abrirDia(+x.dataset.lin, +x.dataset.irDia);
  });
  el('#btRelatorio').addEventListener('click', imprimirRelatorio);
  window.addEventListener('afterprint', function () { document.body.classList.remove('relatorio'); el('#relatorio').innerHTML = ''; });
  window.addEventListener('afterprint', limparImpressao);
  el('#modalFunc').addEventListener('click', function (ev) {
    if (ev.target === el('#modalFunc')) { fecharFicha(); return; }
    var acao = ev.target.closest('[data-ficha]');
    if (acao) {
      var x = acao.dataset.ficha;
      if (x === 'fechar') fecharFicha();
      else if (x === 'imprimir') window.print();
      else if (x === 'ant') abrirFicha(fichaAtual - 1);
      else if (x === 'prox') abrirFicha(fichaAtual + 1);
      return;
    }
    var cel = ev.target.closest('.dia[data-dia]');
    if (cel && ST.atual && fichaAtual >= 0) {
      els('#modalFunc .dia.sel').forEach(function (n) { n.classList.remove('sel'); });
      cel.classList.add('sel');
      var l = ST.atual.linhas[fichaAtual];
      var pbx = diasComProblema(l)[+cel.dataset.dia];
      el('#motivoDia').textContent = (pbx ? pbx.txt.join(' ') + ' — ' : '') + motivoDoDia(l, +cel.dataset.dia - 1, ST.atual);
      abrirDia(fichaAtual, +cel.dataset.dia);
    }
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && el('#painelDia').classList.contains('aberto')) { fecharDia(); return; }
    if (el('#modalFunc').hidden) return;
    if (ev.key === 'Escape') fecharFicha();
    else if (ev.key === 'ArrowRight' && ST.atual && fichaAtual < ST.atual.linhas.length - 1) abrirFicha(fichaAtual + 1);
    else if (ev.key === 'ArrowLeft' && fichaAtual > 0) abrirFicha(fichaAtual - 1);
  });

  // backup em arquivo
  el('#btBackup').addEventListener('click', baixarBackup);
  el('#btRestaurarBackup').addEventListener('click', function () { el('#arqBackup').click(); });
  el('#empresaSel').addEventListener('change', function (ev) { trocarEmpresa(ev.target.value); aviso('Empresa aberta: ' + EMPRESA.nome + '.', 'ok'); });
  el('#btNovaEmp').addEventListener('click', function () { abrirFormEmpresa('nova'); });
  el('#btRenEmp').addEventListener('click', function () { abrirFormEmpresa('editar'); });
  el('#btCancelarEmp').addEventListener('click', fecharFormEmpresa);
  el('#modalEmpresa').addEventListener('click', function (ev) { if (ev.target === el('#modalEmpresa')) fecharFormEmpresa(); });
  el('#modalEmpresa').addEventListener('keydown', function (ev) { if (ev.key === 'Escape') fecharFormEmpresa(); if (ev.key === 'Enter' && ev.target.tagName === 'INPUT') el('#btSalvarEmp').click(); });
  el('#empCnpj').addEventListener('blur', function () { if (cnpjValido(this.value)) this.value = formatarCnpj(this.value); });
  el('#btSalvarEmp').addEventListener('click', function () {
    var dd = { nome: el('#empNome').value, cnpj: el('#empCnpj').value, cidade: el('#empCidade').value, uf: el('#empUF').value,
               responsavel: el('#empResp').value, contato: el('#empContato').value };
    var modo = el('#modalEmpresa').dataset.modo, r;
    if (modo === 'nova') { var x = criarEmpresaComDados(dd); r = x.erro || ''; if (x.empresa && !r) trocarEmpresa(x.empresa.id); else if (x.empresa) trocarEmpresa(x.empresa.id); }
    else { r = salvarDadosEmpresa(dd); }
    if (r) { el('#empErro').textContent = 'Não salvo: ' + r + '.'; el('#empErro').hidden = false; return; }
    fecharFormEmpresa(); desenharTudoAposRestaurar();
    aviso('Empresa "' + EMPRESA.nome + '" salva' + (modo === 'nova' ? ', em branco: cadastre os setores e a equipe.' : '.'), 'ok');
  });
  el('#btExcEmp').addEventListener('click', function () {
    var nome = EMPRESA.nome || '(empresa sem nome)', id = EMPRESA.id;
    if (!confirm('EXCLUIR a empresa "' + nome + '"?\n\nSerão apagados DEFINITIVAMENTE deste navegador: dados da empresa, funcionários, setores, escalas, revisões, CCT/ACT e histórico. As outras empresas não são afetadas.\n\nNa próxima pergunta você pode baixar um backup antes.')) return;
    if (confirm('Baixar um backup desta empresa antes de excluir? (recomendado — é a única forma de recuperar depois)')) { try { baixarBackup(); } catch (x) {} }
    var dig = prompt('Para confirmar, digite o nome da empresa exatamente como aparece:\n' + nome, '');
    if (dig == null) return;
    if (String(dig).trim() !== nome) { aviso('Nome não confere: a empresa NÃO foi excluída.', 'err'); return; }
    var r = excluirEmpresa(id);
    if (r) { aviso('Empresa NÃO excluída: ' + r + '.', 'err'); return; }
    trocarEmpresa(EMPRESA.id);
    aviso('Empresa "' + nome + '" excluída.' + (!EMPRESA.nome ? ' Cadastre uma empresa para começar.' : ' Aberta: ' + EMPRESA.nome + '.'), 'ok');
  });
  el('#btSalvarTudo').addEventListener('click', function () {
    if (!EMPRESA.nome) { abrirFormEmpresa('editar'); aviso('Informe primeiro o nome da empresa.', 'err'); return; }
    var ok = salvar();
    if (ok) aviso('Tudo salvo neste navegador (' + EMPRESA.nome + '). Para guardar fora dele, use Parâmetros → Salvar backup.', 'ok');
    else if (MODO_MEMORIA) aviso('Este navegador não permite guardar dados neste arquivo: salve um backup em arquivo (Parâmetros → Salvar backup).', 'err');
    else aviso('NÃO foi possível salvar: ' + (ultimoErroSalvar || 'erro') + '.', 'err');
    mostrarSalvo();
  });
  el('#arqBackup').addEventListener('change', function (ev) {
    var f = ev.target.files && ev.target.files[0];
    if (!f) return;
    var fr = new FileReader();
    fr.onload = function () { aplicarBackup(String(fr.result)); };
    fr.onerror = function () { aviso('Não consegui ler o arquivo.', 'err'); };
    fr.readAsText(f, 'utf-8');
    ev.target.value = '';
  });

  // avisa se o navegador bloqueou o armazenamento, em vez de falhar calado
  if (!armazenamentoOk()) el('#avisoArmazenamento').hidden = false;

  if (!ST.equipe.length) {
    el('#tbEquipe tbody').innerHTML = '<tr><td colspan="11" class="vazio">Nenhum funcionário cadastrado. Clique em <b>Adicionar funcionário</b> ou em <b>Carregar exemplo</b>.</td></tr>';
  }
}

document.addEventListener('DOMContentLoaded', iniciar);
