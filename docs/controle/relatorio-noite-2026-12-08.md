# Relatório da noite — 08/12/2026

Branch `noite-2026-12-08`. **Nada de código foi para a `main`.**

## Resumo
Os itens 1, 2, 4 e 5 foram feitos. A Entrega 1 está **parcial**: a API do núcleo existe e passa em 68 testes; **não há tela**, e sem o cadastro de usuários ela não funciona de ponta a ponta fora dos testes. O Revisor **devolveu a Entrega 1** (seção "Revisão da Entrega 1"); os achados **não foram corrigidos**.

## Comece por aqui
| Achado | O que acontece | Recomendação do Maestro |
|---|---|---|
| R2 | O RH que se cadastra como pessoa grava o próprio salário. Contraria a revisão do ADR-002 | Conta de RH só grava salário se estiver ligada à própria pessoa; sem a ligação, não grava. Exige criar essa ligação no cadastro de usuários |
| R3 | O RH define como gestor alguém de outra empresa do grupo, fora do escopo dele, e essa pessoa vê equipe e salário | Restringir o gestor às empresas do escopo do RH. Antes, confirmar com a Aminadabe se há gestor que atende outra empresa |
| R1 | Com um segundo cliente, o RH de um entraria como colaborador no outro | Não afeta o piloto. Bloquear o segundo cliente até desenhar a troca do destino do código (R7) |

Se concordar, a próxima ordem ao DEV corrige R2, R3, R4 e R5 e volta ao Revisor.

| Item | Situação | Evidência |
|---|---|---|
| 1 ADR-002 v2 + checklist | Feito, com aprovação **provisória** (DEC-057) | `docs/controle/checklists/E-OT-003.md` |
| 2 OT-002 + Revisor + merge | Feito | Revisor LIBERADO (`aaaa260`), merge `0f2fe1e`; `docs/controle/qa/2026-12-08-OT-002-revisor.md` e `-revisor-testes.txt` |
| 3 Entrega 1 | **Parcial** (fatias 1 a 4 de 5) e **devolvida pelo Revisor** (`9f921d0`) | `599997d`, `42ed0b9`, `28ef600`, `e5cefd1`, `d600077`; `docs/controle/qa/2026-12-08-OT-004-testes.txt` |
| 4 Documentação na `main` | Feito | `a8d90aa` (DEC-036 a 056, PRDs, pareceres; fora de `docs/` só o `CLAUDE.md`) |
| 5 PDF de exemplo | Feito | `docs/produto/exemplos/exemplo-assinatura.pdf` e cópia em `C:\Users\Peniel\Documents\Lida_envio\` |

## Saída dos testes
| Etapa | Arquivos | Testes |
|---|---|---|
| OT-002 (DEV) | — | 32 passaram, 0 erro |
| Entrega 1, fatia 1 | 3 de 3 | 18 de 18 |
| Entrega 1, fatia 2 | 4 de 4 | 39 de 39 |
| Entrega 1, fatia 3 | 5 de 5 | 58 de 58 |
| Entrega 1, fatia 4 (suíte completa) | 6 de 6 | 68 de 68 |

`db:check` e typecheck OK (relato do DEV). `npm audit`: nenhuma crítica, **4 altas** em dependências do `prisma`. Tudo em cluster temporário (porta 5499); a 5434 e o seu `.pgdata` não foram abertos. O Maestro conferiu os arquivos de saída; não rodou a suíte. O Revisor rodou de novo: 68 de 68 e, com os testes dele, 70 passaram e 3 "falhas esperadas", que são os achados R3, R4 e R5.

## O que ficou travado ou não foi feito
- **Fatia 5 (web):** não feita.
- **Cadastro de usuários, papéis e escopo por API:** só por seed.
- Redefinição de senha, troca de e-mail ou destino do código (R7), zerar 2FA.
- Envio real de e-mail (não há fornecedor).
- Dados bancários e dependentes (falta o ADR de cifragem).
- Termo, aviso de privacidade e retenção (falta o jurídico).
- Transferência entre CNPJs (N5) e mudança com data futura.
- Sem teste automático: tempo igual no login, CORS, transação aninhada, varredura de segredos e as recusas de S4, A2, A5 e O1.
- Não testado em máquina limpa.
- **S5:** conferir objetos antigos no seu `.pgdata` antes de migrar o `lida_dev`.
- A cota semanal estava em 82% no início (volta em 10/12, meio-dia) e o computador ficou com cerca de 0,6 GB livres; uma espera minha foi encerrada por falta de memória.

## O que você precisa conferir antes do merge na main
1. **Risco de acesso (importante):** o RH que cadastrar o próprio e-mail como contato de um colaborador consegue entrar como essa pessoa. E, antes de existir um segundo cliente, é preciso desenhar a troca de destino do código (R7): hoje o primeiro RH que cadastrou um CPF continuaria recebendo o código dele.
2. **Confirmar a aprovação provisória** do ADR-002 rev. 1 (DEC-057) e a seção 11 dele. P15 (cifra do salário) é mecanismo provisório.
3. **Aprovar os checklists** `E-OT-002`, `E-OT-003` e `E-OT-004`.
4. **Confirmar o que entrou sem aprovação prévia:** S2 e S4 e o passo do administrador `db:donos-auth`.
5. **Escolhas do DEV** (`E-OT-004`): `comEscopo` no lugar do Proxy do CRM; renovação de sessão sem função no banco; bcrypt 12 sem medição de tempo; limites de tentativa.
6. **Regras que o PRD não definia** (`ots/OT-004.md`, Pendências), em especial: no dia do desligamento o colaborador ainda entra, e o REQ-NUC-006 diz "na data do desligamento".
7. **Decisões que continuam suas:** volta após 30 dias (P-R1), janela da marca (P-R4), histórico salarial ao gestor (P-R7), recibo do código (P-R9) e o selo do PDF.

## Revisão da Entrega 1
Revisor (Opus, trilha E), com `seguranca-lgpd` uma vez. Relatório: `docs/controle/qa/2026-12-08-OT-004-revisor.md`.

**Veredito: DEVOLVIDO AO DEV, sem bloqueio de segurança para o uso local com um tenant só.** Isolamento A × B, gestor fora da equipe e colaborador vendo outro estão corretos pela API e pela URL, com teste (novo: A × B pela API, em `apps/lida-api/test/revisor.test.ts`). Suíte: 70 passaram + 3 falhas esperadas (achados), só na 5499.

Achados que pedem você:
- **R1 (alta antes do 2º tenant):** o risco da identidade reaproveitada é pior do que o checklist diz: o RH de uma organização pode entrar como colaborador em **outra** organização. Não acontece com um tenant só.
- **R2 (média):** o RH que se cadastra como pessoa grava o próprio salário. A trava compara a conta do portal com a pessoa, e essa ligação hoje só existe por seed.
- **R3 (média, decidir):** o RH põe como gestor uma pessoa de outra empresa do grupo, fora do escopo dele, e essa pessoa passa a ver a equipe e o salário. Pode isso?
- R6 (média, defesa em profundidade): as funções do `lida_auth` abertas ao `lida_app` inteiro. R4, R5, R7, R8 (baixas): ver relatório.

Não faça o merge na `main` antes de decidir R2 e R3.
