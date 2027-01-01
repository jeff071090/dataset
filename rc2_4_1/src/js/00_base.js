'use strict';
/* ==========================================================================
   ESCALA DE TRABALHO COM COMPLIANCE CLT — NTW
   App de arquivo único, 100% offline. Nenhuma requisição de rede.
   O motor de regras (CONFIG, montarEscala, analisarCodigos, buscarDiaParaCompensar)
   é portado 1:1 do gerador_escala_clt.gs da skill escala-clt-sheets.
   ========================================================================== */

var VERSAO = 'RC 2.4.1';

/* ----------------------------------------------------- configuração padrão */
var PADRAO = {
  // 5x2r = 5x2 com folgas em rodízio, para operação de 7 dias (comércio,
  // restaurante, indústria) que sai da 6x1 por força da EC 141/2026.
  jornadaHoras: { '5x2': 8, '5x2r': 8, '6x1': 44 / 6, '12x36': 12 },
  // 12x36: 180h = 15 plantões de 12h. É teto, e o app suprime plantão
  // excedente em mês de 31 dias que começaria com 16.
  tetoContratualPorEscala: { '5x2': 220, '5x2r': 220, '6x1': 220, '12x36': 180 },

  // Emenda Constitucional 141/2026 (origem: PEC 221/2019), promulgada e
  // publicada no DOU (edição extra) em 16/10/2026. Nova redação do art. 7º:
  //  XIII — até 8h diárias e 40h semanais;
  //  XV   — repouso semanal remunerado de 2 dias, um preferencialmente
  //         aos domingos (não precisam ser seguidos).
  // Etapa 1: 2 meses após a publicação (16/12/2026) — até 42h e 2 dias de
  //          repouso remunerado. Etapa 2: 1 ano depois (16/12/2027) — até 40h.
  dataPromulgacaoPEC: '2026-10-16',
  mesesAteFase1: 2,
  mesesAteFase2: 12,
  // § 2º do art. 7º: convenção ou acordo coletivo pode, excepcionalmente,
  // adotar regime compensatório que garanta EM MÉDIA 2 dias de repouso por
  // semana no mês, com pelo menos 1 em cada semana.
  regimeCompensatorioCCT: false,
  // Na vigência, quem está na 6x1 passa para a 5x2 com rodízio. Desligar
  // mantém a 6x1 só para simular o impacto — e a auditoria aponta violação.
  converter6x1: true,

  // Regra da empresa: quantas pessoas do MESMO setor podem folgar no mesmo
  // dia. 1 = nunca duas ao mesmo tempo (setor com dois colaboradores).
  maxFolgaMesmoSetor: 1,   // W06: 1..N pessoas; 0 = sem limite (regra da empresa desligada, decisão explícita)

  // Jornada diária na 1ª etapa da EC 141 (42h). '8' = 8h/dia (40h na 5x2).
  // '8.4' = 8h24/dia, usando as 42h inteiras — liminar do STF (min. Flávio
  // Dino, 12/11/2026) admite essa distribuição até 15/12/2027.
  jornadaEtapa1: '8',

  // 12x36 acima do limite semanal médio: 'apontar' (Decreto 13.173/2026 —
  // compensar ou pagar hora extra) ou 'suprimir' plantões até o teto.
  excedente12x36: 'apontar',

  // Art. 8º da EC 141: diploma de nível superior + remuneração >= 2,5x o
  // teto do RGPS ficam fora das regras de duração e controle da jornada.
  tetoRGPS: 8475.55,

  // Horário de cada turno (rótulo M/T/N/D). Intervalo em minutos.
  turnos: {
    M: { ini: '07:00', fim: '16:00', intervalo: 60 },
    T: { ini: '13:00', fim: '22:00', intervalo: 60 },
    N: { ini: '22:00', fim: '07:00', intervalo: 60 },
    D: { ini: '08:00', fim: '17:00', intervalo: 60 },
    // Plantão 12x36: 12h com intervalo indenizado (art. 59-A da CLT). Se o
    // intervalo for gozado, informe-o no cadastro da pessoa.
    P: { ini: '07:00', fim: '19:00', intervalo: 0 }
  },
  // Modo simulação: libera as constantes legais para estudar cenários
  // históricos. Toda escala gerada nele sai marcada como SIMULAÇÃO.
  modoSimulacao: false,
  limiteDiasConsecutivos: 6,

  // Mínimo de DOMINGOS DE FOLGA por mês, por sexo.
  //  F = 2: art. 386 da CLT — havendo trabalho aos domingos, escala de
  //         revezamento QUINZENAL que favoreça o repouso dominical. Norma do
  //         capítulo de proteção ao trabalho da mulher, não revogada pela
  //         Lei 13.467/2017 e confirmada pelo TST e pelo STF.
  //  M = 1: prática do escritório. Atenção: no comércio, o art. 6º, parágrafo
  //         único, da Lei 10.101/2000 pede folga dominical a cada três
  //         semanas, o que é MAIS estrito que 1 por mês em mês de 5 domingos.
  minDomingosFolga: { M: 1, F: 2 },

  // Guarda extra de domingos seguidos trabalhados (Lei 10.101/2000).
  // 0 = desligado — quem manda é o mínimo mensal acima.
  limiteDomingosSeguidos: 0,   // obsoleto na RC 2.1: a regra dominical vem do catálogo (LEI)

  // Folga variável: de quantas em quantas semanas a folga anda um dia da
  // semana para trás. A semana do giro tem 5 dias trabalhados em vez de 6 —
  // é o que desloca a fase. As demais seguem 6x1 normal, para o total de
  // horas do mês ficar igual ao da folga fixa. Ver a aba Ajuda.
  girarFolgaACadaSemanas: 3,

  politicaFeriado: 'compensar',
  feriado12x36ConformeArt59A: true,
  janelaCompensacao: 30
};
var CONFIG = JSON.parse(JSON.stringify(PADRAO));

