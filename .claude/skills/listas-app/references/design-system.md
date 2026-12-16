# Design system

Visual aprovado pelo dono no protótipo, depois de três versões rejeitadas: verde, cores neon e quase monocromático. O equilíbrio é fundo claro e neutro, com a cor da lista forte no topo, no ícone e nos botões.

## Cores

| Token | Valor | Uso |
|---|---|---|
| `background` | `#F4F5F7` | fundo das telas |
| `surface` | `#FFFFFF` | cartões, menu, campos |
| `text` | `#1E2633` | texto principal |
| `textMuted` | `#586173` | texto secundário |
| `brand` | `#2C4770` | aba ativa, botões fora de uma lista |
| `border` | `#DDE1E8` | divisórias decorativas |
| `inputBorder` | `#8A94A6` | contorno de campos |
| `priceNeutral` | `#F2F3F6` | preço comum |
| `priceBest` | `#FFE49A` | menor preço do item |
| `totalBest` | `#FFD873` | mercado que compensa |

O amarelo de preço é reservado para "mais barato". Usá-lo em outra coisa tira o significado.

| Lista | `solid` | `onSolid` | `tint` | `dark` |
|---|---|---|---|---|
| Mercado | `#C2472D` | `#FFFFFF` | `#FBE3DB` | `#A33820` |
| Farmácia | `#1D6E96` | `#FFFFFF` | `#DAEDF6` | |
| Tarefas | `#6C4BA3` | `#FFFFFF` | `#EBE3F8` | |
| Casa | `#F0B429` | `#1E2633` | `#FDEDC8` | |
| Viagem | `#2C5FC4` | `#FFFFFF` | `#DFE8FB` | |
| Outra | `#56617A` | `#FFFFFF` | `#E6E9F0` | |

- `solid`: topo da lista, bloco do ícone, botão principal. `tint`: cartão no início e em Nova lista. `dark`: quadros de total sobre o topo e títulos de corredor.
- Os pares de texto e fundo acima passam de 4,5:1. Texto branco sobre Casa não passa; use `onSolid`.
- Cor nova precisa do mesmo teste de contraste.
- **Tema escuro ainda não foi desenhado.** Proponha e peça aprovação antes de criar; até lá, use só o claro e não ofereça a opção em Perfil.

## Tipografia

Figtree, pesos 500, 600 e 700, embutida no app para funcionar offline.

| Estilo | Tamanho/linha | Peso |
|---|---|---|
| Título de aba | 34/42 | 700 |
| Título de lista | 26/34 | 700 |
| Título de cartão | 20/27 | 700 |
| Item | 18/24 | 600 |
| Corpo | 16/23 | 500 |
| Apoio | 15/20 | 500 |
| Aba do menu, mercado na linha | 12/16 | 500 |

Valores em reais usam `R$ 1.234,50`.

## Forma

- Espaços: 4, 8, 12, 16, 20, 24. Margem lateral de 16 no celular.
- Cantos: 10 (preço), 12 (ícone, campo), 14 (botão), 16 (cartão), 20 (destaque), 24 (topo e formulário).
- Sem sombra nem degradê; a separação vem do fundo.
- Ícones de linha, 24 px, traço 2. Sem emoji.
- Animação curta (até 350 ms) ao marcar, na barra de progresso e ao trocar de aba (`shift`: desliza um pouco e aparece), desligada com redução de movimento.

## Componentes

