import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'expo-crypto';

import { createAppStore, type AppStoreApi } from '@/hooks/use-app-store';
import { GUEST_KEY, storageKey } from '@/utils/account/device-storage';
import { itemsOf } from '@/utils/lists/list-selectors';
import { closeAccount, openAccount } from '@/utils/sync/account';
import { startSync, syncOnce } from '@/utils/sync/engine';

import { admin, env, removeUsers, sql } from './helpers.js';

const people: string[] = [];
afterAll(async () => {
  for (const id of people) await admin.auth.admin.deleteUser(id);
  await removeUsers();
});

async function newPerson() {
  const email = `${randomUUID()}@example.com`;
  const password = randomUUID();
  const { data } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  people.push(data.user!.id);
  return { id: data.user!.id, email, password };
}
type Person = Awaited<ReturnType<typeof newPerson>>;

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

/** Um celular: dados próprios e uma internet que pode cair. */
class Phone {
  storage = memoryStorage();
  store: AppStoreApi = createAppStore(this.storage);
  network: 'on' | 'off' | 'loses-answer' = 'on';
  /** Perde só a próxima resposta para este endereço. */
  losesNextAnswerFrom: string | null = null;
  requests = 0;
  client: SupabaseClient = createClient(env.API_URL, env.PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (...args) => {
        if (this.network === 'off') throw new TypeError('sem rede');
        this.requests += 1;
        const response = await fetch(...args);
        if (this.network === 'loses-answer') throw new TypeError('a resposta se perdeu');
        if (this.losesNextAnswerFrom && String(args[0]).includes(this.losesNextAnswerFrom)) {
          this.losesNextAnswerFrom = null;
          throw new TypeError('a resposta se perdeu');
        }
        return response;
      },
    },
  });

  get app() {
    return this.store.getState();
  }
  async enter({ id, email, password }: Person) {
    expect((await this.client.auth.signInWithPassword({ email, password })).error).toBeNull();
    openAccount(this.store, id);
  }
  sync = () => syncOnce(this.client, this.store);
  names = (list: string) => itemsOf(this.app.items, list).map((i) => i.name).sort();
  /** O que a pessoa vê, sem as datas de controle. */
  view() {
    const clean = <T extends { updatedAt: string; createdAt: string }>(records: Record<string, T>) =>
      Object.values(records)
        .map(({ updatedAt, createdAt, ...rest }) => rest)
        .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
    // Fora do Mercado, os nomes dos supermercados não aparecem nem são enviados.
    const lists = Object.fromEntries(
      Object.entries(this.app.lists).map(([id, l]) => [id, l.type === 'market' ? l : { ...l, storeNames: null }]),
    );
    return { lists: clean(lists), items: clean(this.app.items), aisles: this.app.categoryOverrides };
  }
}

async function twoPhones() {
  const person = await newPerson();
  const [a, b] = [new Phone(), new Phone()];
  await a.enter(person);
  await b.enter(person);
  return { person, a, b };
}

test('as listas feitas sem login vão para a conta e chegam iguais ao outro celular', async () => {
  const person = await newPerson();
  const [a, b] = [new Phone(), new Phone()];
  const market = a.app.createList('market');
  a.app.setStoreNames(market, ['Extra', 'Assaí', 'Dia']);
  const rice = a.app.addItem(market, { name: 'Arroz', quantity: 1.5, unit: 'kg', note: 'Integral', prices: [2590, null, 2399] });
  a.app.addItem(market, { name: 'Pão "de" forma, \\ 100%', category: 'frozen' });
  a.app.toggleItem(rice);
  const tasks = a.app.createList('tasks');
  a.app.addItem(tasks, { name: 'Pagar a luz', dueOn: '2026-12-20' });
  a.app.setListArchived(tasks, true);
  const trash = a.app.createList('home');
  a.app.setListDeleted(trash, true);

  await a.enter(person);
  expect(Object.keys(a.app.lists)).toHaveLength(3);
  expect(a.storage.getItem(GUEST_KEY)).not.toBeNull();
  await a.sync();
  expect(a.app.outbox).toEqual([]);
  expect(a.app.rejected).toEqual([]);
  expect(a.storage.getItem(GUEST_KEY)).toBeNull();

  await b.enter(person);
  await b.sync();
  expect(b.view()).toEqual(a.view());
  expect(b.app.lists[market].storeNames).toEqual(['Extra', 'Assaí', 'Dia']);
  expect(b.app.items[rice]).toMatchObject({ quantity: 1.5, unit: 'kg', note: 'Integral', prices: [2590, null, 2399] });
  expect(b.app.items[rice].checkedAt).toBe(a.app.items[rice].checkedAt);
});

