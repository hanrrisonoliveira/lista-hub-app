import { randomUUID } from 'expo-crypto';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { categorize, type Category } from '@/utils/categorize';
import { deviceStorage } from '@/utils/device-storage';
import { trashDaysLeft } from '@/utils/list-selectors';
import { LIST_TYPE_LABELS } from '@/utils/list-templates';
import type { Item, ItemDraft, List, ListType, StoreNames } from '@/utils/list-types';
import { capitalize, normalize, truncate } from '@/utils/text';

type Data = {
  lists: Record<string, List>;
  items: Record<string, Item>;
  /** Corredor escolhido pela pessoa, por nome normalizado. */
  categoryOverrides: Record<string, Category>;
};

type Actions = {
  createList: (type: ListType, name?: string) => string;
  renameList: (id: string, name: string) => void;
  setStoreNames: (id: string, names: StoreNames) => void;
  setListArchived: (id: string, archived: boolean) => void;
  setListDeleted: (id: string, deleted: boolean) => void;
  duplicateList: (id: string) => string | null;
  /** Desmarca tudo e devolve a função que desfaz. */
  uncheckAll: (id: string) => () => void;
  addItem: (listId: string, draft: ItemDraft) => string;
  /** Adiciona vários e devolve a função que desfaz. */
  addItems: (listId: string, drafts: ItemDraft[]) => () => void;
  updateItem: (id: string, patch: ItemDraft) => void;
  toggleItem: (id: string) => void;
  /** Põe estes itens nesta ordem, sem mexer na posição dos outros. */
  reorderItems: (ids: string[]) => void;
  setItemDeleted: (id: string, deleted: boolean) => void;
};

export type AppStore = Data & Actions;

const DEFAULT_STORES: StoreNames = ['Mercado 1', 'Mercado 2', 'Mercado 3'];
const EMPTY: Data = { lists: {}, items: {}, categoryOverrides: {} };

const now = () => new Date().toISOString();
const nextPosition = (rows: { position: number }[]) =>
  rows.reduce((max, row) => Math.max(max, row.position), 0) + 1;

/** Mesmo limite do banco. */
const MAX_LIST_NAME = 80;

function uniqueName(base: string, lists: List[]): string {
  const taken = new Set(lists.filter((l) => !l.deletedAt).map((l) => normalize(l.name)));
  let name = truncate(base, MAX_LIST_NAME);
  for (let n = 2; taken.has(normalize(name)); n += 1) {
    name = `${truncate(base, MAX_LIST_NAME - ` ${n}`.length)} ${n}`;
  }
  return name;
}

/** Ao abrir o app, saem de vez os itens excluídos e as listas excluídas cujo prazo de restauração venceu. */
export function purgeDeleted(data: Data, today = new Date()): Data {
  const lists = Object.fromEntries(
    Object.entries(data.lists).filter(([, l]) => !l.deletedAt || trashDaysLeft(l.deletedAt, today) > 0),
  );
  const items = Object.fromEntries(
    Object.entries(data.items).filter(([, i]) => !i.deletedAt && lists[i.listId]),
  );
  return { ...data, lists, items };
}

