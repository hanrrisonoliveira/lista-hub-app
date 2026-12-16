import { createAppStore } from '@/hooks/use-app-store';
import { closeAccount, eraseAccount, openAccount } from '@/utils/sync/account';
import { startSync, syncOnce, type SyncStatus } from '@/utils/sync/engine';
import { mergeRows, type Rows } from '@/utils/sync/merge';

function newStore() {
  const data = new Map<string, string>();
  return createAppStore({
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  });
}

test('sem conta, nada entra na fila de envio', () => {
  const store = newStore();
  const list = store.getState().createList('market');
  store.getState().addItem(list, { name: 'Arroz' });
  expect(store.getState().outbox).toEqual([]);
});

test('com conta, a fila leva só o que mudou e junta alterações seguidas', () => {
  const store = newStore();
  openAccount(store, 'ana');
  const list = store.getState().createList('home');
  const item = store.getState().addItem(list, { name: 'Lâmpada' });
  store.getState().opsSent(store.getState().outbox);

  store.getState().toggleItem(item);
  store.getState().toggleItem(item);
  store.getState().updateItem(item, { name: 'Lâmpada LED' });
  expect(store.getState().outbox).toMatchObject([
    { table: 'list_items', kind: 'patch', key: { id: item }, fields: { checked_at: null, name: 'Lâmpada LED' } },
  ]);
  store.getState().renameList(list, store.getState().lists[list].name);
  expect(store.getState().outbox).toHaveLength(1);
});

test('corredor, medida e tipo de uma versão mais nova viram valores conhecidos', () => {
  const at = '2026-12-14T10:00:00.123456+00:00';
  const dates = { created_at: at, updated_at: at, deleted_at: null };
  const rows: Rows = {
    lists: [{ id: 'l', type: 'garden', name: 'Jardim', ...dates }],
    list_members: [],
    list_stores: [],
    list_items: [
      { id: 'i', list_id: 'l', name: 'Adubo', quantity: 1, unit: 'bag', category: 'garden', position: 1, due_on: null, checked_at: null, note: null, ...dates },
    ],
    item_prices: [],
    category_preferences: [{ item_name: 'adubo', category: 'garden' }],
  };
  const merged = mergeRows({ lists: {}, items: {}, categoryOverrides: {} }, rows, []);
  expect(merged.lists.l).toMatchObject({ type: 'custom', updatedAt: '2026-12-14T10:00:00.123Z' });
  expect(merged.items.i).toMatchObject({ unit: 'unit', category: 'other' });
  expect(merged.categoryOverrides).toEqual({});
  // Buscar o mesmo de novo não troca os objetos, para a tela não ser redesenhada.
  expect(mergeRows(merged, rows, []).items).toBe(merged.items);
});

test('sem rede, espera cada vez mais entre as tentativas, até 5 minutos', async () => {
  jest.useFakeTimers();
  try {
    const store = newStore();
    openAccount(store, 'ana');
    const getSession = jest.fn().mockResolvedValue({ data: { session: null }, error: { status: 0 } });
    const statuses: SyncStatus[] = [];
    const sync = startSync({ auth: { getSession } } as never, store, (status) => statuses.push(status));
    const advance = (seconds: number) => jest.advanceTimersByTimeAsync(seconds * 1000);
    await advance(0);
    expect(statuses).toEqual(['syncing', 'offline']);
    for (const [wait, calls] of [[4, 1], [1, 2], [9, 2], [1, 3]]) {
      await advance(wait);
      expect(getSession).toHaveBeenCalledTimes(calls);
    }
    await advance(3600);
    const before = getSession.mock.calls.length;
    await advance(300);
    expect(getSession).toHaveBeenCalledTimes(before + 1);
    sync.stop();
    await advance(3600);
    expect(getSession).toHaveBeenCalledTimes(before + 1);
  } finally {
    jest.useRealTimers();
  }
});

