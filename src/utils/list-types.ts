import type { Category } from './categorize';
import type { Unit } from './units';

export const LIST_TYPES = ['market', 'pharmacy', 'tasks', 'home', 'travel', 'custom'] as const;
export type ListType = (typeof LIST_TYPES)[number];

export type StoreNames = [string, string, string];
export const DEFAULT_STORES: StoreNames = ['Mercado 1', 'Mercado 2', 'Mercado 3'];
export type Prices = [number | null, number | null, number | null];

export type List = {
  id: string;
  type: ListType;
  name: string;
  storeNames: StoreNames;
  position: number;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

export type Item = {
  id: string;
  listId: string;
  name: string;
  quantity: number;
  unit: Unit;
  note: string;
  category: Category;
  /** Dia local AAAA-MM-DD, usado em Tarefas. */
  dueOn: string | null;
  checkedAt: string | null;
  position: number;
  /** Preço por medida, em centavos, na ordem de `storeNames`. */
  prices: Prices;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

export type ItemDraft = Pick<Item, 'name'> &
  Partial<Pick<Item, 'quantity' | 'unit' | 'note' | 'category' | 'dueOn' | 'prices'>>;
