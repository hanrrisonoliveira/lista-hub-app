import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';

import { admin, fails, newUser, ok, removeUsers, visitor } from './helpers.js';

const TABLES = ['lists', 'list_members', 'list_stores', 'list_items', 'item_prices'];
const DENIED = '42501';
const FOREIGN_KEY = '23503';
const CHECK = '23514';
const NOT_NULL = '23502';

/** Lista com um supermercado, um item e um preço. */
async function newList({ db }) {
  const list = randomUUID();
  const item = randomUUID();
  await ok(db.from('lists').insert({ id: list, type: 'market', name: 'Mercado' }).select());
  await ok(db.from('list_stores').insert({ list_id: list, slot: 1, name: 'Mercado 1' }));
  await ok(db.from('list_items').insert({ id: item, list_id: list, name: 'Arroz' }));
  await ok(db.from('item_prices').insert({ item_id: item, list_id: list, slot: 1, unit_price_cents: 2590 }));
  return { list, item };
}

/** Tudo o que existe de uma lista, lido sem as regras de acesso. */
async function snapshot(list) {
  const rows = {};
  for (const table of TABLES) {
    rows[table] = await ok(admin.from(table).select().eq(table === 'lists' ? 'id' : 'list_id', list));
  }
  return rows;
}

const share = (list, user) =>
  ok(admin.from('list_members').insert({ list_id: list, user_id: user.id, role: 'editor' }));

let ana;
let bruno;
before(async () => {
  ana = await newUser();
  bruno = await newUser();
});
after(removeUsers);

test('a dona lê tudo o que criou', async () => {
  const { list } = await newList(ana);
  for (const table of TABLES) {
    const rows = await ok(ana.db.from(table).select().eq(table === 'lists' ? 'id' : 'list_id', list));
    assert.equal(rows.length, 1, table);
  }
});

test('visitante sem conta não acessa nenhuma tabela', async () => {
  for (const table of TABLES) {
    await fails(visitor.from(table).select(), DENIED);
    await fails(visitor.from(table).insert({}), DENIED);
  }
});

test('outra pessoa não lê, não altera e não insere nada', async () => {
  const { list, item } = await newList(ana);
  const original = await snapshot(list);

  for (const table of TABLES) {
    const rows = await ok(bruno.db.from(table).select().eq(table === 'lists' ? 'id' : 'list_id', list));
    assert.deepEqual(rows, [], table);
  }

  // A alteração bloqueada pela regra de linha não dá erro: apenas não encontra nada.
  await ok(bruno.db.from('lists').update({ name: 'Invadida' }).eq('id', list));
  await ok(bruno.db.from('list_members').update({ position: 9 }).eq('list_id', list));
  await ok(bruno.db.from('list_stores').update({ name: 'Invadido' }).eq('list_id', list));
  await ok(bruno.db.from('list_items').update({ name: 'Invadido' }).eq('id', item));
  await ok(bruno.db.from('item_prices').update({ unit_price_cents: 1 }).eq('item_id', item));

  await fails(bruno.db.from('list_stores').insert({ list_id: list, slot: 2, name: 'X' }), DENIED);
  await fails(bruno.db.from('list_items').insert({ id: randomUUID(), list_id: list, name: 'X' }), DENIED);
  await fails(
    bruno.db.from('item_prices').insert({ item_id: item, list_id: list, slot: 2, unit_price_cents: 1 }),
    DENIED,
  );
  await fails(
    bruno.db.from('list_members').insert({ list_id: list, user_id: bruno.id, role: 'editor' }),
    DENIED,
  );

  assert.deepEqual(await snapshot(list), original);
});

test('ninguém cria lista em nome de outra pessoa', async () => {
  await fails(
    bruno.db.from('lists').insert({ id: randomUUID(), type: 'tasks', name: 'X', owner_id: ana.id }),
    DENIED,
  );
});