/** Servidor de mentira: cada pedido espera a resposta que o teste escolher. */
function fakeServer(userId = 'ana') {
  const requests: { table: string; answer: (status: number, data?: unknown[]) => void }[] = [];
  const query = (table: string) => {
    const promise = new Promise((resolve) => {
      requests.push({
        table,
        answer: (status, data = []) =>
          resolve(status < 400 ? { data, error: null, status } : { data: null, error: { code: String(status) }, status }),
      });
    });
    const chain: Record<string, unknown> = { then: promise.then.bind(promise) };
    for (const method of ['upsert', 'update', 'match', 'select', 'gt', 'or', 'order', 'limit']) chain[method] = () => chain;
    return chain;
  };
  const session = { user: { id: userId } };
  const auth = {
    getSession: jest.fn(async () => ({ data: { session }, error: null })),
    refreshSession: jest.fn(async () => ({ data: { session }, error: null as { status: number } | null })),
  };
  const settle = async () => {
    for (let i = 0; i < 20; i += 1) await Promise.resolve();
  };
  /** Responde tudo o que chegar, até não haver mais pedidos. */
  const answerAll = async (status = 200) => {
    for (await settle(); requests.length; await settle()) requests.shift()!.answer(status);
  };
  return { client: { auth, from: query } as never, auth, requests, settle, answerAll };
}

test('recusa que chega depois da troca de conta não vai para a outra conta', async () => {
  const store = newStore();
  const server = fakeServer();
  openAccount(store, 'ana');
  store.getState().createList('home');
  const sync = syncOnce(server.client, store);
  await server.settle();
  openAccount(store, 'bia');
  await server.answerAll(403);
  await sync;
  expect(store.getState()).toMatchObject({ account: 'bia', rejected: [], outbox: [] });
  openAccount(store, 'ana');
  expect(store.getState().outbox).not.toEqual([]);
});

test('busca parada não mexe na conta que foi fechada e aberta de novo', async () => {
  const store = newStore();
  const server = fakeServer();
  openAccount(store, 'ana');
  const old = startSync(server.client, store);
  await server.settle();
  expect(server.requests).toHaveLength(1);
  old.stop();
  closeAccount(store);
  openAccount(store, 'ana');
  const current = startSync(server.client, store);
  await server.settle();
  expect(server.requests).toHaveLength(1); // A nova espera a antiga terminar.

  // A chave de pausa e as 6 tabelas.
  for (let i = 0; i < 7; i += 1) {
    server.requests.shift()!.answer(200);
    await server.settle();
  }
  // A antiga terminou sem marcar a conta como em dia, e a nova começou pela busca completa.
  expect(store.getState().pulledAt).toBeNull();
  expect(server.requests).toHaveLength(1);
  await server.answerAll();
  expect(store.getState().pulledAt).not.toBeNull();
  current.stop();
});

test('acesso vencido é renovado uma vez; se não der, pede para entrar de novo', async () => {
  const store = newStore();
  const server = fakeServer();
  openAccount(store, 'ana');
  const sync = syncOnce(server.client, store);
  await server.settle();
  server.requests.shift()!.answer(401);
  await server.answerAll();
  await sync;
  expect(server.auth.refreshSession).toHaveBeenCalledTimes(1);
  expect(store.getState().pulledAt).not.toBeNull();

  for (const [status, reason] of [[400, 'signed-out'], [0, 'retry']] as const) {
    server.auth.refreshSession.mockResolvedValueOnce({ data: { session: null as never }, error: { status } });
    const refused = expect(syncOnce(server.client, store)).rejects.toMatchObject({ reason });
    await server.answerAll(401);
    await refused;
  }
});

