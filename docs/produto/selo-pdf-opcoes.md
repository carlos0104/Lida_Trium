# Selo no PDF assinado — o que é preciso para decidir (DEC-055)

08/12/2026 · Pesquisa na web; preços vêm sobretudo de páginas comerciais e **precisam de cotação**.

**Para que serve:** provar que o PDF final saiu da plataforma e não foi alterado. Não é a assinatura do colaborador (essa é o PIN com a trilha) e não substitui o parecer do jurídico nem o aceite do cliente.

## Opções de certificado
| Opção | Custo encontrado | A favor | Contra |
|---|---|---|---|
| 1. Chave própria da plataforma, sem ICP-Brasil | Sem certificado a comprar | Simples; conferência pelo QR Code | Quem recebe o PDF depende da Lida para conferir; leitor de PDF não reconhece o selo |
| 2. e-CNPJ A1 (ICP-Brasil) | Cerca de R$ 165 a R$ 250 por ano | Barato e fácil de emitir | É a identidade da empresa, com poderes além de selar; no servidor, o vazamento é grave. A emissão para pessoa jurídica tem fim anunciado (fevereiro de 2029, segundo o ITI) |
| 3. Selo eletrônico ICP-Brasil (SE-S, em arquivo) | **Não encontrado**: cotar | Feito para garantir origem e integridade de documentos de empresa | Menos difundido; validade de até 1 ano |

**Carimbo do tempo (opcional, recomendado com 2 ou 3):** mantém o PDF conferível depois que o certificado vence. Preços citados: R$ 0,06 (Prodesp, página antiga) e R$ 1 a R$ 3 por carimbo (estimativa de terceiro). Para 140 a 280 documentos por mês (estimativa minha: holerite e cartão de ~70 CLT, com folga), vai de cerca de R$ 10 a R$ 850 por mês.

## Titular
| | Trium | Peniel |
|---|---|---|
| O que o selo afirma | "A Lida gerou este documento e ele não mudou" | "A empresa emitiu este documento" |
| Quantos certificados | Um, serve para outros clientes | Um por CNPJ com colaboradores (3) |
| Guarda da chave | Trium guarda a própria chave | Trium guardaria a chave do cliente, com responsabilidade sobre ela |

## Recomendação
**Titular Trium**, com **selo eletrônico (opção 3)** e carimbo do tempo. Se a cotação do selo for alta ou demorada, e-CNPJ A1 **dedicado** da Trium. Nunca o e-CNPJ da Peniel no servidor.

## O que é preciso
1. CNPJ ativo da Trium e o representante legal para a validação na certificadora.
2. Cotação do SE-S em pelo menos duas certificadoras e do carimbo do tempo em uma ou duas.
3. Chave fora do Git e do banco, em cofre no ambiente de produção (liga ao RISK-033).
4. Renovação anual com alerta antes do vencimento.
5. Pergunta ao jurídico e ao cliente: o selo ICP-Brasil é exigido ou só desejável?

Até a homologação, o desenvolvimento usa certificado de teste.

## Fontes
- https://cryptoid.com.br/certificacao-digital/o-advento-do-certificado-digital-de-selo-eletronico-notas-para-uma-definicao/
- https://www.gov.br/iti/pt-br/acesso-a-informacao/perguntas-frequentes/certificacao-digital
- https://rolmyjuncontabilidade.com.br/certificado-digital/certificado-digital-preco/
- https://solucoes.prodesp.sp.gov.br/carimbo-do-tempo/
- https://bastamp.com/pt-BR/insights/carimbo-de-tempo-blockchain
