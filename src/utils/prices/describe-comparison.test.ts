import { compareStores, type PricedItem } from './compare-stores';
import { describeComparison } from './describe-comparison';

const STORES = ['Super A', 'Super B', 'Super C'];

test('trata empates e lista sem preços', () => {
  const tie = (prices: PricedItem['prices']) => describeComparison(compareStores([{ quantity: 1, prices }]), STORES);
  expect(tie([5, 5, 9]).title).toBe('Empate: Super A e Super B');
  expect(tie([5, 5, 5]).title).toBe('Dá no mesmo nos 3 supermercados');
  expect(tie([null, 5, 5]).title).toBe('Informe os preços para comparar');
  expect(describeComparison(compareStores([]), STORES).title).toBe('Informe os preços para comparar');
});