test('nem a dona muda os campos protegidos ou apaga de vez', async () => {
  const { list, item } = await newList(ana);
  const other = await newList(ana);
  const past = '2020-01-01T00:00:00Z';

  await fails(ana.db.from('lists').update({ owner_id: bruno.id }).eq('id', list), DENIED);
  await fails(ana.db.from('lists').update({ updated_at: past }).eq('id', list), DENIED);
  await fails(ana.db.from('list_members').update({ role: 'editor' }).eq('list_id', list), DENIED);
  await fails(ana.db.from('list_items').update({ list_id: other.list }).eq('id', item), DENIED);
  await fails(ana.db.from('item_prices').update({ source: 'auto' }).eq('item_id', item), DENIED);
  for (const table of TABLES) {
    await fails(ana.db.from(table).delete().eq(table === 'lists' ? 'id' : 'list_id', list), DENIED);
  }
});

test('preço não aponta para item de outra lista nem aceita zero', async () => {
  const { list, item } = await newList(ana);
  const other = await newList(ana);
  const price = { item_id: item, slot: 2, unit_price_cents: 100 };
  await fails(ana.db.from('item_prices').insert({ ...price, list_id: other.list }), FOREIGN_KEY);
  await fails(ana.db.from('item_prices').insert({ ...price, list_id: list, unit_price_cents: 0 }), CHECK);
});

test('repetir um envio não duplica nem sobrescreve', async () => {
  const { list, item } = await newList(ana);
  const repeat = (table, row) => ok(ana.db.from(table).upsert(row, { ignoreDuplicates: true }));
  await repeat('lists', { id: list, type: 'market', name: 'Outro nome' });
  await repeat('list_items', { id: item, list_id: list, name: 'Outro nome' });
  await repeat('list_stores', { list_id: list, slot: 1, name: 'Outro nome' });
  await repeat('item_prices', { item_id: item, list_id: list, slot: 1, unit_price_cents: 1 });

  const rows = await snapshot(list);
  for (const table of TABLES) assert.equal(rows[table].length, 1, table);
  assert.equal(rows.lists[0].name, 'Mercado');
  assert.equal(rows.item_prices[0].unit_price_cents, 2590);
});

test('excluída continua legível, para avisar os outros aparelhos, e pode ser restaurada', async () => {
  const { list } = await newList(ana);
  const query = () => ana.db.from('lists').select('deleted_at, updated_at').eq('id', list).single();
  const created = await ok(query());

  await ok(ana.db.from('lists').update({ deleted_at: new Date().toISOString() }).eq('id', list));
  const deleted = await ok(query());
  assert.ok(deleted.deleted_at);
  assert.ok(deleted.updated_at > created.updated_at);

  await ok(ana.db.from('lists').update({ deleted_at: null }).eq('id', list));
  assert.equal((await ok(query())).deleted_at, null);
});

test('quem foi convidado edita os itens, mas não a lista', async () => {
  const { list, item } = await newList(ana);
  await share(list, bruno);

  await ok(bruno.db.from('list_items').update({ checked_at: new Date().toISOString() }).eq('id', item));
  await ok(bruno.db.from('list_items').insert({ id: randomUUID(), list_id: list, name: 'Feijão' }));
  await ok(bruno.db.from('lists').update({ name: 'Outro nome', deleted_at: new Date().toISOString() }).eq('id', list));

  const rows = await snapshot(list);
  assert.equal(rows.list_items.length, 2);
  assert.ok(rows.list_items.find((i) => i.id === item).checked_at);
  assert.equal(rows.lists[0].name, 'Mercado');
  assert.equal(rows.lists[0].deleted_at, null);
});

test('arquivar e ordenar valem só para quem fez', async () => {
  const { list } = await newList(ana);
  await share(list, bruno);
  await ok(
    ana.db.from('list_members').update({ archived_at: new Date().toISOString(), position: 5 }).eq('list_id', list),
  );

  const { list_members: members } = await snapshot(list);
  const of = (user) => members.find((m) => m.user_id === user.id);
  assert.ok(of(ana).archived_at);
  assert.equal(of(ana).position, 5);
  assert.equal(of(bruno).archived_at, null);
  assert.equal(of(bruno).position, 0);
});

