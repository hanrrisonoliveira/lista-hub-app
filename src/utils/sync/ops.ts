import type { Category } from '../lists/categorize';
import type { Item, List } from '../lists/list-types';

/** Tabelas na ordem de envio: a lista antes do que depende dela. */
export const TABLES = [
  'lists',
  'list_members',
  'list_stores',
  'list_items',
  'item_prices',
  'category_preferences',
] as const;
export type Table = (typeof TABLES)[number];
export type Row = Record<string, unknown>;

/** Colunas que identificam a linha. Em `list_members`, o banco já limita à própria pessoa. */
export const KEYS: Record<Table, readonly string[]> = {
  lists: ['id'],
  list_members: ['list_id'],
  list_stores: ['list_id', 'slot'],
  list_items: ['id'],
  item_prices: ['item_id', 'slot'],
  category_preferences: ['item_name'],
};

/**
 * Linhas que dois aparelhos podem criar ao mesmo tempo, com as colunas do valor.
 * Se a linha já existir, o envio altera esses valores em vez de ser ignorado.
 */
export const SHARED_VALUE: Partial<Record<Table, readonly string[]>> = {
  list_stores: ['name', 'store_id'],
  item_prices: ['unit_price_cents'],
  category_preferences: ['category'],
};

/** Mudança feita no aparelho que ainda precisa chegar ao servidor. */
export type Op = {
  id: string;
  table: Table;
  key: Row;
  kind: 'insert' | 'patch';
  /** No patch, só o que mudou. */
  fields: Row;
};
type Change = Omit<Op, 'id'>;

export type SyncedData = {
  lists: Record<string, List>;
  items: Record<string, Item>;
  categoryOverrides: Record<string, Category>;
};

export const rowId = (table: Table, row: Row): string =>
  JSON.stringify([table, ...KEYS[table].map((column) => row[column])]);

const listFields = (l: List): Row => ({ type: l.type, name: l.name, deleted_at: l.deletedAt });
const memberFields = (l: List): Row => ({ position: l.position, archived_at: l.archivedAt });
// Colunas novas só vão quando preenchidas: assim o app conversa com um banco que ainda não as tem.
const storeFields = (l: List, slot: number): Row => ({
  name: l.storeNames[slot],
  ...(l.storeIds ? { store_id: l.storeIds[slot] } : {}),
  ...(l.storesInUse ? { in_use: l.storesInUse[slot] } : {}),
});
const itemFields = (i: Item): Row => ({
  name: i.name,
  quantity: i.quantity,
  unit: i.unit,
  note: i.note || null,
  category: i.category,
  due_on: i.dueOn,
  checked_at: i.checkedAt,
  position: i.position,
  deleted_at: i.deletedAt,
  ...(i.barcode !== undefined ? { barcode: i.barcode } : {}),
});

function changedFields(before: Row, after: Row): Row | null {
  const changed = Object.entries(after).filter(([column, value]) => before[column] !== value);
  return changed.length ? Object.fromEntries(changed) : null;
}

/** O que enviar para o servidor passar de `before` a `after`. */
export function diff(before: SyncedData, after: SyncedData): Change[] {
  const changes: Record<Table, Change[]> = {
    lists: [],
    list_members: [],
    list_stores: [],
    list_items: [],
    item_prices: [],
    category_preferences: [],
  };
  const insert = (table: Table, key: Row, fields: Row) => changes[table].push({ table, key, kind: 'insert', fields });
  const patch = (table: Table, key: Row, fields: Row | null) => {
    if (fields) changes[table].push({ table, key, kind: 'patch', fields });
  };

  for (const list of Object.values(after.lists)) {
    const old = before.lists[list.id];
    if (old === list) continue;
    const key = { id: list.id };
    if (old) patch('lists', key, changedFields(listFields(old), listFields(list)));
    else insert('lists', key, { ...listFields(list), created_at: list.createdAt });
    // O servidor cria o vínculo da pessoa junto com a lista, então aqui ele só é alterado.
    patch('list_members', { list_id: list.id }, changedFields(old ? memberFields(old) : {}, memberFields(list)));
    if (list.type !== 'market') continue;
    list.storeNames.forEach((_, i) => {
      const store = { list_id: list.id, slot: i + 1 };
      if (!old) insert('list_stores', store, storeFields(list, i));
      else patch('list_stores', store, changedFields(storeFields(old, i), storeFields(list, i)));
    });
  }

  for (const item of Object.values(after.items)) {
    const old = before.items[item.id];
    if (old === item) continue;
    const key = { id: item.id };
    if (old) patch('list_items', key, changedFields(itemFields(old), itemFields(item)));
    else insert('list_items', key, { list_id: item.listId, ...itemFields(item), created_at: item.createdAt });
    item.prices.forEach((cents, i) => {
      const oldCents = old?.prices[i] ?? null;
      if (cents === oldCents) return;
      const price = { item_id: item.id, slot: i + 1 };
      if (oldCents === null) insert('item_prices', price, { list_id: item.listId, unit_price_cents: cents });
      else patch('item_prices', price, { unit_price_cents: cents });
    });
  }

  for (const [name, category] of Object.entries(after.categoryOverrides)) {
    if (before.categoryOverrides[name] !== category) insert('category_preferences', { item_name: name }, { category });
  }

  return TABLES.flatMap((table) => changes[table]);
}

/**
 * Põe as mudanças na fila, juntando as alterações seguidas da mesma linha.
 * A alteração juntada ganha id novo: se a antiga já estava a caminho, a nova não sai da fila com ela.
 */
export function enqueue(outbox: Op[], changes: Change[], newId: () => string): Op[] {
  if (!changes.length) return outbox;
  const queue = new Map(outbox.map((op) => [op.id, op]));
  const last = new Map(outbox.map((op) => [rowId(op.table, op.key), op]));
  for (const change of changes) {
    const row = rowId(change.table, change.key);
    const previous = last.get(row);
    let { fields } = change;
    const joins = change.kind === 'patch' || SHARED_VALUE[change.table];
    if (joins && previous?.kind === change.kind) {
      fields = { ...previous.fields, ...fields };
      queue.delete(previous.id);
    }
    const op: Op = { ...change, fields, id: newId() };
    queue.set(op.id, op);
    last.set(row, op);
  }
  return [...queue.values()];
}
