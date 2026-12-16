# System design

> Tudo abaixo já existe e funciona com o Supabase local. O banco na nuvem está pronto; faltam ligar o app a ele e a web.

## Visão geral

```
Telas (Expo Router)
   │ leem e alteram
Estado local (Zustand) ──► Armazenamento do aparelho
   │ cada mudança gera uma operação
Fila de envio (outbox) ──► Supabase (Postgres + RLS + Auth)
   ▲                              │
   └──── busca de mudanças ◄──────┘
```

A interface só conversa com o estado local. Nenhuma tela espera a rede ou chama o Supabase diretamente, exceto login e exclusão de conta. É isso que deixa o app rápido e utilizável sem sinal.

| Camada | Tecnologia |
|---|---|
| App | Expo SDK 58, Expo Router, TypeScript strict |
| Estado | Zustand |
| Armazenamento | `expo-sqlite/kv-store` no celular, IndexedDB (`idb-keyval`) na web |
| Backend | Supabase: Postgres, Auth, Edge Functions |
| Builds | EAS Build e Submit (o iOS é gerado sem Mac) |

A sincronização é própria e pequena. Em dezembro de 2026, o Legend-State 3 era beta e o PowerSync tinha web em beta e custo mensal. Fica isolada em `src/utils/sync/` para poder ser trocada.

## Modelo de dados

| Tabela | Chave | Conteúdo |
|---|---|---|
| `lists` | `id` | tipo, nome |
| `list_members` | `list_id, user_id` | papel (na v1, só o dono), posição e arquivamento de cada pessoa |
| `list_stores` | `list_id, slot` | nome do supermercado 1, 2 e 3, a loja de "Minhas lojas" ligada (`store_id`, como `cnpj:12345678000190`) e se a coluna está na comparação (`in_use`, padrão `true`) |
| `list_items` | `id` | nome, quantidade, medida, corredor, data, marcado e, se escolhido, o produto (`barcode`, GTIN de 14 dígitos) |
| `item_prices` | `item_id, slot` | preço por medida, em centavos |
| `category_preferences` | `user_id, item_name` | corredor escolhido pela pessoa (`categoryOverrides` no app) |

- **Ids são UUIDs gerados no aparelho**, para criar sem internet.
- **`slot` (1 a 3) faz parte da chave.** Dois aparelhos que informem o mesmo preço offline atingem a mesma linha, sem duplicar.
- **Dinheiro é inteiro em centavos.** `0,1 + 0,2` em ponto flutuante não dá `0,3`.
- **O preço é por medida** (unidade, kg, litro, dúzia, pacote). O total da linha é quantidade × preço, arredondado ao centavo.
- **Preço desconhecido é `null`**, nunca zero: zero tornaria o mercado imbatível.
- **Exclusão é lógica** (`deleted_at`), senão outro aparelho nunca saberia que o item sumiu.
- **`barcode`, `storeIds` e `storesInUse` são opcionais e só vão ao servidor depois de preenchidos.** Ausente quer dizer "nunca escolhido"; `null` desfaz a escolha. Assim o app conversa com um banco que ainda não tem as colunas.

## Comparação de preços

Regra implementada em `assets/compare-stores.ts`:

1. Considere todos os itens não excluídos, marcados ou não.
2. Use só as colunas em uso (`slotsInUse(list)`, em `src/utils/lists/list-selectors.ts`): 1, 2 ou 3. Coluna fora não aparece nas telas, e o preço guardado nela continua lá.
3. Separe os que têm preço em todas as colunas em uso; conte os demais como fora da soma.
4. Some quantidade × preço em cada coluna em uso. `totals` traz `null` nas que estão fora.
5. Informe o menor total e a diferença para o maior. Trate empate de dois e de três. Com uma coluna só, `describeComparison` mostra o total, sem dizer onde compensa.

Valores de conferência (lista do protótipo): R$ 132,27, R$ 133,35 e R$ 134,77. O primeiro vence por R$ 2,50.

## Sincronização

