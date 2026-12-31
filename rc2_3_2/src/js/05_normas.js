/* ========================================================================
   CATÁLOGO NORMATIVO  (versionado, offline)
   Cada regra tem ID, fonte, vigência, perfil e severidade. As constantes
   legais ficam congeladas (Object.freeze): a interface não as altera, salvo
   em MODO SIMULAÇÃO, que marca toda a escala como simulação.
   Corte jurídico: 30/12/2026. Revisar a cada atualização normativa.
   ======================================================================== */
var NORMAS_VERSAO = 'RC 2.3.1 · catálogo 2026.12.30 (parecer CTO RC2.3)';
var NORMAS_CORTE = '2026-12-30';

/** Constantes legais (não editáveis na operação normal). */
var LEI = Object.freeze({
  publicacaoEC141: '2026-10-16',      // DOU, edição extra
  etapa1: '2026-12-16',               // art. 6º, I e art. 10, I — 42h e 2 repousos
  etapa2: '2027-12-16',               // art. 6º, II — 40h
  limiteSemanal: Object.freeze([44, 42, 40]),
  limiteSemanalParcial: 30,           // art. 58-A da CLT
  repousosPorSemana: Object.freeze([1, 2, 2]),
  maxDiasConsecutivos: 6,             // art. 67 CLT; Portaria 2.041, art. 4º, § 3º
  interjornadaHoras: 11,              // art. 66 CLT
  horasExtrasDia: 2,                  // art. 59 CLT
  // Domingos: máximo de domingos TRABALHADOS em sequência, por perfil.
  domingosSeguidosMax: Object.freeze({
    mulher: 1,        // art. 386 CLT; Portaria 2.041, art. 5º, § 3º (quinzenal) — leitura protetiva
    comercio: 2,      // Lei 10.101/2000, art. 6º, p. ú.; Portaria 2.041, art. 5º, § 4º (1 a cada 3 semanas)
    demais: 3         // Portaria 2.041, art. 5º, § 5º (preferencialmente 1 a cada 4 semanas)
  }),
  divisores: Object.freeze([220, 210, 200]),   // referência de salário-hora (Decreto 13.173, art. 5º)
  tetoRGPS2026: 8475.55
});

/** Atividades enquadradas como comércio para a regra dominical. */
var ATIVIDADES_COMERCIO = ['comercio', 'supermercado', 'restaurante'];

var FONTES = {
  EC141: { t: 'Emenda Constitucional 141/2026', u: 'https://www.planalto.gov.br/ccivil_03/constituicao/emendas/emc/emc141.htm' },
  STF: { t: 'STF — julgamento de mérito das ADIs 8041, 8042, 8051 e 8052', u: 'https://portal.stf.jus.br/' },
  DEC13173: { t: 'Decreto 13.173/2026', u: 'https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/decreto/d13173.htm' },
  P2041: { t: 'Portaria MTE 2.041/2026 (compilada em 11/12/2026)', u: 'https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/legislacao/portarias-1/portarias-vigentes-3/Portaria2041de19denovembrode2026compiladaem11.12.26.pdf' },
  P2141: { t: 'Portaria MTE 2.141/2026 (consolidada em 14/12/2026, com a 2.184)', u: 'https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/legislacao/portarias-1/portarias-vigentes-3/PortariaMTE2.141de2026consolidadaem14.12.26.pdf' },
  FAQ: { t: 'MTE — perguntas frequentes sobre o fim da escala 6x1', u: 'https://www.gov.br/trabalho-e-emprego/pt-br/assuntos/fim-da-escala-6-x-1' },
  CLT: { t: 'CLT — arts. 58-A, 59, 59-A, 66, 67, 71 e 386', u: 'https://www.planalto.gov.br/ccivil_03/decreto-lei/del5452compilado.htm' },
  L10101: { t: 'Lei 10.101/2000, arts. 6º e 6º-A', u: 'https://www.planalto.gov.br/ccivil_03/leis/l10101.htm' },
  P1316: { t: 'Portaria MTE 1.316/2026 — comércio em feriados', u: 'https://www.gov.br/trabalho-e-emprego/pt-br/noticias-e-conteudo/2026/julho/portaria-regulamenta-o-trabalho-no-comercio-durante-os-feriados' },
  L605: { t: 'Lei 605/1949, art. 9º', u: 'https://www.planalto.gov.br/ccivil_03/leis/l0605.htm' },
  ESOCIAL: { t: 'eSocial — informar as novas jornadas até 15/01/2027', u: 'https://www.gov.br/esocial/pt-br/noticias/fim-da-escala-6x1-empregadores-devem-informar-as-mudancas-nas-jornadas-de-trabalho-no-esocial-ate-15-de-janeiro/' },
  L9093: { t: 'Lei 9.093/1995 — feriados civis e religiosos', u: 'https://www.planalto.gov.br/ccivil_03/leis/l9093.htm' },
  L662: { t: 'Lei 662/1949 — feriados nacionais', u: 'https://www.planalto.gov.br/ccivil_03/leis/l0662.htm' },
  MGI10334: { t: 'Portaria MGI 10.334/2026 — calendário 2027 da Administração Pública Federal (pontos facultativos não valem para a empresa privada)', u: 'https://www.in.gov.br/en/web/dou/-/portaria-mgi-n-10.334-de-28-de-dezembro-de-2026-753080987' },
  MEDIADOR: { t: 'Sistema Mediador (MTE) — consulta de instrumentos coletivos', u: 'https://mediador.trabalho.gov.br/sistemas/mediador/consultarinstcoletivo' },
  CCT_TGA: { t: 'CCT comércio varejista Tangará da Serra e região (MT000067/2025) e 3º aditivo — fixture histórica de demonstração', u: 'https://fecomerciomt.org.br/sindicatos/convencoes-coletivas/' }
};

