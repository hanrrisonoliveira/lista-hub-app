# Backend (Supabase)

## Organização

```
supabase/
  config.jsonc                serviços do Supabase local
  migrations/                 SQL versionado, nunca editado depois de aplicado na nuvem
  tests/                      testes de permissão, conta e limpeza, feitos pela API
  functions/delete-account/   Edge Function que exclui a conta
  templates/code.html         e-mail com o código de acesso
```

As tabelas estão em `migrations/`. Toda mudança de banco é uma nova migração. Alterar pelo painel deixa o repositório desatualizado e o próximo ambiente quebrado.

## Banco local

Precisa do Docker ligado. Nada aqui toca a nuvem.

| Comando | O que faz |
|---|---|
| `npm run db:start` / `db:stop` | liga e desliga o Supabase local |
| `npm run db:reset` | recria o banco local a partir das migrações e apaga os dados locais |
| `npm run test:db` | roda os testes do banco, do login, da exclusão de conta e da sincronização |

Painel em `http://127.0.0.1:54323` e e-mails de teste em `http://127.0.0.1:54324`. Realtime, Storage e Analytics estão desligados em `config.jsonc`; ligue quando a fase precisar.

## Compatibilidade

Migração só acrescenta, e o banco muda antes do app: a versão anterior precisa continuar funcionando para haver volta. Remover ou renomear leva duas versões. Regras e roteiro em `CONTINGENCIA.md`, na raiz.

`sync_control` é a chave que pausa a sincronização de todos os aparelhos: uma linha só, que `anon` e `authenticated` leem e ninguém altera pela API. Muda-se pelo editor SQL do painel.

O app recebe atualizações pelo EAS Update (`expo-updates`, `runtimeVersion` pela política `appVersion`, canais `preview` e `production` no `eas.json`). O Expo Go não recebe essas atualizações; o ensaio usa um app de teste do canal `preview`.

## Segurança

A chave pública do Supabase vai dentro do app, então qualquer pessoa pode chamar a API. Quem protege os dados é o banco:

- **RLS ativo em toda tabela** do schema `public`, com política por operação.
- **Acesso via `private.is_list_member`**, função `security definer`. Consultar `list_members` direto na política causaria recursão. Compartilhar listas no futuro reaproveita a mesma regra.
- **A leitura de `lists` também aceita `owner_id = auth.uid()`**. O vínculo do dono é criado por trigger depois da inserção; sem essa condição, o próprio `insert` falha ao devolver a linha.
- **Permissão de `update` por coluna.** Impede trocar `owner_id`, mover item entre listas ou forjar `updated_at`.
- **Arquivamento e posição ficam em `list_members`**, e cada pessoa só altera a própria linha. O `insert` em `lists` cria essa linha por trigger; em seguida, o app a atualiza com a posição.
- **Só o dono altera `lists`.** O editor altera itens, supermercados e preços.
- **Update bloqueado pela RLS não dá erro**: devolve zero linhas. Confira o dado, não só a ausência de erro.
- **Sem `delete` para o cliente.** Exclusão é `deleted_at`.
- **Linhas excluídas continuam visíveis nas políticas**, senão a exclusão não chega aos outros aparelhos. A interface é que filtra.
- **A chave `service_role` só existe em Edge Functions.** Nunca em variável `EXPO_PUBLIC_*`, que vai para o pacote do app.

Ao criar uma tabela: chave gerada no cliente, `updated_at` com trigger, índice em `(list_id, updated_at)`, RLS, `grant` explícito, teste com dois usuários.

## Login

- Código por e-mail, Google e Apple. Oferecer Google no iOS costuma exigir uma alternativa como a da Apple; confirme a regra vigente da loja.
- Use o código digitado em vez do link mágico: o link abre outro navegador e perde a sessão do app.
- **E-mail:** `signInWithOtp({ email })` e depois `verifyOtp({ email, token, type: 'email' })`. O código tem 6 dígitos e vale 10 minutos. O primeiro acesso usa o modelo `confirmation`, e os seguintes, `magic_link`; os dois apontam para `templates/code.html`.
- Na nuvem, falta o serviço de envio (SMTP) próprio. O plano gratuito recusa os dois modelos sem ele, e o modelo padrão só traz um link, que o app não usa.
- Não envie o `config.jsonc` inteiro com `config push`: ele tem endereços e limites que só servem no computador. Envie só os ajustes necessários, de uma pasta à parte com `--workdir`, e veja antes com `config diff`.
- O app libera o reenvio após 30 segundos. Na nuvem, o intervalo mínimo entre e-mails (`max_frequency`) está em 30 segundos; um valor maior recusaria o reenvio.
- **Servidor** (`src/utils/supabase-config.ts`): `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_KEY`, com a chave publicável. Sem as duas, em desenvolvimento, usa o Supabase local no computador que serve o app (porta 54321); fora dele, `supabase` é `null` e nada de conta aparece.
- **Sessão** (`src/utils/session-storage.ts`): no `expo-secure-store`, em partes de até 2.000 bytes. O índice fica nos dados comuns, para uma reinstalação no iPhone não reabrir a conta antiga.
- O acesso só é renovado com o app na tela.
- O servidor usa o mesmo código (`otp_expired`) para número errado e vencido, por isso a mensagem cita os dois.

