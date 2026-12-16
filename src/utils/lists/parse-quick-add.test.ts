import { parseQuickAdd } from './parse-quick-add';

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
  ['3 camiseta', 'Camiseta', 3],
  ['2 unidades de soro', 'Soro', 2],
  ['2 kg de ração', 'Ração 2 kg', 1],
  ['2 pacotes de gaze', 'Gaze 2 pacotes', 1],
  ['500 mg de paracetamol', 'Paracetamol 500 mg', 1],
])('fora do Mercado, %p não vira medida', (text, name, quantity) => {
  expect(parseQuickAdd(text, false)).toEqual({ name, quantity, unit: 'unit' });
});
