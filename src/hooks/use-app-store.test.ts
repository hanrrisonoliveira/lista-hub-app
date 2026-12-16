import Storage from 'expo-sqlite/kv-store';

import { deviceStorage } from '@/utils/account/device-storage';
import { itemsOf, missingSummary, pendingSections, searchItems, trashDaysLeft, trashedLists } from '@/utils/lists/list-selectors';
import { reorderableDays } from '@/utils/lists/reorder';
import { suggestItems } from '@/utils/lists/suggest-items';

import { purgeDeleted, useAppStore } from './use-app-store';

const store = () => useAppStore.getState();
beforeEach(() => useAppStore.setState({ lists: {}, items: {}, categoryOverrides: {} }));

test('cria listas com nomes únicos e reaproveita os supermercados', () => {
  const first = store().createList('market');
  store().setStoreNames(first, ['Extra', '  ', 'Assaí']);
  const second = store().createList('market');
  expect(store().lists[second].name).toBe('Mercado 2');
  expect(store().lists[second].storeNames).toEqual(['Extra', 'Mercado 2', 'Assaí']);
  // Trocar o nome na lista nova não mexe na antiga.
  store().setStoreNames(second, ['Carrefour', 'Dia', 'Assaí']);
  expect(store().lists[first].storeNames).toEqual(['Extra', 'Mercado 2', 'Assaí']);
});

test('tira colunas da comparação, mas sempre deixa uma, e a próxima lista nasce igual', () => {
  const list = store().createList('market');
  expect(store().lists[list].storesInUse).toBeUndefined();
  store().setStoreInUse(list, 0, false);
  store().setStoreInUse(list, 2, false);
  store().setStoreInUse(list, 1, false);
  expect(store().lists[list].storesInUse).toEqual([false, true, false]);
  const next = store().createList('market');
  expect(store().lists[next].storesInUse).toEqual([false, true, false]);
  store().setStoreInUse(list, 0, true);
  expect(store().lists[list].storesInUse).toEqual([true, true, false]);
});

test('marca, agrupa por corredor e resume o que falta', () => {
  const id = store().createList('market');
  for (const name of ['Leite', 'Banana', 'Tomate', 'Arroz']) store().addItem(id, { name });
  const items = () => itemsOf(store().items, id);
  expect(pendingSections(store().lists[id], items(), new Date()).map((s) => s.title)).toEqual([
    'Hortifruti',
    'Laticínios',
    'Mercearia',
  ]);
  expect(missingSummary(items())).toBe('Faltam leite, banana, tomate e mais 1');
  store().toggleItem(items()[0].id);
  store().toggleItem(items()[3].id);
  expect(missingSummary(items())).toBe('Faltam banana e tomate');
  store().uncheckAll(id);
  expect(items().every((i) => !i.checkedAt)).toBe(true);
});

test('excluir pode ser desfeito e some ao reabrir', () => {
  const id = store().createList('home');
  const item = store().addItem(id, { name: 'Lâmpada' });
  store().setItemDeleted(item, true);
  expect(itemsOf(store().items, id)).toHaveLength(0);
  expect(purgeDeleted(store()).items).toEqual({});
  store().setItemDeleted(item, false);
  expect(itemsOf(store().items, id)).toHaveLength(1);
});

test('lista excluída pode ser restaurada por 30 dias, com os itens', () => {
  const id = store().createList('home');
  store().addItem(id, { name: 'Lâmpada' });
  store().setListDeleted(id, true);
  const deletedAt = store().lists[id].deletedAt!;
  const after = (days: number) => new Date(Date.parse(deletedAt) + days * 24 * 60 * 60 * 1000);

  expect(trashDaysLeft(deletedAt, after(0))).toBe(30);
  expect(trashDaysLeft(deletedAt, after(29.5))).toBe(1);
  expect(trashedLists(store().lists, after(29.5))).toHaveLength(1);
  expect(Object.keys(purgeDeleted(store(), after(29.5)).items)).toHaveLength(1);

  expect(trashedLists(store().lists, after(30))).toHaveLength(0);
  expect(purgeDeleted(store(), after(30))).toMatchObject({ lists: {}, items: {} });
});

test('sugere itens já usados em listas do mesmo tipo', () => {
  const old = store().createList('market');
  const other = store().createList('market');
  const trashed = store().createList('market');
  const pharmacy = store().createList('pharmacy');
  for (const name of ['Leite', 'Leite condensado', 'Café com leite', 'Limão']) store().addItem(old, { name });
  store().addItem(old, { name: 'Ovos', unit: 'dozen' });
  store().addItem(other, { name: 'leite condensado' });
  store().addItem(trashed, { name: 'Leitoa' });
  store().setListDeleted(trashed, true);
  store().addItem(pharmacy, { name: 'Leite de magnésia' });

  const current = store().createList('market');
  const suggest = (text: string) => suggestItems(store().lists, store().items, store().lists[current], text);
  const names = (text: string) => suggest(text).map((s) => s.name.toLowerCase());

  expect(names('l')).toEqual([]);
  expect(names('lei')).toEqual(['leite condensado', 'leite', 'café com leite']);
  expect(names('LIMÃ')).toEqual(['limão']);
  expect(names('limão')).toEqual([]);
  expect(suggest('3 ov')).toEqual([{ name: 'Ovos', quantity: 3, unit: 'dozen' }]);
  expect(suggest('2 kg ov')).toEqual([{ name: 'Ovos', quantity: 2, unit: 'kg' }]);

  store().addItem(current, { name: 'Leite' });
  expect(names('lei')).toEqual(['leite condensado', 'café com leite']);
});

