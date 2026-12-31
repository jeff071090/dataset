# Dados de demonstração (fictícios)

Tudo nesta pasta é fictício e serve só para testes e treinamento. Não há dados reais aqui.

- `backup_empresa_ficticia.json`: backup completo de uma empresa fictícia. Para usar: **Parâmetros → Restaurar backup**.
- `equipe_ficticia.xlsx`: planilha de equipe preenchida. Para usar: **Equipe → Importar planilha**.
- Dentro do app, o botão **Visão geral → Ver empresa exemplo** cria a empresa "Empresa exemplo (fictícia)", separada das outras. Ela já vem com a CCT do comércio de Tangará da Serra e região (MT000067/2025) e o 3º aditivo, cadastrados como **fixture histórica de dezembro/2026** e marcados como tal. Essa fixture **não** vale para janeiro/2027.

## Pacotes de convenção coletiva (RC 2.3) — TESTE

- `pacote_cct_TESTE_valido.json`: CCT fictícia assinada com a chave de TESTE (intervalo de 30 min e prazo de compensação de 30 dias). Importa só na empresa exemplo (desde a RC 2.3.1 o modo simulação deixou de ser exceção), e entra **em revisão**.
- `pacote_cct_TESTE_v2.json`: versão 2 do mesmo pacote (prévia mostra antes × depois).
- `pacote_cct_TESTE_adulterado.json`: conteúdo alterado depois da assinatura — deve ser **recusado** ("assinatura NÃO confere").
