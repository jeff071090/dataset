// Carrega o motor (src/js/*.js) num contexto VM do Node, sem navegador.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
function carregar(codigoExterno) {   // RC2.4.1: aceita o código de um HTML congelado (G06 independente das pastas antigas)
  const dir = path.join(__dirname, '..', 'src', 'js');
  const codigo = codigoExterno || fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort().map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n;\n');
  const stubEl = () => ({ value: '', textContent: '', innerHTML: '', hidden: false, style: {}, classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } }, addEventListener() {}, querySelectorAll() { return []; }, querySelector() { return null; }, setAttribute() {}, appendChild() {} });
  const document = { addEventListener() {}, querySelector: stubEl, querySelectorAll: () => [], createElement: stubEl, body: stubEl(), documentElement: stubEl() };
  const ctx = { console, document, window: {}, self: { crypto: require('crypto').webcrypto }, navigator: {}, localStorage: null, setTimeout, clearTimeout, Uint8Array, Date, Math, JSON, TextEncoder, TextDecoder };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(codigo + '\n;this.__exp = { ST: ST, CONFIG: CONFIG, PADRAO: PADRAO };', ctx, { filename: 'motor.js' });
  return ctx;
}
let seq = 0;
function func(o) { seq++; return Object.assign({ id: 'id_' + seq, matricula: String(seq), nome: 'Pessoa ' + seq, cargo: 'Atendente', turno: 'M', sexo: 'M', setor: 'Loja', escala: '5x2r', tipoFolga: 'fixa' }, o || {}); }
function reset(ctx, cfg) {
  ctx.ST.equipe = []; ctx.ST.meses = {}; ctx.ST.setores = {}; ctx.ST.feriadosExtras = []; ctx.ST.ferDesmarcados = []; ctx.ST.atual = null;
  ctx.ST.instrumentos = []; ctx.ST.fechamentos = []; ctx.ST.ferJustificativas = {}; ctx.ST.revisoes = {};
  ctx.ST.local = { uf: '', municipio: '', cnae: '', atividade: '', confirmados: {} };
  // Testes do motor: enquadramento revisado pelo DP (sem instrumento) e Sexta-feira Santa confirmada,
  // para isolar as regras legais. Os testes U05/U06/U07/U20 mexem nisso de propósito.
  // RC2.3 (N04/N09): registros do DP têm vigência e escopo; feriado compensado exige prazo comprovado (aqui: registro de teste, 30 dias)
  const vig = { ini: '2020-01-01', fim: '2035-12-31', setores: [] };
  ctx.ST.enquadramento = { semInstrumento: true, validador: 'DP teste', validadoEm: '2026-12-30', nota: '', inst12x36: Object.assign({ validador: 'DP teste', validadoEm: '2026-12-30', base: 'acordo individual (teste)' }, vig),
    excFeriadoComercio: Object.assign({ validador: 'DP teste', validadoEm: '2026-12-30', base: 'teste: autorização de feriados conferida pelo DP' }, vig),
    prazoFeriado: Object.assign({ validador: 'DP teste', validadoEm: '2026-12-30', base: 'teste: prazo de compensação conferido pelo DP', dias: 30 }, vig) };
  for (let y = 2026; y <= 2028; y++) { const p = ctx.feriadosNacionais(y).find(f => f.tipo === 'religioso_local'); ctx.ST.local.confirmados[p.data] = true; }
  const base = JSON.parse(JSON.stringify(ctx.PADRAO));
  Object.keys(ctx.CONFIG).forEach(k => delete ctx.CONFIG[k]);
  Object.assign(ctx.CONFIG, base, cfg || {});
}
function setor(ctx, nome, o) { ctx.ST.setores[nome.trim().toLowerCase()] = Object.assign({ modelo: 'supermercado', dias: 'todos', min: 0 }, o || {}); }
/**
 * Gera a competência e guarda no histórico (como o botão Gerar faz). Por padrão
 * simula também a revisão confirmada pelo DP (base oficial do mês seguinte);
 * com { projecao: true } guarda só a projeção (rascunho), que gera P08.
 */
function gerarMes(ctx, ano, mes, o) {
  const r = ctx.calcularCompetencia(ano, mes, ctx.ST.equipe);
  const k = ano + '-' + String(mes).padStart(2, '0');
  const rows = r.linhas.map(l => ctx.linhaHistorico(l));
  ctx.ST.meses[k] = rows;
  if (!(o && o.projecao)) ctx.ST.revisoes[k] = [{ rev: 1, status: 'revisada', responsavel: 'DP teste', hist: ctx.normalizarHist(JSON.parse(JSON.stringify(rows)), r.dias, k, []), hash: ctx.hashHist(ctx.normalizarHist(JSON.parse(JSON.stringify(rows)), r.dias, k, [])), snap: { ano, mes, dias: r.dias, linhas: JSON.parse(JSON.stringify(r.linhas.map(l => ({ id: l.id, matricula: l.matricula, nome: l.nome, setor: l.setor, escala: l.escala, codigos: l.codigos, horasDia: l.horasDia, status: l.status })))) } }];   // RC2.4/W05: o retrato da revisão precisa contar a mesma escala do histórico   // fixture isolada: revisão pré-injetada (não usada nos casos de onboarding X06/X07)
  return r;
}
function domingos(ano, mes) { const o = []; for (let d = 1; d <= new Date(ano, mes, 0).getDate(); d++) if (new Date(ano, mes - 1, d).getDay() === 0) o.push(d); return o; }
const TRAB = c => !!c && !['DSR', 'F', 'FER', 'FOLGA_COMP', 'FORA', 'AUS'].includes(c);
module.exports = { carregar, func, reset, setor, gerarMes, domingos, TRAB };
