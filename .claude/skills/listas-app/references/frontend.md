# Frontend (Expo)

## Estrutura

```
src/app/
  _layout.tsx                    fontes e carga dos dados locais
  (tabs)/_layout.tsx             menu inferior e aviso "Desfazer"
  (tabs)/(home)/index.tsx        Início
  (tabs)/(home)/list/[id].tsx    lista, com o menu ainda visível
  (tabs)/{new,search,prices,profile}.tsx
src/ui/                          tokens e componentes sem regra de negócio
src/features/lists/              store, modelos de lista, cartões, menu da lista
src/features/items/              parseQuickAdd, categorize, ItemRow, ItemForm
src/features/prices/             compareStores, money, totais e tabela
src/features/__tests__/          regras e fluxos de tela
```

`features/auth`, `sync`, login e privacidade entram com a conta (fase 3 em diante).

As rotas só montam a tela; a lógica fica em `features/`. `src/app` é o padrão do modelo Expo usado aqui, com o atalho `@/` para `src/`.

A lista fica em uma pilha dentro da aba Início, por isso o menu continua visível. No SDK 58, importe `Tabs` de `expo-router/js-tabs` e `Stack` de `expo-router/stack`.

## Estado

- Uma store com dados normalizados por id. Derive agrupamento, progresso e totais em vez de guardá-los: valor duplicado fica desatualizado.
- Toda alteração passa por ações da store, que também gravam na fila de envio.
- Seletores pequenos por componente, para marcar um item sem redesenhar a lista inteira.
- Mostre a tela só depois de carregar os dados locais; senão a pessoa vê "nenhuma lista" por um instante.

## Adicionar item

1. A pessoa digita "3 detergente" e confirma.
2. `parseQuickAdd` separa quantidade, medida e nome.
3. No Mercado, abre o formulário já preenchido, com 3 linhas de supermercado e preço. Em Farmácia, Casa, Viagem e Outra, abre o mesmo formulário com quantidade e observação. Só a tarefa entra direto.
4. Salvar volta o foco ao campo, para digitar o próximo.

| Digitado | Resultado |
|---|---|
| `banana` | Banana, 1 unidade |
| `3 detergente` | Detergente, 3 unidades |
| `2 kg de batata` | Batata, 2 kg |
| `1,5 kg carne` | Carne, 1,5 kg |
| `500g queijo prato` | Queijo prato 500 g, 1 unidade |

Fora do Mercado não há medida: `3 camiseta` vira Camiseta, 3, e `2 kg de ração` vira "Ração 2 kg". A quantidade só aparece na linha quando é diferente de 1 (`itemAmount`).

Gramas e ml entram no nome porque o preço da prateleira é o da embalagem, não o do grama.

**Formulário:** só o produto é obrigatório. O nome do supermercado vem da lista, e mudá-lo vale para a lista toda. O título indica a medida ("Preço por kg"). Aceite `2,49`, `2.49`, `R$ 2,49` e `1.234,50`. O campo de preço funciona como em app de banco (`formatMoneyInput`): os dois últimos números são os centavos, e `12597` vira `125,97`. Se o texto não for um valor válido, mostre o erro no campo em vez de descartar em silêncio. Tocar nos preços de um item abre a edição.

**Corredor:** `categorize` usa um dicionário local em português, comparando palavras inteiras sem acento. A correção da pessoa fica salva e tem prioridade.

## Componentes nativos

- `FlatList` ou `SectionList` para itens; `ScrollView` com `map` trava em listas longas.
- `KeyboardAvoidingView` no campo de adicionar e no formulário, pois o teclado cobriria os dois.
- `useSafeAreaInsets` no topo e no menu. Não copie os espaçamentos fixos do protótipo.
- Vibração leve ao marcar, só no celular.
- Excluir é imediato e mostra "Desfazer" por 5 segundos, sem janela de confirmação.
- Variação por plataforma em `arquivo.web.ts`, em vez de vários `Platform.OS`.

## Layout

Hoje só a versão de celular existe. O restante vale quando a web entrar.

- Até 767 px: menu inferior, uma coluna.
- A partir de 768 px: menu lateral com as listas e conteúdo com no máximo 720 px. O formulário vira janela central.
- Na linha do item, os preços ficam embaixo do nome no celular e ao lado em telas largas.

## Acessibilidade

- Área de toque de 48 px ou mais.
- Item marcável com `accessibilityRole="checkbox"` e estado; aba com `selected`.
- Botão só com ícone tem rótulo. Preço lê "Super A, 7 reais e 90 centavos, menor preço".
- A cor nunca é a única pista: o menor preço também fica em negrito e no rótulo.
- A conclusão da comparação é anunciada quando muda.
- Respeite a fonte ampliada e a redução de movimento. Na web, foco visível e Esc fecha o formulário.

## Testes

- **Jest:** `compareStores`, `parseMoney`, `parseQuickAdd`, `categorize`, fila e mesclagem.
- **Jest, telas:** `renderRouter` de `expo-router/testing-library`, com a API assíncrona da Testing Library 14. Botão com ícone e texto precisa de `accessibilityLabel`, senão o desenho do ícone entra no nome lido.
- **Playwright (quando houver web):** criar lista, adicionar com preços, marcar, desfazer, recarregar; usar offline; visitante que faz login sem perder nada.
- **Manual:** Android e iPhone reais, com modo avião. Web não comprova teclado, vibração nem área segura.
