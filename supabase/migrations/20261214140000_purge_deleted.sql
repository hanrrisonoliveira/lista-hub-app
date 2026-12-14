-- Apaga de vez o que foi excluído há mais de 90 dias. Até lá a linha fica,
-- para os outros aparelhos saberem da exclusão.

create extension if not exists pg_cron;

-- O prazo conta por updated_at, gravado pelo servidor: deleted_at vem do celular,
-- e um relógio errado apagaria a linha antes da hora.
create function private.purge_deleted()
returns void language sql set search_path = ''
as $$
  delete from public.lists
    where deleted_at is not null and updated_at < now() - interval '90 days';
  delete from public.list_items
    where deleted_at is not null and updated_at < now() - interval '90 days';
$$;
revoke all on function private.purge_deleted() from public;

-- Todo dia às 3h17 de Brasília (6h17 UTC).
select cron.schedule('purge-deleted', '17 6 * * *', 'select private.purge_deleted()');
