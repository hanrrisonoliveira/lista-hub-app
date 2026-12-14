import { createAppStore } from '@/hooks/use-app-store';
import { openAccount } from '@/utils/sync/account';
import { startSync, type SyncStatus } from '@/utils/sync/engine';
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
