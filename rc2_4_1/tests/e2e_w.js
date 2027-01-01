// E2E W — RC 2.4 (gates G03/G04 no que dá para executar em Linux): Chromium headless (Playwright), perfil PERSISTENTE,
// file://, rede externa BLOQUEADA e contada. Worker REAL (blob:) x caminho direto, cancelamento, callback atrasado com troca
// de empresa, duas abas da mesma empresa, armazenamento bloqueado (modo memória), fechar e reabrir o navegador.
// NÃO substitui Chrome/Edge no Windows 11 (G03 continua pendente nesse ambiente). Dados 100% fictícios.
const path = require('path'), fs = require('fs'), os = require('os');
const { chromium } = require('playwright');
const ARQ = path.join(__dirname, '..', 'dist', 'NTW_Escala_CLT_RC2_4_1.html');
const EVID = process.argv[2] || path.join(__dirname, '..', 'evidencias');
const PERFIL = fs.mkdtempSync(path.join(os.tmpdir(), 'ntw-e2e-w-'));
const R = [], EXTERNAS = [], ERROS = [];
function ok(id, titulo, cond, obtido) { R.push({ id, titulo, ok: !!cond, obtido: String(obtido).slice(0, 700) }); console.log((cond ? 'PASS ' : 'FAIL ') + id + ' — ' + titulo + (cond ? '' : '\n      obtido: ' + String(obtido).slice(0, 700))); }

async function contexto(opts) {
  const ctx = await chromium.launchPersistentContext(opts && opts.perfil || PERFIL, { viewport: { width: 1366, height: 768 } });
  await ctx.route('**/*', r => { const u = r.request().url(); if (/^(file|data|blob):/.test(u)) return r.continue(); EXTERNAS.push(u); return r.abort(); });
  return ctx;
}
async function pagina(ctx, init) {
  const page = await ctx.newPage();
  if (init) await page.addInitScript(init);
  page.on('pageerror', e => ERROS.push(String(e)));
  page.on('dialog', d => d.type() === 'prompt' ? d.accept('DP fictício') : d.accept());
  await page.goto('file://' + ARQ);
  return page;
}
// cria empresa fictícia com setor e equipe (pela API do próprio app, como os testes anteriores)
const montar = (nome) => {
  const r = criarEmpresaComDados({ nome: nome, cnpj: '', cidade: '', uf: '', responsavel: '', contato: '' });
  ST.setores.loja = { nome: 'Loja', modelo: 'supermercado', abertos: [1, 2, 3, 4, 5, 6, 0], min: 1 };
  ST.equipe = ['Ana Ficticia', 'Bruno Ficticio', 'Carla Ficticia', 'Davi Ficticio'].map((n, i) => sanitizarFuncionario({ nome: n, setor: 'Loja', sexo: i % 2 ? 'M' : 'F', escala: '5x2r', hIni: '08:00', hFim: '17:00', intervalo: '60', admissao: '2026-01-01' }));
  ST.enquadramento = Object.assign({}, ST.enquadramento, { semInstrumento: true, validador: 'DP fictício' });
  salvar(); return { erro: r.erro || '', id: EMPRESA.id };
};
// espera a geração terminar (overlay escondido e ST.atual da competência)
const esperarGeracao = (page, ano, mes) => page.waitForFunction(([a, m]) => document.querySelector('#progressoGer').hidden && ST.atual && ST.atual.ano === a && ST.atual.mes === m, [ano, mes], { timeout: 60000 });

