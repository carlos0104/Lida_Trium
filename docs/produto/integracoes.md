# Mapa de integrações (piloto Peniel)

Cópia do projeto "Aplicação RH" em 28/11/2026. **F** = fato · **H** = hipótese. Nenhuma API de terceiro está confirmada.

| Sistema | Papel na Peniel | Fatos | Hipóteses e pendências | Caminho na v1 |
|---|---|---|---|---|
| **iPonto** | Ponto: sistema no computador da gestora + iPonto mobile | (F) A Portaria 671/2021 obriga REP-C, REP-A e REP-P a gerar o **AFD**; o programa de tratamento gera o **AEJ** | (H) Sem documentação pública de API. Confirmar: API? Exporta AFD/AEJ? Espelho em PDF? | **Importar AFD/AEJ e espelho** por competência → colaborador confere e dá ciência → gestor lança ocorrências antes do corte. Sem registro próprio |
| **Domínio** (Thomson Reuters) | Folha e eSocial na contabilidade | (F) Confirmado pela gestora | (H) Costuma aceitar importação por arquivo (leiaute TXT). **Confirmar o leiaute** | **Pacote do mês** no leiaute que a contabilidade aceitar; enquanto isso, planilha padronizada |
| **Onvio** | Comunicação e documentos com a contabilidade | (F) Existe "Onvio API" e portal de desenvolvedores da Thomson Reuters; existe o app "Onvio Portal do Empregado" | (H) Acesso à API é do escritório contábil. Reunião pendente | v1: **Central do contador** + importação de holerites em PDF. API Onvio na v1.1, se a contabilidade aceitar |
| **Sistema ESO** | Software da clínica (ASO) | (F) Software de SST integrado ao eSocial | (H) Sem API pública encontrada | v1.1: upload do ASO em PDF com leitura por IA; RH confirma |
| **Caju** | Benefícios | (F) Também tem software de RH (concorrente parcial) | (H) Sem API pública encontrada | v2: importar relatório de créditos |
| **RDO / Diário de Obras** | Produto Trium | (F) Mesmo ecossistema | — | v2: aptidão por obra |
| **EPI** | Módulo da plataforma | — | Anexar desenho do TriumEPI (Q-009) | v1.1 |

## Princípio técnico (vira ADR)
Toda integração externa fica atrás de um **conector** com contrato interno estável (`FontePonto`, `FontePagamentos`, `FonteSaudeOcupacional`). A v1 nasce com conectores de **arquivo** (AFD/AEJ, PDF, planilha); a troca por API acontece sem mexer no app nem nas regras.

## Conversas pendentes (a Aminadabe conduz)
1. Contabilidade: leiaute do Domínio, API Onvio, Portal do Empregado, prazos de corte.
2. Fornecedor do iPonto: API ou exportações (AFD, AEJ, espelho PDF, CSV).
3. Clínica (Sistema ESO): como entrega o ASO e se existe exportação.
