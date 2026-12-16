---
name: listas-app
description: Guia do ListaHub, app de listas (mercado, farmácia, tarefas, casa, viagem) para Android e iOS (web depois), com comparação de preços entre 3 supermercados. Reúne system design, backend Supabase, frontend Expo e design system aprovado. Use sempre que for criar, alterar, revisar ou planejar qualquer parte deste repositório - telas, componentes, cores, textos, banco, migrações, RLS, login, sincronização offline, preços, testes ou publicação - mesmo que o pedido não cite a skill ou pareça pequeno.
---

# ListaHub

App de listas intuitivo para o público brasileiro. O diferencial é o Mercado: a pessoa informa o preço de cada produto em 3 supermercados, e o app soma a lista e diz em qual compensa comprar tudo.

## O que ler

Leia só o que a tarefa pede:

| Tarefa | Arquivo |
|---|---|
| Arquitetura, modelo de dados, sincronização, fases | `references/system-design.md` |
| Banco, RLS, login, Edge Functions | `references/backend.md` |
| Publicar, voltar versão, backup, formato dos dados salvos | `CONTINGENCIA.md`, na raiz |
| Pastas e nomes de arquivos, rotas, estado, formulários, acessibilidade, testes | `references/frontend.md` |
| Cores, tipografia, componentes, telas, textos | `references/design-system.md` |

Arquivo pronto. Copie e adapte em vez de reescrever:

- `assets/compare-stores.ts`: soma da lista e escolha do supermercado.

Protótipo aprovado (privado): https://claude.ai/artifact/Y97Vigwvbica9a61x52UUi

## Estado atual

Fases 1 e 2, **só Android e iOS**: app completo com os dados no aparelho. Da fase 3, já funcionam o login opcional por código no e-mail, a sincronização, sair e excluir a conta, testados com o Supabase local (Docker). O projeto na nuvem (`lista-hub-app`, em São Paulo) já tem as tabelas e a função de excluir conta, mas o app ainda não aponta para ele. Uma versão sem servidor configurado não mostra nada de conta. Web e login com Google e Apple ainda serão feitos; não crie botões ou telas que ainda não funcionam.

## Decisões do produto

Foram tomadas com o dono do produto. Se uma tarefa exigir mudar alguma, pergunte antes.

1. **Funciona sem conta e sem internet.** O login só serve para sincronizar. Pedir cadastro na abertura afasta gente, e o sinal dentro do mercado costuma ser ruim.
2. **Preços são digitados pela pessoa**, em 3 supermercados por lista, com nomes editáveis. Assim a comparação funciona em qualquer cidade.
3. **O total inclui itens já marcados.** Senão o mercado indicado mudaria no meio da compra.
4. **Só entra na soma o item com preço em todas as colunas em uso** (3, ou 1 ou 2 quando a pessoa tira uma loja da comparação). Um mercado com preço faltando pareceria mais barato. O app avisa quantos itens ficaram de fora.
5. **Mercado é agrupado por corredor**, e uma lista fica em destaque no início.
6. **Menu inferior no celular** (Início, Buscar, Nova lista, Preços, Perfil) e menu lateral em telas largas.
7. **Visual:** colorido com equilíbrio, uma cor por lista. O dono rejeitou verde, cores neon e o monocromático.
8. **Só o Mercado tem medida** (kg, litro, dúzia, pacote). Farmácia, Casa, Viagem e Outra têm só a quantidade.
9. **Lista com tudo marcado vai sozinha para "Finalizadas"**, seção recolhida no fim do Início. É calculado pelos itens (`isFinished`), sem campo no banco; desmarcar ou adicionar um item reabre. Arquivar é manual e fica no Perfil.
10. **Lista excluída pode ser restaurada por 30 dias** em "Excluídas recentemente", no Perfil (`TRASH_DAYS`). Vencido o prazo, é apagada ao abrir o app. Item excluído só tem o "Desfazer".
11. **Sugestões de itens já usados** (`suggestItems`) vêm só de listas do mesmo tipo, para um remédio não aparecer no Mercado, e nunca de listas excluídas. Não trazem preço antigo, que pode estar vencido.
12. **Acesso por lista, sem multi-tenant.** `list_members` diz quem participa. Arquivamento e posição no Início são de cada pessoa e ficam nela, para uma não sumir com a lista da outra.

