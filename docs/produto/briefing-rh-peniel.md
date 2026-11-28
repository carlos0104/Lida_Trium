# Retorno do briefing com o RH da Peniel

Resumo do documento de 26/11/2026 (respondido pela gestora de RH). Cópia do projeto "Aplicação RH" em 28/11/2026.

## Fatos
| Tema | Fato |
|---|---|
| Tamanho | ~85 pessoas: 70 CLT + 15 PJ |
| Empresas | Grupo com 6 CNPJs, 3 com colaboradores; unidades fixas + obras em vários estados |
| Equipe de RH | Gestora + 1 assistente; gestores mandam demandas por e-mail/WhatsApp |
| Folha | Contabilidade no Domínio, comunicação pelo Onvio; eSocial pela contabilidade |
| Ponto | iPonto (sistema no computador + iPonto mobile) |
| Saúde ocupacional | Clínica com o Sistema ESO |
| Benefícios | Caju |
| Canal atual | Planilhas, WhatsApp corporativo, e-mail, papel impresso pelos gestores |

## As dores, na ordem do RH
1. **Ponto, faltas, assiduidade e pendências da folha em planilha.** Ajustes chegam perto do fechamento.
2. **Imprimir, enviar, coletar e cobrar assinaturas.** Holerite, cartão de ponto e aviso de férias passam pelo gestor; nem sempre voltam.
3. **Solicitações por WhatsApp e e-mail** (admissão, férias, rescisão, movimentações), mudando depois de iniciadas e fora do prazo.

Outras: erros nas prévias da contabilidade; candidato demora a mandar documentos; gestor quer contratação imediata ignorando ASO e integração obrigatória para a obra; vencimentos de exames, NRs, treinamentos e documentos em planilha; dúvidas mais comuns são financeiras (holerite, horas extras, faltas, descontos, crédito no Caju).

**Maior impacto, segundo o RH:** centralizar solicitações, prazos, aprovações e pendências. Mede-se por tempo administrativo, erros/retrabalho, prazos cumpridos e menos cobranças manuais.

**Pedidos novos:** medidas disciplinares (advertência e suspensão) com assinatura e histórico; entrega e substituição de EPI; afastamentos e retornos; histórico completo de movimentações; **celular primeiro e interface simples**.

## Consequências para o produto
- A tese "RH ligado à operação" se confirma (integração com RDO, liberação na obra só com ASO + integração).
- O centro do MVP são **fluxos de solicitação com prazos**, **assinatura/ciência** e **ponto e ocorrências**. IA apoia esses fluxos, não é a peça principal.
- Integração com a contabilidade é obrigatória.
- PJ existe no modelo de dados, separado de CLT. Multi-CNPJ e obra são do núcleo.
- Sequência de versões: ver `CLAUDE.md` §3 e `docs/produto/decisoes.md` (DEC-014).
