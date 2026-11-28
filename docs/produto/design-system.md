# Design System da Lida (v0.4)

Cópia do projeto "Aplicação RH" em 28/11/2026. Decisões DEC-021 e DEC-022.

**Origem:** CRM Trium, repositório Deciban-Tech/trium, `apps/web/src/styles/design/` (campo.css = base; equilibrio.css = camada "Equilíbrio"; tria.css = símbolo Trium), HEAD e16236f. Por cima, a **camada Sóbria** (`sobrio.css`) da Lida.

**Regra:** mesma stack do CRM (React 19, Vite, Tailwind v4, Radix, lucide) e mesmos tokens e classes. A paleta não muda. Ajustes entram como camada por cima, sem editar os arquivos-base. Nenhuma regra de negócio muda por causa do visual.

## Camada Sóbria
| Item | CRM hoje | Sóbria |
|---|---|---|
| Raios | botão 11, cartão 18, gaveta/modal 22 | botão 9, cartão 12, gaveta/modal 16 |
| Sombras | azuladas, brilho no botão principal | neutras e curtas, botão chapado |
| Efeitos | reflexo, luzes, brilhos | removidos |
| Situações | pílula redonda | etiqueta reta (raio 6), mesmas cores |
| Avatares e ícones | degradê | cor chapada |
| IA | degradê ciano→azul | tinta azul-clara (`--ia-tint` / `--ia-ink`) + ícone próprio (balão com L) |
| Indicadores | 4 cartões com ícone | faixa única, número dentro da frase |
| Sobretítulo caixa alta | em toda página | só onde ajuda a se localizar |
| Fonte de destaque | — | Newsreader itálico só em saudação, login e telas vazias (provisória) |

## Fonte
Interface **Plus Jakarta Sans** (corpo 13,5 px / 500, `ss01` e `cv11`). Números e códigos **Geist Mono**. `.h-page` 26/650 · `.h-sec` 15/650 · `.eyebrow` 10,5/650 (uso restrito) · indicador 26–30/750 tabular.

## Cores (tema claro)
| Papel | Token | Hex |
|---|---|---|
| Moldura (menu) | `--frame` / `-2` / `-3` | #0A1426 / #132238 / #1A2C47 |
| Texto na moldura | `--frame-fg` / `-2` / `-3` | #F3F7FF / #C6D2EA / #93A5C8 |
| Folha | `--panel` | #F2F5FA |
| Cartão | `--card` | #FFFFFF |
| Afundado / hover | `--sunken` / `--hover` | #EAEFF7 / #EEF3FC |
| Linhas | `--line` / `-2` / `-3` | #E1E7F0 / #CFD8E6 / #B9C5D8 |
| Texto | `--fg` / `-2` / `-3` / `-4` | #0A1222 / #37435A / #5A667F / #8792A8 |
| Marca | `--brand` / `-solid` / `-ink` / `-tint` | #2F6BFF / #1D4FE0 / #1A4BD6 / #E8EFFF |
| IA | `--ia-tint` / `--ia-ink` / `--ia-line` | #E3F4FC / #0369A1 / #9BD5F2 |
| Situações ok / warn / danger (texto, ponto, tinta) | — | #0F7A55·#12B76A·#E2F6EC / #8F5200·#F5A524·#FFF3DA / #B42323·#EF4444·#FDE8E8 |
| Gelo | `--ice` | #8EC5FF |
| Item ativo do menu | barra interna 3 px | #38BDF8 |

Tema escuro: herdado do CRM (`data-tema="escuro"`).

## Casca
- Menu lateral escuro 248 px (`.ci-side`), recolhe para trilho de 76 px: marca + sino + recolher → seletor de empresa → busca Ctrl K → grupos (`.sd-g`) → itens 38 px com contador → configurações e perfil.
- Folha clara (`.ci-sheet`) com topo de 62 px: trilha à esquerda, seletores à direita.
- Celular: faixa azul-marinho no topo, folha clara com cantos de 16 px, barra inferior (Início, Pendências, Lida IA, Perfil).

## Componentes
`.btn` (btn-p, btn-s, btn-g, btn-ia, btn-perigo; sm 31 / padrão 38 / lg 48), `.ibtn`, `.pill`, `.av`, `.card`, `.kstrip`, `.inp` / `.inp-ic` / `.field`, `.sw`, `.ck`, `.seg`, `.fpills`, `.tbl`, `.pop`, `.drawer` + `.scrim`, `.alert`, `.empty`, `.skel`, aviso escuro (sonner).

## Situações das solicitações
Em análise / Alterada após aprovação → `warn` · Aguardando ASO → `brand` · Aprovada → `ok` · Devolvida pela contabilidade / Atrasada → `danger` · Enviada → neutra.

## Menus por papel (protótipo v3)
- **RH:** Operacional (Início, Solicitações, Documentos, Ponto e ocorrências, Admissões, Treinamentos) · Gestão (Pessoas, Central do contador, Indicadores) · Conformidade (NR-01 psicossocial, Ouvidoria) · Configurações (Empresas e obras, Regras de prazo, Integrações, Usuários e papéis, Auditoria).
- **Gestor:** Minha equipe (Início, Nova solicitação, Minhas solicitações, Ponto da equipe, Equipe).
- **Jurídico:** Ouvidoria (triagem). **Contador:** Pacotes do mês.
- **Colaborador (app):** Início, Pendências, Lida IA, Perfil; telas de holerites, cartão de ponto, férias, documentos, envio de documento, comunicados, treinamentos, pesquisa sobre o trabalho, ouvidoria, alterar meus dados, notificações.

## Pendências
Avaliação da camada Sóbria (Carlos, Rafael, Anderson) · confirmar se a Lida entra como módulo do app web do CRM ou app separado com o mesmo pacote de estilos · manual oficial da marca Trium · fotos reais da Peniel.