/**
 * Regras auditadas. sev: 'vi' = violação (bloqueia), 'pend' = pendência de
 * informação (bloqueia a versão final), 'al' = alerta (não bloqueia),
 * 'op' = regra operacional da empresa (não é norma).
 */
var REGRAS = [
  { id: 'R01', sev: 'vi', t: 'Repousos semanais', perfil: 'todos (exceto 12x36 e exceção do art. 8º só para horas)',
    v: 'até 15/12/2026: 1 por semana · a partir de 16/12/2026: 2 por semana, de 24h cada, consecutivos ou não',
    f: ['EC141', 'P2041', 'CLT'], ref: 'art. 7º, XV, da CF; Portaria 2.041, art. 4º; art. 67 CLT' },
  { id: 'R02', sev: 'vi', t: 'Regime compensatório por CCT/ACT', perfil: 'só com instrumento coletivo válido',
    v: 'a partir de 16/12/2026: ao menos 1 repouso a cada 6 dias de trabalho e, no mês, repousos ≥ ⌈2 × dias ÷ 7⌉',
    f: ['EC141', 'P2041', 'FAQ'], ref: 'art. 7º, § 2º, da CF; Portaria 2.041, art. 4º, §§ 3º e 4º' },
  { id: 'R03', sev: 'vi', t: 'Dias seguidos de trabalho', perfil: 'todos', v: 'no máximo 6, inclusive na virada do mês',
    f: ['CLT', 'P2041'], ref: 'art. 67 CLT; OJ 410 SBDI-1 TST; Portaria 2.041, art. 4º, § 3º' },
  { id: 'R04', sev: 'vi', t: 'Domingo — mulheres', perfil: 'empregadas, onde há trabalho aos domingos',
    v: 'revezamento quinzenal: nunca 2 domingos seguidos trabalhados (leitura protetiva, a validar pelo DP)',
    f: ['CLT', 'P2041'], ref: 'art. 386 CLT; Portaria 2.041, art. 5º, § 3º' },
  { id: 'R05', sev: 'vi', t: 'Domingo — comércio', perfil: 'comércio em geral (todos os sexos)',
    v: 'ao menos 1 domingo de repouso a cada 3 semanas: no máximo 2 domingos seguidos trabalhados',
    f: ['L10101', 'P2041', 'FAQ'], ref: 'Lei 10.101/2000, art. 6º, p. ú.; Portaria 2.041, art. 5º, § 4º' },
  { id: 'R06', sev: 'al', t: 'Domingo — demais atividades', perfil: 'demais atividades',
    v: 'preferencialmente 1 domingo de repouso a cada 4 semanas (no máximo 3 seguidos trabalhados)',
    f: ['P2041', 'FAQ'], ref: 'Portaria 2.041, art. 5º, § 5º' },
  { id: 'R07', sev: 'vi', t: 'Limite semanal de horas', perfil: 'todos, exceto 12x36 e art. 8º',
    v: '44h até 15/12/2026 · 42h até 15/12/2027 · 40h depois · tempo parcial 30h; semana de segunda a domingo, inclusive a que cruza o mês',
    f: ['EC141', 'CLT'], ref: 'art. 7º, XIII, da CF; art. 58-A CLT' },
  { id: 'R08', sev: 'vi', t: 'Horas extras por dia', perfil: 'todos, exceto art. 8º', v: 'no máximo 2h além da jornada contratual',
    f: ['CLT'], ref: 'art. 59 CLT' },
  { id: 'R09', sev: 'vi', t: 'Descanso entre jornadas', perfil: 'todos',
    v: '11h entre jornadas; somado a cada repouso de 24h (ex.: 35h com 1 folga, 59h com 2 seguidas)',
    f: ['CLT', 'P2041', 'FAQ'], ref: 'art. 66 CLT; Portaria 2.041, art. 4º, § 2º; FAQ MTE 7' },
  { id: 'R10', sev: 'vi', t: 'Intervalo para refeição', perfil: 'todos', v: '>6h: 1h (30 min só com norma coletiva) · 4h a 6h: 15 min',
    f: ['CLT'], ref: 'art. 71 CLT; art. 611-A, III, CLT' },
  { id: 'R11', sev: 'al', t: '12x36 — média mensal', perfil: '12x36 instituída por CCT/ACT',
    v: 'horas do mês acima de (limite semanal × dias ÷ 7): compensar ou pagar como extra, conforme o instrumento',
    f: ['DEC13173', 'P2041', 'FAQ'], ref: 'Decreto 13.173/2026, art. 3º; art. 59-A CLT' },
  { id: 'R12', sev: 'vi', t: 'Trabalho em dia de fechamento', perfil: 'setores com dias sem funcionamento',
    v: 'nunca escalar em dia em que o setor não funciona sem exceção autorizada', f: [], ref: 'cadastro do setor' },
  { id: 'R13', sev: 'vi', t: 'Feriado trabalhado', perfil: 'todos', v: 'compensar com folga ou pagar em dobro; nunca sem tratamento',
    f: ['L605'], ref: 'art. 9º da Lei 605/1949' },
  { id: 'R14', sev: 'pend', t: 'Comércio em feriado', perfil: 'comércio', v: 'bloqueia sem autorização comprovada: CCT validada com cláusula de feriados (Lei 10.101, art. 6º-A) e lei municipal, ou exceção registrada pelo DP; pagar em dobro não autoriza abrir',
    f: ['P1316'], ref: 'Portaria MTE 1.316/2026' },
  { id: 'R15', sev: 'vi', t: 'Escala 6x1 na vigência', perfil: 'todos', v: 'a partir de 16/12/2026 a 6x1 não cumpre os 2 repousos',
    f: ['EC141'], ref: 'art. 7º, XV, da CF' },
  { id: 'R16', sev: 'vi', t: '12x36 — descanso de 36h', perfil: '12x36', v: '36h ininterruptas entre o fim de um plantão e o início do seguinte, inclusive na virada do mês', f: ['CLT', 'FAQ'], ref: 'art. 59-A da CLT; FAQ MTE item 17' },
  { id: 'P01', sev: 'pend', t: 'Histórico do mês anterior', perfil: 'todos',
    v: 'sem escala do mês anterior desta pessoa, a semana e os domingos que cruzam a virada não são comprovados', f: [], ref: 'continuidade' },
  { id: 'P02', sev: 'pend', t: 'Sexo não informado', perfil: 'todos', v: 'a regra dominical depende do sexo; nunca presumir', f: ['CLT'], ref: 'art. 386 CLT' },
  { id: 'P03', sev: 'pend', t: 'Escala contratual não confirmada', perfil: 'todos',
    v: 'escala sugerida pelo cargo/setor; confirme a escala do contrato antes de usar', f: [], ref: 'contrato de trabalho' },
  { id: 'P04', sev: 'pend', t: 'Compensação de feriado pendente', perfil: 'todos',
    v: 'feriado compensado só vale com folga compensatória exclusiva dentro de prazo comprovado (CCT/ACT ou registro do DP); sem prazo, fora do prazo ou entre competências: pendente (compensar ou pagar em dobro)', f: ['L605'], ref: 'art. 9º da Lei 605/1949' },
  { id: 'P05', sev: 'pend', t: 'Exceção do art. 8º', perfil: 'nível superior + remuneração ≥ 2,5 × teto do RGPS',
    v: 'caso especial não homologado: horas não conferidas; confirmar diploma, remuneração e instrumento', f: ['EC141'], ref: 'art. 8º da EC 141/2026' },
  { id: 'P06', sev: 'pend', t: 'Feriado local a confirmar', perfil: 'todos',
    v: 'feriado religioso municipal (ex.: Sexta-feira Santa) aplicado sem confirmação da lei local, ou feriado local cadastrado como pendente (não aplicado)',
    f: ['L9093', 'L662', 'MGI10334'], ref: 'Lei 9.093/1995; ponto facultativo público não é feriado da empresa privada' },
  { id: 'P07', sev: 'pend', t: 'Enquadramento coletivo (CCT/ACT)', perfil: 'todos',
    v: 'sem instrumento validado e vigente na competência (ou sem registro de que não há instrumento): exceções coletivas não se aplicam e a escala não pode ser final',
    f: ['MEDIADOR', 'EC141'], ref: 'art. 7º, XXVI, da CF; art. 7º, §§ 1º e 2º, da EC 141' },
  { id: 'P08', sev: 'pend', t: 'Histórico anterior não revisado', perfil: 'todos',
    v: 'a escala do mês anterior existe só como rascunho: a continuidade (semana, dias e domingos) usa um histórico não confirmado', f: [], ref: 'continuidade' },
  { id: 'P09', sev: 'pend', t: 'Instituição da 12x36', perfil: '12x36', v: 'acordo individual escrito, CCT ou ACT registrado pelo DP com vigência e escopo que cubram a competência e o setor', f: ['CLT'], ref: 'art. 59-A da CLT' },
  { id: 'P10', sev: 'pend', t: 'Horário acima do contrato ou do limite coletivo', perfil: 'todos, exceto art. 8º',
    v: 'horário real acima da carga contratual (semanal ou meio período) ou do limite diário do instrumento coletivo aplicado: bloqueia até o DP corrigir', f: ['CLT'], ref: 'arts. 58, 58-A e 444 da CLT; art. 7º, XIII e XXVI, da CF' },
  { id: 'P11', sev: 'pend', t: '12x36 fora do padrão suportado', perfil: '12x36',
    v: 'plantão diferente de 12h (ex.: 8h ou 13h) não é 12x36 do art. 59-A; outro regime não é suportado nesta versão — fica em rascunho', f: ['CLT'], ref: 'art. 59-A da CLT' },
  { id: 'A01', sev: 'al', t: 'Instrumento coletivo vencendo', perfil: 'todos', v: 'aviso com 60, 30, 15 e 7 dias do fim da vigência', f: ['MEDIADOR'], ref: 'vigência' },
  { id: 'A03', sev: 'al', t: 'Rascunho mais novo do mês anterior', perfil: 'todos', v: 'a continuidade usa a revisão confirmada; um rascunho mais novo não a substitui', f: [], ref: 'continuidade' },
  { id: 'O01', sev: 'op', t: 'Folgas simultâneas no setor', perfil: 'regra da empresa',
    v: 'no máximo N pessoas do setor em descanso no mesmo dia de funcionamento', f: [], ref: 'parâmetro da empresa' },
  { id: 'O02', sev: 'op', t: 'Mínimo trabalhando no setor', perfil: 'regra da empresa', v: 'mínimo de pessoas trabalhando por dia de funcionamento', f: [], ref: 'cadastro do setor' },
  { id: 'O03', sev: 'op', t: 'Cobertura no almoço', perfil: 'setores que não fecham no almoço', v: 'ninguém sozinho em pausa deixa o setor vazio', f: [], ref: 'cadastro do setor' }
];
function regra(id) { for (var i = 0; i < REGRAS.length; i++) if (REGRAS[i].id === id) return REGRAS[i]; return null; }

/** Perfil dominical do funcionário: 'mulher', 'comercio', 'demais' ou '' (sexo desconhecido). */
function perfilDominical(f) {
  var c = configDoSetor(f.setor), comercio = !c || !c.modelo || ATIVIDADES_COMERCIO.indexOf(c.modelo) !== -1;
  if (f.sexo === 'F') return 'mulher';
  if (f.sexo !== 'M') return '';
  return comercio ? 'comercio' : 'demais';
}
/** Máximo de domingos seguidos trabalhados para o perfil ('' = o mais protetivo). */
function maxDomingosPerfil(p) { return LEI.domingosSeguidosMax[p] || LEI.domingosSeguidosMax.mulher; }

/** Mínimo mensal de repousos no regime compensatório: ⌈2 × dias ÷ 7⌉ (FAQ MTE 12). */
function minimoRepousosCCT(dias) { return Math.ceil(2 * dias / 7); }
