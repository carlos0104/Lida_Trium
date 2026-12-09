# Parecer seguranca-lgpd — OT-003 (ADR-002 rev. 1, primeira versão)

08/12/2026 · Salvo pelo Maestro a partir do relatório do subagente · Só leitura; nenhum teste executado (não há código).

**Veredito: APROVADO COM RESSALVAS.** O desenho é bom, mas o RH ainda pode forjar assinatura sem marca e há falha na trava do salário.

**Parecer anterior:** A1 coberta em parte (S1 a S3) · A2 coberta com lacunas (S4) · A3, A4, A5 cobertas · A6 não coberta aqui (hash encadeado sem decisão; exportação do relatório em S9) · A10 coberta com a falha do S5.

## Bloqueiam a aprovação
- **S1** Só a troca de PIN é marcada: quem entra pela 1ª vez com código do RH fica sem marca. Marcar todo PIN nascido de código do RH.
- **S2** O próprio RH pode confirmar o recibo, e o aviso vai ao aparelho novo. Avisar o aparelho antigo; recibo em papel assinado ou entrega por segunda pessoa do RH; registrar o risco aceito para quem não tem e-mail.
- **S3** Falta definir login CPF + código em aparelho sem registro: deve valer como recuperação (registro, PIN novo, marca, aviso), nunca sessão comum.
- **S5** `lida_app` altera `rh_vinculos.gestor` e `rh_pessoas.usuario_id`: o gestor poderia ver salário, bancários e dependentes de qualquer pessoa. Gatilho como o de `sis_membros`, com teste.

## Bloqueiam a construção
- **S4** Função de conferência do cookie antes da sessão; o hash tem de ser do mesmo usuário; testar PWA no iOS (cookies separados do Safari) e Android; definir validade, `Secure`, `SameSite`; não confiar no identificador do terceiro.
- **S6** Tempo igual para CPF inexistente (argon2 fictício); limite antes do argon2.
- **S7** Meios de entrega do código em lista fechada (R11); recusar aparelho próprio em navegador com sessão de RH, gestor ou admin, com alerta no relatório.
- **S8** Terceiro pede o PIN de novo para assinar; nunca registra aparelho nem abre recuperação.

## Antes de dado real
- **S9** Relatório (DEC-045) só pelo RH, com 2FA recente e auditoria; decidir o hash encadeado.
- **S10** `rh_salarios` nasce cifrada (P15).

## Decisões do fundador
- **P-R1:** recomenda renovar a sessão **só no aparelho próprio com PIN** (muda a DEC-052 e revê a recomendação anterior). Mantida a DEC-052, código a cada 30 dias com S3 obrigatório.
- **P-R4:** marca até o titular entrar por canal próprio, **sem teto de dias**.
- **P-R7:** gestor vê só o salário vigente (validar com a Aminadabe).
- **P-R2, 3, 5, 6, 8:** concorda com o arquiteto.