test('adiciona centenas de itens em uma gravação só, na ordem, e desfaz', () => {
  const id = store().createList('market');
  store().addItem(id, { name: 'Antes' });
  const save = jest.spyOn(Storage, 'setItemSync');
  const undo = store().addItems(id, Array.from({ length: 300 }, (_, i) => ({ name: `Item ${i + 1}` })));
  expect(save).toHaveBeenCalledTimes(1);
  save.mockRestore();
  const names = itemsOf(store().items, id).map((i) => i.name);
  expect(names).toHaveLength(301);
  expect(names.slice(0, 3)).toEqual(['Antes', 'Item 1', 'Item 2']);
  expect(names[300]).toBe('Item 300');
  undo();
  expect(itemsOf(store().items, id).map((i) => i.name)).toEqual(['Antes']);
});

test('duplica com preços e sem marcações', () => {
  const id = store().createList('market');
  store().toggleItem(store().addItem(id, { name: 'Café', quantity: 2, prices: [100, 200, 300] }));
  const copy = store().duplicateList(id)!;
  const [item] = itemsOf(store().items, copy);
  expect(item).toMatchObject({ name: 'Café', quantity: 2, prices: [100, 200, 300], checkedAt: null });
  expect(store().lists[copy].name).toBe('Mercado 2');
  store().setStoreNames(copy, ['X', 'Y', 'Z']);
  expect(store().lists[id].storeNames[0]).toBe('Mercado 1');
});

test('aprende o corredor corrigido', () => {
  const id = store().createList('market');
  store().addItem(id, { name: 'Pilha', category: 'cleaning' });
  const next = store().addItem(id, { name: 'pilha' });
  expect(store().items[next].category).toBe('cleaning');
});

test('busca sem acento e ignora listas arquivadas', () => {
  const id = store().createList('home');
  store().addItem(id, { name: 'Lâmpada' });
  expect(searchItems(store().lists, store().items, 'lampada')).toHaveLength(1);
  store().setListArchived(id, true);
  expect(searchItems(store().lists, store().items, 'lampada')).toHaveLength(0);
});

test('grava no aparelho e preserva dados ilegíveis', () => {
  store().createList('tasks');
  expect(Storage.getItemSync('listahub:guest')).toContain('Tarefas');
  Storage.setItemSync('x', '{quebrado');
  expect(deviceStorage.getItem('x')).toBeNull();
  expect(Storage.getItemSync('x:corrupted')).toBe('{quebrado');
});

test('reordena só as tarefas do mesmo dia e mantém a posição das outras', () => {
  useAppStore.setState({ lists: {}, items: {} });
  const store = useAppStore.getState();
  const list = store.createList('tasks');
  const add = (name: string, dueOn: string | null = null) => store.addItem(list, { name, dueOn });
  const [a, x, b, y, c] = [add('A'), add('X', '2026-12-20'), add('B'), add('Y', '2026-12-20'), add('C')];
  add('Sozinha', '2026-12-15');
  store.toggleItem(c);

  const days = () => reorderableDays(Object.values(useAppStore.getState().items)).map((d) => [d.day, d.items.map((i) => i.id)]);
  expect(days()).toEqual([['2026-12-20', [x, y]], [null, [a, b]]]);

  const before = useAppStore.getState().items;
  store.reorderItems([b, a]);
  expect(days()).toEqual([['2026-12-20', [x, y]], [null, [b, a]]]);
  expect(useAppStore.getState().items[x]).toBe(before[x]);

  const same = useAppStore.getState().items;
  store.reorderItems([b, a]);
  expect(useAppStore.getState().items).toBe(same);
});

test('voltar para uma versão anterior do app mantém as listas salvas pela mais nova', async () => {
  const id = store().createList('market');
  store().addItem(id, { name: 'Arroz' });
  const saved = JSON.parse(Storage.getItemSync('listahub:guest')!);
  useAppStore.setState({ lists: {}, items: {}, categoryOverrides: {} });
  Storage.setItemSync('listahub:guest', JSON.stringify({ ...saved, version: 99 }));

  await useAppStore.persist.rehydrate();
  expect(store().lists[id].name).toBe('Mercado');
  expect(itemsOf(store().items, id)).toHaveLength(1);
});

test('nome repetido respeita o limite de 80 caracteres do banco', () => {
  const id = store().createList('home', 'a'.repeat(80));
  const copy = store().duplicateList(id)!;
  expect(store().lists[copy].name).toBe(`${'a'.repeat(78)} 2`);
  const emoji = store().createList('home', `${'b'.repeat(77)}🎉`);
  const emojiCopy = store().duplicateList(emoji)!;
  expect(store().lists[emojiCopy].name).toBe(`${'b'.repeat(77)}🎉 2`);
});
