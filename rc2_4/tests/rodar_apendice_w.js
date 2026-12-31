// Executa os scripts do Apêndice A (RC 2.4) sobre a RC indicada, isolando cada linha (uma recusa correta
// não interrompe as demais provas). Uso: node tests/rodar_apendice_w.js <raiz-da-RC>   (padrão: esta RC)
const fs = require('fs'), path = require('path');
const raiz = path.resolve(process.argv[2] || path.join(__dirname, '..'));
for (const n of ['apendice_w_a1.js', 'apendice_w_a2.js', 'apendice_w_a3.js', 'apendice_w_a4.js']) {
  const txt = fs.readFileSync(path.join(__dirname, n), 'utf8').split('\n').slice(1);
  const linhas = txt.map(l => {
    l = l.replace(/require\('\.\/tests\//g, "require('" + path.join(raiz, 'tests') + "/").replace(/\blet\b/g, 'var').replace(/^const (?!fs=|H=|cp=)/, 'var ');
    if (!l.trim() || /^(const|var) (fs|H|cp)=|^function |^const H=/.test(l) || /^var H=/.test(l)) return l;
    return 'try{' + l + '}catch(e){console.log("EXCECAO", ' + JSON.stringify(l.slice(0, 40)) + ', String(e).slice(0,200))}';
  });
  console.log('### ' + n);
  const f = path.join(raiz, 'tests', '__tmp_' + n);
  fs.writeFileSync(f, linhas.join('\n'));
  try { require(f); } catch (e) { console.log('EXCECAO-ARQUIVO', String(e).slice(0, 300)); }
  fs.unlinkSync(f);
}
