# System design

> Hoje existem só a tela, o estado local e o armazenamento do aparelho. Fila de envio, Supabase e contas entram na fase 3; a web, depois.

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
| `lists` | `id` | tipo, nome, posição, arquivada |
| `list_members` | `list_id, user_id` | papel; na v1, só o dono |
| `list_stores` | `list_id, slot` | nome do supermercado 1, 2 e 3 |
| `list_items` | `id` | nome, quantidade, medida, corredor, data, marcado |
| `item_prices` | `item_id, slot` | preço por medida, em centavos |

- **Ids são UUIDs gerados no aparelho**, para criar sem internet.
- **`slot` (1 a 3) faz parte da chave.** Dois aparelhos que informem o mesmo preço offline atingem a mesma linha, sem duplicar.
- **Dinheiro é inteiro em centavos.** `0,1 + 0,2` em ponto flutuante não dá `0,3`.
- **O preço é por medida** (unidade, kg, litro, dúzia, pacote). O total da linha é quantidade × preço, arredondado ao centavo.
- **Preço desconhecido é `null`**, nunca zero: zero tornaria o mercado imbatível.
- **Exclusão é lógica** (`deleted_at`), senão outro aparelho nunca saberia que o item sumiu.

## Comparação de preços

Regra implementada em `assets/compare-stores.ts`:

1. Considere todos os itens não excluídos, marcados ou não.
2. Separe os que têm os 3 preços; conte os demais como fora da soma.
3. Some quantidade × preço em cada supermercado.
4. Informe o menor total e a diferença para o maior. Trate empate de dois e de três.

Valores de conferência (lista do protótipo): R$ 132,27, R$ 133,35 e R$ 134,77. O primeiro vence por R$ 2,50.

## Sincronização

**Gravar:** a ação altera o estado e acrescenta uma operação à fila, na mesma gravação local. Se fossem separadas, fechar o app no meio perderia a mudança.

```ts
type Op = {
  id: string;
  table: 'lists' | 'list_stores' | 'list_items' | 'item_prices';
  key: Record<string, string | number>;
  kind: 'insert' | 'patch';
  fields: Record<string, unknown>; // no patch, só o que mudou
};
```

**Enviar:** na ordem da fila, um por vez.
- `insert` usa upsert com `ignoreDuplicates`; repetir não duplica. Para `list_stores` e `item_prices`, que dois aparelhos podem criar ao mesmo tempo, envie em seguida um `patch` com o valor, senão o segundo valor se perde.
- `patch` usa `update` só com os campos alterados. Repetir dá o mesmo resultado.
- Erro de rede ou 5xx: nova tentativa progressiva, até 5 minutos. Sessão expirada: renovar e repetir.
- Erro definitivo (permissão, validação): tirar da fila de envio, guardar em uma lista de falhas e avisar. Uma operação inválida não pode travar as outras.

**Buscar:** por tabela, linhas com `updated_at` maior que o último cursor, menos 60 segundos. A sobreposição cobre transações que terminam fora de ordem; como aplicar uma linha duas vezes é inofensivo, não há custo. Pagine por `updated_at` mais a chave.

**Mesclar:** a linha do servidor vale, com os campos pendentes na fila aplicados por cima. Se dois aparelhos mudam o mesmo campo, vale o último a chegar ao servidor; campos diferentes são preservados.

**Quando:** ao abrir, ao voltar ao app, ao recuperar a conexão e 1 segundo após uma alteração. Na web, use `navigator.locks` para só uma aba sincronizar.

**Cursor antigo:** linhas excluídas podem ser apagadas de vez após 90 dias. Se o cursor tiver mais que isso, faça uma busca completa e descarte as linhas locais que não vierem e não estiverem pendentes.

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
5. **Depois:** compartilhar listas.
6. **Depois:** preços automáticos. Cada fonte vira um adaptador no servidor que grava com `source` diferente de `manual` e nunca sobrescreve o preço digitado. Prefira API oficial ou parceria; scraping só após avaliar termos de uso e aspectos legais.
