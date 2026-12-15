-- Chave para pausar a sincronização de todos os aparelhos sem publicar o app (CONTINGENCIA.md).
-- Pausar:  update public.sync_control set paused = true;
-- Voltar:  update public.sync_control set paused = false;
-- Com ela ligada, o app não envia nem busca nada e avisa que o salvamento está pausado.
-- As listas continuam no celular e são enviadas quando a chave é desligada.

create table public.sync_control (
  -- Uma linha só.
  id boolean primary key default true check (id),
  paused boolean not null default false,
  updated_at timestamptz not null default now()
);

create trigger touch before update on public.sync_control
  for each row execute function private.touch_updated_at();

insert into public.sync_control default values;

alter table public.sync_control enable row level security;

-- O app consulta antes de entrar, e o aparelho pode estar com o acesso vencido.
create policy sync_control_select on public.sync_control for select to anon, authenticated
  using (true);

revoke all on public.sync_control from anon, authenticated;
grant select on public.sync_control to anon, authenticated;
