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

describe('com colunas fora da comparação', () => {
  const compare = (prices: PricedItem['prices'][], slots: number[]) =>
    describeComparison(compareStores(prices.map((p) => ({ quantity: 1, prices: p })), slots), STORES);

  test('duas lojas: o preço que falta na coluna fora não tira o item da soma', () => {
    const result = compareStores([{ quantity: 1, prices: [500, null, 450] }], [0, 2]);
    expect(result.totals).toEqual([500, null, 450]);
    expect(result.winners).toEqual([2]);
    expect(compare([[500, null, 450]], [0, 2])).toEqual({
      title: 'Compensa comprar tudo no Super C',
      detail: 'Você gasta R$ 0,50 a menos que no Super A.',
    });
    expect(compare([[500, 999, 500]], [0, 2]).title).toBe('Dá no mesmo nos 2 supermercados');
  });

  test('uma loja só: mostra o total, sem comparar', () => {
    expect(compare([[null, 700, null], [null, 300, 1]], [1])).toEqual({
      title: 'Total no Super B',
      detail: 'A compra custa R$ 10,00.',
    });
    expect(compare([[700, null, 1]], [1])).toEqual({
      title: 'Informe os preços para somar',
      detail: 'Cada item precisa do preço no Super B.',
    });
  });

  test('o item continua fora se faltar preço numa coluna em uso', () => {
    expect(compare([[500, 600, null], [100, null, 1]], [0, 1]).detail).toBe(
      'Você gasta R$ 1,00 a menos que no Super B. 1 item ficou fora da soma por falta de preço.',
    );
  });
});
