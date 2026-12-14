-- Corredor escolhido pela pessoa para um produto. É de cada pessoa, não da lista.

create table public.category_preferences (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Nome normalizado pelo app: minúsculas, sem acento.
  item_name text not null check (char_length(btrim(item_name)) between 1 and 120),
  category text not null check (char_length(category) between 1 and 40),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, item_name)
);

create index on public.category_preferences (user_id, updated_at);

create trigger touch before insert or update on public.category_preferences
  for each row execute function private.touch_updated_at();

alter table public.category_preferences enable row level security;

create policy preferences_select on public.category_preferences for select to authenticated
  using (user_id = (select auth.uid()));
create policy preferences_insert on public.category_preferences for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy preferences_update on public.category_preferences for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on public.category_preferences from anon, authenticated;
grant select, insert on public.category_preferences to authenticated;
grant update (category) on public.category_preferences to authenticated;
