// X13b / X14 — pacote de convenção coletiva assinado. Dados fictícios. Sem chave privada em arquivo: fixtures reais de dados_demo/ + chave efêmera injetada só na VM.
'use strict';
const H = require('./harness.js');
const { nova, stubUI } = require('./run_tests_v.js');
const { assinar, payloadBase, injetarChave, fixture } = require('./pacote_teste.js');

async function casos(push) {
  // X13b — pacote válido: verifica, mostra prévia, importa EM REVISÃO (só demo/simulação), DP valida como no manual
  {
    const c = nova(); stubUI(c, 2027, 3); ['desenharRegras', 'desenharPlano'].forEach(k => (c[k] = () => {})); await injetarChave(c);
    c.ST.enquadramento.semInstrumento = false;
    const txt = await assinar(payloadBase());
    const r = await c.verificarPacote(txt);
    const eProd = c.importarPacoteVerificado(r);          // empresa comum: chave de teste não importa
    c.ST.demo = true;
    const eDemo = c.importarPacoteVerificado(r), inst = c.ST.instrumentos[0];
    const situ0 = c.situacaoInstrumentos(2027, 3).estado;
    c.confirm = () => true; c.prompt = () => 'DP teste';
    const I = id => c.ST.instrumentos.find(i => i.id === id);   // RC2.3.1: cópia transacional — reler pelo id
    const eVal = c.acaoInstrumento('validar', inst.id), stV1 = I(inst.id).status, ef = c.coletivoEfetivo(2027, 3);
    // versão 2 do mesmo pacote: prévia mostra antes/depois; importada fica em revisão; validada substitui a v1
    const r2 = await c.verificarPacote(await assinar(payloadBase({ versao: 2, params: { intervaloReduzido: false, prazoCompensacaoDias: 15 } })));
    const dif = r2.ok ? r2.previa.diferencas.map(d => d.k + ':' + d.antes + '→' + d.depois).join(',') : '';
    const e2 = c.importarPacoteVerificado(r2), i2 = c.ST.instrumentos[1];
    c.acaoInstrumento('validar', i2.id);
    const v1 = I(inst.id), v2 = I(i2.id);
    const ef2 = c.coletivoEfetivo(2027, 3);
    const ok = r.ok && r.teste && /TESTE/.test(eProd) && eDemo === '' && stV1 === 'validado' && inst.origem === 'pacote' && situ0 === 'em_revisao' && eVal === ''
      && ef.intervaloReduzido === true && ef.prazoCompensacao === 30 && /intervaloReduzido:true→false/.test(dif) && /prazoCompensacaoDias:30→15/.test(dif) && e2 === ''
      && v1.status === 'substituido' && v2.status === 'validado' && ef2.intervaloReduzido === false && ef2.prazoCompensacao === 15 && c.ST.instrumentos.length === 2;
    push({ id: 'X13b', titulo: 'Pacote assinado válido: prévia antes/depois, importa EM REVISÃO só na demonstração, DP valida; v2 substitui a v1 sem apagar', ok,
      esperado: 'ok/teste; recusa fora da demo; em revisão até o DP validar; v2: diferenças mostradas, v1 substituída, parâmetros da v2',
      obtido: 'ok=' + r.ok + ' prod="' + String(eProd).slice(0, 40) + '" demo=' + JSON.stringify(eDemo) + ' situAntes=' + situ0 + ' v1validada=' + stV1 + ' ef1=' + ef.intervaloReduzido + '/' + ef.prazoCompensacao + ' v1=' + v1.status + ' dif=' + dif + ' v2=' + v2.status + ' ef2=' + ef2.intervaloReduzido + '/' + ef2.prazoCompensacao });
  }
  // X14 — rejeições
  {
    const c = nova(); stubUI(c, 2027, 3); c.ST.demo = true; await injetarChave(c);
    const cenarios = [
      ['adulterado', await assinar(payloadBase(), { depois: env => { env.payload = env.payload.replace('"prazoCompensacaoDias":30', '"prazoCompensacaoDias":365'); } }), /assinatura NÃO confere/],
      ['chave desconhecida (assinado por outra chave, keyId de teste)', await assinar(payloadBase(), { arquivoChave: 'DESCONHECIDA' }), /assinatura NÃO confere/],
      ['keyId desconhecido', await assinar(payloadBase(), { arquivoChave: 'DESCONHECIDA', keyId: 'EMISSOR-X' }), /desconhecida/],
      ['esquema errado', await assinar(payloadBase(), { depois: env => { env.schemaVersion = 2; } }), /esquema/],
      ['parâmetro não suportado', await assinar(payloadBase({ params: { bancoHoras: true } })), /não suportado/],
      ['tipo inválido no parâmetro', await assinar(payloadBase({ params: { jornadaDiariaMax: '8' } })), /fora do limite/],
      ['campo desconhecido (código)', await assinar(payloadBase({ script: 'alert(1)' })), /desconhecidos/],
      ['não é JSON', 'function(){}', /não é JSON/]
    ];
    const res = [];
    for (const [nome, txt, re] of cenarios) { const r = await c.verificarPacote(txt); res.push([nome, !r.ok && r.erros.some(e => re.test(e)), r.erros.join(' | ').slice(0, 90)]); }
    // duplicado, versão inferior, categoria/território diferente, aditivo sem principal — com a v2 já importada
    const v2 = await c.verificarPacote(await assinar(payloadBase({ versao: 2 })));
    c.importarPacoteVerificado(v2);
    const dup = await c.verificarPacote(await assinar(payloadBase({ versao: 2 })));
    const inf = await c.verificarPacote(await assinar(payloadBase({ versao: 1 })));
    const cat = await c.verificarPacote(await assinar(payloadBase({ versao: 3, categoria: 'outra categoria' })));
    const ad = await c.verificarPacote(await assinar(payloadBase({ id: 'ad-teste', tipo: 'ADITIVO', paiId: 'nao-importado', registro: 'AD-1' })));
    res.push(['duplicado', !dup.ok && /duplicado/.test(dup.erros.join(' ')), dup.erros.join(' | ').slice(0, 80)]);
    res.push(['versão inferior', !inf.ok && /anterior/.test(inf.erros.join(' ')), inf.erros.join(' | ').slice(0, 80)]);
    res.push(['categoria/território', !cat.ok && /categoria/.test(cat.erros.join(' ')), cat.erros.join(' | ').slice(0, 80)]);
    res.push(['aditivo sem principal', !ad.ok && /principal/.test(ad.erros.join(' ')), ad.erros.join(' | ').slice(0, 80)]);
    const intacto = c.ST.instrumentos.length === 1 && c.ST.instrumentos[0].status === 'em_revisao';
    push({ id: 'X14', titulo: 'Pacote adulterado, chave desconhecida, esquema errado, parâmetro não suportado, duplicado, versão inferior, categoria diferente, aditivo órfão: todos recusados sem alterar nada', ok: res.every(x => x[1]) && intacto,
      esperado: 'todas as ' + res.length + ' variações recusadas com o motivo certo; cadastro intacto (só a v2 em revisão)', obtido: res.map(x => (x[1] ? 'ok ' : 'FALHOU ') + x[0] + (x[1] ? '' : ' [' + x[2] + ']')).join('; ') + ' intacto=' + intacto });
  }
  // nenhuma chave privada no app nem nos testes; a pública embutida é a de TESTE
  {
    const fs = require('fs'), path = require('path');
    const dist = fs.readFileSync(path.join(__dirname, '..', 'dist', 'NTW_Escala_CLT_RC2_3_1.html'), 'utf8');
    const bloco = dist.match(/var CHAVES_PACOTE = \{[\s\S]*?\n\};/)[0];
    const arquivosTeste = fs.readdirSync(__dirname).concat(fs.existsSync(path.join(__dirname, 'chaves_teste')) ? fs.readdirSync(path.join(__dirname, 'chaves_teste')) : []);
    const temPrivadaEmArquivo = arquivosTeste.some(n => /privad|private|\.pem$|\.key$/i.test(n));
    const ok = !/"d"\s*:|\bd\s*:/.test(bloco) && /NTW-TESTE-2026/.test(bloco) && /teste: true/.test(bloco) && !/EFEMERA/.test(dist) && !temPrivadaEmArquivo;
    push({ id: 'X14b', titulo: 'O HTML contém só a chave PÚBLICA de teste; nenhuma chave privada em arquivo de teste; a chave efêmera não vaza para o dist', ok, esperado: 'só pública, sem arquivo de chave privada', obtido: ok ? 'só pública; testes sem chave privada' : 'bloco=' + bloco.slice(0, 160) + ' arquivoPrivado=' + temPrivadaEmArquivo });
  }
}
module.exports = { casos };
