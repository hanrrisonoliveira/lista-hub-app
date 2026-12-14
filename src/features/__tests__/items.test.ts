import { categorize } from '../items/categorize';
import { dueGroup, formatDay } from '../items/dueDate';
import { parseQuickAdd } from '../items/parseQuickAdd';
import { formatAmountWithUnit, itemAmount, parseQuantity } from '../items/units';

test.each([
  ['banana', 'Banana', 1, 'unit'],
  ['3 detergente', 'Detergente', 3, 'unit'],
  ['2 kg de batata', 'Batata', 2, 'kg'],
  ['1,5 kg carne', 'Carne', 1.5, 'kg'],
  ['500g queijo prato', 'Queijo prato 500 g', 1, 'unit'],
  ['500 mg de paracetamol', 'Paracetamol 500 mg', 1, 'unit'],
  ['350 ml de água', 'Água 350 ml', 1, 'unit'],
  ['2 litros de leite', 'Leite', 2, 'liter'],
  ['2 dúzias de ovos', 'Ovos', 2, 'dozen'],
  ['2 lâmpadas', 'Lâmpadas', 2, 'unit'],
  ['0 arroz', '0 arroz', 1, 'unit'],
  ['  pão   francês ', 'Pão francês', 1, 'unit'],
])('entende %p', (text, name, quantity, unit) => {
  expect(parseQuickAdd(text)).toEqual({ name, quantity, unit });
});

test.each([
  ['Bananas', 'produce'],
  ['Limões', 'produce'],
  ['Suco de laranja', 'drinks'],
  ['Molho de tomate', 'pantry'],
  ['Pão de queijo', 'bakery'],
  ['Água sanitária', 'cleaning'],
  ['Pães', 'bakery'],
  ['Sucrilhos', 'pantry'],
  ['Salmão', 'meat'],
  ['Detergente', 'cleaning'],
  ['Pilha AA', 'other'],
])('coloca %p no corredor certo', (name, category) => {
  expect(categorize(name)).toBe(category);
});

test('a correção da pessoa vence o palpite', () => {
  expect(categorize('Pilha aa', { 'pilha aa': 'cleaning' })).toBe('cleaning');
  expect(categorize('constructor')).toBe('other');
});

test.each([
  ['3 camiseta', 'Camiseta', 3],
  ['2 unidades de soro', 'Soro', 2],
  ['2 kg de ração', 'Ração 2 kg', 1],
  ['2 pacotes de gaze', 'Gaze 2 pacotes', 1],
  ['500 mg de paracetamol', 'Paracetamol 500 mg', 1],
])('fora do Mercado, %p não vira medida', (text, name, quantity) => {
  expect(parseQuickAdd(text, false)).toEqual({ name, quantity, unit: 'unit' });
});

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

test('agrupa e escreve datas', () => {
  const today = new Date(2026, 11, 30);
  expect(dueGroup('2026-12-29', today)).toBe('overdue');
  expect(dueGroup('2026-12-30', today)).toBe('today');
  expect(dueGroup('2027-01-06', today)).toBe('week');
  expect(dueGroup('2027-01-07', today)).toBe('later');
  expect(dueGroup(null, today)).toBe('none');
  expect(formatDay('2026-12-31', today)).toBe('Amanhã');
  expect(formatDay('2027-01-02', today)).toBe('Sábado, 02/01/2027');
});