/* ----------------------------------------------------- códigos de célula */
var COD = {
  PLANTAO: 'P12', FOLGA_ESCALA: 'F', DSR: 'DSR', FER: 'FER',
  FER_COMP: 'FER_COMP', FER_DOBRO: 'FER_DOBRO', FER_59A: 'FER_59A',
  FOLGA_COMP: 'FOLGA_COMP', PENDENTE: '__PEND__',
  FORA: 'FORA',         // antes da admissão ou depois do desligamento
  AUSENTE: 'AUS'        // férias, afastamento ou licença (não é repouso)
};
var CODIGOS_DESCANSO = [COD.FOLGA_ESCALA, COD.DSR, COD.FER, COD.FOLGA_COMP, COD.FORA, COD.AUSENTE];
var TURNOS = { M: 'manhã', T: 'tarde', N: 'noite', D: 'dia todo' };
var SEXOS = { M: 'masculino', F: 'feminino', '': 'não informado' };
var DIAS_SEMANA = ['domingo','segunda','terça','quarta','quinta','sexta','sábado'];
var DS_CURTO = ['dom','seg','ter','qua','qui','sex','sáb'];
var MESES = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];

/* ----------------------------------------------------- estado do app */
var ST = {
  equipe: [],
  basesHist: {},          // N05: base histórica real por competência anterior ('YYYY-MM')
  feriadosExtras: [],   // {data:'YYYY-MM-DD', desc:'...'}
  ferDesmarcados: [],   // datas de sugestões que o usuário desmarcou
  meses: {},            // 'YYYY-MM' -> [{matricula,nome,escala,folgaDiaSemana,codigos}]
  setores: {},          // chave do setor -> {modelo, dias, min}
  plano: {},            // id do passo do plano EC 141 -> true (feito)
  ferJustificativas: {},// data de feriado nacional desmarcado -> justificativa (obrigatória)
  fechamentos: [],      // {data, desc, motivo} — fechamento decidido pela empresa (não é repouso)
  local: { uf: '', municipio: '', cnae: '', atividade: '', confirmados: {} },
  instrumentos: [],     // CCT/ACT/aditivos (ver 26_instrumentos.js)
  enquadramento: { semInstrumento: false, validador: '', validadoEm: '', nota: '' },
  revisoes: {},         // 'YYYY-MM' -> [snapshot de cada revisão]
  demo: false,          // empresa de demonstração (dados fictícios)
  cadastro: { cnpj: '', responsavel: '', contato: '' },   // RC 2.3.2: dados da empresa (nome fica no índice)
  atual: null           // resultado da última geração
};
function brIso(s) { s = String(s || ''); return s.length >= 10 ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : s; }
/** Callback de progresso da geração (usado pelo worker). */
var PROGRESSO = null;
/** Elemento que tinha o foco antes de abrir um painel (para devolver ao fechar). */
var ULTIMO_FOCO = null, FOCO_ANTES = null;

/**
 * W06 — Limite ÚNICO de pessoas do mesmo setor em repouso no mesmo dia de funcionamento (regra da empresa).
 * 1..N = limite; 0 = "sem limite" (decisão explícita da empresa). Valor ausente/ilegível = 1 (padrão).
 * Gerador, solver, pré-checagem e auditor usam esta mesma função (nada de "|| 1" espalhado).
 */
function limiteFolgaSetor(cfg) {
  var v = parseInt(cfg && cfg.maxFolgaMesmoSetor, 10);
  if (isNaN(v)) return 1;
  return v <= 0 ? Infinity : v;
}
function rotuloLimiteFolga(max) { return max === Infinity ? 'sem limite' : String(max); }
