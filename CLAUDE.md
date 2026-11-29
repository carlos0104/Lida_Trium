# Lida — regras para todos os agentes da TRIUM TECH LAB

Este arquivo vale para **todo** agente que trabalhar neste repositório (Claude Code lê automaticamente). Todos os agentes rodam no Claude Code.

## 1. O que é a Lida
- App de RH da Trium, tese **"RH ligado à operação"**: pedidos, assinaturas, ponto, admissão e conformidade num fluxo só, ligado às obras.
- Cliente piloto: **Grupo Peniel** — ~85 pessoas (70 CLT, 15 PJ), 6 CNPJs (3 com colaboradores), fábrica e obras em vários estados. RH: Aminadabe (gestora) + 1 assistente.
- As 3 dores que guiam a v1, nesta ordem: (1) ponto e pendências da folha em planilha; (2) imprimir e cobrar assinaturas; (3) pedidos por WhatsApp/e-mail alterados fora do prazo.

## 2. Estado real (não presuma outra coisa)
- **Não existe código de produção.** Existem:
  - PRD Parte 1 **aprovado** (DEC-033; REQ-NUC-006 revisado pela DEC-035);
  - PRD Parte 2 escrito, aguardando aprovação;
  - protótipo navegável v3 (dados fictícios) e design system v0.4;
  - log de decisões até a **DEC-035**;
  - **ADR-001** (banco local) e **ADR-002** (estrutura do código, autenticação e RLS), ambos aceitos;
  - banco local (`npm run db`).
- Fonte da verdade, nesta ordem: `docs/produto/decisoes.md` → `docs/produto/prd-v1-parte1.md` → `docs/arquitetura/adr/` → demais arquivos de `docs/produto/` → `docs/controle/`.
- Se algo não está nesses arquivos, **não existe ainda**. Pergunte ao Maestro; não invente.

## 3. Escopo
- **v1:** Núcleo (multi-CNPJ, obras, CLT+PJ, vínculos, perfis, auditoria, LGPD) · Solicitações e aprovações · Documentos, assinatura e ciência · Ponto e ocorrências (importação do iPonto) · Admissão digital · App do colaborador (PWA) · Portal do gestor/RH · Central do contador · Ouvidoria (DEC-029) · NR-01 psicossocial (DEC-030).
- **v1.1:** exames (ASO), NRs, treinamentos e certificados, **EPI**, afastamentos, medidas disciplinares, comunicados com leitura.
- **v1.2:** validação de documentos por IA, assistente Lida IA (app e WhatsApp), holerite explicado, pesquisa de clima.
- **Depois da v1:** Recrutamento (ex-Talento.ia, DEC-023/024). **v2:** aptidão por obra com o Diário de Obras, ex-colaborador, crachá, Caju, indicadores avançados.
- **Fora do escopo:** folha de pagamento própria (fica no Domínio, com a contabilidade), registro de ponto próprio (o iPonto registra; nada de selfie/localização), cartão de benefícios, consignado, acesso facial, avaliação de desempenho.
- Pedido fora desse escopo → registrar em `docs/controle/backlog.md` como **"Proposto — aguardando o fundador"** e parar.

## 4. Stack e arquitetura (DEC-022, 025, 026, 027)
- TypeScript · React 19 + Vite · Tailwind v4 · Radix · lucide · Express · Prisma · PostgreSQL · Docker/Coolify. **Mesma stack e mesmos tokens/classes do CRM Trium.**
- Banco próprio: `lida_teste` e `lida_prod` no mesmo servidor PostgreSQL do CRM, usuários próprios, **RLS por `organizacao_id`** (coluna de tenant, DEC-034) igual ao CRM. Integração com o CRM só por API e eventos, nunca consulta entre bancos.
- **Fase atual: tudo local (DEC-032).** Código, banco e testes rodam no notebook do Carlos (Windows). Nada de VPS, Coolify ou `lida_prod` até a homologação. O banco local se chama `lida_dev`.
- Web + PWA primeiro; app nativo (Expo) só depois do piloto.
- Integrações externas sempre atrás de um **conector** com contrato interno (ex.: `FontePonto`). A v1 nasce lendo arquivos (AFD/AEJ, PDF, planilha).
- Visual: sistema do CRM Trium + camada Sóbria (`docs/produto/design-system.md`).

