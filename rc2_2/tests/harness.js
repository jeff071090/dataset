// Carrega o motor (src/js/*.js) num contexto VM do Node, sem navegador.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
function carregar() {
  const dir = path.join(__dirname, '..', 'src', 'js');
  const codigo = fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort().map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n;\n');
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
  ctx.ST.enquadramento = { semInstrumento: true, validador: 'DP teste', validadoEm: '2026-12-30', nota: '', inst12x36: { validador: 'DP teste', validadoEm: '2026-12-30', base: 'acordo individual (teste)' },
    excFeriadoComercio: { validador: 'DP teste', validadoEm: '2026-12-30', base: 'teste: autorização de feriados conferida pelo DP' } };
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
  if (!(o && o.projecao)) ctx.ST.revisoes[k] = [{ rev: 1, status: 'revisada', responsavel: 'DP teste', hist: JSON.parse(JSON.stringify(rows)), hash: 'teste', snap: { linhas: [] } }];
  return r;
}
function domingos(ano, mes) { const o = []; for (let d = 1; d <= new Date(ano, mes, 0).getDate(); d++) if (new Date(ano, mes - 1, d).getDay() === 0) o.push(d); return o; }
const TRAB = c => !!c && !['DSR', 'F', 'FER', 'FOLGA_COMP', 'FORA', 'AUS'].includes(c);
module.exports = { carregar, func, reset, setor, gerarMes, domingos, TRAB };
