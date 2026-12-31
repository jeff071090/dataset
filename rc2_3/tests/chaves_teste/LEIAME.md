# Chaves de TESTE — somente desenvolvimento

- `NTW-TESTE-2026.*`: par ECDSA P-256 gerado em 31/12/2026 **só para testes automatizados** (X13b/X14/X13-E2E). Não tem nenhuma autoridade: a chave pública correspondente está embutida no app rotulada como TESTE, e o app **recusa** importar pacote de teste fora da empresa de demonstração ou do modo simulação.
- `DESCONHECIDA.privada.jwk.json`: chave de um "emissor desconhecido", usada para provar que assinatura de outra chave é recusada.
- As chaves privadas **não** entram no HTML (`dist/`) nem no ZIP de homologação (o empacotamento as exclui; o teste X14b confere que o componente privado não aparece no dist).
- **Chave oficial:** não foi gerada (não autorizada). Quando a NTW autorizar, o par deve ser gerado e guardado fora deste repositório (custódia do CTO), e só a parte pública entra em `CHAVES_PACOTE` em `src/js/27_pacote_cct.js`.
