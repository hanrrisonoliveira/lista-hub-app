import { compareStores, lineTotal, type PricedItem } from '../prices/compareStores';
import { describeComparison } from '../prices/describeComparison';
import { formatMoney, parseMoney, speakMoney } from '../prices/money';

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

test('trata empates e lista sem preços', () => {
  const tie = (prices: PricedItem['prices']) => describeComparison(compareStores([{ quantity: 1, prices }]), STORES);
  expect(tie([5, 5, 9]).title).toBe('Empate: Super A e Super B');
  expect(tie([5, 5, 5]).title).toBe('Dá no mesmo nos 3 supermercados');
  expect(tie([null, 5, 5]).title).toBe('Informe os preços para comparar');
  expect(describeComparison(compareStores([]), STORES).title).toBe('Informe os preços para comparar');
});

test('multiplica frações sem erro de ponto flutuante', () => {
  expect(lineTotal(1.5, 333)).toBe(500);
  expect(lineTotal(0.3, 10)).toBe(3);
});

test.each([
  ['2,49', 249],
  ['2.49', 249],
  ['R$ 2,49', 249],
  ['1.234,50', 123450],
  ['1.234', 123400],
  ['10', 1000],
  ['3,5', 350],
  ['', null],
  ['  ', null],
])('lê o preço %p', (text, cents) => {
  expect(parseMoney(text)).toEqual({ ok: true, cents });
});

test.each(['abc', '0', '0,00', '1,234', '-5', '2,,5', '1.23.4', '99999999'])('recusa o preço %p', (text) => {
  expect(parseMoney(text)).toEqual({ ok: false });
});

test('escreve valores em português', () => {
  expect(formatMoney(123450)).toBe('R$ 1.234,50');
  expect(formatMoney(5)).toBe('R$ 0,05');
  expect(speakMoney(790)).toBe('7 reais e 90 centavos');
  expect(speakMoney(101)).toBe('1 real e 1 centavo');
});