test('excluir a conta apaga todas as linhas da pessoa', async () => {
  const carla = await newUser();
  const { list } = await newList(carla);
  assert.ifError((await admin.auth.admin.deleteUser(carla.id)).error);
  const rows = await snapshot(list);
  for (const table of TABLES) assert.deepEqual(rows[table], [], table);
});

test('o corredor escolhido é só de quem escolheu e sai junto com a conta', async () => {
  const davi = await newUser();
  const table = 'category_preferences';
  const row = { item_name: 'leite de coco', category: 'drinks' };
  await ok(davi.db.from(table).insert(row));
  await ok(davi.db.from(table).upsert(row, { onConflict: 'user_id,item_name', ignoreDuplicates: true }));
  await ok(davi.db.from(table).update({ category: 'pantry' }).eq('item_name', row.item_name));

  assert.deepEqual(await ok(bruno.db.from(table).select()), []);
  await ok(bruno.db.from(table).update({ category: 'pet' }).eq('user_id', davi.id));
  await fails(bruno.db.from(table).insert({ ...row, item_name: 'x', user_id: davi.id }), DENIED);
  await fails(davi.db.from(table).update({ user_id: bruno.id }).eq('item_name', row.item_name), DENIED);
  await fails(davi.db.from(table).delete().eq('item_name', row.item_name), DENIED);
  await fails(visitor.from(table).select(), DENIED);
  await fails(visitor.from(table).insert(row), DENIED);

  const rows = () => ok(admin.from(table).select().eq('user_id', davi.id));
  assert.deepEqual((await rows()).map((r) => r.category), ['pantry']);
  assert.ifError((await admin.auth.admin.deleteUser(davi.id)).error);
  assert.deepEqual(await rows(), []);
});

test('qualquer aparelho lê a chave que pausa a sincronização, mas ninguém a muda pelo app', async () => {
  const table = 'sync_control';
  for (const db of [visitor, bruno.db]) {
    assert.deepEqual(await ok(db.from(table).select('paused')), [{ paused: false }]);
    await fails(db.from(table).update({ paused: true }).eq('id', true), DENIED);
    await fails(db.from(table).insert({ id: false }), DENIED);
    await fails(db.from(table).delete().eq('id', true), DENIED);
  }
});

test('produto e loja ligados aceitam só o formato certo, e só quem participa muda', async () => {
  const { list, item } = await newList(ana);
  await ok(ana.db.from('list_items').update({ barcode: '07894900011517' }).eq('id', item));
  await ok(ana.db.from('list_stores').update({ store_id: 'boa:boa006' }).eq('list_id', list));
  await fails(ana.db.from('list_items').update({ barcode: '7894900011517' }).eq('id', item), CHECK);
  await fails(ana.db.from('list_stores').update({ store_id: 'Boa Supermercados' }).eq('list_id', list), CHECK);

  await ok(bruno.db.from('list_items').update({ barcode: '00000096385074' }).eq('id', item));
  await ok(bruno.db.from('list_stores').update({ store_id: 'x:y' }).eq('list_id', list));
  const rows = await snapshot(list);
  assert.equal(rows.list_items[0].barcode, '07894900011517');
  assert.equal(rows.list_stores[0].store_id, 'boa:boa006');
});

test('coluna começa na comparação, e só quem participa a tira', async () => {
  const { list } = await newList(ana);
  assert.equal((await snapshot(list)).list_stores[0].in_use, true);

  await fails(ana.db.from('list_stores').update({ in_use: null }).eq('list_id', list), NOT_NULL);
  await ok(bruno.db.from('list_stores').update({ in_use: false }).eq('list_id', list));
  assert.equal((await snapshot(list)).list_stores[0].in_use, true);

  await ok(ana.db.from('list_stores').update({ in_use: false }).eq('list_id', list));
  assert.equal((await snapshot(list)).list_stores[0].in_use, false);
});
