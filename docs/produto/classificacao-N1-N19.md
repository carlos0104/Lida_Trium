# Classificação dos pedidos N1 a N19 — para aprovação do fundador

08/12/2026 · Status: **Aprovada pelo fundador em 08/12/2026 (DEC-048)**, com o complemento do N11 (registra a escolha do colaborador para a HE 50%). A divisão da E3 está na DEC-054. Feita pelo Maestro a partir da seção 4 do roteiro (sem subagente `produto`). Entregas conforme DEC-028; prioridade conforme a convenção do PRD.

| ID | Pedido | Versão · Entrega | Prior. | Recomendação | Condição ou atenção |
|---|---|---|---|---|---|
| N1 | Solicitação de vaga pelo gestor | v1 · E2 | P1 | Aprovar | Dentro do tipo "Admissão"; acrescenta quantidade e empresa. Funil de recrutamento fica fora |
| N2 | Pagamento excepcional | v1 · E2 | P1 | Aprovar | Novo tipo. A Lida só registra e envia; não paga nem calcula |
| N3 | Função/salário com avaliação anexada | v1 · E2 | P1 | Aprovar | O anexo é dado sensível. Não é módulo de avaliação de desempenho (PROP-01 segue à parte) |
| N4 | Atestados: recebidos, pendentes, processados | v1 · E4 | P1 | Aprovar com condição | Dado de saúde: depende da cifragem (ADR-002 P15) e de revisão de segurança (parecer A11) |
| N5 | Transferência entre CNPJs | v1 · E2 | P2 | Aprovar | Rara. Gera novo vínculo; tratamento trabalhista [VALIDAR contabilidade] |
| N6 | Opção de adiantamento irrevogável | v1 · E1 (campo do vínculo) | P1 | Aprovar com condição | Definir como corrigir erro de digitação (Q-047) |
| N7 | Comprovante por tipo de alteração cadastral | v1 · E2 | P1 | Aprovar | Conta e dependentes são sensíveis |
| N8 | Pacote de comprovantes para clientes | v1 · E3 | P1 | Aprovar com condição | Leva salário a terceiro: base legal pelo jurídico antes (Q-052). Exportação manual pelo RH, auditada |
| N9 | Separar o PDF único de holerites | v1 · E3 | P1 | Aprovar com condição | Depende de amostra. Se o PDF for imagem, não separa na v1 (leitura por IA é v1.2) |
| N10 | Assinatura pelo encarregado | Fora | — | Já decidido (DEC-036) | Nada a aprovar |
| N11 | Banco de horas: separar 50% e 100% | v1 · E4 | P2 | Aprovar só como registro | A Lida não calcula horas (DEC-012/017). Depende de o iPonto exportar por percentual (Q-048, Q-049) |
| N12 | Folga concedida pela empresa | v1 · E4 | P1 | Aprovar | Só um tipo de ocorrência a mais |
| N13 | Integração Peniel e integração da obra | v1 · E5 | P1 | Aprovar só como registro | Data, responsável e comprovante. Gestão de treinamentos continua v1.1 |
| N14 | Signatário do contrato por CNPJ | v1 · E1 (configuração), usado na E5 | P2 | Aprovar | — |
| N15 | Comprovante de endereço a cada 3 meses | v1 · E3 | P2 | Aprovar | É função nova: pedir documento **ao** colaborador, que o PRD Parte 2 ainda não tem |
| N16 | Integração em vídeo com prova | v1.1 | P2 | Aprovar para a v1.1 | O vídeo é conteúdo, produzido à parte; não substitui a prática |
| N17 | Gestores publicam comunicados | v1.1 | P2 | Aprovar para a v1.1 | Entra com o módulo de comunicados |
| N18 | Resumo diário por e-mail às 8h | v1 · a partir da E2 | P2 | Aprovar | E-mail sem dado sensível; só contagem e link |
| N19 | Avisos pelo WhatsApp corporativo | Depois da v1 | P3 | Adiar | **Conflita com o PRD aprovado:** o REQ-SOL-007 já cita WhatsApp para avisos e links na v1. Adiar exige revisar esse item |

## Efeito no prazo
A E2 ganha cinco itens (N1, N2, N3, N5, N7) e a E3 ganha três (N8, N9, N15), além do PIN, do primeiro acesso e do comprovante. A estimativa de 3 a 4 semanas por entrega (DEC-028) fica em risco na E3. Não há estimativa de esforço feita.

## Como responder
"Aprovo como recomendado", ou a lista das exceções (ex.: "aprovo, menos N15; N19 mantém na v1").
