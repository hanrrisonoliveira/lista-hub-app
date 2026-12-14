import { indexAt, moveTo, reorderableDays, topOf } from '../items/reorder';
import { useAppStore } from '../lists/store';

const heights = { a: 50, b: 100, c: 50 };
const order = ['a', 'b', 'c'];

test('a linha só passa a vizinha ao cruzar o meio dela', () => {
  expect(topOf(order, heights, 'c')).toBe(150);
  expect(indexAt(order, heights, 'a', 0)).toBe(0);
  expect(indexAt(order, heights, 'a', 49)).toBe(0);
  expect(indexAt(order, heights, 'a', 51)).toBe(1);
  expect(indexAt(order, heights, 'a', 500)).toBe(2);
  expect(indexAt(order, heights, 'c', 101)).toBe(2);
  expect(indexAt(order, heights, 'c', 99)).toBe(1);
  expect(indexAt(order, heights, 'c', -500)).toBe(0);
});

test('depois da troca, a linha parada não volta sozinha', () => {
  const swapped = moveTo(order, 'a', 1);
  expect(swapped).toEqual(['b', 'a', 'c']);
  expect(indexAt(swapped, heights, 'a', 51)).toBe(1);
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
