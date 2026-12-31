// Assinatura de pacotes nos TESTES — sem nenhuma chave privada em arquivo (parecer CTO RC2.3, H04/H09).
// - Pacotes "de verdade": os fixtures já assinados em dados_demo/ (verificados com a chave PÚBLICA de teste embutida no app).
// - Casos novos (esquema, rejeições, versões): par ECDSA P-256 EFÊMERO gerado na memória a cada execução;
//   a parte pública é injetada SÓ na VM de teste (injetarChave), nunca no HTML distribuído.
'use strict';
const { webcrypto } = require('crypto');
const fs = require('fs'), path = require('path');
const b64u = b => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const CHAVES = {};   // nome → { priv, pubJwk }
async function chave(nome) {
  if (!CHAVES[nome]) {
    const k = await webcrypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const j = await webcrypto.subtle.exportKey('jwk', k.publicKey);
    CHAVES[nome] = { priv: k.privateKey, pubJwk: { kty: j.kty, crv: j.crv, x: j.x, y: j.y } };
  }
  return CHAVES[nome];
}
/** Registra a chave pública efêmera (como chave de TESTE) dentro da VM de teste. */
async function injetarChave(c, keyId) { const k = await chave('EFEMERA'); c.CHAVES_PACOTE[keyId || 'EFEMERA-TESTE'] = { teste: true, jwk: k.pubJwk }; }
async function assinar(payload, o) {
  o = o || {};
  const k = await chave(o.arquivoChave === 'DESCONHECIDA' ? 'DESCONHECIDA' : 'EFEMERA');
  const txt = typeof payload === 'string' ? payload : JSON.stringify(payload);
  const sig = await webcrypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k.priv, new TextEncoder().encode(txt));
  const env = { formato: 'ntw-cct-pacote', schemaVersion: 1, keyId: o.keyId || 'EFEMERA-TESTE', payload: txt, assinatura: b64u(new Uint8Array(sig)) };
  if (o.depois) o.depois(env);
  return JSON.stringify(env);
}
function fixture(nome) { return fs.readFileSync(path.join(__dirname, '..', 'dados_demo', 'pacote_cct_TESTE_' + nome + '.json'), 'utf8'); }
function payloadBase(o) {
  return Object.assign({ schemaVersion: 1, id: 'cct-teste-comercio', versao: 1, tipo: 'CCT', registro: 'TESTE000001/2027', categoria: 'comerciários (fictício)', territorio: 'município fictício',
    ini: '2027-01-01', fim: '2027-12-31', fonte: 'pacote de teste', origem: 'NTW (TESTE)', emitidoEm: '2026-12-31',
    clausulas: [{ num: '10', titulo: 'Intervalo de 30 minutos', uso: 'rege', param: 'intervaloReduzido' }, { num: '12', titulo: 'Prazo de compensação de feriado', uso: 'rege', param: 'prazoCompensacaoDias' }, { num: '40', titulo: 'Contribuição assistencial', uso: 'informativa' }],
    params: { intervaloReduzido: true, prazoCompensacaoDias: 30 } }, o || {});
}
module.exports = { assinar, payloadBase, injetarChave, fixture };
