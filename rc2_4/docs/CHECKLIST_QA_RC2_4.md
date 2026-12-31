# Checklist de QA — RC 2.4

Marque na máquina de homologação. Itens já executados aqui estão indicados; **nada em Windows foi executado**.

| # | Verificação | Linux/Chromium (aqui) | Windows 11 Edge | Windows 11 Chrome |
|---|---|---|---|---|
| 1 | SHA-256 do HTML igual a `SHA256SUMS_PACOTE.txt` | ✔ | ☐ | ☐ |
| 2 | Abre por duplo clique (file://), sem nenhuma requisição de rede | ✔ (0 requisições) | ☐ | ☐ |
| 3 | App abre em branco; cadastrar empresa não deixa "(empresa sem nome)" | ✔ | ☐ | ☐ |
| 4 | Importar a planilha modelo preenchida (fictícia) e reimportar sem duplicar (W04) | ✔ | ☐ | ☐ |
| 5 | Gerar mês com Worker, cancelar no meio, trocar de empresa durante a geração (W10) | ✔ | ☐ | ☐ |
| 6 | Duas abas da mesma empresa: a segunda avisa e não grava por cima (Z03) | ✔ | ☐ | ☐ |
| 7 | Navegador sem armazenamento: validar CCT é recusado (Z02) | ✔ | ☐ | ☐ |
| 8 | Fechar e reabrir: revisão continua "revisada", não "desatualizada" | ✔ | ☐ | ☐ |
| 9 | Imprimir os 6 modelos em PDF; abrir os PDFs | ✔ (poppler) | ☐ | ☐ |
| 10 | Exportar XLSX normal e pseudonimizado; abrir no **Excel** | LibreOffice ✔ · Excel ☐ | ☐ | ☐ |
| 11 | 1366×768 e 1920×1080 com escala do Windows 125% e 150%: sem rolagem horizontal da página | ✔ (simulado) | ☐ | ☐ |
| 12 | Backup → restaurar na RC 2.3.1 (rollback) → restaurar de volta na RC 2.4 | ✔ (unidade) | ☐ | ☐ |
| 13 | Empresa exemplo: não divulga; marca DEMONSTRAÇÃO em tela, impressão e planilha (W11) | ✔ | ☐ | ☐ |
| 14 | Caderno DP: cada caso com observação e aceite do DP | conferência automática ✔ · aceite ☐ | — | — |
| 15 | Gerente real faz o primeiro uso sem ajuda (assistente) | ☐ | ☐ | ☐ |
