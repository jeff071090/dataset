# Checklist de QA — RC 2.4.1

Marque na máquina de homologação. Itens já executados aqui estão indicados; **nada em Windows foi executado**.

| # | Verificação | Linux/Chromium (aqui) | Windows 11 Edge | Windows 11 Chrome |
|---|---|---|---|---|
| 1 | SHA-256 do HTML igual a `SHA256SUMS_PACOTE.txt` | ✔ | ☐ | ☐ |
| 2 | Abre por duplo clique (file://), sem nenhuma requisição de rede | ✔ (0 requisições) | ☐ | ☐ |
| 3 | App abre em branco; cadastrar empresa não deixa "(empresa sem nome)" | ✔ | ☐ | ☐ |
| 4 | Importar a planilha modelo preenchida (fictícia) e reimportar sem duplicar (W04) | ✔ | ☐ | ☐ |
| 4a | F01: duas linhas "Ana Silva" sem matrícula → importação recusada, nada muda | ✔ | ☐ | ☐ |
| 4b | F02: pessoa sem matrícula recebe matrícula → pergunta M/N/I; Cancelar não muda nada; M mantém o id | ✔ | ☐ | ☐ |
| 4c | F03: matrícula de desligado em pessoa nova → só N/I; vínculo antigo intacto; mês seguinte sem herança | ✔ | ☐ | ☐ |
| 4d | Coluna crítica em branco pede confirmação; valor inválido não apaga; relatório da última importação | ✔ | ☐ | ☐ |
| 4e | Salvar backup → Verificar backup (ok); editar o arquivo → Verificar backup (problema) e restauração recusada | ✔ | ☐ | ☐ |
| 4f | Toast visível não bloqueia clique; última aba ("Como usar") acessível a 150% | ✔ (simulado) | ☐ | ☐ |
| 5 | Gerar mês com Worker, cancelar no meio, trocar de empresa durante a geração (W10) | ✔ | ☐ | ☐ |
| 6 | Duas abas da mesma empresa: a segunda avisa e não grava por cima (Z03) | ✔ | ☐ | ☐ |
| 7 | Navegador sem armazenamento: validar CCT é recusado (Z02) | ✔ | ☐ | ☐ |
| 8 | Fechar e reabrir: revisão continua "revisada", não "desatualizada" | ✔ | ☐ | ☐ |
| 9 | Imprimir os 6 modelos em PDF; abrir os PDFs | ✔ (poppler) | ☐ | ☐ |
| 10 | Exportar XLSX normal e pseudonimizado; abrir no **Excel** | LibreOffice ✔ · Excel ☐ | ☐ | ☐ |
| 11 | 1366×768 e 1920×1080 com escala do Windows 125% e 150%: sem rolagem horizontal da página | ✔ (simulado) | ☐ | ☐ |
| 12 | Backup → restaurar na RC 2.4 e na RC 2.3.1 (rollback) → restaurar de volta na RC 2.4.1 | ✔ (unidade, HTML congelado) | ☐ | ☐ |
| 13 | Empresa exemplo: não divulga; marca DEMONSTRAÇÃO em tela, impressão e planilha (W11) | ✔ | ☐ | ☐ |
| 14 | Caderno DP: cada caso com observação e aceite do DP | conferência automática ✔ · aceite ☐ | — | — |
| 15 | Gerente real faz o primeiro uso sem ajuda (assistente) | ☐ | ☐ | ☐ |
| 16 | Impressão em **papel** (mural e individual) legível | ☐ | ☐ | ☐ |
| 17 | Piloto real (Etapa B) com autorização formal da NTW | NÃO EXECUTADO | — | — |
