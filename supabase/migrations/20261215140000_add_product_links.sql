-- Busca de produtos (fase 6): o produto escolhido para o item e a loja de cada coluna de preço.
-- Só acrescenta colunas opcionais: as versões anteriores do app continuam funcionando (CONTINGENCIA.md).

-- GTIN com 14 dígitos, como `normalizeBarcode` grava.
alter table public.list_items
  add column barcode text check (barcode ~ '^[0-9]{14}$');

-- Loja do catálogo, como 'boa:boa006'.
alter table public.list_stores
  add column store_id text check (store_id ~ '^[a-z0-9_-]{1,30}:[A-Za-z0-9_-]{1,40}$');

grant update (barcode) on public.list_items to authenticated;
grant update (store_id) on public.list_stores to authenticated;
