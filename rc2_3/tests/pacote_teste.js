// Assinatura de pacotes de TESTE (só nos testes). A chave privada de teste fica em tests/chaves_teste/ e NUNCA entra no HTML nem no pacote do cliente.
'use strict';
const { webcrypto } = require('crypto');
const fs = require('fs'), path = require('path');
const b64u = b => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
async function assinar(payload, o) {
  o = o || {};
  const jwk = JSON.parse(fs.readFileSync(path.join(__dirname, 'chaves_teste', (o.arquivoChave || 'NTW-TESTE-2026') + '.privada.jwk.json'), 'utf8'));
  const k = await webcrypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const txt = typeof payload === 'string' ? payload : JSON.stringify(payload);
  const sig = await webcrypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, new TextEncoder().encode(txt));
  const env = { formato: 'ntw-cct-pacote', schemaVersion: 1, keyId: o.keyId || 'NTW-TESTE-2026', payload: txt, assinatura: b64u(new Uint8Array(sig)) };
  if (o.depois) o.depois(env);
  return JSON.stringify(env);
}
function payloadBase(o) {
  return Object.assign({ schemaVersion: 1, id: 'cct-teste-comercio', versao: 1, tipo: 'CCT', registro: 'TESTE000001/2027', categoria: 'comerciários (fictício)', territorio: 'município fictício',
    ini: '2027-01-01', fim: '2027-12-31', fonte: 'pacote de teste', origem: 'NTW (TESTE)', emitidoEm: '2026-12-31',
    clausulas: [{ num: '10', titulo: 'Intervalo de 30 minutos', uso: 'rege', param: 'intervaloReduzido' }, { num: '12', titulo: 'Prazo de compensação de feriado', uso: 'rege', param: 'prazoCompensacaoDias' }, { num: '40', titulo: 'Contribuição assistencial', uso: 'informativa' }],
    params: { intervaloReduzido: true, prazoCompensacaoDias: 30 } }, o || {});
}
module.exports = { assinar, payloadBase };
