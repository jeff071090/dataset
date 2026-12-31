/* ========================================================================
   EXPORTAÇÃO .XLSX  (sem biblioteca: ZIP store + CRC32 + OOXML na mão)
   ======================================================================== */

var CRC_TAB = (function () {
  var t = new Uint32Array(256);
  for (var i = 0; i < 256; i++) {
    var c = i;
    for (var j = 0; j < 8; j++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[i] = c >>> 0;
  }
  return t;
})();
function crc32(u8) {
  var c = 0xFFFFFFFF;
  for (var i = 0; i < u8.length; i++) c = CRC_TAB[(c ^ u8[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function bytes(str) { return new TextEncoder().encode(str); }

function zipar(arquivos) {
  var enc = arquivos.map(function (f) { return { nome: bytes(f.nome), dado: f.dado, crc: crc32(f.dado) }; });
  var tam = 22;
  enc.forEach(function (f) { tam += 30 + f.nome.length + f.dado.length + 46 + f.nome.length; });
  var buf = new Uint8Array(tam), dv = new DataView(buf.buffer), off = 0, centrais = [];

  enc.forEach(function (f) {
    var ini = off;
    dv.setUint32(off, 0x04034b50, true); off += 4;
    dv.setUint16(off, 20, true); off += 2;
    dv.setUint16(off, 0, true); off += 2;
    dv.setUint16(off, 0, true); off += 2;     // store
    dv.setUint16(off, 0, true); off += 2;
    dv.setUint16(off, 0x2821, true); off += 2;
    dv.setUint32(off, f.crc, true); off += 4;
    dv.setUint32(off, f.dado.length, true); off += 4;
    dv.setUint32(off, f.dado.length, true); off += 4;
    dv.setUint16(off, f.nome.length, true); off += 2;
    dv.setUint16(off, 0, true); off += 2;
    buf.set(f.nome, off); off += f.nome.length;
    buf.set(f.dado, off); off += f.dado.length;
    centrais.push({ f: f, ini: ini });
  });

  var iniCentral = off;
  centrais.forEach(function (x) {
    var f = x.f;
    dv.setUint32(off, 0x02014b50, true); off += 4;
    dv.setUint16(off, 20, true); off += 2;
    dv.setUint16(off, 20, true); off += 2;
    dv.setUint16(off, 0, true); off += 2;
    dv.setUint16(off, 0, true); off += 2;
    dv.setUint16(off, 0, true); off += 2;
    dv.setUint16(off, 0x2821, true); off += 2;
    dv.setUint32(off, f.crc, true); off += 4;
    dv.setUint32(off, f.dado.length, true); off += 4;
    dv.setUint32(off, f.dado.length, true); off += 4;
    dv.setUint16(off, f.nome.length, true); off += 2;
    dv.setUint16(off, 0, true); off += 2;
    dv.setUint16(off, 0, true); off += 2;
    dv.setUint16(off, 0, true); off += 2;
    dv.setUint16(off, 0, true); off += 2;
    dv.setUint32(off, 0, true); off += 4;
    dv.setUint32(off, x.ini, true); off += 4;
    buf.set(f.nome, off); off += f.nome.length;
  });

  var tamCentral = off - iniCentral;
  dv.setUint32(off, 0x06054b50, true); off += 4;
  dv.setUint16(off, 0, true); off += 2;
  dv.setUint16(off, 0, true); off += 2;
  dv.setUint16(off, enc.length, true); off += 2;
  dv.setUint16(off, enc.length, true); off += 2;
  dv.setUint32(off, tamCentral, true); off += 4;
  dv.setUint32(off, iniCentral, true); off += 4;
  dv.setUint16(off, 0, true); off += 2;
  return buf.subarray(0, off);
}

function colLetra(n) { var s = ''; n++; while (n > 0) { var r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = (n - r - 1) / 26; } return s; }
function celula(v, lin, c, estilo) {
  var ref = colLetra(c) + lin;
  var st = estilo ? ' s="' + estilo + '"' : '';
  if (typeof v === 'number' && isFinite(v)) return '<c r="' + ref + '"' + st + '><v>' + v + '</v></c>';
  var t = esc(String(v == null ? '' : v).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, ''));
  if (t === '') return '<c r="' + ref + '"' + st + '/>';
  return '<c r="' + ref + '"' + st + ' t="inlineStr"><is><t xml:space="preserve">' + t + '</t></is></c>';
}
function planilhaXml(cols, linhas, congelarCols, validacoes) {
  var largs = cols.map(function (c, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + c.w + '" customWidth="1"/>'; }).join('');
  var xml = '<row r="1" ht="30" customHeight="1">' + cols.map(function (c, i) { return celula(c.t, 1, i, 1); }).join('') + '</row>';
  var l = 2;
  linhas.forEach(function (lin) {
    xml += '<row r="' + l + '">' + lin.map(function (v, i) {
      var est = 2;
      if (v && typeof v === 'object') { est = v.s; v = v.v; }
      return celula(v, l, i, est);
    }).join('') + '</row>';
    l++;
  });
  var xs = congelarCols || 0;
  var topo = colLetra(xs) + '2';
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
    + '<sheetViews><sheetView workbookViewId="0"><pane xSplit="' + xs + '" ySplit="1" topLeftCell="' + topo + '" activePane="bottomRight" state="frozen"/></sheetView></sheetViews>'
    + '<sheetFormatPr defaultRowHeight="15"/>'
    + '<cols>' + largs + '</cols><sheetData>' + xml + '</sheetData>' + xmlValidacoes(validacoes) + '</worksheet>';
}
/**
 * Listas de opções (caixinha de seleção do Excel). Cada item: coluna (0 = A),
 * faixa de linhas, fórmula da lista e se aceita valor fora da lista.
 */
function xmlValidacoes(vs) {
  if (!vs || !vs.length) return '';
  return '<dataValidations count="' + vs.length + '">' + vs.map(function (v) {
    var ref = colLetra(v.col) + v.ini + ':' + colLetra(v.col) + v.fim;
    return '<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="' + (v.livre ? '0' : '1') + '"'
      + ' errorTitle="Valor fora da lista" error="' + esc(v.erro || 'Escolha um valor da lista.') + '"'
      + ' promptTitle="' + esc(v.titulo || '') + '" prompt="' + esc(v.dica || '') + '" sqref="' + ref + '">'
      + '<formula1>' + v.lista + '</formula1></dataValidation>';
  }).join('') + '</dataValidations>';
}

/** Monta o arquivo .xlsx (ZIP + OOXML) a partir das abas já em XML. */
function pacoteArquivosXlsx(abas) {
  var ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
    + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
    + '<Default Extension="xml" ContentType="application/xml"/>'
    + '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
    + abas.map(function (x, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('')
    + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>';

  var rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
    + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>';

  var wb = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'
    + abas.map(function (x, i) { return '<sheet name="' + esc(x.nome) + '" sheetId="' + (i + 1) + '"' + (x.oculta ? ' state="hidden"' : '') + ' r:id="rId' + (i + 1) + '"/>'; }).join('')
    + '</sheets></workbook>';

  var wbRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
    + abas.map(function (x, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('')
    + '<Relationship Id="rId' + (abas.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>';

  var styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
    + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
    + '<numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00"/></numFmts>'
    + '<fonts count="4">'
    + '<font><sz val="11"/><name val="Calibri"/></font>'
    + '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>'
    + '<font><b/><sz val="11"/><color rgb="FF9B2C2C"/><name val="Calibri"/></font>'
    + '<font><b/><sz val="11"/><color rgb="FF8A5510"/><name val="Calibri"/></font>'
    + '</fonts>'
    + '<fills count="7">'
    + '<fill><patternFill patternType="none"/></fill>'
    + '<fill><patternFill patternType="gray125"/></fill>'
    + '<fill><patternFill patternType="solid"><fgColor rgb="FF09509E"/><bgColor indexed="64"/></patternFill></fill>'
    + '<fill><patternFill patternType="solid"><fgColor rgb="FFE6F6EC"/><bgColor indexed="64"/></patternFill></fill>'
    + '<fill><patternFill patternType="solid"><fgColor rgb="FFFDEAEA"/><bgColor indexed="64"/></patternFill></fill>'
    + '<fill><patternFill patternType="solid"><fgColor rgb="FFFDF0DA"/><bgColor indexed="64"/></patternFill></fill>'
    + '<fill><patternFill patternType="solid"><fgColor rgb="FFE3EBF5"/><bgColor indexed="64"/></patternFill></fill>'
    + '</fills>'
    + '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>'
    + '<border><left style="thin"><color rgb="FFDCE6F2"/></left><right style="thin"><color rgb="FFDCE6F2"/></right>'
    + '<top style="thin"><color rgb="FFDCE6F2"/></top><bottom style="thin"><color rgb="FFDCE6F2"/></bottom><diagonal/></border></borders>'
    + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
    + '<cellXfs count="9">'
    + '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
    + '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="center" wrapText="1"/></xf>'
    + '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf>'
    + '<xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" wrapText="1"/></xf>'
    + '<xf numFmtId="0" fontId="2" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" wrapText="1"/></xf>'
    + '<xf numFmtId="0" fontId="3" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" wrapText="1"/></xf>'
    + '<xf numFmtId="0" fontId="0" fillId="6" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf>'
    + '<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>'
    + '<xf numFmtId="164" fontId="2" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>'
    + '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles><dxfs count="0"/></styleSheet>';

  var pacote = [
    { nome: '[Content_Types].xml', dado: bytes(ct) },
    { nome: '_rels/.rels', dado: bytes(rels) },
    { nome: 'xl/workbook.xml', dado: bytes(wb) },
    { nome: 'xl/_rels/workbook.xml.rels', dado: bytes(wbRels) },
    { nome: 'xl/styles.xml', dado: bytes(styles) }
  ];
  abas.forEach(function (x, i) { pacote.push({ nome: 'xl/worksheets/sheet' + (i + 1) + '.xml', dado: bytes(x.xml) }); });
  return pacote;   // sem docProps: o pacote não leva autor, empresa nem máquina
}
function pacoteXlsx(abas) {
  return new Blob([zipar(pacoteArquivosXlsx(abas))], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

/**
 * Monta a planilha (pura: sem DOM). opts.pseudo = pseudonimizada; opts.setor = só um setor.
 * B09: na pseudonimizada, TODA string passa por pseudo(): nomes de qualquer
 * pessoa da escala, matrículas e o nome da empresa são trocados; textos livres
 * (motivos de edição) são omitidos; metadados do pacote não levam identificação.
 * B10: estado da revisão em todas as abas e no nome; parâmetros do retrato da geração.
 */
function montarXlsx(a, opts) {
  opts = opts || {};
  var anonimo = !!opts.pseudo, marcas = marcaVersao(a), st = statusEfetivo(a);
  var C = a.cfgEfetiva || CONFIG, cfgOrigem = a.cfgEfetiva ? 'retrato da configuração no momento da geração' : 'escala antiga sem retrato: configuração ATUAL (pode diferir da usada)';
  var linhasSel = a.linhas.filter(function (l) { return !opts.setor || (l.setor || '(sem setor)') === opts.setor; });
  // N11: pseudônimo pelo ID ESTÁVEL da pessoa (homônimos ficam distintos), numeração sem corte acima de 999
  var codinome = {}, trocas = [], contNome = {};
  var chaveP = function (l, i) { return l.id || ('linha' + i); };
  a.linhas.forEach(function (l, i) { var n = i + 1; codinome[chaveP(l, i)] = 'Colaborador ' + (n < 1000 ? ('00' + n).slice(-3) : String(n)); contNome[l.nome] = (contNome[l.nome] || 0) + 1; });
  if (anonimo) {
    a.linhas.forEach(function (l, i) {
      // nome solto em texto livre: com homônimo não dá para saber de quem é — vira "(colaborador)"
      if (l.nome) trocas.push([l.nome, contNome[l.nome] > 1 ? '(colaborador)' : codinome[chaveP(l, i)], false]);
      String(l.nome || '').split(/\s+/).forEach(function (p) { if (p.length >= 2) trocas.push([p, '(colaborador)', true]); });   // nome ou sobrenome soltos em textos
      if (l.matricula) trocas.push([String(l.matricula), '(mat.)', true]);
    });
    if (EMPRESA.nome) trocas.push([EMPRESA.nome, '(empresa)', false]);
    trocas.sort(function (x, y) { return y[0].length - x[0].length; });
    trocas.forEach(function (tr) {   // palavra inteira (não troca "Ana" dentro de "Análise")
      if (tr[2]) tr[3] = new RegExp('(^|[^0-9A-Za-zÀ-ÖØ-öø-ÿ])' + tr[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=[^0-9A-Za-zÀ-ÖØ-öø-ÿ]|$)', 'g');
    });
  }
  var ehCodinome = {}; Object.keys(codinome).forEach(function (k) { ehCodinome[codinome[k]] = true; });
  function pseudo(v) {
    if (!anonimo || typeof v !== 'string' || ehCodinome[v]) return v;   // o código já é o pseudônimo (não confundir "Colaborador 1001" com a matrícula 1001)
    var t = v;
    trocas.forEach(function (tr) { t = tr[3] ? t.replace(tr[3], function (m0, pre) { return pre + tr[1]; }) : t.split(tr[0]).join(tr[1]); });
    return t;
  }
  var nomeDe = function (l) { return anonimo ? codinome[chaveP(l, a.linhas.indexOf(l))] : l.nome; };
  var estado = marcas.length ? marcas.join(' · ') : rotuloDivulgacao(a);

  /* Aba 1 — escala dia a dia */
  var c1 = [{ t: 'Matrícula', w: 11 }, { t: 'Funcionário', w: 30 }, { t: 'Cargo', w: 26 }, { t: 'Setor', w: 18 },
            { t: 'Sexo', w: 12 }, { t: 'Turno', w: 11 }, { t: 'Horário', w: 30 }, { t: 'Escala', w: 22 },
            { t: 'Folga semanal', w: 15 }];
  for (var d = 1; d <= a.dias; d++) {
    var w = diaSemana(a.ano, a.mes, d);
    c1.push({ t: d + ' ' + DS_CURTO[w], w: 11 });
  }
  c1 = c1.concat([{ t: 'Horas normais', w: 14 }, { t: 'Horas feriado (dobro)', w: 20 },
                  { t: 'Total DSR', w: 11 }, { t: 'Total folgas', w: 13 },
                  { t: 'Máx. dias seguidos', w: 18 }, { t: 'Domingos de folga', w: 18 },
                  { t: 'Maior seq. domingos trabalhados', w: 26 }, { t: 'Dias fora do contrato', w: 18 },
                  { t: 'Feriados a pagar em dobro', w: 24 }, { t: 'Status CLT / Compliance', w: 70 }]);

  var l1 = linhasSel.map(function (l, li) {
    var lin = [anonimo ? '' : l.matricula, nomeDe(l), l.cargo || '', l.setor || '', SEXOS[l.sexo], TURNOS[l.turno], l.escala === '12x36' ? 'plantão 12h' : textoHorario(l.horario), rotuloEscalaLinha(l),
               rotuloFolgaLinha(l)];
    l.codigos.forEach(function (c) {
      var s = 2;
      if (c === COD.FER_DOBRO) s = 4;
      else if (c === COD.FOLGA_COMP || c === COD.FER_COMP) s = 3;
      else if (c === COD.DSR || c === COD.FOLGA_ESCALA) s = 6;
      lin.push({ v: c, s: s });
    });
    var grau = l.status === 'violacao' ? 4 : l.status === 'apto' ? 3 : 5;
    var txt = (STATUS_ROTULO[l.status] || '') + (l.problemas.length
      ? ' — ' + l.problemas.map(function (p) { return rotuloGrau(p.grau).toUpperCase() + ' [' + p.regra + ']: ' + p.txt; }).join(' ')
      : ' — sem achados do auditor (não é certificação)');
    var RS = resumoLinha(l, a);   // mesma fonte da ficha, da grade e dos relatórios
    lin.push({ v: RS.horasNormais, s: 7 });
    lin.push({ v: RS.horasDobro, s: RS.horasDobro ? 8 : 7 });
    lin.push(l.escala === '12x36' ? '—' : RS.dsr, RS.descansos, l.maxDias, RS.domingosFolga, RS.maxDomSeq, RS.fora);
    lin.push({ v: l.emDobro.length ? 'Dia(s) ' + l.emDobro.join(', ') : 'Nenhum', s: l.emDobro.length ? 4 : 2 });
    lin.push({ v: txt, s: grau });
    return lin;
  });

  /* Aba 2 — auditoria item a item */
  var c2 = [{ t: 'Funcionário', w: 30 }, { t: 'Sexo', w: 12 }, { t: 'Escala', w: 9 }, { t: 'Regra', w: 8 },
            { t: 'Grau', w: 16 }, { t: 'Ponto encontrado', w: 74 }, { t: 'Base legal', w: 60 }];
  var l2 = [];
  linhasSel.forEach(function (l, li) {
    if (!l.problemas.length) {
      l2.push([nomeDe(l), SEXOS[l.sexo], rotuloEscalaLinha(l), '', { v: 'Apto p/ revisão', s: 3 }, 'Sem achados do auditor (não é certificação de conformidade).', '']);
    } else {
      l.problemas.forEach(function (p) {
        l2.push([nomeDe(l), SEXOS[l.sexo], rotuloEscalaLinha(l), p.regra || '',
                 { v: rotuloGrau(p.grau), s: p.grau === 'vi' ? 4 : 5 }, p.txt, p.lei]);
      });
    }
  });
  (a.log || []).filter(function (e) { return !opts.setor || linhasSel.some(function (l) { return l.nome === e.nome; }); }).forEach(function (e) {
    l2.push([e.nome ? (anonimo ? (e.id && codinome[e.id]) || '(colaborador)' : e.nome) : '', '', '', 'EDIÇÃO', { v: 'Edição manual', s: 5 },
             (e.dia ? 'dia ' + e.dia + ': ' + e.de + ' → ' + e.para : (e.acao || 'registro')) + ' — motivo: ' + (anonimo ? '(texto livre omitido na versão pseudonimizada)' : e.motivo) + (anonimo ? '' : ' (' + e.quando + ')'), 'registro de edição']); });

  /* Aba 3 — parâmetros e ressalvas */
  var c3 = [{ t: 'Parâmetro', w: 44 }, { t: 'Valor', w: 90 }];
  var l3 = [
    ['ESTADO DA REVISÃO', { v: (a.rev ? 'rev. ' + a.rev + ' — ' : '') + estado, s: marcaPrincipal(a) ? 4 : 3 }],
    ['STATUS DA ESCALA', { v: (STATUS_ROTULO[st] || st), s: st === 'apto' ? 3 : 4 }],
    ['Escopo', opts.setor ? 'somente o setor "' + opts.setor + '" (' + linhasSel.length + ' pessoa(s))' : 'empresa inteira'],
    ['Versão', anonimo ? 'PSEUDONIMIZADA — USO RESTRITO. Nomes, matrículas, empresa e textos livres foram substituídos ou omitidos. Ainda é dado pessoal (LGPD, art. 13, § 4º): quem tem a escala original consegue reidentificar.' : 'completa (com dados pessoais)'],
    ['Origem dos parâmetros', cfgOrigem],
    ['Natureza', 'Planejamento e verificação preventiva para revisão do DP. Não é parecer jurídico, folha, ponto nem eSocial.'],
    ['Catálogo normativo', NORMAS_VERSAO + ' (corte ' + NORMAS_CORTE.split('-').reverse().join('/') + ')'],
    ['Empresa', anonimo ? '(empresa)' : EMPRESA.nome],
    ['Competência', MESES[a.mes - 1] + '/' + a.ano],
    ['Regime da competência', a.regime || ''],
    ['EC 141/2026 — datas adotadas', (function () {
      var d = datasPEC(C);
      return d ? 'publicação no DOU ' + fmtBR(d.promulgacao) + '; 1ª etapa (2 dias de repouso remunerado, 42h) a partir de '
        + fmtBR(d.fase1) + '; 2ª etapa (40h) a partir de ' + fmtBR(d.fase2) : 'data de publicação não informada';
    })()],
    ['Regime compensatório por CCT/ACT (art. 7º, § 2º)', C.regimeCompensatorioCCT ? 'sim — mínimo de 1 repouso por semana e média de 2' : 'não — 2 dias de repouso remunerado em toda semana'],
    ['Folga por setor', 'no máximo ' + rotuloLimiteFolga(limiteFolgaSetor(C)) + ' pessoa(s) do mesmo setor de folga no mesmo dia (regra da empresa); '
      + (a.setor ? a.setor.movidas + ' folga(s) deslocada(s), ' + a.setor.conflitos + ' choque(s) sem solução' : '')],
    ['6x1 na vigência da EC 141', C.converter6x1 ? 'convertida automaticamente para 5x2 com rodízio' : 'mantida para simulação — apontada como violação'],
    ['Dias no mês', a.dias],
    ['Funcionários', linhasSel.length],
    ['Feriados considerados', a.feriados.length
      ? a.feriados.map(function (f) { return f.split('-').reverse().join('/') + ' (' + descricaoFeriado(f) + ')'; }).join('; ')
      : 'Nenhum'],
    ['Máximo de dias consecutivos', C.limiteDiasConsecutivos + ' — art. 67 da CLT; DSR após o 7º dia viola o art. 7º, XV, da CF (OJ 410 da SBDI-1 do TST)'],
    ['Rodízio de domingos', 'mulher: nunca 2 domingos seguidos trabalhados (R04); comércio: no máximo 2 seguidos (R05); demais: preferencialmente 1 de repouso a cada 4 semanas (R06); janela contínua com o mês anterior'],
    ['12x36', C.excedente12x36 === 'suprimir' ? 'suprimir plantões acima de ' + C.tetoContratualPorEscala['12x36'] + 'h (opção da empresa)' : 'manter a alternância e apontar o excedente da média mensal para compensar ou pagar (Decreto 13.173/2026, art. 3º)'],
    ['Folga variável', 'gira o dia da folga a cada ' + C.girarFolgaACadaSemanas
      + ' semana(s), andando um dia para trás; a semana do giro tem 5 dias trabalhados em vez de 6'],
    ['Feriado trabalhado', C.politicaFeriado === 'dobro'
      ? 'Sempre pago em dobro (art. 9º da Lei 605/1949)'
      : 'Compensado com folga no mês; sem dia livre, pago em dobro (art. 9º da Lei 605/1949)'],
    ['Feriado na 12x36', C.feriado12x36ConformeArt59A
      ? 'Já coberto pelo salário mensal — art. 59-A, parágrafo único, da CLT (Lei 13.467/2017)'
      : 'Pago em dobro — Súmula 444 do TST'],
    ['Tetos contratuais (CCT/ACT)', '5x2: ' + C.tetoContratualPorEscala['5x2'] + 'h; 5x2 rodízio: '
      + C.tetoContratualPorEscala['5x2r'] + 'h; 6x1: '
      + C.tetoContratualPorEscala['6x1'] + 'h; 12x36: ' + C.tetoContratualPorEscala['12x36'] + 'h'],
    ['Escala gerada em', a.base && a.base.geradoEm ? new Date(a.base.geradoEm).toLocaleString('pt-BR') : '—'],
    ['Planilha exportada em', new Date().toLocaleString('pt-BR')],
    ['Gerado por', 'Escala CLT ' + VERSAO + ' — NTW'],
    ['Ressalva 1', 'A interjornada (11h, art. 66 da CLT; 36h na 12x36) é conferida pelo horário cadastrado de cada funcionário, inclusive na virada do mês pelos horários do mês anterior revisado. Trocas de horário pontuais fora do cadastro não entram na conta.'],
    ['Ressalva 2', 'Os tetos de horas são parâmetros de referência, não valores fixados pela CLT. Confira contra a CCT/ACT da categoria.'],
    ['Ressalva 3', 'A regra de folga em domingo da Lei 10.101/2000 é do comércio e se aplica por analogia às demais categorias. Confirme na convenção coletiva.'],
    ['Ressalva 4', 'Esta planilha não substitui advogado trabalhista, contador ou o setor de RH responsável antes de uso em folha de pagamento.']
  ];

  // linha de estado no topo das abas de escala e auditoria
  var faixa = 'ESTADO: ' + (a.rev ? 'rev. ' + a.rev + ' — ' : '') + estado + (anonimo ? ' · PSEUDONIMIZADA — USO RESTRITO' : '');
  l1.unshift([{ v: faixa, s: marcaPrincipal(a) ? 4 : 3 }]); l2.unshift([{ v: faixa, s: marcaPrincipal(a) ? 4 : 3 }]);
  // Y09: a aba Auditoria é de USO RESTRITO do DP (apontamentos individuais, inclusive regras por sexo). Na exportação por
  // setor (para o gerente) ela não leva conteúdo — só o aviso; a conferência fica com o DP.
  l2.splice(1, 0, [{ v: 'USO RESTRITO AO DP — apontamentos individuais (inclusive regras por sexo). Não divulgar, não anexar ao mural, não enviar ao gerente.', s: 3 }]);
  if (opts.setor) l2 = [l2[0], [{ v: 'Aba restrita: a auditoria individual não acompanha a exportação por setor. Solicite a conferência ao DP.', s: 3 }]];
  function limpa(linhas) { return linhas.map(function (lin) { return lin.map(function (cel) { return cel && typeof cel === 'object' ? { v: pseudo(cel.v), s: cel.s } : pseudo(cel); }); }); }
  var abas = [
    { nome: 'Escala', xml: planilhaXml(c1, limpa(l1), 7) },
    { nome: 'Auditoria', xml: planilhaXml(c2, limpa(l2), 1) },
    { nome: 'Parametros', xml: planilhaXml(c3, limpa(l3), 1) }
  ];
  var mm = a.mes < 10 ? '0' + a.mes : a.mes, tag = marcaPrincipal(a) ? '_' + marcaPrincipal(a).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '') : (a.revStatus === 'revisada' ? '_REVISADA' : '');
  var nome = anonimo ? 'Escala_pseudonimizada_uso_restrito_' + a.ano + '-' + mm + tag + '.xlsx'
                     : 'Escala_CLT_' + a.ano + '-' + mm + (opts.setor ? '_' + opts.setor.replace(/[^A-Za-z0-9]+/g, '-').slice(0, 30) : '') + tag + '_NTW.xlsx';
  return { abas: abas, nome: nome, n: linhasSel.length };
}
function exportarXlsx(anonimo, setor) {
  var a = ST.atual;
  if (!a) { aviso('Gere a escala antes de exportar.', 'err'); return; }
  if (statusEfetivo(a) === 'desatualizado' && !confirm('Esta escala está DESATUALIZADA (algo mudou depois de gerar). Exportar mesmo assim, marcada como DESATUALIZADA?')) return;
  if (setor === undefined) { var sel = el('#xlsxEscopo'); setor = sel ? sel.value : ''; }
  var r = montarXlsx(a, { pseudo: !!anonimo, setor: setor || '' });
  baixar(pacoteXlsx(r.abas), r.nome);
  aviso('Planilha "' + r.nome + '" gerada com ' + r.n + ' funcionário(s).', 'ok');
}

function baixar(blob, nome) {
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url; a.download = nome;
  document.body.appendChild(a); a.click();
  setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
}

