import { compareStores, lineTotal, type PricedItem } from './compare-stores';
import { describeComparison } from './describe-comparison';

const STORES = ['Super A', 'Super B', 'Super C'];
const LIST: PricedItem[] = [
  { quantity: 1, prices: [790, 849, 699] },
  { quantity: 1, prices: [899, 749, 990] },
  { quantity: 2, prices: [549, 579, 499] },
  { quantity: 1, prices: [2490, 2290, 2650] },
  { quantity: 1, prices: [1090, 1249, 1320] },
  { quantity: 1, prices: [2790, 2990, 2850] },
  { quantity: 1, prices: [1890, 1750, 1990] },
  { quantity: 1, prices: [1290, 1350, 1190] },
  { quantity: 1, prices: [890, 950, 790] },
];

test('soma a lista e aponta o mercado que compensa', () => {
  const result = compareStores(LIST);
  expect(result.totals).toEqual([13227, 13335, 13477]);
  expect(describeComparison(result, STORES)).toEqual({
    title: 'Compensa comprar tudo no Super A',
    detail: 'Você gasta R$ 2,50 a menos que no Super C.',
  });
});

test('deixa fora da soma o item com preço faltando e avisa', () => {
  const result = compareStores([...LIST, { quantity: 1, prices: [1, null, 1] }]);
  expect(result.totals).toEqual([13227, 13335, 13477]);
  expect(describeComparison(result, STORES).detail).toContain('1 item ficou fora da soma');
});

test('multiplica frações sem erro de ponto flutuante', () => {
  expect(lineTotal(1.5, 333)).toBe(500);
  expect(lineTotal(0.3, 10)).toBe(3);
});