test('sem internet, cada um muda uma coisa e as duas ficam', async () => {
  const { a, b } = await twoPhones();
  const list = a.app.createList('market');
  const milk = a.app.addItem(list, { name: 'Leite' });
  await a.sync();
  await b.sync();

  a.network = 'off';
  b.network = 'off';
  a.app.toggleItem(milk);
  a.app.addItem(list, { name: 'Café' });
  b.app.updateItem(milk, { name: 'Leite desnatado', prices: [500, null, null] });
  b.app.addItem(list, { name: 'Banana' });
  await expect(a.sync()).rejects.toThrow('retry');
  expect(a.app.outbox.length).toBeGreaterThan(0);

  a.network = 'on';
  b.network = 'on';
  await a.sync();
  await b.sync();
  await a.sync();
  expect(a.view()).toEqual(b.view());
  expect(a.names(list)).toEqual(['Banana', 'Café', 'Leite desnatado']);
  expect(a.app.items[milk].checkedAt).not.toBeNull();
  expect(a.app.items[milk].prices).toEqual([500, null, null]);
});

test('mesmo preço digitado nos dois celulares: vale o último a chegar, sem duplicar', async () => {
  const { a, b } = await twoPhones();
  const list = a.app.createList('market');
  const item = a.app.addItem(list, { name: 'Arroz' });
  await a.sync();
  await b.sync();
  a.app.updateItem(item, { name: 'Arroz', prices: [100, null, null] });
  b.app.updateItem(item, { name: 'Arroz', prices: [200, null, null] });
  await a.sync();
  await b.sync();
  await a.sync();
  expect(a.app.items[item].prices).toEqual([200, null, null]);
  expect(b.app.items[item].prices).toEqual([200, null, null]);
  // Apagar e digitar de novo, duas vezes, antes de enviar.
  for (const cents of [null, 300, null, 400]) a.app.updateItem(item, { name: 'Arroz', prices: [cents, null, null] });
  await a.sync();
  await b.sync();
  expect(b.app.items[item].prices).toEqual([400, null, null]);
});

test('a resposta se perde no caminho: reenviar não duplica nem perde', async () => {
  const { a, b } = await twoPhones();
  const list = a.app.createList('market');
  a.app.addItem(list, { name: 'Arroz', prices: [100, 200, 300] });
  a.network = 'loses-answer';
  for (let attempt = 0; attempt < 3; attempt += 1) await expect(a.sync()).rejects.toThrow('retry');
  a.network = 'on';
  await a.sync();
  await b.sync();
  expect(b.view()).toEqual(a.view());
  expect(itemsOf(b.app.items, list)).toHaveLength(1);
});

test('excluir, restaurar e reabrir o app com a fila pendente', async () => {
  const { a, b } = await twoPhones();
  const list = a.app.createList('home');
  const item = a.app.addItem(list, { name: 'Lâmpada' });
  await a.sync();
  await b.sync();
  a.app.setItemDeleted(item, true);
  a.app.setListDeleted(list, true);

  // Fechou o app antes de enviar.
  a.store = createAppStore(a.storage);
  expect(a.app.account).not.toBeNull();
  expect(a.app.outbox).toHaveLength(2);
  await a.sync();
  await b.sync();
  expect(b.app.lists[list].deletedAt).not.toBeNull();
  expect(b.names(list)).toEqual([]);

  b.app.setListDeleted(list, false);
  await b.sync();
  await a.sync();
  expect(a.app.lists[list].deletedAt).toBeNull();
});

