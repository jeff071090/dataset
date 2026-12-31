// X13b / X14 — pacote de convenção coletiva assinado (chave de TESTE). Dados fictícios.
'use strict';
const H = require('./harness.js');
const { nova, stubUI } = require('./run_tests_v.js');
const { assinar, payloadBase } = require('./pacote_teste.js');

async function casos(push) {
  // X13b — pacote válido: verifica, mostra prévia, importa EM REVISÃO (só demo/simulação), DP valida como no manual
  {
    const c = nova(); stubUI(c, 2027, 3); ['desenharRegras', 'desenharPlano'].forEach(k => (c[k] = () => {}));
    c.ST.enquadramento.semInstrumento = false;
    const txt = await assinar(payloadBase());
    const r = await c.verificarPacote(txt);
    const eProd = c.importarPacoteVerificado(r);          // empresa comum: chave de teste não importa
    c.ST.demo = true;
    const eDemo = c.importarPacoteVerificado(r), inst = c.ST.instrumentos[0];
    const situ0 = c.situacaoInstrumentos(2027, 3).estado;
    c.confirm = () => true; c.prompt = () => 'DP teste';
    const eVal = c.acaoInstrumento('validar', inst.id), stV1 = inst.status, ef = c.coletivoEfetivo(2027, 3);
    // versão 2 do mesmo pacote: prévia mostra antes/depois; importada fica em revisão; validada substitui a v1
    const r2 = await c.verificarPacote(await assinar(payloadBase({ versao: 2, params: { intervaloReduzido: false, prazoCompensacaoDias: 15 } })));
    const dif = r2.ok ? r2.previa.diferencas.map(d => d.k + ':' + d.antes + '→' + d.depois).join(',') : '';
    const e2 = c.importarPacoteVerificado(r2), i2 = c.ST.instrumentos[1];
    c.acaoInstrumento('validar', i2.id);
    const ef2 = c.coletivoEfetivo(2027, 3);
    const ok = r.ok && r.teste && /TESTE/.test(eProd) && eDemo === '' && stV1 === 'validado' && inst.origem === 'pacote' && situ0 === 'em_revisao' && eVal === ''
      && ef.intervaloReduzido === true && ef.prazoCompensacao === 30 && /intervaloReduzido:true→false/.test(dif) && /prazoCompensacaoDias:30→15/.test(dif) && e2 === ''
      && inst.status === 'substituido' && i2.status === 'validado' && ef2.intervaloReduzido === false && ef2.prazoCompensacao === 15 && c.ST.instrumentos.length === 2;
    push({ id: 'X13b', titulo: 'Pacote assinado válido: prévia antes/depois, importa EM REVISÃO só na demonstração, DP valida; v2 substitui a v1 sem apagar', ok,
      esperado: 'ok/teste; recusa fora da demo; em revisão até o DP validar; v2: diferenças mostradas, v1 substituída, parâmetros da v2',
      obtido: 'ok=' + r.ok + ' prod="' + String(eProd).slice(0, 40) + '" demo=' + JSON.stringify(eDemo) + ' situAntes=' + situ0 + ' v1validada=' + stV1 + ' ef1=' + ef.intervaloReduzido + '/' + ef.prazoCompensacao + ' v1=' + inst.status + ' dif=' + dif + ' v2=' + i2.status + ' ef2=' + ef2.intervaloReduzido + '/' + ef2.prazoCompensacao });
  }
  // X14 — rejeições
  {
    const c = nova(); stubUI(c, 2027, 3); c.ST.demo = true;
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
  // a chave privada de teste não está no app
  {
    const fs = require('fs'), path = require('path');
    const dist = fs.readFileSync(path.join(__dirname, '..', 'dist', 'NTW_Escala_CLT_RC2_3.html'), 'utf8');
    const priv = JSON.parse(fs.readFileSync(path.join(__dirname, 'chaves_teste', 'NTW-TESTE-2026.privada.jwk.json'), 'utf8'));
    const ok = !dist.includes(priv.d) && dist.includes('NTW-TESTE-2026') && !/"d"\s*:/.test(dist.match(/CHAVES_PACOTE[\s\S]{0,600}/)[0]);
    push({ id: 'X14b', titulo: 'O HTML do cliente contém só a chave PÚBLICA de teste; a privada não está no dist', ok, esperado: 'sem o componente privado "d"', obtido: ok ? 'só pública' : 'componente privado encontrado' });
  }
}
module.exports = { casos };
