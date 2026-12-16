import { parsePastedItems } from './parse-pasted-items';
import { formatAmountWithUnit } from './units';

const pastedNames = (text: string) =>
  parsePastedItems(text, 'market').items.map((i) => `${i.name} ${formatAmountWithUnit(i.quantity, i.unit)}`);

test.each([
  ['2 leite\r\n\npão francês\n1,5 kg de carne', ['Leite 2 un', 'Pão francês 1 un', 'Carne 1,5 kg']],
  ['- leite\n• café\n☐ arroz\n[ ] sal\n✅ ovos', ['Leite 1 un', 'Café 1 un', 'Arroz 1 un', 'Sal 1 un', 'Ovos 1 un']],
  ['1. leite\n2) 3 café', ['Leite 1 un', 'Café 3 un']],
  ['1 - leite\n2 - café', ['Leite 1 un', 'Café 1 un']],
  ['2 - leite\n3x café', ['Leite 2 un', 'Café 3 un']],
  ['leite, 1,5 kg de carne, pão', ['Leite 1 un', 'Carne 1,5 kg', 'Pão 1 un']],
  ['queijo, fatiado\npão', ['Queijo, fatiado 1 un', 'Pão 1 un']],
  ['*Hortifruti:*\nbanana\n---', ['Banana 1 un']],
  ['[14/12/2026 10:30:15] Ana: leite\n[10:31, 14/12/2026] Ana Paula: 2 café', ['Leite 1 un', 'Café 2 un']],
])('lê o texto colado %j', (text, expected) => {
  expect(pastedNames(text)).toEqual(expected);
});

test('texto colado: pula repetidos e, em Tarefas, mantém a frase inteira', () => {
  expect(parsePastedItems('Café\ncafe\nleite', 'market', ['Leite'])).toMatchObject({ items: [{ name: 'Café' }], skipped: 2 });
  expect(parsePastedItems('2 ligações para o banco', 'tasks').items).toEqual([
    { name: '2 ligações para o banco', quantity: 1, unit: 'unit' },
  ]);
  expect(parsePastedItems(' \n ', 'market')).toEqual({ items: [], skipped: 0 });
});
