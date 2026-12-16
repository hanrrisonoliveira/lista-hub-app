import { receiptsKey, storageKey } from '@/utils/account/device-storage';
import { parseReceiptPage } from '@/utils/receipts/receipt';
import { storeIdFor } from '@/utils/receipts/receipt-data';
import { KEY, tabsPage } from '@/utils/receipts/receipt-test-pages';
import { closeAccount, openAccount } from '@/utils/sync/account';

import { createAppStore } from './use-app-store';

const STORE = storeIdFor('12345678000195');

function phone() {
  const data = new Map<string, string>();
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
  return { data, storage, app: createAppStore(storage) };
}

function receipt() {
  const result = parseReceiptPage(tabsPage());
  if (!result.ok) throw new Error('a página de exemplo não foi lida');
  return result.receipt;
}

test('sem login, nada é guardado', () => {
  const { app, data } = phone();
  const receipts = app.receipts.getState();
  expect(receipts.saveReceipt(KEY, receipt())).toEqual({ status: 'needs-account' });
  expect(receipts.addStore('Sacolão')).toBeNull();
  receipts.linkProduct('Banana', STORE, { barcode: null, storeCode: '77' });
  expect(app.receipts.getState()).toMatchObject({ receipts: {}, stores: {}, links: {} });
  expect([...data.keys()].some((key) => key.endsWith(':receipts'))).toBe(false);
});

test('guarda a nota numa gravação separada das listas, sem repetir', () => {
  const { app, data } = phone();
  openAccount(app, 'ana');
  const receipts = app.receipts;
  expect(receipts.getState().saveReceipt(KEY, receipt())).toEqual({ status: 'added', storeId: STORE, newStore: true });
  expect(receipts.getState().saveReceipt(KEY, receipt()).status).toBe('duplicate');
  expect(Object.keys(receipts.getState().receipts)).toEqual([KEY]);

  const saved = JSON.parse(data.get(receiptsKey(storageKey('ana'))) ?? '{}');
  expect(saved.state.stores[STORE].name).toBe('Mercado Exemplo');
  // As listas não carregam as notas.
  expect(data.get(storageKey('ana')) ?? '').not.toContain(KEY);
});

test('lojas: renomear, escolher o tipo, criar à mão e ligar produtos', () => {
  const { app } = phone();
  openAccount(app, 'ana');
  const receipts = app.receipts;
  receipts.getState().saveReceipt(KEY, receipt());
  receipts.getState().updateStore(STORE, { name: 'Assaí', kind: 'market' });
  expect(receipts.getState().stores[STORE]).toMatchObject({ name: 'Assaí', kind: 'market', kindByPerson: true });

  const manual = receipts.getState().addStore('Feira de domingo') ?? '';
  expect(manual).toMatch(/^manual:[0-9a-f-]{36}$/);
  expect(receipts.getState().stores[manual].name).toBe('Feira de domingo');

  receipts.getState().linkProduct('Banana', STORE, { barcode: null, storeCode: '77' });
  expect(receipts.getState().links.banana).toEqual({ barcode: null, codes: { [STORE]: '77' } });
});

test('o id de cada loja cabe na coluna de loja do banco', () => {
  const { app } = phone();
  openAccount(app, 'ana');
  app.receipts.getState().saveReceipt(KEY, receipt());
  const manual = app.receipts.getState().addStore('Sacolão') ?? '';
  // Mesmo formato de `list_stores.store_id` (20261215140000_add_product_links.sql).
  for (const id of [STORE, manual]) expect(id).toMatch(/^[a-z0-9_-]{1,30}:[A-Za-z0-9_-]{1,40}$/);
});

test('ao sair da conta, as notas saem do aparelho e não se guarda mais nada', () => {
  const { app, data } = phone();
  openAccount(app, 'ana');
  app.receipts.getState().saveReceipt(KEY, receipt());
  expect(data.get(receiptsKey(storageKey('ana')))).toContain(KEY);

  closeAccount(app);
  expect(app.receipts.getState().receipts).toEqual({});
  expect(app.receipts.getState().stores).toEqual({});
  expect(data.has(receiptsKey(storageKey('ana')))).toBe(false);
  expect(app.receipts.getState().saveReceipt(KEY, receipt())).toEqual({ status: 'needs-account' });
});

test('outra conta não vê as notas da anterior', () => {
  const { app } = phone();
  openAccount(app, 'ana');
  app.receipts.getState().saveReceipt(KEY, receipt());
  closeAccount(app);
  openAccount(app, 'bia');
  expect(app.receipts.getState().receipts).toEqual({});
});

test('reabrir o app traz as notas de volta', () => {
  const { app, storage } = phone();
  openAccount(app, 'ana');
  app.receipts.getState().saveReceipt(KEY, receipt());
  const reopened = createAppStore(storage);
  expect(Object.keys(reopened.receipts.getState().receipts)).toEqual([KEY]);
});

test('uma versão anterior do app, que só grava as listas, não apaga as notas', () => {
  const { app, data, storage } = phone();
  openAccount(app, 'ana');
  app.receipts.getState().saveReceipt(KEY, receipt());
  const lists = app.getState().createList('market');
  // A versão anterior regrava só a chave das listas, com o que conhece.
  data.set(storageKey('ana'), JSON.stringify({ state: { lists: app.getState().lists, items: {}, account: 'ana' }, version: 1 }));
  const reopened = createAppStore(storage);
  expect(reopened.getState().lists[lists]).toBeDefined();
  expect(Object.keys(reopened.receipts.getState().receipts)).toEqual([KEY]);
});
