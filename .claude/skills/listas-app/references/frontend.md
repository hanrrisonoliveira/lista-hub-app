# Frontend (Expo)

## Estrutura

Padrão escolhido pelo dono e já usado em todo o código:

```
assets/                          imagens e ícones
scripts/                         automações do projeto
src/
  app/                           só rotas e layouts
    _layout.tsx                  fontes e carga dos dados locais
    (tabs)/_layout.tsx           menu inferior e aviso "Desfazer"
    (tabs)/(home)/index.tsx      devolve screens/home
    (tabs)/(home)/list/[id].tsx  devolve screens/list, com o menu ainda visível
    (tabs)/{new,search,prices,profile}.tsx
    {welcome,tutorial,login,help}.tsx  telas cheias, sem o menu inferior
  screens/                       o conteúdo de cada tela
    home/
      index.tsx                  a tela
      list-cards.tsx             componente usado só nesta tela
    search.tsx                   tela sem componentes próprios: um arquivo só
  components/                    usados em mais de uma tela
    button.tsx
    item-form/
      index.tsx                  componente com partes próprias vira pasta
      due-field.tsx
  hooks/                         use-app-store.ts, use-account.ts, account.ts, use-today.ts
  utils/                         regras puras, tipos e tokens visuais, separados por assunto
    lists/                       listas e itens: tipos, ordem, datas, corredor, quantidade, adição rápida
    prices/                      dinheiro e comparação entre mercados
      compare-stores.ts
      compare-stores.test.ts     teste ao lado do arquivo testado
    receipts/                    notas fiscais: leitura, preços pagos, tipo de loja, código de barras
    account/                     Supabase, sessão, gravação no aparelho e mensagens da conta
    sync/                        sincronização, isolada para poder ser trocada
    ui/                          tokens visuais (`theme.ts`) e ajustes de tela
    text.ts                      comparação de textos, usada por vários assuntos
```

Crie uma pasta só quando houver arquivo para ela.

### Onde colocar um arquivo

| O que é | Onde |
|---|---|
| Endereço de tela ou layout de navegação | `src/app/` |
| Conteúdo de uma tela | `src/screens/<tela>.tsx`, ou `<tela>/index.tsx` se tiver partes próprias |
| Componente de uma tela só | `src/screens/<tela>/` |
| Componente de duas ou mais telas | `src/components/` |
| Hook, inclusive a store | `src/hooks/use-*.ts` |
| Ação que usa a store fora de um componente | `src/hooks/`, sem o prefixo `use-` |
| Função pura, tipo, constante, token | `src/utils/<assunto>/` (`lists`, `prices`, `receipts`, `account`, `sync`, `ui`) |

Assunto novo só ganha pasta em `utils` quando tiver mais de um arquivo; até lá, entra no assunto mais próximo. Na raiz de `utils` fica só o que vários assuntos usam (`text.ts`). Entre assuntos: `lists` só usa `text.ts`; `prices` não usa nenhum; `receipts` e `ui` usam `lists`; `account` e `sync` usam um ao outro e `lists`. Nenhum assunto importa de `receipts`. Sem arquivos `index.ts` que só reexportam: importe o arquivo direto.

Comece com o componente na pasta da tela e mova para `components/` quando a segunda tela precisar dele. Uma tela nunca importa de outra.

### Regras

- **Rota curta.** Ela lê os parâmetros do endereço e devolve a tela, sem estilo nem regra. Todo arquivo em `src/app` vira rota, por isso componentes e testes ficam fora de lá.

  ```tsx
  // src/app/(tabs)/(home)/list/[id].tsx
  import { useLocalSearchParams } from 'expo-router';

  import { ListScreen } from '@/screens/list';

  export default function ListRoute() {
    const { id } = useLocalSearchParams<{ id: string }>();
    return <ListScreen id={id} />;
  }
  ```

- **Nomes de arquivo em kebab-case:** `item-row.tsx`, `use-today.ts`. O que é exportado não muda: `ItemRow`, `useToday`. Nas rotas valem os nomes do Expo Router (`_layout`, `[id]`, `(tabs)`).
- **Importações:** `@/` entre pastas de `src/`; `./` dentro da mesma tela ou componente.
- **Direção:** `app` → `screens` → `components` → `hooks` → `utils`. Uma pasta não importa das que vêm antes dela.
- **Web, quando entrar:** `bar-chart.web.tsx` ao lado de `bar-chart.tsx`, e `_layout.web.tsx` ao lado de `_layout.tsx`. Em `src/app`, a versão sem `.web` é obrigatória.
- **`src/app/api/` e `src/server/`:** o padrão os reserva para rotas de API do Expo (`user+api.ts`) e o código delas. Não os crie hoje: o servidor decidido é o Supabase (`backend.md`), e as rotas de API exigiriam outra hospedagem. Mudar isso é decisão do dono.

### Navegação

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
- `KeyboardAvoidingView` no campo de adicionar e no formulário, pois o teclado cobriria os dois. No `Sheet` ele vale também no Android: em alguns aparelhos (tablet Samsung com Android 14) a janela do Modal não encolhe com o teclado.
- O `Sheet` tem um `SafeAreaProvider` próprio. As margens herdadas da aba terminam no menu inferior e deixariam o botão atrás da barra do sistema.
- `useSafeAreaInsets` no topo e no menu. Não copie os espaçamentos fixos do protótipo.
- Vibração leve ao marcar, só no celular.
- Excluir é imediato e mostra "Desfazer" por 5 segundos, sem janela de confirmação.
- Variação grande por plataforma em arquivo `.web.tsx`, em vez de vários `Platform.OS`.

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

O teste fica ao lado do arquivo testado (`money.test.ts` junto de `money.ts`), nunca em `src/app`. O que depende da store fica em `src/hooks/use-app-store.test.ts`, e os fluxos que passam por várias telas em `src/screens/app.test.tsx`. Os de conta ficam em `src/screens/account.test.tsx`, com o Supabase simulado, e os da primeira abertura em `src/screens/welcome.test.tsx`. Teste que começa sem listas chama `markWelcomeSeen()` antes, ou cai nas boas-vindas.

Para ver as boas-vindas em um aparelho que já tem listas, abra `exp://<endereço>:8081/--/welcome`.

- **Jest:** `compareStores`, `parseMoney`, `parseQuickAdd`, `categorize`, fila e mesclagem.
- **Jest, telas:** `renderRouter` de `expo-router/testing-library`, com a API assíncrona da Testing Library 14. Botão com ícone e texto precisa de `accessibilityLabel`, senão o desenho do ícone entra no nome lido.
- **Playwright (quando houver web):** criar lista, adicionar com preços, marcar, desfazer, recarregar; usar offline; visitante que faz login sem perder nada.
- **Manual:** Android e iPhone reais, com modo avião. Web não comprova teclado, vibração nem área segura.
