// Reprodução mínima do parecer do CTO (RC 2.4), copiada sem alteração. Uso: node tests/aceite/repro_cto_f01_f03.js <raiz-da-RC>
const path = require('path'); const R = path.resolve(process.argv[2] || path.join(__dirname, '..', '..'));
const H = require(path.join(R, 'tests', 'harness')), V = require(path.join(R, 'tests', 'run_tests_v'));
const C = () => { const c=V.nova(); V.stubUI(c,2027,1); return c; };
let c=C();
V.eq(c,[{nome:'Ana Silva',matricula:'',sexo:'F'}]); c.salvar();
let p=c.prepararImportacao([['Nome','Matrícula','Sexo'],
  ['Ana Silva','','F'],['Ana Silva','','F']]);
console.log(p.novos,p.atualizados,p.conflitos,p.lista.map(f=>f.id));
c.aplicarImportacao(p,false); console.log(c.ST.equipe.length);
c=C(); V.eq(c,[{nome:'Ana Silva',matricula:'',sexo:'F'}]); c.salvar();
p=c.prepararImportacao([['Nome','Matrícula','Sexo'],['Ana Silva','123','F']]);
c.aplicarImportacao(p,false); console.log(p.conflitos,c.ST.equipe.map(f=>[f.id,f.matricula]));
c=C(); V.eq(c,[{nome:'Ana Silva',matricula:'123',sexo:'F',
  admissao:'2025-01-01',desligamento:'2026-12-31'}]); c.salvar();
p=c.prepararImportacao([['Nome','Matrícula','Admissão','Desligamento'],
  ['Maria Lopes','123','2027-01-01','']]);
c.aplicarImportacao(p,false); console.log(p.conflitos,c.ST.equipe.map(f=>[f.id,f.nome,f.admissao,f.desligamento]));
