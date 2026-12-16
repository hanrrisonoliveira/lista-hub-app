import { indexAt, moveTo, topOf } from './reorder';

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