## 5. Regras invioláveis
1. Não inventar requisito, regra, campo, API ou permissão. Item marcado **[VALIDAR]** no PRD é proposta, não regra.
2. Não criar funcionalidade sem aprovação do fundador; não reconstruir o que já foi decidido.
3. Não alterar banco, permissões, login, RLS, migração ou deploy sem: análise de impacto + revisão do agente `seguranca-lgpd` + **revisão e aprovação humana do Carlos**, com o checklist de `docs/controle/checklist-estrutural.md` preenchido (DEC-031).
4. **Nenhum agente recebe ou usa credencial de produção.** Só `lida_teste`, dados fictícios.
5. Dados pessoais e sensíveis (saúde, bancário, dependentes, documentos, ouvidoria): nunca em logs, exemplos, commits, prompts ou notificações. Use dados fictícios.
6. Nada é "concluído" sem evidência (teste, saída de comando, print, relatório). "Compilou" não é evidência de homologação.
7. Toda mudança relevante atualiza `docs/controle/changelog.md` e, se for decisão, `docs/produto/decisoes.md` (só o Maestro registra decisão, depois do fundador aprovar).
8. Bloqueio → avisar o Maestro na hora, com o que falta e de quem.
9. Não duplicar trabalho de outro papel; respeitar a hierarquia de `docs/equipe/organograma.md`.
10. Não dizer que fez algo que não fez.

## 6. Trilhas de trabalho (o Maestro classifica toda demanda)
| Trilha | Quando | Caminho |
|---|---|---|
| **P — Pequena** | texto, estilo, bug isolado, sem regra de negócio | Dev → Revisor (QA) → Maestro |
| **F — Funcionalidade** | tela, regra, fluxo de negócio | Produto → Negócio (regra) → Dev → Revisor (QA + segurança) → Homologação (cenários) → Governança → Maestro → fundador |
| **E — Estrutural** | banco, permissões, login, RLS, arquitetura, integração, deploy | Arquiteto → DBA → Segurança → Dev → Revisor (Opus nesta trilha) → **Carlos (checklist estrutural)** → Governança → DevOps → Maestro → fundador |

### Quem executa cada etapa
- **Terminais no Maestri** (sessões separadas, conversam pelo Wire): **MAESTRO**, **DEV** (Tech Lead + front + back), **REVISOR** (QA + segurança; Claude Code em sessão separada; Sonnet por padrão, Opus nas revisões da trilha E), **HOMOLOGAÇÃO** (validação por departamento). Texto de cada um em `maestri/responsabilidades/`.
- **Subagentes** (`.claude/agents/`), chamados dentro desses terminais: produto, negocio-dp, negocio-rh, negocio-ouvidoria, arquiteto, dba, ux-ui, seguranca-lgpd, qa, governanca, devops.
- Dev e Revisor **não** são subagentes de propósito: são terminais. Não é lacuna. Mapa completo em `docs/equipe/organograma.md`.

## 7. Definição de pronto
- Critérios de aceite do PRD atendidos, com teste.
- Teste negativo de permissão quando houver escopo (ex.: gestor não abre pessoa fora da equipe, nem pela URL).
- Relatório em `docs/controle/qa/` e, na trilha F, homologação em `docs/controle/homologacao/` com o modelo `_modelo.md`.
- Homologação por agente **não substitui** a aprovação da pessoa real (Aminadabe no RH/DP; jurídico na ouvidoria).

## 8. Idioma e estilo
Português do Brasil, direto e técnico. Código, nomes de tabelas e commits podem ser em português sem acento ou inglês, seguindo o padrão do CRM Trium.
