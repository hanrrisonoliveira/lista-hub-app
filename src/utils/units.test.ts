import { formatAmountWithUnit, itemAmount, parseQuantity } from './units';

test('só o Mercado mostra a medida', () => {
  expect(itemAmount('market', { quantity: 1, unit: 'unit' })).toBe('1 un');
  expect(itemAmount('travel', { quantity: 3, unit: 'unit' })).toBe('3');
  expect(itemAmount('travel', { quantity: 1, unit: 'unit' })).toBeNull();
  expect(itemAmount('pharmacy', { quantity: 2, unit: 'kg' })).toBe('2 kg');
  expect(itemAmount('tasks', { quantity: 1, unit: 'unit' })).toBeNull();
});

test('quantidade', () => {
  expect(parseQuantity('1,5')).toBe(1.5);
  for (const bad of ['', '0', 'a', '-1', '1,2345', '12345']) expect(parseQuantity(bad)).toBeNull();
  expect(formatAmountWithUnit(2, 'dozen')).toBe('2 dúzias');
  expect(formatAmountWithUnit(1.5, 'kg')).toBe('1,5 kg');
});
