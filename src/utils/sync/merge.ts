import { CATEGORIES, type Category } from '../lists/categorize';
import {
  DEFAULT_STORES,
  LIST_TYPES,
  type Item,
  type List,
  type Prices,
  type StoreIds,
  type StoresInUse,
  type StoreNames,
} from '../lists/list-types';
import { UNITS } from '../lists/units';
import { rowId, SHARED_VALUE, type Op, type Row, type SyncedData, type Table } from './ops';

export type Rows = Record<Table, Row[]>;

/** Valor criado por uma versão mais nova do app vira um conhecido, para o item continuar aparecendo. */
const known = <T extends string>(options: readonly T[], value: unknown, fallback: T): T =>
  options.includes(value as T) ? (value as T) : fallback;

/** Mesmo formato das datas do aparelho, que são comparadas como texto. */
const iso = (value: unknown): string => new Date(value as string).toISOString();
const isoOrNull = (value: unknown): string | null => (value ? iso(value) : null);

const replaceAt = <T extends unknown[]>(values: T, index: number, value: T[number]): T =>
  values.map((old, i) => (i === index ? value : old)) as T;

/**
 * Junta o que veio do servidor ao que está no aparelho. Vale a linha do servidor,
 * com as alterações ainda não enviadas por cima.
 *
 * `full`: `rows` tem tudo o que existe, então o que não veio foi apagado de vez.
 */
export function mergeRows(
  data: SyncedData,
  rows: Rows,
  unsent: Op[],
  { full = false, keep = [] }: { full?: boolean; keep?: Op[] } = {},
): SyncedData {
  const pending = new Map<string, Row>();
  for (const op of unsent) {
    // Se a lista ou o item já está no servidor, o insert repetido será ignorado: valem os dados de lá.
    if (op.kind === 'insert' && !SHARED_VALUE[op.table]) continue;
    const id = rowId(op.table, op.key);
    pending.set(id, { ...pending.get(id), ...op.fields });
  }
  const current = (table: Table): Row[] => rows[table].map((row) => ({ ...row, ...pending.get(rowId(table, row)) }));

  const lists = { ...data.lists };
  const items = { ...data.items };
  const categoryOverrides = { ...data.categoryOverrides };

  if (full) {
    const waiting = new Set([...unsent, ...keep].filter((op) => op.kind === 'insert').map((op) => op.key.id));
    const alive = new Set([...rows.lists, ...rows.list_items].map((row) => row.id));
    for (const records of [lists, items]) {
      for (const id of Object.keys(records)) if (!alive.has(id) && !waiting.has(id)) delete records[id];
    }
  }

  for (const row of current('lists')) {
    const id = row.id as string;
    const old: List | undefined = lists[id];
    lists[id] = {
      id,
      type: known(LIST_TYPES, row.type, 'custom'),
      name: row.name as string,
      storeNames: old?.storeNames ?? DEFAULT_STORES,
      ...(old?.storeIds ? { storeIds: old.storeIds } : {}),
      ...(old?.storesInUse ? { storesInUse: old.storesInUse } : {}),
      position: old?.position ?? 0,
      archivedAt: old?.archivedAt ?? null,
      createdAt: iso(row.created_at),
      updatedAt: iso(row.updated_at),
      deletedAt: isoOrNull(row.deleted_at),
    };
  }
  for (const row of current('list_members')) {
    const list = lists[row.list_id as string];
    if (!list) continue;
    lists[list.id] = { ...list, position: row.position as number, archivedAt: isoOrNull(row.archived_at) };
  }
  for (const row of current('list_stores')) {
    const list = lists[row.list_id as string];
    if (!list) continue;
    const slot = (row.slot as number) - 1;
    const storeNames: StoreNames = replaceAt(list.storeNames, slot, row.name as string);
    // Banco sem a coluna, ou loja nunca ligada em lista que não tem nenhuma: fica como está.
    let { storeIds } = list;
    if ('store_id' in row && (row.store_id !== null || storeIds)) {
      storeIds = replaceAt<StoreIds>(storeIds ?? [null, null, null], slot, row.store_id as string | null);
    }
    // Mesma regra: coluna fora da comparação, ou lista que já tem alguma fora.
    let { storesInUse } = list;
    if ('in_use' in row && (row.in_use === false || storesInUse)) {
      storesInUse = replaceAt<StoresInUse>(storesInUse ?? [true, true, true], slot, row.in_use as boolean);
    }
    lists[list.id] = {
      ...list,
      storeNames,
      ...(storeIds ? { storeIds } : {}),
      ...(storesInUse ? { storesInUse } : {}),
    };
  }
  for (const row of current('list_items')) {
    const id = row.id as string;
    const old: Item | undefined = items[id];
    items[id] = {
      id,
      listId: row.list_id as string,
      name: row.name as string,
      quantity: Number(row.quantity),
      unit: known(UNITS, row.unit, 'unit'),
      note: (row.note as string | null) ?? '',
      category: known(CATEGORIES, row.category, 'other'),
      dueOn: row.due_on as string | null,
      checkedAt: isoOrNull(row.checked_at),
      position: row.position as number,
      prices: old?.prices ?? [null, null, null],
      ...('barcode' in row && (row.barcode !== null || old?.barcode !== undefined)
        ? { barcode: row.barcode as string | null }
        : {}),
      createdAt: iso(row.created_at),
      updatedAt: iso(row.updated_at),
      deletedAt: isoOrNull(row.deleted_at),
    };
  }
  for (const row of current('item_prices')) {
    const item = items[row.item_id as string];
    if (!item) continue;
    const prices: Prices = replaceAt(item.prices, (row.slot as number) - 1, row.unit_price_cents as number | null);
    items[item.id] = { ...item, prices };
  }
  for (const row of current('category_preferences')) {
    if (CATEGORIES.includes(row.category as Category)) {
      categoryOverrides[row.item_name as string] = row.category as Category;
    }
  }

  return {
    lists: reuseEqual(data.lists, lists),
    items: reuseEqual(data.items, items),
    categoryOverrides: reuseEqual(data.categoryOverrides, categoryOverrides),
  };
}

/** Mantém os objetos que não mudaram, para a tela não ser redesenhada à toa. */
function reuseEqual<T>(before: Record<string, T>, after: Record<string, T>): Record<string, T> {
  let changed = Object.keys(before).length !== Object.keys(after).length;
  for (const id of Object.keys(after)) {
    if (after[id] === before[id]) continue;
    if (id in before && JSON.stringify(after[id]) === JSON.stringify(before[id])) after[id] = before[id];
    else changed = true;
  }
  return changed ? after : before;
}
