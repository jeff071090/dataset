// Apêndice A da ordem RC 2.4 (copiado sem alteração). Executar na raiz da RC: node tests/apendice_w_a4.js
const H=require('./tests/harness'),{nova,stubUI,eq,gerarUI}=require('./tests/run_tests_v');
const c=nova();stubUI(c,2027,1);
c.ST.enquadramento.semInstrumento=false;c.ST.enquadramento.excFeriadoComercio=null;c.CONFIG.politicaFeriado='dobro';
H.setor(c,'Loja',{modelo:'supermercado',dias:'todos',min:0});
eq(c,[{nome:'Pessoa',setor:'Loja',sexo:'M',escala:'5x2r',hIni:'08:00',hFim:'17:00',intervalo:60,admissao:'2027-01-01'}]);
c.ST.instrumentos=[c.novoInstrumento({registro:'ACT-TESTE',tipo:'ACT',categoria:'comércio',territorio:'município fictício',fonte:'Mediador fictício',clausulas:'cl. 5',ini:'2027-01-01',fim:'2027-12-31',status:'validado',validador:'DP teste',validadoEm:'2026-12-31',escopoTotal:true,params:{feriadoAutorizado:true}})];
let a=gerarUI(c,2027,1);let l=a.linhas[0];l.codigos[0]='FER_DOBRO';
let p=c.comColetivo(2027,1,()=>c.auditarLinha(l,2027,1,a.feriados,c.CONFIG));console.log(JSON.stringify({tipo:c.coletivoEfetivo(2027,1).sit.principal?.tipo,autoriza:c.coletivoEfetivo(2027,1).feriadoAutorizado,feriado:a.feriados.includes('2027-01-01'),R14:p.filter(x=>x.regra==='R14'),P07:p.filter(x=>x.regra==='P07')}));