test('mudança feita durante a busca não é desfeita por ela', async () => {
  const { a, b } = await twoPhones();
  const list = a.app.createList('home', 'Casa');
  await a.sync();
  await b.sync();
  a.app.renameList(list, 'Reforma');
  await a.sync();
  const syncing = b.sync();
  const original = b.store.getState().applyPull;
  b.store.setState({
    applyPull: (...args) => {
      b.app.renameList(list, 'Obra');
      original(...args);
    },
  });
  await syncing;
  b.store.setState({ applyPull: original });
  expect(b.app.lists[list].name).toBe('Obra');
  await b.sync();
  await a.sync();
  expect(a.app.lists[list].name).toBe('Obra');
});

test('uma mudança recusada não trava as outras e não some do celular', async () => {
  const { a, b } = await twoPhones();
  const list = a.app.createList('home');
  const bad = a.app.addItem(list, { name: 'x'.repeat(121) });
  a.app.addItem(list, { name: 'Lâmpada' });
  await a.sync();
  expect(a.app.outbox).toEqual([]);
  expect(a.app.rejected.map((op) => op.key)).toEqual([{ id: bad }]);
  expect(a.app.items[bad]).toBeDefined();
  await b.sync();
  expect(b.names(list)).toEqual(['Lâmpada']);
});

test('lista grande: passa das 1.000 linhas por página e envia em poucos pedidos', async () => {
  const { a, b } = await twoPhones();
  const list = a.app.createList('market');
  a.app.addItems(list, Array.from({ length: 1205 }, (_, i) => ({ name: `Item ${i}`, prices: [i + 1, null, null] })));
  a.requests = 0;
  await a.sync();
  expect(a.requests).toBeLessThan(40);
  await b.sync();
  expect(b.view()).toEqual(a.view());
  expect(itemsOf(b.app.items, list)).toHaveLength(1205);
});

test('o que o servidor apagou de vez sai do celular que ficou muito tempo parado', async () => {
  const { a } = await twoPhones();
  const [gone, kept] = [a.app.createList('home', 'Antiga'), a.app.createList('home', 'Atual')];
  await a.sync();
  await admin.from('lists').delete().eq('id', gone);
  a.store.setState({ pulledAt: Date.now() - 100 * 24 * 60 * 60 * 1000 });
  await a.sync();
  expect(Object.keys(a.app.lists)).toEqual([kept]);
});

test('sair limpa o aparelho, e outra pessoa não recebe nem envia nada da primeira', async () => {
  const { person, a } = await twoPhones();
  const other = await newPerson();
  const list = a.app.createList('pharmacy');
  await a.sync();
  closeAccount(a.store);
  expect(a.app.lists).toEqual({});
  expect(a.app.account).toBeNull();
  expect(a.storage.getItem(storageKey(person.id))).toBeNull();

  await a.enter(other);
  await a.sync();
  expect(a.app.lists).toEqual({});

  // Conta aberta de uma pessoa com o acesso de outra: nada é enviado.
  openAccount(a.store, person.id);
  a.app.createList('home');
  await expect(a.sync()).rejects.toThrow('signed-out');
  const { data } = await admin.from('lists').select('id').eq('owner_id', other.id);
  expect(data).toEqual([]);
  const { data: mine } = await admin.from('lists').select('id').eq('owner_id', person.id);
  expect(mine).toEqual([{ id: list }]);
});

test('listas feitas sem login só mudam de uma conta, mesmo se outra entrar antes do fim', async () => {
  const [ana, bruno] = [await newPerson(), await newPerson()];
  const phone = new Phone();
  phone.app.createList('home');
  await phone.enter(ana);
  closeAccount(phone.store);
  expect(Object.keys(phone.app.lists)).toHaveLength(1);
  await phone.enter(bruno);
  expect(phone.app.lists).toEqual({});
  closeAccount(phone.store);
  await phone.enter(ana);
  await phone.sync();
  expect(Object.keys(phone.app.lists)).toHaveLength(1);
  expect(phone.storage.getItem(GUEST_KEY)).toBeNull();
});

