# Integração futura — proposta (sem dependência de servidor para o uso local)

> **Status:** proposta para decisão do CTO. **Nada disto foi implementado.** A RC 2.3 continua 100% offline (a importação de pacote de CCT assinado é local: o usuário escolhe o arquivo; nada é baixado): não faz requisições, não usa CDN, não envia telemetria, não acessa o Mediador, o eSocial nem o ponto eletrônico.
> A ordem determina parar e pedir decisão antes de qualquer integração que dependa de internet ou de dados pessoais.

## Princípios

1. **O uso local continua completo sem rede.** Toda integração é opcional e acionada pelo usuário.
2. **Arquivo antes de API.** O primeiro passo é importar e exportar arquivos que o usuário escolhe; só depois, conectores autenticados.
3. **Dados mínimos.** Exportar só o necessário. O .xlsx tem uma versão **pseudonimizada** (nomes e matrículas trocados por códigos estáveis por pessoa): continua sendo dado pessoal (LGPD, art. 12, § 3º) e não é anônima.
4. **Auditável.** Toda entrada externa vira um registro com fonte, data e responsável (como o cadastro de CCT).

## Pontos de extensão já presentes

| Ponto | Hoje | Extensão possível |
|---|---|---|
| Backup JSON (`montarBackup` / `validarEstado`) | Exporta e importa todo o estado, com validação de esquema | Sincronizar com o servidor do escritório via upload manual; versionar por empresa |
| Revisões (`ST.revisoes`, snapshot imutável) | Histórico local com responsável e divulgação | Assinatura do DP; trilha de auditoria central |
| Instrumentos coletivos (`ST.instrumentos`) | Cadastro manual validado pelo DP | Importar ficha do Mediador como **rascunho em revisão**, nunca como validado |
| Catálogo normativo (`05_normas.js`, `NORMAS_CORTE`) | Embutido no HTML, com data de corte | Pacote de catálogo assinado, carregado por arquivo e revisado pelo DP |
| Exportação .xlsx | Escala, auditoria e parâmetros | Layout de importação para o sistema de folha ou de ponto |
| Central de impressão | 6 modelos em HTML/PDF | Mural por QR code em rede local (sem nuvem) |

## Integrações candidatas (ordem sugerida)

1. **Folha/ponto (arquivo):** layout de exportação combinado com o fornecedor. Não envia nada automaticamente.
2. **eSocial (informativo):** gerar uma planilha de conferência dos horários contratuais (S-2206). A transmissão continua no sistema oficial.
3. **Mediador (MTE):** importar a ficha do instrumento, em rascunho, para o DP validar.
4. **Feriados municipais:** pacote de calendário por município, assinado e datado, carregado por arquivo.

## Riscos a tratar antes

- **LGPD:** base legal, minimização e retenção. Murais não levam dados sensíveis.
- **Integridade:** assinatura dos pacotes de catálogo e de calendário.
- **Responsabilidade:** nenhuma fonte externa vale sem validação nominal do DP.
