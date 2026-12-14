-- Listas, participantes, supermercados, itens e preços.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- Tabelas --------------------------------------------------------------------

create table public.lists (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type text not null check (type in ('market', 'pharmacy', 'tasks', 'home', 'travel', 'custom')),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Posição no Início e arquivamento são de cada pessoa, não da lista.
create table public.list_members (
  list_id uuid not null references public.lists (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'editor')),
  position double precision not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (list_id, user_id)
);

create table public.list_stores (
  list_id uuid not null references public.lists (id) on delete cascade,
  slot smallint not null check (slot between 1 and 3),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  updated_at timestamptz not null default now(),
  primary key (list_id, slot)
);

create table public.list_items (
  id uuid primary key,
  list_id uuid not null references public.lists (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  quantity numeric(10, 3) not null default 1 check (quantity > 0),
  unit text not null default 'unit' check (unit in ('unit', 'kg', 'liter', 'dozen', 'pack')),
  note text check (char_length(note) <= 500),
  category text check (char_length(category) <= 40),
  due_on date,
  checked_at timestamptz,
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, list_id)
);

-- A chave estrangeira composta impede preço de um item apontar para outra lista.
create table public.item_prices (
  item_id uuid not null,
  list_id uuid not null,
  slot smallint not null check (slot between 1 and 3),
  unit_price_cents integer check (unit_price_cents > 0),
  source text not null default 'manual' check (source = 'manual'),
  updated_at timestamptz not null default now(),
  primary key (item_id, slot),
  foreign key (item_id, list_id) references public.list_items (id, list_id) on delete cascade
);

create index on public.lists (owner_id, updated_at);
create index on public.list_members (user_id, updated_at);
create index on public.list_stores (list_id, updated_at);
create index on public.list_items (list_id, updated_at);
create index on public.item_prices (list_id, updated_at);

-- Funções e triggers -----------------------------------------------------------

create function private.is_list_member(target_list uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.list_members m
    where m.list_id = target_list and m.user_id = (select auth.uid())
  );
$$;
revoke all on function private.is_list_member(uuid) from public;
grant execute on function private.is_list_member(uuid) to authenticated;

create function private.touch_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create function private.add_list_owner()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.list_members (list_id, user_id, role)
  values (new.id, new.owner_id, 'owner');
  return new;
end;
$$;

create trigger touch before insert or update on public.lists
  for each row execute function private.touch_updated_at();
create trigger touch before insert or update on public.list_members
  for each row execute function private.touch_updated_at();
create trigger touch before insert or update on public.list_stores
  for each row execute function private.touch_updated_at();
create trigger touch before insert or update on public.list_items
  for each row execute function private.touch_updated_at();
create trigger touch before insert or update on public.item_prices
  for each row execute function private.touch_updated_at();
create trigger add_owner after insert on public.lists
  for each row execute function private.add_list_owner();

-- RLS --------------------------------------------------------------------------

alter table public.lists enable row level security;
alter table public.list_members enable row level security;
alter table public.list_stores enable row level security;
alter table public.list_items enable row level security;
alter table public.item_prices enable row level security;

create policy lists_select on public.lists for select to authenticated
  using (owner_id = (select auth.uid()) or private.is_list_member(id));
create policy lists_insert on public.lists for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy lists_update on public.lists for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create policy members_select on public.list_members for select to authenticated
  using (user_id = (select auth.uid()));
create policy members_update on public.list_members for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy stores_select on public.list_stores for select to authenticated
  using (private.is_list_member(list_id));
create policy stores_insert on public.list_stores for insert to authenticated
  with check (private.is_list_member(list_id));
create policy stores_update on public.list_stores for update to authenticated
  using (private.is_list_member(list_id)) with check (private.is_list_member(list_id));

create policy items_select on public.list_items for select to authenticated
  using (private.is_list_member(list_id));
create policy items_insert on public.list_items for insert to authenticated
  with check (private.is_list_member(list_id));
create policy items_update on public.list_items for update to authenticated
  using (private.is_list_member(list_id)) with check (private.is_list_member(list_id));

create policy prices_select on public.item_prices for select to authenticated
  using (private.is_list_member(list_id));
create policy prices_insert on public.item_prices for insert to authenticated
  with check (private.is_list_member(list_id));
create policy prices_update on public.item_prices for update to authenticated
  using (private.is_list_member(list_id)) with check (private.is_list_member(list_id));

-- Permissões: sem delete, e update só nas colunas editáveis ---------------------

revoke all on public.lists, public.list_members, public.list_stores,
  public.list_items, public.item_prices from anon, authenticated;

grant select on public.lists, public.list_members, public.list_stores,
  public.list_items, public.item_prices to authenticated;
grant insert on public.lists, public.list_stores, public.list_items,
  public.item_prices to authenticated;

grant update (name, type, deleted_at) on public.lists to authenticated;
grant update (position, archived_at) on public.list_members to authenticated;
grant update (name) on public.list_stores to authenticated;
grant update (name, quantity, unit, note, category, due_on, checked_at, position, deleted_at)
  on public.list_items to authenticated;
grant update (unit_price_cents) on public.item_prices to authenticated;