## Edge Functions

`delete-account` é exigida para publicar nas lojas. O app a chama pelo Perfil:

1. Identifique a pessoa pelo token da requisição, nunca por um id enviado no corpo.
2. Apague o usuário com a API administrativa. As tabelas caem em cascata.
3. Responda o mesmo resultado se for chamada de novo (`user_not_found` conta como sucesso).
4. Só depois do sucesso, o app limpa os dados locais daquela conta (`eraseAccount`). Outro celular com a mesma conta passa a pedir novo login e mantém a cópia dele.

Regras gerais: validar a entrada, limitar tempo e repetição, devolver erro curto com código estável. O app traduz o código para português.

## Robô de preços (`collect-prices`)

**Abandonado em 16/12/2026** (a fase 6 passou a usar as notas fiscais). O código fica guardado; não ligue na nuvem. Catálogo igual para todos. O app lê `catalog_stores`, `catalog_products` e `catalog_prices` com ou sem login; só o robô grava, com a chave de serviço. `catalog_sources` (código de cada produto no site) e `catalog_runs` (última tentativa de cada tarefa) nem são lidas pelo app.

| Arquivo em `supabase/functions/collect-prices/` | Papel |
|---|---|
| `chains.ts` | redes autorizadas: endereço VTEX, coleção dos mais vendidos, quantidade |
| `vtex.ts` | busca de produtos e simulação do carrinho, com pausa, limite e prazo |
| `collect.ts` | `refreshProducts` e `collectStore`, sem saber do banco (`CatalogDb`) |
| `db.ts` | gravação no Supabase |
| `index.ts` | Edge Function: confere a senha e trabalha em segundo plano |

- **Duas tarefas**, cada uma numa chamada, para caber nos 150 segundos do plano gratuito: `{"task":"products","chain":"boa"}` (os 500 mais vendidos, por semana) e `{"task":"prices","store":"boa:boa006"}` (preços da loja, por dia). Produto que sai dos mais vendidos continua sendo consultado.
- **Agendamento:** `private.request_price_collection()`, pelo `pg_cron` a cada 15 minutos das 6h às 10h45 de Brasília, pede uma tarefa por vez: produtos primeiro, depois a loja mais atrasada. A que falhou volta após 50 minutos. Nunca há dois pedidos simultâneos ao mesmo site.
- **Educação com o site:** `ListaHubBot/1.0`, 3 segundos entre pedidos, 20 produtos por simulação. No 429, espera o `Retry-After` (ou 30 s), tenta 2 vezes e desiste, gravando o que já veio. Não troque a identificação nem contorne bloqueio: peça liberação ao mercado.
- **Preço indisponível** mantém o último valor com `available = false`; o app não o usa.
- **Só produto por unidade** com GTIN válido. A granel (kg) fica para depois.
- **Ensaio sem gravar:** `node scripts/collect-prices.ts boa 40` (Node 23.6+), tabela em CSV na pasta temporária. Faz pedidos de verdade; não repita em sequência.
- `_shared/barcode.ts` é cópia de `src/utils/barcode.ts` (as funções não importam de `src/`); o teste confere que concordam.

**Ligar na nuvem** (só com pedido do dono): aplicar a migração; `npx supabase functions deploy collect-prices`; criar uma senha longa e guardá-la em `npx supabase secrets set COLLECT_PRICES_SECRET=...`; no editor SQL, `select vault.create_secret('https://<projeto>.supabase.co', 'project_url')` e `select vault.create_secret('<a mesma senha>', 'collect_prices_secret')`. Acompanhar por `select * from public.catalog_runs`. Pausar: `update public.catalog_stores set active = false where chain = 'boa'`.

## Privacidade

Nomes de itens podem revelar saúde (Farmácia) e rotina. Não registre conteúdo de listas em logs, métricas ou relatórios de erro; use ids. Colete só o necessário e permita exportar e excluir.

## Testes

Com dois usuários, A e B, e um visitante sem sessão:

- B não lê, altera nem insere nada nas listas de A, inclusive preços e supermercados.
- Visitante não acessa nenhuma tabela.
- A não consegue mudar `owner_id` nem `list_id`.
- Repetir um `insert` não duplica.
- Excluir a conta remove todas as linhas.

`sync.test.ts` simula dois celulares, com quedas de rede, e roda pelo Jest (`jest.db.config.js`); os demais usam o `node --test`. Ficam em `supabase/tests/`, com o que é comum em `helpers.js`, e usam a API do Supabase local. Sem Docker, rode no CI (tarefa `database`) e diga isso no relato.

## Pendências antes de sincronizar

- **Login da Apple:** ao excluir a conta, a Apple também pede a revogação do acesso. Acrescente em `delete-account` quando esse login existir.
- **Conta excluída apaga as listas compartilhadas por ela.** Decidir na fase 5 se passam para outra pessoa.
