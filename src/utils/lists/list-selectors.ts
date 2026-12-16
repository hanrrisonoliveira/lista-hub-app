import { CATEGORIES, CATEGORY_LABELS } from './categorize';
import { DUE_GROUP_LABELS, DUE_GROUPS, dueGroup } from './due-date';
import type { Item, List } from './list-types';
import { normalize } from '../text';

type Items = Readonly<Record<string, Item>>;
type Lists = Readonly<Record<string, List>>;

/** Colunas de preço na comparação, em ordem. Se nenhuma estiver marcada, valem as 3. */
export function slotsInUse(list: Pick<List, 'storesInUse'>): number[] {
  const slots = [0, 1, 2].filter((slot) => list.storesInUse?.[slot] ?? true);
  return slots.length > 0 ? slots : [0, 1, 2];
}

export const activeLists = (lists: Lists): List[] =>
  Object.values(lists)
    .filter((l) => !l.deletedAt && !l.archivedAt)
    .sort((a, b) => a.position - b.position);

export const archivedLists = (lists: Lists): List[] =>
  Object.values(lists)
    .filter((l) => !l.deletedAt && l.archivedAt)
    .sort((a, b) => a.position - b.position);

export const TRASH_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Dias até a lista excluída ser apagada de vez. Zero ou menos: já venceu. */
export function trashDaysLeft(deletedAt: string, now: Date): number {
  const left = Date.parse(deletedAt) + TRASH_DAYS * DAY_MS - now.getTime();
  return Math.min(Math.ceil(left / DAY_MS), TRASH_DAYS);
}

/** Excluídas que ainda podem ser restauradas, da mais recente para a mais antiga. */
export const trashedLists = (lists: Lists, now: Date): (List & { deletedAt: string })[] =>
  Object.values(lists)
    .filter((l): l is List & { deletedAt: string } => !!l.deletedAt && trashDaysLeft(l.deletedAt, now) > 0)
    .sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));

export const itemsOf = (items: Items, listId: string): Item[] =>
  Object.values(items)
    .filter((i) => i.listId === listId && !i.deletedAt)
    .sort((a, b) => a.position - b.position);

/** Já marcados, do mais recente para o mais antigo. */
export const doneItems = (items: Item[]): Item[] =>
  items.filter((i) => i.checkedAt).sort((a, b) => b.checkedAt!.localeCompare(a.checkedAt!));

/** Finalizada: tem itens e todos estão marcados. Desmarcar ou adicionar um item reabre a lista. */
export const isFinished = (items: Item[]): boolean => items.length > 0 && items.every((i) => i.checkedAt);

export type Section = { key: string; title: string | null; data: Item[] };

/** Itens a fazer: Mercado por corredor, Tarefas por data, os demais sem divisão. */
export function pendingSections(list: List, items: Item[], today: Date): Section[] {
  const pending = items.filter((i) => !i.checkedAt);
  if (list.type === 'market') {
    return CATEGORIES.map((key) => ({
      key,
      title: CATEGORY_LABELS[key],
      data: pending.filter((i) => i.category === key),
    })).filter((s) => s.data.length > 0);
  }
  if (list.type === 'tasks') {
    return DUE_GROUPS.map((key) => ({
      key,
      title: DUE_GROUP_LABELS[key],
      data: pending
        .filter((i) => dueGroup(i.dueOn, today) === key)
        .sort((a, b) => (a.dueOn ?? '').localeCompare(b.dueOn ?? '') || a.position - b.position),
    })).filter((s) => s.data.length > 0);
  }
  return pending.length ? [{ key: 'pending', title: null, data: pending }] : [];
}

/** "Faltam banana, tomate, leite e mais 3" */
export function missingSummary(items: Item[]): string {
  const pending = items.filter((i) => !i.checkedAt);
  if (items.length === 0) return 'Nenhum item ainda';
  if (pending.length === 0) return 'Tudo pronto';
  const names = pending.slice(0, 3).map((i) => i.name.charAt(0).toLowerCase() + i.name.slice(1));
  const rest = pending.length - names.length;
  const verb = pending.length === 1 ? 'Falta' : 'Faltam';
  if (rest > 0) return `${verb} ${names.join(', ')} e mais ${rest}`;
  if (names.length === 1) return `${verb} ${names[0]}`;
  return `${verb} ${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;
}

/** Resumo curto dos cartões menores. */
export function shortSummary(list: List, items: Item[], today: Date): string {
  if (items.length === 0) return 'Nenhum item ainda';
  const pending = items.filter((i) => !i.checkedAt);
  if (pending.length === 0) return 'Tudo pronto';
  if (list.type === 'tasks') {
    const due = pending.filter((i) => ['overdue', 'today'].includes(dueGroup(i.dueOn, today))).length;
    if (due > 0) return `${due} para hoje`;
  }
  return `${pending.length === 1 ? 'Falta' : 'Faltam'} ${pending.length} de ${items.length}`;
}

export type SearchResult = { item: Item; list: List };

export function searchItems(lists: Lists, items: Items, query: string): SearchResult[] {
  const text = normalize(query);
  if (!text) return [];
  return Object.values(items)
    .filter((i) => !i.deletedAt && normalize(`${i.name} ${i.note}`).includes(text))
    .map((item) => ({ item, list: lists[item.listId] }))
    .filter(({ list }) => list && !list.deletedAt && !list.archivedAt)
    .sort((a, b) => Number(!!a.item.checkedAt) - Number(!!b.item.checkedAt) || a.item.name.localeCompare(b.item.name));
}