| Arquivo em `src/utils/sync/` | Papel |
|---|---|
| `ops.ts` | compara o estado antes e depois de cada mudança e monta a fila |
| `remote.ts` | envia e busca no Supabase, e classifica os erros |
| `merge.ts` | junta o que veio do servidor ao que está no aparelho |
| `engine.ts` | `startSync(client, store, onStatus)`: quando sincronizar e novas tentativas |
| `account.ts` | `openAccount`, `closeAccount` e `eraseAccount`: dados por conta e listas feitas sem login |

As ações do estado não montam operações: o `set` de `use-app-store.ts` faz isso por diferença, só com conta aberta. Um campo novo que deva sincronizar precisa entrar em `ops.ts` e `merge.ts`.

**Ligação com o app** (`src/hooks/account.ts`): `connectAccount`, chamado só em `src/app/_layout.tsx`, acompanha a sessão, a rede e a volta ao app. O motor fica nesse arquivo, fora dos componentes, para haver um só mesmo com remontagem. As telas leem `useAccount` (e-mail e situação) e chamam `sendCode`, `verifyCode`, `saveNow`, `signOut` e `deleteAccount`.

- Sessão perdida (`signed-out`) pede novo login no Perfil e não apaga nada.
- Entrar com outra conta nesse momento abre os dados dela; os da anterior, com a fila, esperam no aparelho.
- `outbox` e `rejected` somem ao sair, por isso a saída avisa.
- Depois de parado, um motor não grava mais nada, e o próximo espera o pedido dele terminar. Todo passo novo em `engine.ts` depois de um `await` precisa conferir `active()`.

**Gravar:** a ação altera o estado e acrescenta uma operação à fila, na mesma gravação local. Se fossem separadas, fechar o app no meio perderia a mudança.

```ts
type Op = {
  id: string;
  table: 'lists' | 'list_members' | 'list_stores' | 'list_items' | 'item_prices' | 'category_preferences';
  key: Record<string, string | number>;
  kind: 'insert' | 'patch';
  fields: Record<string, unknown>; // no patch, só o que mudou
};
```

**Enviar:** na ordem da fila, um por vez.
- Inserts seguidos da mesma tabela vão juntos, até 200.
- `insert` usa upsert com `ignoreDuplicates`; repetir não duplica. Para `list_stores`, `item_prices` e `category_preferences`, que dois aparelhos podem criar ao mesmo tempo, envie um `patch` com o valor das linhas que já existiam, senão o segundo valor se perde.
- `list_members` só recebe `patch`: a linha do dono nasce com a lista. Depois do `insert` em `lists`, envie a posição e, se houver, o arquivamento.
- `patch` usa `update` só com os campos alterados. Repetir dá o mesmo resultado.
- Erro de rede ou 5xx: nova tentativa progressiva, até 5 minutos. Sessão expirada: renovar uma vez e repetir. Cada pedido tem prazo de 30 segundos.
- Erro definitivo (permissão, validação): tirar da fila de envio, guardar em uma lista de falhas e avisar. Uma operação inválida não pode travar as outras.

**Buscar:** por tabela, linhas com `updated_at` maior que o último cursor, menos 60 segundos. A sobreposição cobre transações que terminam fora de ordem; como aplicar uma linha duas vezes é inofensivo, não há custo. Pagine por `updated_at` mais a chave.

**Mesclar:** a linha do servidor vale, com os campos pendentes na fila aplicados por cima. Se dois aparelhos mudam o mesmo campo, vale o último a chegar ao servidor; campos diferentes são preservados.

**Pausa pelo servidor:** antes de enviar, o motor lê `sync_control.paused` (uma linha, só leitura para o app). Ligada, nada é enviado nem buscado, a situação vira `paused` ("Salvamento na conta em pausa") e o motor confere de novo a cada 5 minutos e ao voltar ao app. Banco sem a tabela é tratado como não pausado. Como ligar e desligar: `CONTINGENCIA.md`.

**Quando:** ao abrir, ao voltar ao app, ao recuperar a conexão e 1 segundo após uma alteração. Na web, use `navigator.locks` para só uma aba sincronizar.