- **Destaque do início:** cartão `solid` com nome, o que falta, progresso e faixa amarela com o mercado que compensa. Com letra acima de 1,2, o valor da faixa desce para baixo da frase.
- **Cartão de lista:** fundo `tint`, ícone em bloco `solid`, nome e resumo ("Faltam 2 de 4").
- **Opções da lista:** o mesmo painel (`ListMenu`) abre pelos 3 pontinhos, dentro da lista, e ao segurar o cartão no Início, com vibração leve. Mantenha os dois: segurar é um gesto escondido.
- **Colar vários itens:** nas opções da lista e na lista vazia. Um item por linha (`parsePastedItems`), com prévia antes de adicionar, que rola separada do texto para comparar, e "Desfazer" depois, que retira os itens e reabre o painel com o texto colado.
- **Finalizadas:** botão de texto "Mostrar finalizadas (3)" no fim do Início, recolhido ao abrir; mostra os mesmos cartões de lista.
- **Mudar a ordem** (`ReorderTasks`): só em Tarefas, nas opções da lista, quando há duas ou mais para o mesmo dia ou sem data. Arrasta pela alça, rola sozinho perto da borda e grava ao soltar; "Pronto" só fecha. O leitor de tela move pelas ações da alça.
- **Topo da lista:** `solid`, cantos inferiores de 24. Voltar, nome, "3 de 9", mais opções, barra de progresso. No Mercado, também os 3 totais e a conclusão. Com letra acima de 1,2 (`LARGE_TEXT`), os totais rolam com a lista e ficam um por linha, com o nome à esquerda e o valor à direita.
- **Botões "Faltam" e "No carrinho"** (`ItemTabs`): fixos abaixo do cabeçalho, só com algo marcado; fora do Mercado o segundo é "Concluídos". Substituem o "3 de 9". Marcados vão do mais recente para o mais antigo, e trocar de botão mantém a rolagem de "Faltam".
- **Linha do item no Mercado:** marcador redondo, nome, quantidade e 3 preços. Nome longo de supermercado é cortado com reticências. Com letra acima de 1,2 (`LARGE_TEXT`), os preços ficam um por linha, como os totais, e o nome pode ocupar duas linhas.
- **Tabela da aba Preços** (`PriceTable`): colunas por mercado. Com letra acima de 1,2, cada item e o total viram um bloco com um mercado por linha, sem o cabeçalho de colunas, e o mais barato continua destacado.
- **Campo de adicionar:** fixo acima do menu, com botão `solid`. A partir de 2 letras, mostra em cima uma linha rolável de sugestões em `tint`.
- **Painel (`Sheet`, do formulário e das opções):** sobe de baixo em 280 ms enquanto o fundo escurece no lugar; ao fechar, tudo some suavemente. O fundo escuro nunca desliza junto.
- **Entrar** (`screens/login`): uma tela com três passos (e-mail, código e conta pronta), com as ilustrações do protótipo da entrada. Abre pelas boas-vindas, pelo fim do tutorial ou pelo Perfil. O código é um campo só sobre seis quadros, para colar e o preenchimento automático funcionarem, e é conferido ao completar.
- **Boas-vindas** (`screens/welcome`): ilustração no topo, "Ver como funciona", "Entrar ou criar conta" e "Usar sem conta". Sem servidor configurado, some o botão da conta e o último vira "Começar a usar".
- **Tutorial** (`screens/tutorial`): 4 passos que deslizam, com exemplos que respondem ao toque. Os exemplos usam as regras e os componentes reais do app e não mexem nas listas.
- **Como usar** (`screens/help`): assuntos que abrem o passo a passo. Cita botões pelo nome; ao mudar um botão, mude o texto.
- Em tela larga, o conteúdo da entrada, do login e da ajuda fica centralizado (`CONTENT_WIDTH`).
- **Conta no Perfil** (`AccountCard`): e-mail, situação com ícone e texto, "Sair" e "Excluir conta". Sair e excluir são as exceções à regra de não pedir confirmação, porque não têm "Desfazer".
- **Menu inferior:** 5 abas com ícone e nome, ativa em `brand`.
- **Notas fiscais** (fase 6, etapa D; protótipo aprovado em 16/12/2026: https://claude.ai/artifact/2VkePVBdMiRAQSG6Eyz4qy). Tudo só com login. Botão "Escanear nota fiscal" abaixo do topo da lista de Mercado, em `surface` com contorno `solid` e ícone em bloco `tint`. Câmera em fundo `text`, com "Digitar a chave de acesso" (campo só com números, teclado numérico, até 44). "Nota lida": cartão da loja (marca "Loja nova" em `tint`), três quadros (produtos, descontos, você pagou), produtos e "Salvar" (`solid`) e "Não salvar" (texto); voltar também descarta. "Loja nova": campo do nome, com a razão social embaixo, e escolha da coluna em botões de opção. "É o mesmo produto?": um cartão por item, com "Sim" (`solid`) e "Não" (contorno) e, depois, "Mudar". Preço da nota na linha do item: "pago em 25/11" em 12/16 abaixo do valor. Nome do mercado no topo vira botão ("Covabra ▾") que abre a escolha da loja no painel (`Sheet`). "Minhas lojas" no Perfil, em `brand`. No formulário do item, preço da nota como sugestão (placeholder) com "pago em 02/11 · NOME NA NOTA · Trocar", e "Vincular a um produto da nota" em `tint`.

## Textos

Curtos, diretos e em português do Brasil. Diga o que aconteceu e o que fazer.

| Situação | Texto |
|---|---|
| Vencedor | Compensa comprar tudo no Super A |
| Diferença | Você gasta R$ 2,50 a menos que no Super C. |
| Empate de dois | Empate: Super A e Super B |
| Empate de três | Dá no mesmo nos 3 supermercados |
| Nenhum item completo | Informe os preços para comparar |
| Item incompleto | 1 item ficou fora da soma por falta de preço. |
| Item sem preço | Informar preços |
| Tudo marcado | Tudo no carrinho. Boa compra! |
| Conta em dia | Tudo salvo na sua conta |
| Sem rede | 2 alterações serão salvas quando a internet voltar. |
| Sessão perdida | Entre de novo para salvar na conta |
| Código recusado | Código incorreto ou vencido. Confira os números ou peça outro. |
| Produto da nota ao item | Vincular a um produto da nota (use "vincular", nunca "ligar") |

"Super A", "Super B" e "Super C" são nomes de exemplo. Em lista nova, use "Mercado 1", "Mercado 2" e "Mercado 3" até a pessoa trocar, ou repita os nomes da última lista dela.
