import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, test } from 'node:test';

import { newUser, ok, removeUsers, sql } from './helpers.mjs';

after(removeUsers);

test('a limpeza apaga só o que foi excluído há mais de 90 dias', async () => {
  const { db } = await newUser();
  const [expired, recent, active, wrongClock] = Array.from({ length: 4 }, () => randomUUID());
  const [expiredItem, activeItem] = [randomUUID(), randomUUID()];
  for (const id of [expired, recent, active, wrongClock]) {
    await ok(db.from('lists').insert({ id, type: 'home', name: 'Casa' }));
  }
  for (const id of [expiredItem, activeItem]) {
    await ok(db.from('list_items').insert({ id, list_id: active, name: 'Lâmpada' }));
  }
  // Excluída agora por um celular com a data errada: ainda precisa chegar aos outros aparelhos.
  await ok(db.from('lists').update({ deleted_at: '2020-01-01T00:00:00Z' }).eq('id', wrongClock));

  // Só sem os triggers dá para gravar uma alteração antiga.
  sql(`
    set session_replication_role = replica;
    update public.lists set deleted_at = now(), updated_at = now() - interval '91 days' where id = '${expired}';
    update public.lists set deleted_at = now(), updated_at = now() - interval '89 days' where id = '${recent}';
    update public.lists set updated_at = now() - interval '400 days' where id = '${active}';
    update public.list_items set deleted_at = now(), updated_at = now() - interval '91 days' where id = '${expiredItem}';
    update public.list_items set updated_at = now() - interval '400 days' where id = '${activeItem}';
    set session_replication_role = origin;
  `);
  // Executa o mesmo comando que está agendado.
  sql(sql("select command from cron.job where jobname = 'purge-deleted' and active"));

  const ids = (rows) => rows.map((row) => row.id).sort();
  assert.deepEqual(ids(await ok(db.from('lists').select('id'))), [recent, active, wrongClock].sort());
  assert.deepEqual(ids(await ok(db.from('list_items').select('id'))), [activeItem]);
});
