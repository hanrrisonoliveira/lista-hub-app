import type { Item } from '../lists/types';

export type TaskDay = { day: string | null; items: Item[] };

/** Tarefas a fazer que dá para reordenar: só entre as do mesmo dia, ou entre as sem data. Dia com uma só fica de fora. */
export function reorderableDays(items: Item[]): TaskDay[] {
  const days = new Map<string | null, Item[]>();
  for (const item of [...items].sort((a, b) => a.position - b.position)) {
    if (item.checkedAt || item.deletedAt) continue;
    days.set(item.dueOn, [...(days.get(item.dueOn) ?? []), item]);
  }
  return [...days]
    .map(([day, sameDay]) => ({ day, items: sameDay }))
    .filter((d) => d.items.length > 1)
    .sort((a, b) => (a.day === null ? 1 : b.day === null ? -1 : a.day.localeCompare(b.day)));
}

export function moveTo(order: string[], id: string, index: number): string[] {
  'worklet';
  const rest = order.filter((other) => other !== id);
  return [...rest.slice(0, index), id, ...rest.slice(index)];
}

/** Distância do topo do grupo até a linha, com as linhas nesta ordem. */
export function topOf(order: string[], heights: Record<string, number>, id: string): number {
  'worklet';
  let top = 0;
  for (const other of order) {
    if (other === id) break;
    top += heights[other] ?? 0;
  }
  return top;
}

/** Posição da linha arrastada: ela passa a vizinha quando a borda cruza o meio dela. */
export function indexAt(order: string[], heights: Record<string, number>, id: string, top: number): number {
  'worklet';
  const bottom = top + (heights[id] ?? 0);
  const from = order.indexOf(id);
  let index = from;
  for (let i = 0; i < order.length; i += 1) {
    if (i === from) continue;
    const middle = topOf(order, heights, order[i]) + (heights[order[i]] ?? 0) / 2;
    if (i < from && top < middle) return i;
    if (i > from && bottom > middle) index = i;
  }
  return index;
}