(async () => {
  const ctx = await contexto();
  /* ---------- W-E01: Worker real x caminho direto (mesmo retrato) ---------- */
  let page = await pagina(ctx);
  const m1 = await page.evaluate(montar, 'Empresa A fictícia');
  await page.evaluate(() => { el('#ano').value = '2027'; el('#mes').value = '3'; gerar(); });
  await esperarGeracao(page, 2027, 3);
  const viaWorker = await page.evaluate(() => ({ tempo: ST.atual.tempoMs || 0, cod: JSON.stringify(ST.atual.linhas.map(l => [l.id, l.codigos])), st: ST.atual.status, usouWorker: typeof Worker !== 'undefined' }));
  // força o caminho direto (sem Worker) sobre o MESMO estado
  const direto = await page.evaluate(() => { const W = window.Worker; window.Worker = undefined; try { ST.revisoes = {}; ST.revSeq = {}; gerar(); return { cod: JSON.stringify(ST.atual.linhas.map(l => [l.id, l.codigos])), st: ST.atual.status }; } finally { window.Worker = W; } });
  ok('W-E01', 'Worker real (blob:) e caminho direto produzem a MESMA escala sobre o mesmo retrato (determinístico, ignorando IDs/horários de geração)',
    m1.erro === '' && viaWorker.usouWorker && viaWorker.cod === direto.cod && viaWorker.st === direto.st, JSON.stringify({ m1, w: viaWorker.st, d: direto.st, iguais: viaWorker.cod === direto.cod, tempoMs: viaWorker.tempo }));

  /* ---------- W-E02: cancelamento ---------- */
  const can = await page.evaluate(async () => {
    const antes = ST.atual ? ST.atual.mes : null, mesesAntes = Object.keys(ST.meses).length;
    el('#ano').value = '2027'; el('#mes').value = '4'; gerar(); cancelarGeracao();
    await new Promise(r => setTimeout(r, 2500));
    return { antes, depois: ST.atual ? ST.atual.mes : null, abril: !!ST.meses['2027-04'], mesesAntes, mesesDepois: Object.keys(ST.meses).length, overlay: document.querySelector('#progressoGer').hidden };
  });
  ok('W-E02', 'Cancelar a geração não grava nada: a escala anterior continua, nenhum mês novo', can.antes === can.depois && !can.abril && can.mesesAntes === can.mesesDepois && can.overlay, JSON.stringify(can));

  /* ---------- W-E03: callback atrasado do Worker REAL depois de trocar de empresa ---------- */
  const m2 = await page.evaluate(montar, 'Empresa B fictícia');
  const idB = m2.id;
  const late = await page.evaluate(async (idB) => {
    // volta para A, segura a resposta do Worker real e troca para B antes de entregá-la
    const ind = lerIndice(), idA = ind.lista.filter(e => /A fict/.test(e.nome))[0].id;   // o índice também tem a empresa em branco do primeiro uso
    trocarEmpresa(idA);
    const orig = criarWorker; window.__pend = [];
    criarWorker = function () { const w = orig(); if (!w) return null; const pm = w.postMessage.bind(w);
      w.postMessage = function (m) { pm(m); setTimeout(() => { const h = w.onmessage; w.onmessage = ev => { if (ev.data && ev.data.ok) window.__pend.push(() => h(ev)); else h(ev); }; }, 0); }; return w; };
    el('#ano').value = '2027'; el('#mes').value = '5'; gerar();
    await new Promise(r => { const t = setInterval(() => { if (window.__pend.length) { clearInterval(t); r(); } }, 50); setTimeout(() => { clearInterval(t); r(); }, 30000); });
    const capturou = window.__pend.length;
    trocarEmpresa(idB);
    window.__pend.forEach(f => f()); criarWorker = orig;
    const rawB = JSON.parse(localStorage.getItem(chaveEmpresa(idB)) || '{}'), rawA = JSON.parse(localStorage.getItem(chaveEmpresa(idA)) || '{}');
    return { capturou, empresa: EMPRESA.nome, atual: !!ST.atual, maioB: !!(rawB.meses && rawB.meses['2027-05']), maioA: !!(rawA.meses && rawA.meses['2027-05']) };
  }, idB);
  ok('W-E03', 'Resposta atrasada do Worker real, entregue depois de trocar de empresa, é DESCARTADA (nada gravado em B nem em A)',
    late.capturou === 1 && /B fict/.test(late.empresa) && !late.atual && !late.maioB && !late.maioA, JSON.stringify(late));
  await page.close();

  /* ---------- W-E04: duas abas da mesma empresa ---------- */
  const pA = await pagina(ctx), pB = await pagina(ctx);
  const idsAB = await Promise.all([pA.evaluate(() => EMPRESA.id), pB.evaluate(() => EMPRESA.id)]);
  await pA.evaluate(() => { ST.equipe[0].nome = 'Nome da aba A'; salvar(); });
  await pB.waitForTimeout(300);
  const b = await pB.evaluate(() => { ST.equipe[0].cargo = 'Cargo da aba B'; const r = salvar(); return { r, status: el('#statusSalvo') ? el('#statusSalvo').textContent : '' }; });
  const final = await pA.evaluate(() => JSON.parse(localStorage.getItem(chaveEmpresa(EMPRESA.id))).equipe[0]);
  const aSegue = await pA.evaluate(() => { ST.equipe[1].cargo = 'Cargo A2'; return salvar() !== false && JSON.parse(localStorage.getItem(chaveEmpresa(EMPRESA.id))).equipe[1].cargo === 'Cargo A2'; });
  ok('W-E04', 'Duas abas da mesma empresa: a aba desatualizada NÃO grava (avisa "alterada em outra aba"); o que a outra gravou fica',
    idsAB[0] === idsAB[1] && b.r === false && final.nome === 'Nome da aba A' && final.cargo !== 'Cargo da aba B' && /outra aba/.test(b.status) && aSegue, JSON.stringify({ b, final: { nome: final.nome, cargo: final.cargo }, aSegue }));
  await pA.close(); await pB.close();

  /* ---------- W-E05: fechar e reabrir o navegador (perfil persistente) ---------- */
  await ctx.close();
  const ctx2 = await contexto();
  page = await pagina(ctx2);
  const re = await page.evaluate(() => { const L = lerIndice().lista, a = L.filter(e => /A fict/.test(e.nome))[0], b = L.filter(e => /B fict/.test(e.nome))[0];
    const ra = JSON.parse(localStorage.getItem(chaveEmpresa(a.id)) || '{}'), rb = JSON.parse(localStorage.getItem(chaveEmpresa(b.id)) || '{}');
    return { nomes: L.map(e => e.nome), aberta: EMPRESA.nome, eqA: (ra.equipe || []).length, eqB: (rb.equipe || []).length, mesesA: Object.keys(ra.meses || {}), revA: Object.keys(ra.revisoes || {}) }; });
  ok('W-E05', 'Fechar e reabrir o navegador: as duas empresas, equipes e o mês gerado continuam (perfil persistente, file://)', re.eqA === 4 && re.eqB === 4 && re.mesesA.indexOf('2027-03') !== -1 && /B fict/.test(re.aberta), JSON.stringify(re));
  await ctx2.close();

  /* ---------- W-E06: armazenamento bloqueado → modo memória: ato final recusado sem mudar estado ---------- */
  const perfil2 = fs.mkdtempSync(path.join(os.tmpdir(), 'ntw-e2e-w-mem-'));
  const ctx3 = await contexto({ perfil: perfil2 });
  page = await pagina(ctx3, () => { const s = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (true) throw Object.assign(new Error('bloqueado'), { name: 'SecurityError' }); return s.call(this, k, v); }; });
  const mem = await page.evaluate(() => {
    const modo = MODO_MEMORIA;
    ST.instrumentos = [novoInstrumento({ registro: 'MEM-1', tipo: 'CCT', categoria: 'administrativo', territorio: 'município fictício', fonte: 'Mediador (fixture)', clausulas: 'cl. 1', ini: '2027-01-01', fim: '2027-12-31', status: 'em_revisao' })];
    const id = ST.instrumentos[0].id, e = acaoInstrumento('validar', id);
    return { modo, erro: e, status: ST.instrumentos[0].status, backup: montarBackup().instrumentos[0].status, indicador: el('#statusSalvo') ? el('#statusSalvo').textContent : '' };
  });
  ok('W-E06', 'Armazenamento bloqueado (modo memória): validar CCT é recusado e o estado/backup continuam "em revisão"', mem.modo && !!mem.erro && mem.status === 'em_revisao' && mem.backup === 'em_revisao', JSON.stringify(mem));
  await ctx3.close();

  ok('W-E07', 'Nenhuma requisição de rede externa e nenhum erro de JavaScript em toda a sessão', EXTERNAS.length === 0 && ERROS.length === 0, JSON.stringify({ externas: EXTERNAS.slice(0, 5), erros: ERROS.slice(0, 5) }));

  const n = R.filter(r => r.ok).length;
  console.log('\n' + n + ' de ' + R.length + ' casos E2E W passaram.');
  fs.writeFileSync(path.join(EVID, 'resultados_e2e_w.json'), JSON.stringify({ quando: new Date().toISOString(), ambiente: 'Chromium ' + chromium.name() + ' headless (Playwright) em Linux, file://, rede externa bloqueada; NÃO é Chrome/Edge no Windows 11', externas: EXTERNAS.length, resultados: R }, null, 2));
  process.exit(n === R.length ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
