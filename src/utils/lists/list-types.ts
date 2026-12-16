import type { Category } from './categorize';
import type { Unit } from './units';

export const LIST_TYPES = ['market', 'pharmacy', 'tasks', 'home', 'travel', 'custom'] as const;
export type ListType = (typeof LIST_TYPES)[number];

export type StoreNames = [string, string, string];
export const DEFAULT_STORES: StoreNames = ['Mercado 1', 'Mercado 2', 'Mercado 3'];
export type Prices = [number | null, number | null, number | null];
/** Loja de "Minhas lojas" ligada a cada coluna de preço, como "cnpj:12345678000190". */
export type StoreIds = [string | null, string | null, string | null];
/** Se cada coluna de preço está na comparação. */
export type StoresInUse = [boolean, boolean, boolean];

export type List = {
  id: string;
  type: ListType;
  name: string;
  storeNames: StoreNames;
  /**
   * Ausente até a pessoa ligar uma loja. Enquanto ausente, nada vai para o servidor,
   * então o app funciona com um banco que ainda não tem a coluna.
   */
  storeIds?: StoreIds;
  /**
   * Ausente enquanto as 3 colunas estão na comparação; vale o mesmo cuidado de `storeIds`.
   * Uma versão anterior do app ignora o campo e mostra as 3 colunas.
   */
  storesInUse?: StoresInUse;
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
  /**
   * Produto do catálogo, em GTIN de 14 dígitos (`normalizeBarcode`). `null` desfaz a escolha.
   * Ausente até a pessoa escolher um produto; enquanto ausente, nada vai para o servidor.
   */
  barcode?: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};

export type ItemDraft = Pick<Item, 'name'> &
  Partial<Pick<Item, 'quantity' | 'unit' | 'note' | 'category' | 'dueOn' | 'prices' | 'barcode'>>;
