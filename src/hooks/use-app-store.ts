import { randomUUID } from 'expo-crypto';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { categorize, type Category } from '@/utils/lists/categorize';
import { ACTIVE_KEY, deviceStorage, GUEST_KEY, storageKey, type DeviceStorage } from '@/utils/account/device-storage';
import { trashDaysLeft } from '@/utils/lists/list-selectors';
import { LIST_TYPE_LABELS } from '@/utils/lists/list-templates';
import { DEFAULT_STORES, type Item, type ItemDraft, type List, type ListType, type StoreIds, type StoreNames, type StoresInUse } from '@/utils/lists/list-types';
import { mergeRows, type Rows } from '@/utils/sync/merge';
import { diff, enqueue, type Op, type SyncedData } from '@/utils/sync/ops';
import type { Cursors } from '@/utils/sync/remote';
import { capitalize, normalize, truncate } from '@/utils/text';

import { createReceiptStore } from './use-receipt-store';

type Data = {
  lists: Record<string, List>;
  items: Record<string, Item>;
  /** Corredor escolhido pela pessoa, por nome normalizado. */
  categoryOverrides: Record<string, Category>;
  /** Conta aberta. Sem conta, nada entra na fila. */
  account: string | null;
  /** Mudanças ainda não enviadas, gravadas junto com os dados. */
  outbox: Op[];
  /** Mudanças que o servidor recusou de vez. */
  rejected: Op[];
  /** Até onde já foi buscado, por tabela. */
  cursors: Cursors;
  /** Hora da última busca; `null` pede uma busca completa. */
  pulledAt: number | null;
};

type SyncActions = {
  /** Traz as listas feitas sem login para a conta aberta. */
  adopt: (guest: Partial<SyncedData>) => void;
  opsSent: (ops: Op[]) => void;
  opRejected: (op: Op) => void;
  applyPull: (rows: Rows, cursors: Cursors, full: boolean) => void;
};

type Actions = {
  createList: (type: ListType, name?: string) => string;
  renameList: (id: string, name: string) => void;
  setStoreNames: (id: string, names: StoreNames) => void;
  /** Liga cada coluna de preço a uma loja de "Minhas lojas". */
  setStoreIds: (id: string, storeIds: StoreIds) => void;
  /** Põe ou tira uma coluna da comparação. Pelo menos uma continua: tirar a última não faz nada. */
  setStoreInUse: (id: string, slot: number, inUse: boolean) => void;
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

export type AppStore = Data & Actions & SyncActions;

const EMPTY: Data = {
  lists: {},
  items: {},
  categoryOverrides: {},
  account: null,
  outbox: [],
  rejected: [],
  cursors: {},
  pulledAt: null,
};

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
export function purgeDeleted<T extends SyncedData>(data: T, today = new Date()): T {
  const lists = Object.fromEntries(
    Object.entries(data.lists).filter(([, l]) => !l.deletedAt || trashDaysLeft(l.deletedAt, today) > 0),
  );
  const items = Object.fromEntries(
    Object.entries(data.items).filter(([, i]) => !i.deletedAt && lists[i.listId]),
  );
  return { ...data, lists, items };
}

const createStore = (storage: DeviceStorage) => create<AppStore>()(
  persist(
    (write, get) => {
      /** Toda mudança feita pela pessoa passa por aqui, para entrar na fila na mesma gravação. */
      const set = (change: (s: AppStore) => Partial<AppStore>) =>
        write((s) => {
          const next = change(s);
          if (next === s || !s.account) return next;
          return { ...next, outbox: enqueue(s.outbox, diff(s, { ...s, ...next }), randomUUID) };
        });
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
            ...(draft.barcode ? { barcode: draft.barcode } : {}),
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
            // As lojas escolhidas valem para as próximas listas, como os nomes.
            ...(lastMarket?.storeIds ? { storeIds: [...lastMarket.storeIds] } : {}),
            ...(lastMarket?.storesInUse ? { storesInUse: [...lastMarket.storesInUse] } : {}),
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
        setStoreIds: (id, storeIds) => patchList(id, { storeIds: [...storeIds] }),
        setStoreInUse: (id, slot, inUse) => {
          const list = get().lists[id];
          if (!list) return;
          const storesInUse = (list.storesInUse ?? [true, true, true]).map((v, i) => (i === slot ? inUse : v));
          if (storesInUse.some(Boolean)) patchList(id, { storesInUse: storesInUse as StoresInUse });
        },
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

        adopt: (guest) =>
          set((s) => {
            const kept = purgeDeleted({ lists: {}, items: {}, categoryOverrides: {}, ...guest });
            return {
              lists: { ...kept.lists, ...s.lists },
              items: { ...kept.items, ...s.items },
              categoryOverrides: { ...kept.categoryOverrides, ...s.categoryOverrides },
            };
          }),
        opsSent: (ops) => {
          const ids = new Set(ops.map((op) => op.id));
          write((s) => ({ outbox: s.outbox.filter((op) => !ids.has(op.id)) }));
        },
        opRejected: (op) =>
          write((s) => ({ outbox: s.outbox.filter((o) => o.id !== op.id), rejected: [...s.rejected, op] })),
        applyPull: (rows, cursors, full) =>
          write((s) => ({
            ...mergeRows(s, rows, s.outbox, { full, keep: s.rejected }),
            cursors,
            pulledAt: Date.now(),
          })),
      };
    },
    {
      name: activeKey(storage),
      version: 1,
      // Sem isto, voltar para uma versão anterior do app descartaria as listas salvas pela mais nova.
      migrate: (saved) => saved as Data,
      storage: createJSONStorage(() => storage),
      partialize: (s) => Object.fromEntries(Object.keys(EMPTY).map((key) => [key, s[key as keyof Data]])) as Data,
      merge: (saved, current) => ({ ...current, ...purgeDeleted({ ...EMPTY, ...(saved as Partial<Data>) }) }),
    },
  ),
);

function activeKey(storage: DeviceStorage): string {
  const active = storage.getItem(ACTIVE_KEY);
  return active === null ? GUEST_KEY : storageKey(JSON.parse(active) as string);
}

/**
 * Um estado por aparelho. Os testes criam mais de um para simular dois celulares.
 * As notas fiscais e as lojas vêm junto (`receipts`), para trocarem de conta com as listas.
 */
export const createAppStore = (storage: DeviceStorage) => {
  const app = createStore(storage);
  const receipts = createReceiptStore(storage, () => app.getState().account !== null);
  return Object.assign(app, { storage, receipts });
};
export type AppStoreApi = ReturnType<typeof createAppStore>;

export const useAppStore = createAppStore(deviceStorage);
/** Notas fiscais, "Minhas lojas" e as ligações de produtos, só com conta aberta e só neste aparelho por enquanto (fase 6, etapa D). */
export const useReceiptStore = useAppStore.receipts;

/** Guarda o corredor só quando a escolha difere do palpite automático. */
function learnCategory(overrides: Record<string, Category>, draft: ItemDraft): Record<string, Category> {
  if (!draft.category || categorize(draft.name, overrides) === draft.category) return overrides;
  return { ...overrides, [normalize(draft.name)]: draft.category };
}