13. **Preços automáticos vêm das notas fiscais da própria pessoa** (decidido em 16/12/2026). Ela escaneia o QR code do cupom (NFC-e), e o app lê na página da Fazenda os produtos e os preços pagos, em cada loja. A leitura é feita pelo celular, nunca por um servidor nosso, e **o CPF e o nome da nota nunca são guardados nem enviados**. Testes usam notas inventadas. A loja vem do CNPJ da nota. A versão "Visualizar em abas" da nota traz o código de barras (`barcode`) dos produtos embalados e o desconto de cada item; vale o preço pago (total menos desconto). Sem código de barras (produtos por peso), o item é vinculado pelo nome, com confirmação da pessoa. O preço da nota não vence: vale o da nota mais recente de cada loja, com a data, e entra sozinho na soma, sem a pessoa confirmar. O preço digitado sempre vale mais (`receiptPrices`, em `src/utils/receipts/receipt-data.ts`). O tipo da loja (mercado, padaria, farmácia, construção) sai da mistura dos produtos da nota, pelo NCM de cada item (que nunca aparece na tela), e fica guardado pelo CNPJ; produtos que não são comida comprados no mercado entram na comparação, e na dúvida o app pergunta uma vez à pessoa. As lojas das notas formam "Minhas lojas" (pelo CNPJ); cada lista de Mercado continua com **até 3 colunas**, cada uma ligada a uma dessas lojas, e a pessoa pode trocar ou tirar uma (compara 1, 2 ou 3; a soma exige preço em todas as escolhidas). Não crie número variável de colunas: foi descartado pelo dono. O produto é reconhecido pelo código de barras, depois pelo código interno da loja (guardado por CNPJ, para os produtos por peso) e, por último, pelo nome com confirmação. Escanear é opcional, e digitar a chave de 44 números e digitar o preço precisam continuar funcionando, porque a Fazenda pode mudar a página. O campo da chave aceita só números (`limitTypedKey`); link colado não é aceito, só o que vem do QR code (decidido pelo dono em 16/12/2026).

Fora da primeira versão: compartilhar listas e a tabela de preços coletiva, com as notas de todos. O robô nos sites dos mercados foi **abandonado** em 16/12/2026, por inviabilidade técnica (sem acesso aos dados e custo inviável), e seu código, o catálogo e a demonstração foram **removidos** do repositório no mesmo dia. Não traga de volta preço coletado de site. Das notas, existem a leitura (`src/utils/receipts/receipt.ts`), os passos no navegador embutido (`src/utils/receipts/receipt-steps.ts`) e a tela `src/screens/receipt`: aberta pelo botão "Escanear nota fiscal" da lista de Mercado (rota `/receipt?listId=`, só com login), guarda a nota, dá nome à loja nova e a liga a uma coluna (`saveReceiptToList`, em `src/hooks/save-receipt.ts`), com "Desfazer"; aberta pelo Perfil em desenvolvimento (`__DEV__`), sem `listId`, só mostra a nota lida. A parte sem tela da etapa D está pronta: notas, "Minhas lojas" e vínculos de produtos guardados no aparelho **só com login** (`src/hooks/use-receipt-store.ts`), o preço pago de cada loja (`src/utils/receipts/receipt-data.ts`) e o tipo da loja (`src/utils/receipts/store-kind.ts`). Os preços das notas já entram na soma e aparecem com "pago em 25/11" na linha do item (`usePaidPrices` e `withReceiptPrices`), quando a coluna está ligada a uma loja. A nota só é guardada no último passo (decidido pelo dono em 16/12/2026): "Nota lida", "Loja nova" e "É o mesmo produto?" (`previewMatches`, que calcula as perguntas como se a nota já estivesse salva; `matchesToConfirm`, uma vez por loja, guardado em `asked`; inclui itens com preço digitado na coluna, e o "Sim" troca esse preço pelo da nota), e voltar recua um passo sem salvar, e o formulário do item mostra o preço da nota como sugestão, com "Trocar", ou "Vincular a um produto da nota" (`storeProducts`, `rankProducts`, `linkProduct`, `unlinkProduct`). O produto escolhido numa loja vale mais que o código de barras, e o vínculo tirado (`off`) deixa o item sem o preço da nota naquela loja. Ainda faltam a escolha da loja de cada coluna pelo topo da lista e "Minhas lojas" no Perfil. A Fazenda recusa pedidos que não vêm de navegador: a página é aberta num WebView invisível (`react-native-webview`), nunca por `fetch`. O WebView pede a versão para computador (`DESKTOP_USER_AGENT`, decidido pelo dono em 16/12/2026), porque só ela traz o desconto por item; não use essa identificação em nenhum outro lugar. As etapas estão em `PLANEJAMENTO.md`. Não construa telas antes da hora.

## Como trabalhar

1. Leia a referência da área e veja o código existente, que mostra o estado real do projeto.
2. Faça a regra de negócio como função pura, com teste, antes da tela.
3. Antes de criar um arquivo, veja em `references/frontend.md` onde ele fica. O padrão é `app`, `screens`, `components`, `hooks` e `utils`, com nomes em kebab-case.
4. Use os tokens do design system. Cor ou medida solta no componente quebra a consistência.
5. Verifique: `npx tsc --noEmit`, `npm run lint`, `npm test`. Se mudou o banco, rode também `npm run db:reset` e `npm run test:db`. Se mudou tela, cubra o fluxo em `src/screens/app.test.tsx` e peça ao dono para conferir no Expo Go (`npm start`). Se o computador tiver emulador Android, confira nele também; nem todos suportam. Relate o que não deu para testar.
6. Se uma decisão mudar, atualize esta skill junto com o código.

Interface em português do Brasil; código, tabelas e nomes de arquivos em inglês. Publicar, criar recurso pago, alterar banco remoto e fazer commit dependem de pedido do dono.
