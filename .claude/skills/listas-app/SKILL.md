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
4. **Só entra na soma o item com os 3 preços.** Um mercado com preço faltando pareceria mais barato. O app avisa quantos itens ficaram de fora.
5. **Mercado é agrupado por corredor**, e uma lista fica em destaque no início.
6. **Menu inferior no celular** (Início, Buscar, Nova lista, Preços, Perfil) e menu lateral em telas largas.
7. **Visual:** colorido com equilíbrio, uma cor por lista. O dono rejeitou verde, cores neon e o monocromático.
8. **Só o Mercado tem medida** (kg, litro, dúzia, pacote). Farmácia, Casa, Viagem e Outra têm só a quantidade.
9. **Lista com tudo marcado vai sozinha para "Finalizadas"**, seção recolhida no fim do Início. É calculado pelos itens (`isFinished`), sem campo no banco; desmarcar ou adicionar um item reabre. Arquivar é manual e fica no Perfil.
10. **Lista excluída pode ser restaurada por 30 dias** em "Excluídas recentemente", no Perfil (`TRASH_DAYS`). Vencido o prazo, é apagada ao abrir o app. Item excluído só tem o "Desfazer".
11. **Sugestões de itens já usados** (`suggestItems`) vêm só de listas do mesmo tipo, para um remédio não aparecer no Mercado, e nunca de listas excluídas. Não trazem preço antigo, que pode estar vencido.
12. **Acesso por lista, sem multi-tenant.** `list_members` diz quem participa. Arquivamento e posição no Início são de cada pessoa e ficam nela, para uma não sumir com a lista da outra.

13. **Preços automáticos vêm de um catálogo próprio**, no servidor, atualizado uma vez por dia por um robô. O app nunca consulta os sites dos mercados. Escolher o produto é opcional; ele fica no item pelo código de barras (`barcode`), e cada coluna de preço pode ter uma loja (`storeIds`), escolhida pela localização ou pelo CEP, sem guardar a posição. O preço digitado sempre vale mais (`resolvePrices`, em `src/utils/site-prices.ts`). Telas usam `itemPrices` e `withSitePrices` (`src/utils/catalog.ts`) para calcular, nunca para editar. Hoje o único catálogo é a demonstração (`catalog-demo.ts`), ligada só por `npm run start:demo`; não publique com ela.

Fora da primeira versão: compartilhar listas. Dos preços automáticos, existem a etapa 1 (dados e regras, sem tela) e, da etapa 2, o catálogo e o robô do Boa (`supabase/functions/collect-prices`, em `references/backend.md`), ainda não ligados na nuvem. Os 3 mercados autorizaram a coleta. Respeite o limite de cada site: se ele recusar (429), o robô espera e desiste; nunca troque a identificação nem contorne o bloqueio. Não construa telas antes da hora.

## Como trabalhar

1. Leia a referência da área e veja o código existente, que mostra o estado real do projeto.
2. Faça a regra de negócio como função pura, com teste, antes da tela.
3. Antes de criar um arquivo, veja em `references/frontend.md` onde ele fica. O padrão é `app`, `screens`, `components`, `hooks` e `utils`, com nomes em kebab-case.
4. Use os tokens do design system. Cor ou medida solta no componente quebra a consistência.
5. Verifique: `npx tsc --noEmit`, `npm run lint`, `npm test`. Se mudou o banco, rode também `npm run db:reset` e `npm run test:db`. Se mudou tela, cubra o fluxo em `src/screens/app.test.tsx` e peça ao dono para conferir no Expo Go (`npm start`). Se o computador tiver emulador Android, confira nele também; nem todos suportam. Relate o que não deu para testar.
6. Se uma decisão mudar, atualize esta skill junto com o código.

Interface em português do Brasil; código, tabelas e nomes de arquivos em inglês. Publicar, criar recurso pago, alterar banco remoto e fazer commit dependem de pedido do dono.