test('com a sincronização pausada no servidor, nada é enviado e o app confere de novo em 5 minutos', async () => {
  jest.useFakeTimers();
  try {
    const store = newStore();
    const server = fakeServer();
    openAccount(store, 'ana');
    store.getState().createList('home');
    const statuses: SyncStatus[] = [];
    const sync = startSync(server.client, store, (status) => statuses.push(status));
    await server.settle();
    expect(server.requests.map((r) => r.table)).toEqual(['sync_control']);
    server.requests.shift()!.answer(200, [{ paused: true }]);
    await server.settle();
    expect(statuses).toEqual(['syncing', 'paused']);
    expect(server.requests).toEqual([]);

    // Mudanças feitas na pausa esperam a próxima conferência.
    store.getState().createList('tasks');
    await jest.advanceTimersByTimeAsync(299_000);
    expect(server.requests).toEqual([]);
    await jest.advanceTimersByTimeAsync(1_000);
    expect(server.requests.map((r) => r.table)).toEqual(['sync_control']);
    await server.answerAll();
    expect(statuses[statuses.length - 1]).toBe('idle');
    expect(store.getState().outbox).toEqual([]);
    sync.stop();
  } finally {
    jest.useRealTimers();
  }
});

test('banco sem a chave de pausa sincroniza normalmente', async () => {
  const store = newStore();
  const server = fakeServer();
  openAccount(store, 'ana');
  const sync = syncOnce(server.client, store);
  await server.settle();
  server.requests.shift()!.answer(404);
  await server.answerAll();
  await sync;
  expect(store.getState().pulledAt).not.toBeNull();
});

test('excluir a conta apaga as listas que ainda estavam indo para ela; sair as mantém', () => {
  const store = newStore();
  store.getState().createList('home');
  openAccount(store, 'ana');
  closeAccount(store);
  expect(Object.keys(store.getState().lists)).toHaveLength(1);

  openAccount(store, 'ana');
  eraseAccount(store);
  expect(store.getState()).toMatchObject({ account: null, lists: {}, outbox: [] });

  // Outra conta pode receber listas novas.
  store.getState().createList('tasks');
  openAccount(store, 'bia');
  expect(Object.keys(store.getState().lists)).toHaveLength(1);
});

test('sem produto nem loja ligados, nada de novo vai para o servidor', () => {
  // Assim o app funciona com um banco que ainda não tem essas colunas.
  const store = newStore();
  openAccount(store, 'ana');
  const list = store.getState().createList('market');
  const item = store.getState().addItem(list, { name: 'Arroz', prices: [2590, null, null] });
  store.getState().updateItem(item, { name: 'Arroz 5 kg' });
  const fields = store.getState().outbox.flatMap((op) => Object.keys(op.fields));
  expect(fields).not.toContain('barcode');
  expect(fields).not.toContain('store_id');
});

test('produto e lojas ligados entram na fila só quando mudam', () => {
  const store = newStore();
  openAccount(store, 'ana');
  const list = store.getState().createList('market');
  store.getState().opsSent(store.getState().outbox);
  store.getState().setStoreIds(list, ['boa:boa006', null, null]);
  const item = store.getState().addItem(list, { name: 'Coca-Cola', barcode: '07894900011517' });
  expect(store.getState().outbox).toMatchObject([
    { table: 'list_stores', kind: 'patch', key: { list_id: list, slot: 1 }, fields: { store_id: 'boa:boa006' } },
    { table: 'list_stores', kind: 'patch', key: { list_id: list, slot: 2 }, fields: { store_id: null } },
    { table: 'list_stores', kind: 'patch', key: { list_id: list, slot: 3 }, fields: { store_id: null } },
    { table: 'list_items', kind: 'insert', key: { id: item }, fields: { barcode: '07894900011517' } },
  ]);
});

test('coluna tirada da comparação entra na fila; sem nenhuma tirada, o campo não vai', () => {
  const store = newStore();
  openAccount(store, 'ana');
  const list = store.getState().createList('market');
  expect(store.getState().outbox.flatMap((op) => Object.keys(op.fields))).not.toContain('in_use');
  store.getState().opsSent(store.getState().outbox);
  store.getState().setStoreInUse(list, 2, false);
  expect(store.getState().outbox).toMatchObject([
    { table: 'list_stores', kind: 'patch', key: { list_id: list, slot: 1 }, fields: { in_use: true } },
    { table: 'list_stores', kind: 'patch', key: { list_id: list, slot: 2 }, fields: { in_use: true } },
    { table: 'list_stores', kind: 'patch', key: { list_id: list, slot: 3 }, fields: { in_use: false } },
  ]);
});