test('envia sozinho depois de uma mudança', async () => {
  const { a, b } = await twoPhones();
  const statuses: string[] = [];
  const sync = startSync(a.client, a.store, (status) => statuses.push(status));
  const list = a.app.createList('home');
  for (let i = 0; i < 100 && (a.app.outbox.length || !statuses.includes('idle')); i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  sync.stop();
  await b.sync();
  expect(b.app.lists[list]).toBeDefined();
  expect(statuses).toContain('syncing');
});

test('com a pausa ligada no servidor, nada sai do celular; ao desligar, tudo chega', async () => {
  const { a, b } = await twoPhones();
  const list = a.app.createList('home');
  a.app.addItem(list, { name: 'Lâmpada' });
  sql('update public.sync_control set paused = true;');
  try {
    await expect(a.sync()).rejects.toThrow('paused');
    expect(a.app.outbox.length).toBeGreaterThan(0);
    expect(await admin.from('lists').select('id').eq('id', list)).toMatchObject({ data: [] });
  } finally {
    sql('update public.sync_control set paused = false;');
  }
  await a.sync();
  expect(a.app.outbox).toEqual([]);
  await b.sync();
  expect(b.names(list)).toEqual(['Lâmpada']);
});
test('produto escolhido e lojas ligadas chegam ao outro celular, e desfazer também', async () => {
  const { a, b } = await twoPhones();
  const list = a.app.createList('market');
  a.app.setStoreIds(list, ['boa:boa006', null, 'covabra:covabra17']);
  const coca = a.app.addItem(list, { name: 'Coca-Cola 2 L', barcode: '07894900011517' });
  const rice = a.app.addItem(list, { name: 'Arroz' });
  await a.sync();
  await b.sync();
  expect(b.app.lists[list].storeIds).toEqual(['boa:boa006', null, 'covabra:covabra17']);
  expect(b.app.items[coca].barcode).toBe('07894900011517');
  expect('barcode' in b.app.items[rice]).toBe(false);

  b.app.updateItem(coca, { name: 'Coca-Cola 2 L', barcode: null });
  b.app.setStoreIds(list, [null, 'covabra:covabra17', null]);
  await b.sync();
  await a.sync();
  expect(a.app.items[coca].barcode).toBeNull();
  expect(a.app.lists[list].storeIds).toEqual([null, 'covabra:covabra17', null]);
  // A próxima lista de mercado já nasce com as mesmas lojas.
  const next = a.app.createList('market');
  expect(a.app.lists[next].storeIds).toEqual([null, 'covabra:covabra17', null]);
});

test('coluna tirada da comparação chega ao outro celular, e volta também', async () => {
  const { a, b } = await twoPhones();
  const list = a.app.createList('market');
  await a.sync();
  await b.sync();
  expect(b.app.lists[list].storesInUse).toBeUndefined();

  a.app.setStoreInUse(list, 2, false);
  await a.sync();
  await b.sync();
  expect(b.app.lists[list].storesInUse).toEqual([true, true, false]);

  b.app.setStoreInUse(list, 2, true);
  await b.sync();
  await a.sync();
  expect(a.app.lists[list].storesInUse).toEqual([true, true, true]);
});

test('loja ligada nos dois celulares, com uma resposta perdida: vale a última a chegar', async () => {
  const { a, b } = await twoPhones();
  a.app.setStoreIds(a.app.createList('market'), ['boa:boa006', null, null]);
  await a.sync();
  // A lista nova já nasce com a loja. A coluna chega ao servidor, mas a resposta não volta.
  const list = a.app.createList('market');
  a.losesNextAnswerFrom = '/list_stores';
  await expect(a.sync()).rejects.toThrow('retry');
  await b.sync();
  b.app.setStoreIds(list, ['covabra:covabra17', null, null]);
  await b.sync();
  // O reenvio encontra a coluna criada e regrava a loja, em vez de ser ignorado.
  await a.sync();
  await b.sync();
  expect(a.app.lists[list].storeIds).toEqual(['boa:boa006', null, null]);
  expect(b.app.lists[list].storeIds).toEqual(['boa:boa006', null, null]);
});
