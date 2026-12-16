-- Catálogo de preços dos mercados (fase 6, etapa 2). Gravado só pelo robô de coleta (Edge Function
-- collect-prices, com a chave de serviço); qualquer pessoa lê, com ou sem conta.
-- Só acrescenta tabelas: as versões anteriores do app continuam funcionando (CONTINGENCIA.md).

create table public.catalog_stores (
  -- Mesmo formato de list_stores.store_id, como 'boa:boa006'. A parte depois de ':' é a loja no site.
  id text primary key check (id ~ '^[a-z0-9_-]{1,30}:[A-Za-z0-9_-]{1,40}$'),
  chain text not null check (chain ~ '^[a-z0-9_-]{1,30}$'),
  name text not null check (char_length(name) between 1 and 80),
  city text not null check (char_length(city) between 1 and 80),
  -- CEP que o site usa para escolher esta loja.
  postal_code text not null check (postal_code ~ '^[0-9]{8}$'),
  active boolean not null default true,
  updated_at timestamptz not null default now(),
  check (split_part(id, ':', 1) = chain)
);

create table public.catalog_products (
  -- GTIN com 14 dígitos, como normalizeBarcode grava.
  barcode text primary key check (barcode ~ '^[0-9]{14}$'),
  name text not null check (char_length(name) between 1 and 200),
  updated_at timestamptz not null default now()
);

create table public.catalog_prices (
  store_id text not null references public.catalog_stores on delete cascade,
  barcode text not null references public.catalog_products on delete cascade,
  unit text not null default 'unit' check (unit in ('unit', 'kg', 'liter', 'dozen', 'pack')),
  -- Preço por medida, em centavos, com as promoções da loja.
  price_cents integer not null check (price_cents > 0),
  -- Indisponível guarda o último preço visto, mas o app não o usa.
  available boolean not null default true,
  -- Quando o robô consultou. O app descarta preço antigo (SITE_PRICE_MAX_DAYS).
  seen_at timestamptz not null,
  updated_at timestamptz not null default now(),
  primary key (store_id, barcode)
);
create index catalog_prices_updated_at on public.catalog_prices (updated_at);
create index catalog_prices_barcode on public.catalog_prices (barcode);

-- Código de cada produto no site de cada rede. Só o robô usa.
create table public.catalog_sources (
  chain text not null check (chain ~ '^[a-z0-9_-]{1,30}$'),
  sku text not null check (char_length(sku) between 1 and 40),
  barcode text not null references public.catalog_products on delete cascade,
  updated_at timestamptz not null default now(),
  primary key (chain, sku)
);

-- Última tarefa pedida ao robô e o resultado: 'products:boa' (lista de produtos da rede) ou
-- 'prices:boa:boa006' (preços de uma loja). Serve para o agendamento e para conferir a coleta.
create table public.catalog_runs (
  target text primary key check (target ~ '^(products|prices):[A-Za-z0-9_:-]{1,72}$'),
  requested_at timestamptz,
  -- Última vez que a tarefa terminou sem erro.
  succeeded_at timestamptz,
  -- Resumo da última tentativa: contagens e código do erro, sem conteúdo do site.
  result jsonb,
  updated_at timestamptz not null default now()
);

create trigger touch before insert or update on public.catalog_stores
  for each row execute function private.touch_updated_at();
create trigger touch before insert or update on public.catalog_products
  for each row execute function private.touch_updated_at();
create trigger touch before insert or update on public.catalog_prices
  for each row execute function private.touch_updated_at();
create trigger touch before insert or update on public.catalog_sources
  for each row execute function private.touch_updated_at();
create trigger touch before insert or update on public.catalog_runs
  for each row execute function private.touch_updated_at();

alter table public.catalog_stores enable row level security;
alter table public.catalog_products enable row level security;
alter table public.catalog_prices enable row level security;
alter table public.catalog_sources enable row level security;
alter table public.catalog_runs enable row level security;

-- O catálogo é igual para todos e não depende de login.
create policy catalog_stores_select on public.catalog_stores for select to anon, authenticated using (true);
create policy catalog_products_select on public.catalog_products for select to anon, authenticated using (true);
create policy catalog_prices_select on public.catalog_prices for select to anon, authenticated using (true);

revoke all on public.catalog_stores, public.catalog_products, public.catalog_prices, public.catalog_sources,
  public.catalog_runs from anon, authenticated;
grant select on public.catalog_stores, public.catalog_products, public.catalog_prices to anon, authenticated;

-- Lojas do Boa que entregam pelo site. O CEP é um dos atendidos por cada uma.
insert into public.catalog_stores (id, chain, name, city, postal_code) values
  ('boa:boa006', 'boa', 'Boa Osmundo Pellegrini', 'Jundiaí', '13201000'),
  ('boa:boa008', 'boa', 'Boa Várzea Paulista', 'Várzea Paulista', '13220000');

-- Agendamento --------------------------------------------------------------------------------
-- A cada 15 minutos, de manhã, o banco pede ao robô uma tarefa por vez, para nunca consultar o
-- mesmo site em paralelo: primeiro a lista de produtos de cada rede (uma vez por semana), depois os
-- preços de cada loja (uma vez por dia). Tarefa que falhou é pedida de novo depois de 50 minutos.
-- Fica parado enquanto o Vault não tiver 'project_url' (https://<projeto>.supabase.co) e
-- 'collect_prices_secret' (o mesmo valor do segredo COLLECT_PRICES_SECRET das funções).
-- Como ligar: references/backend.md, na skill.

create extension if not exists pg_net;

create function private.request_price_collection()
returns text language plpgsql security definer set search_path = ''
as $$
declare
  base_url text;
  secret text;
  next_target text;
  next_body jsonb;
begin
  select decrypted_secret into base_url from vault.decrypted_secrets where name = 'project_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name = 'collect_prices_secret';
  if base_url is null or secret is null then
    return null;
  end if;

  with targets as (
    select 'products:' || c.chain as target, jsonb_build_object('task', 'products', 'chain', c.chain) as body,
           interval '7 days' as every, 0 as priority
      from (select distinct chain from public.catalog_stores where active) c
    union all
    select 'prices:' || s.id, jsonb_build_object('task', 'prices', 'store', s.id), interval '20 hours', 1
      from public.catalog_stores s
      where s.active and exists (select 1 from public.catalog_sources src where src.chain = s.chain)
  )
  select t.target, t.body into next_target, next_body
    from targets t left join public.catalog_runs r on r.target = t.target
    where (r.succeeded_at is null or r.succeeded_at < now() - t.every)
      and (r.requested_at is null or r.requested_at < now() - interval '50 minutes')
    order by t.priority, r.succeeded_at nulls first, t.target
    limit 1;
  if next_target is null then
    return null;
  end if;

  insert into public.catalog_runs (target, requested_at) values (next_target, now())
    on conflict (target) do update set requested_at = excluded.requested_at;
  perform net.http_post(
    url := base_url || '/functions/v1/collect-prices',
    headers := jsonb_build_object('Authorization', 'Bearer ' || secret, 'Content-Type', 'application/json'),
    body := next_body,
    timeout_milliseconds := 10000
  );
  return next_target;
end;
$$;
revoke all on function private.request_price_collection() from public;

-- Das 6h às 10h45 de Brasília (9h às 13h45 UTC), depois de os mercados atualizarem as promoções do dia.
select cron.schedule('collect-prices', '*/15 9-13 * * *', 'select private.request_price_collection()');
