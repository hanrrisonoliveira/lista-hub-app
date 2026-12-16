import { categorize } from './categorize';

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
