import type { Item, List } from './list-types';
import { parseQuickAdd, type QuickAdd } from './parse-quick-add';
import { normalize } from '../text';

const MIN_LETTERS = 2;
const MAX_SUGGESTIONS = 8;

type Used = { item: Item; times: number; startsName: boolean };

/**
 * Itens já usados em listas do mesmo tipo que combinam com o que está sendo digitado.
 * Vêm primeiro os que começam com o texto, depois os mais usados e os mais recentes.
 * Ficam de fora os que já estão na lista e os de listas excluídas.
 */
export function suggestItems(
  lists: Readonly<Record<string, List>>,
  items: Readonly<Record<string, Item>>,
  list: List,
  text: string,
): QuickAdd[] {
  const typed = parseQuickAdd(text, list.type === 'market');
  const query = normalize(typed.name);
  if (query.length < MIN_LETTERS) return [];

  const used = new Map<string, Used>();
  const inList = new Set<string>();
  for (const item of Object.values(items)) {
    const source = lists[item.listId];
    if (item.deletedAt || !source || source.deletedAt || source.type !== list.type) continue;
    const name = normalize(item.name);
    if (source.id === list.id) inList.add(name);
    const startsName = name.startsWith(query);
    if (name === query || (!startsName && !name.includes(` ${query}`))) continue;
    const known = used.get(name);
    used.set(name, {
      item: known && known.item.createdAt >= item.createdAt ? known.item : item,
      times: (known?.times ?? 0) + 1,
      startsName,
    });
  }

  return [...used]
    .filter(([name]) => !inList.has(name))
    .map(([, entry]) => entry)
    .sort(
      (a, b) =>
        Number(b.startsName) - Number(a.startsName) ||
        b.times - a.times ||
        b.item.createdAt.localeCompare(a.item.createdAt),
    )
    .slice(0, MAX_SUGGESTIONS)
    .map(({ item }) => ({
      name: item.name,
      quantity: typed.quantity,
      // A medida digitada vale mais; sem ela, repete a da última vez.
      unit: list.type === 'market' && typed.unit === 'unit' ? item.unit : typed.unit,
    }));
}