**Cursor antigo:** linhas excluídas são apagadas de vez após 90 dias (`private.purge_deleted`, todo dia pelo `pg_cron`). O prazo conta por `updated_at`, do servidor, porque `deleted_at` vem do celular e pode estar com a data errada. Se a última busca tiver mais de 60 dias, faça uma busca completa e descarte as linhas locais que não vierem e não estiverem pendentes.

## Contas e dados locais

- Os dados ficam separados por usuário (`guest` ou o id).
- **Primeiro login:** as listas de visitante entram na conta como `insert`. Só limpe a área de visitante depois que o servidor confirmar tudo.
- **Sair com envios pendentes:** avise antes e ofereça sincronizar.
- **Trocar de conta:** não misture filas nem estado.

## Fases

1. **Base:** projeto, tokens, componentes, testes e CI.
2. **Listas locais com preços e comparação**, sem servidor. Parada para o dono testar.
3. **Conta e sincronização.**
4. **Publicação:** exclusão de conta no app e na web, exportar dados, privacidade (LGPD), ícone, lojas.
5. **Depois:** compartilhar listas. Ao entrar em uma lista, busque-a por inteiro: as linhas antigas têm `updated_at` anterior ao cursor e não viriam na busca normal.
6. **Preços pelas notas fiscais**, em etapas (`PLANEJAMENTO.md`). Até 15/12/2026 o plano era um robô nos sites dos mercados; foi abandonado em 16/12/2026, por inviabilidade técnica, e o código dele, o catálogo (`catalog_*`, nunca aplicado na nuvem) e a demonstração foram removidos. O que já existe:
   1. Pronta: `barcode` no item, `storeIds` na lista (migração `20261215140000_add_product_links.sql`, ainda não aplicada na nuvem) e `normalizeBarcode` (`src/utils/receipts/barcode.ts`).
   2. (Removida: o catálogo e o robô dos sites.)
   3. Leitura pronta em `src/utils/receipts/receipt.ts` e busca pelo navegador embutido em `receipt-steps.ts` e `screens/receipt/receipt-loader.tsx` (16/12/2026). Para celular a Fazenda manda a versão resumida, sem o botão de abas, e recusa o formulário dele (vai para `error.aspx`); por isso o WebView pede a versão para computador (`DESKTOP_USER_AGENT`). Se a versão em abas falhar, o app fica com a resumida. A página pública da NFC-e de SP (`nfce.fazenda.sp.gov.br/NFCeConsultaPublica/Paginas/ConsultaQRCode.aspx?p=<chave>|3|1`) pelo celular. Vem em HTML: loja (nome, CNPJ, endereço), data, e por item nome, código interno, quantidade, unidade, valor unitário e total; desconto só no total. O botão "Visualizar em abas" (postback ASP.NET `btnVisualizarAbas`, com `__VIEWSTATE` e `__EVENTVALIDATION`) leva a `ConsultaPublica.aspx`, que traz por item o EAN ("SEM GTIN" quando não há) e o desconto. O servidor recusou HTTP/2, respondeu em HTTP/1.1 e rejeitou ("Request Rejected") um pedido sem os cabeçalhos `Accept` e `Accept-Language`. A função que lê a página descarta CPF e nome. O preço da nota fica guardado no aparelho e não vai para `item_prices`, que continua só com o digitado.
   4. Tipo de loja e categoria (decidido em 16/12/2026). Escanear pela lista de Mercado já indica mercado. Para conferir, use o NCM de cada item (`ncm` em `ReceiptItem`, lido do rótulo "Código NCM" da versão em abas; conferido numa nota real pelo dono em 16/12/2026). `productGroup` e `guessStoreKind`, em `src/utils/receipts/store-kind.ts`, contam itens, não valores, e juntam todas as notas da loja. Os tipos são fixos (`STORE_KINDS`: mercado, hortifruti, açougue, padaria, farmácia, construção e `other`, que só a pessoa escolhe); tipo novo só com a regra que o reconhece. `isFoodStore` diz quais entram na lista de Mercado sem aviso. Os dois primeiros dígitos dão o capítulo: 02 a 22 comida e bebida, 30 remédios, 33 e 34 higiene e limpeza, e materiais como cimento, cerâmica, ferragens e tintas para construção. Classifique a loja pela proporção da nota inteira, nunca descarte item por não ser comida, e avise se a nota não parecer de mercado. Se não houver clareza (loja de departamento, atacarejo), pergunte uma vez e guarde o tipo pelo CNPJ, no aparelho, com a opção de corrigir. O NCM também serve para sugerir o corredor e separar os gastos por categoria. A atividade do CNPJ na Receita é só alternativa: exige serviço de fora e às vezes engana.
   5. Lojas e código interno (decididos em 16/12/2026; a parte sem tela e a soma com 1 ou 2 lojas estão prontas, as telas não). "Minhas lojas" guarda no aparelho as lojas vistas nas notas, pelo CNPJ, e as adicionadas à mão. A lista de Mercado mantém as 3 posições (`storeNames`, `prices`, `storeIds`); cada coluna pode ser ligada a uma loja de "Minhas lojas" e pode sair da comparação (`storesInUse`, `setStoreInUse`, que nunca tira a última; migração `20261216120000_add_store_in_use.sql`), para comparar 1 ou 2 lojas. A soma exige preço só nas colunas em uso (`compareStores(items, slotsInUse(list))`). Uma loja tirada da comparação não perde notas nem histórico. Ao ler a nota de uma loja fora da comparação, use a coluna com nome padrão (`DEFAULT_STORES`) ou pergunte qual trocar. Guarde também o código interno do item na nota, por CNPJ, e vincule produto a item nesta ordem: código de barras, código interno da loja, nome com confirmação. Número variável de colunas foi descartado pelo dono.
   6. Guardado no aparelho (16/12/2026): `src/hooks/use-receipt-store.ts` (`useReceiptStore`, também em `useAppStore.receipts`) guarda `receipts` (a nota inteira, pela chave de 44 números; a versão em abas substitui a resumida, nunca o contrário), `stores` ("Minhas lojas", id `cnpj:<CNPJ>` ou `manual:<uuid>`, no formato de `list_stores.store_id`) e `links` (por nome normalizado do item: código de barras e código interno de cada loja). Fica numa chave só dele, `<chave da conta>:receipts`, para não ser regravado a cada item marcado e para uma versão anterior, que não o conhece, não apagá-lo. **Só com conta aberta** (decidido pelo dono em 16/12/2026): sem login, `saveReceipt` devolve `needs-account` e as outras ações não fazem nada; a tela deve convidar a entrar. Troca de conta em `utils/sync/account.ts`: ao entrar, abre as notas da conta; ao sair, apaga-as do aparelho, como as listas. Ainda não sincroniza (etapa F), então sair da conta as perde de vez: o aviso de saída precisa dizer isso. As regras puras estão em `src/utils/receipts/receipt-data.ts`: `addReceipt`, `buildPriceIndex` (o preço pago por medida da nota mais recente de cada loja, pela data da compra), `paidPrice` (código de barras do item ou do vínculo, depois código interno), `receiptPrices` (o digitado sempre vence; sem ele, o da nota, com origem `receipt` e a data em `paidAt`, sem prazo de validade e só com a mesma medida) e `nameCandidates` (só sugere; vincular pelo nome exige confirmação). Nas telas, `usePaidPrices()` (`src/hooks/use-paid-prices.ts`, um índice por conjunto de notas) e `withReceiptPrices(items, list, index, links)` dão os itens com o preço da nota onde não há digitado: use-os para somar e mostrar, e os itens originais para editar. A linha do item mostra "pago em 25/11" (`formatPaidDay`). Vincular também pelo item, depois: o formulário oferece "Vincular a um produto da nota" em cada loja sem preço, com busca nos produtos das notas daquela loja, e permite trocar ou desfazer o vínculo.
   7. Depois: gastos e orçamento, notas na conta, tabela coletiva e outros estados.
