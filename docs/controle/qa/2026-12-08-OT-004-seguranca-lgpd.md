# Parecer da seguranca-lgpd — OT-004 (Entrega 1, fatias 1 a 4)

> **Extraído sem alteração** de `docs/controle/qa/2026-12-08-OT-004-revisor.md`, por pedido do Carlos em 14/12/2026 (os resumos foram aceitos como parecer). **Não é uma nova revisão.** As linhas abaixo são as que o Revisor marcou como **(Seg)**; o texto completo e o contexto estão no relatório de origem.

## Como o Revisor registrou a chamada

- `seguranca-lgpd`: chamado uma vez, escopo fechado, só leitura (funções `SECURITY DEFINER`, trava do salário, login, LGPD). Os achados dele estão abaixo, marcados **(Seg)**.

## Achados e pontos marcados (Seg)

| # | Sev. | Achado | Onde | O que pede |
|---|---|---|---|---|
| R1 | **Alta antes do 2º tenant** (Seg) | O risco registrado está subdescrito. Caminho: o RH da org. A cadastra um CPF com o próprio e-mail; a org. B cadastra a mesma pessoa e `sis_vincular_acesso` reaproveita a identidade (destino continua o de A); A desliga o vínculo; no `/codigo/entrar` o laço cai na filiação de B e **o RH de A entra como colaborador em B** (salário e, depois, documentos). É tomada de conta entre tenants. Com um tenant (piloto) não ocorre. | `migration.sql` login `:156-171`; `auth-rotas.ts:163-171` | Reescrever o risco no checklist com este caminho; bloquear o 2º tenant até o desenho do R7 (confirmação no destino, troca pelo titular) |
| R2 | **Média** (Seg; confirmado por leitura, sem teste) | "RH nunca grava no próprio vínculo" (ADR-002 rev. 1 §3) só compara `rh_pessoas.usuario_id` com o usuário do portal. Como a conta do portal não é ligada à pessoa (só por seed), o RH que **cadastra a si mesmo** por `POST /pessoas` ganha uma identidade nova de CPF; `a.pessoaId` fica nulo e a trava do banco compara outro usuário. Resultado: o RH grava o próprio salário. | `20261208000003_salarios/migration.sql:39-46`; `pessoas.ts:128,310` | Dev: amarrar a regra a algo que o RH não contorne (ex.: CPF da pessoa = CPF da conta do portal, ou ligar a conta à pessoa antes de liberar gravação). Desenho com Arquiteto/DBA |
| R6 | Média, defesa em profundidade (Seg) | As 8 funções do `lida_auth` têm `EXECUTE` para o `lida_app` inteiro. Qualquer falha de código no app poderia chamar `sis_usuario_por_email` (hash de senha de qualquer tenant) ou `sis_fila_pegar` (destino e código cifrado de todos os tenants, e o app tem a chave). No fluxo normal não vaza. | `20261208000002_login/migration.sql:212-221` | Arquiteto: na ida para o servidor, a fila em processo/papel separado |
| R8 | Baixa (Seg) | `login_falhou` só faz a consulta extra e a auditoria quando a conta existe: diferença pequena de tempo. `CPF_JA_CADASTRADO` (409) revela que o CPF existe na organização (já registrado como dúvida 4). `sis_usuarios.nome` global fica com o nome do primeiro tenant. | `auth-rotas.ts:30-38`; `pessoas.ts:127` | Registrar; teste de tempo do ADR (10) continua sem cobertura |