export const useAppStore = create<AppStore>()(
  persist(
    (set, get) => {
      const patchList = (id: string, patch: Partial<List>) =>
        set((s) =>
          s.lists[id] ? { lists: { ...s.lists, [id]: { ...s.lists[id], ...patch, updatedAt: now() } } } : s,
        );
      const patchItem = (id: string, patch: Partial<Item>) =>
        set((s) =>
          s.items[id] ? { items: { ...s.items, [id]: { ...s.items[id], ...patch, updatedAt: now() } } } : s,
        );

      /** Grava tudo de uma vez: uma lista colada pode ter centenas de itens, e cada gravação salva o app inteiro. */
      const insertItems = (listId: string, drafts: ItemDraft[]): string[] => {
        const at = now();
        let { categoryOverrides } = get();
        let position = nextPosition(Object.values(get().items).filter((i) => i.listId === listId));
        const added: Record<string, Item> = {};
        for (const draft of drafts) {
          const id = randomUUID();
          added[id] = {
            id,
            listId,
            name: capitalize(draft.name.trim()),
            quantity: draft.quantity ?? 1,
            unit: draft.unit ?? 'unit',
            note: draft.note?.trim() ?? '',
            category: draft.category ?? categorize(draft.name, categoryOverrides),
            dueOn: draft.dueOn ?? null,
            checkedAt: null,
            position,
            prices: draft.prices ?? [null, null, null],
            createdAt: at,
            updatedAt: at,
            deletedAt: null,
          };
          position += 1;
          categoryOverrides = learnCategory(categoryOverrides, draft);
        }
        set((s) => ({ items: { ...s.items, ...added }, categoryOverrides }));
        return Object.keys(added);
      };

      return {
        ...EMPTY,

        createList: (type, name) => {
          const all = Object.values(get().lists);
          const lastMarket = all
            .filter((l) => l.type === 'market' && !l.deletedAt)
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
          const id = randomUUID();
          const at = now();
          const list: List = {
            id,
            type,
            name: uniqueName(name?.trim() || LIST_TYPE_LABELS[type], all),
            storeNames: [...(lastMarket?.storeNames ?? DEFAULT_STORES)],
            position: nextPosition(all),
            archivedAt: null,
            createdAt: at,
            updatedAt: at,
            deletedAt: null,
          };
          set((s) => ({ lists: { ...s.lists, [id]: list } }));
          return id;
        },

        renameList: (id, name) => {
          if (name.trim()) patchList(id, { name: name.trim() });
        },
        setStoreNames: (id, names) =>
          patchList(id, {
            storeNames: names.map((n, i) => n.trim() || DEFAULT_STORES[i]) as StoreNames,
          }),
        setListArchived: (id, archived) => patchList(id, { archivedAt: archived ? now() : null }),
        setListDeleted: (id, deleted) => patchList(id, { deletedAt: deleted ? now() : null }),

        duplicateList: (id) => {
          const source = get().lists[id];
          if (!source) return null;
          const all = Object.values(get().lists);
          const at = now();
          const copyId = randomUUID();
          const copies: Record<string, Item> = {};
          for (const item of Object.values(get().items)) {
            if (item.listId !== id || item.deletedAt) continue;
            const itemId = randomUUID();
            copies[itemId] = { ...item, id: itemId, listId: copyId, checkedAt: null, createdAt: at, updatedAt: at };
          }
          const copy: List = {
            ...source,
            id: copyId,
            name: uniqueName(source.name, all),
            position: nextPosition(all),
            archivedAt: null,
            createdAt: at,
            updatedAt: at,
          };
          set((s) => ({ lists: { ...s.lists, [copyId]: copy }, items: { ...s.items, ...copies } }));
          return copyId;
        },

        uncheckAll: (id) => {
          const checked = Object.values(get().items).filter((i) => i.listId === id && i.checkedAt && !i.deletedAt);
          const setChecked = (value: (item: Item) => string | null) =>
            set((s) => {
              const at = now();
              const changed = checked.map((i) => [i.id, { ...s.items[i.id], checkedAt: value(i), updatedAt: at }]);
              return { items: { ...s.items, ...Object.fromEntries(changed) } };
            });
          setChecked(() => null);
          return () => setChecked((item) => item.checkedAt);
        },

        addItem: (listId, draft) => insertItems(listId, [draft])[0],

        addItems: (listId, drafts) => {
          const ids = insertItems(listId, drafts);
          return () =>
            set((s) => {
              const at = now();
              const removed = ids
                .filter((id) => s.items[id])
                .map((id) => [id, { ...s.items[id], deletedAt: at, updatedAt: at }]);
              return { items: { ...s.items, ...Object.fromEntries(removed) } };
            });
        },

        updateItem: (id, patch) => {
          patchItem(id, { ...patch, name: patch.name.trim() });
          set((s) => ({ categoryOverrides: learnCategory(s.categoryOverrides, patch) }));
        },
        toggleItem: (id) => patchItem(id, { checkedAt: get().items[id]?.checkedAt ? null : now() }),
        reorderItems: (ids) =>
          set((s) => {
            const known = ids.filter((id) => s.items[id]);
            const positions = known.map((id) => s.items[id].position).sort((a, b) => a - b);
            const moved = known.flatMap((id, i) =>
              s.items[id].position === positions[i] ? [] : [[id, { ...s.items[id], position: positions[i], updatedAt: now() }]],
            );
            return moved.length ? { items: { ...s.items, ...Object.fromEntries(moved) } } : s;
          }),
        setItemDeleted: (id, deleted) => patchItem(id, { deletedAt: deleted ? now() : null }),
      };
    },
    {
      name: 'listahub:guest',
      version: 1,
      // Sem isto, voltar para uma versão anterior do app descartaria as listas salvas pela mais nova.
      migrate: (saved) => saved as Data,
      storage: createJSONStorage(() => deviceStorage),
      partialize: ({ lists, items, categoryOverrides }): Data => ({ lists, items, categoryOverrides }),
      merge: (saved, current) => ({ ...current, ...purgeDeleted({ ...EMPTY, ...(saved as Partial<Data>) }) }),
    },
  ),
);

/** Guarda o corredor só quando a escolha difere do palpite automático. */
function learnCategory(overrides: Record<string, Category>, draft: ItemDraft): Record<string, Category> {
  if (!draft.category || categorize(draft.name, overrides) === draft.category) return overrides;
  return { ...overrides, [normalize(draft.name)]: draft.category };
}
