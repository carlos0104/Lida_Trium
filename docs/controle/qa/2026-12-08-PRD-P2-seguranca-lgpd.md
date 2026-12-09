# Parecer seguranca-lgpd — assinatura eletrônica (PRD Parte 2)

08/12/2026 · Parecer sobre documentos; não há código · Salvo pelo Maestro a partir do relatório do subagente `seguranca-lgpd`.

**Resultado: APROVADO COM RESSALVAS.** Lidos: DEC-035 a 047, REQ-DOC-001 a 010, REQ-PON-004/005, REQ-NUC-005 a 008 e ADR-002.

O desenho é coerente (PIN próprio, documento congelado com hash, auditoria imutável). O ponto fraco é a força de prova: o RH controla os dois caminhos que criam ou trocam o PIN. As correções abaixo são **propostas**, não regras.

## Bloqueiam a aprovação do PRD
- **A1 · RH consegue forjar assinatura** (REQ-DOC-010, DEC-039). O RH gera o código, ativa ou recupera a conta, cria o PIN, aceita o termo e assina; a trilha não distingue. Proposta: todo código do RH grava quem gerou, quando e como foi entregue, com recibo do titular; troca de PIN avisa o titular no aparelho dele e por e-mail; assinaturas feitas logo depois de troca por código do RH ficam marcadas no comprovante e no relatório; o relatório traz todo o ciclo do PIN (criação, trocas, recuperações, bloqueios, erros).
- **A2 · "Próprio ou de terceiro" não está definido** (DEC-040/042, REQ-DOC-007). Se for declaração do colaborador, não prova nada. Proposta: "próprio" é o aparelho registrado no primeiro acesso ou na recuperação (identificador aleatório no aparelho, hash no servidor); o resto é terceiro.
- **A3 · Bloqueio malicioso** (REQ-DOC-004, DEC-040). O CPF é conhecido; um colega erra o PIN e impede a assinatura antes do corte. Proposta: contar separados os erros de entrada por CPF+PIN e os de assinatura no aparelho próprio; erro de entrada trava só o aparelho de terceiro; bloqueio temporário e progressivo; avisar o titular; resposta igual para CPF inexistente, bloqueado ou desligado (R3).
- **A7 · QR Code e conferência.** Proposta: página pública responde só válido/inválido, data e hora e hash; sem nome, CPF, tipo ou conteúdo; código aleatório de 80 bits ou mais; limite por IP.
- **A8 · Foto do papel pelo gestor** (REQ-DOC-007 × REQ-DOC-008 CA3). A foto de um holerite mostra ao gestor o que ele não pode ver. Proposta: o gestor só envia e não reabre; o RH confere antes de marcar; captura dentro do app; tipo e tamanho validados, fora do webroot, link assinado.

## Bloqueiam a construção
- **A4 · PIN:** mínimo de 6 dígitos, sem sequência, repetição, data de nascimento ou trecho do CPF; argon2id com segredo próprio do servidor, em `sis_credenciais`; troca exige PIN atual ou código novo e derruba sessões; PIN fora de URL, log e erro.
- **A5 · Sessão em aparelho de terceiro:** sem refresh; 10 a 15 min no máximo e 3 min de inatividade; só pendências e o documento delas; sem baixar, `no-store`, sem cache no service worker; botão "não fui eu" no aviso posterior.
- **A6 · Integridade contra a própria plataforma:** hash do original e do PDF final; selo da plataforma no PDF final; eventos encadeados por hash com resumo diário fora do banco; exportação só pelo RH, com 2FA recente e auditoria.
- **A9 · ZIP de holerites:** limites de tamanho, quantidade e compressão; recusar `..`, ZIP cifrado ou aninhado; processar PDF isolado; conferência do RH obrigatória enquanto a separação (N9) não for provada.
- **A10 · Salário ao gestor × segunda trava:** revisar a política no banco com função de gestor do vínculo vigente, com teste; não tirar o salário da tabela restrita; visualização auditada (`auditStrict`).

## Antes de dado real
- **A11 · Atestado** (LGPD art. 11): política restritiva e cifragem (P15); gestor não reabre; não exigir CID; retenção; aviso de privacidade sobre cópias no WhatsApp ou galeria. Revisão própria antes de construir.
- **A12 · IP na trilha:** decidir P12 e R18 antes, porque a auditoria é imutável.

## Testes negativos exigidos (nenhum executado)
1. RH ou admin não lê o hash do PIN pela API nem pelo `lida_app`.
2. 6ª tentativa errada de CPF+PIN bloqueia, mesmo com o PIN certo; assinatura no aparelho próprio segue.
3. Resposta e tempo iguais para CPF inexistente, bloqueado e desligado.
4. Sessão de terceiro não abre holerite antigo, salário nem troca de PIN (404).
5. Depois de assinar em aparelho de terceiro: voltar, recarregar, offline ou cookie antigo dão 401; nada no cache.
6. Troca de PIN por código do RH gera evento com autor, aviso ao titular e marca na assinatura seguinte.
7. Conferência pública não revela nome nem CPF e resiste a enumeração.
8. Gestor não abre a foto anexada nem o PDF do holerite; não anexa fora da equipe.
9. ZIP com `../`, bomba, cifrado ou não PDF: lote recusado inteiro.
10. Gestor não lê no banco salário de fora da equipe.
11. Logs dos fluxos de PIN sem CPF, PIN ou código.
12. UPDATE, DELETE e TRUNCATE na trilha de assinatura falham.

## Decisões do fundador (com a recomendação do parecer)
1. Manter código do RH para recuperar o PIN? **Sim**, com A1 e recibo do titular.
2. O PIN substitui o código no login do aparelho próprio? **Não:** PIN só para assinar e para aparelho de terceiro.
3. Selo da plataforma e hash encadeado (A6)? **Sim**, antes de dado real.

## Decisões do jurídico
4. PIN + aparelho é meio aceito pelas partes (MP 2.200-2, art. 10, § 2º)? O termo deve dizer que o PIN é pessoal e intransferível e o que vale em aparelho de terceiro.
5. Valor da assinatura em papel por foto e do cartão de ponto eletrônico.
6. IP completo ou reduzido e retenção da trilha (P12, P13).
