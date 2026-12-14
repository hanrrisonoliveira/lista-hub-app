import { formatMoney, formatMoneyInput, parseMoney, speakMoney } from './money';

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

const typeMoney = (keys: string) => [...keys].reduce((text, key) => formatMoneyInput(text + key, text), '');

test.each([
  ['12597', '125,97'],
  ['125,97', '125,97'],
  ['5', '0,05'],
  ['0,50', '0,50'],
  ['1000', '10,00'],
  ['798025', '7.980,25'],
  ['7980,25', '7.980,25'],
  ['7,980,25', '7.980,25'],
  ['2.49', '2,49'],
  ['0', ''],
  ['99999999', '99.999,99'],
])('ao digitar %p o campo mostra %p', (keys, shown) => {
  expect(typeMoney(keys)).toBe(shown);
});

test.each([
  ['R$ 1234,50', '1.234,50'],
  ['7,980,25', '7.980,25'],
  ['2.5', '2,50'],
  ['1.234', '1.234,00'],
  ['abc', 'abc'],
  ['99999999', '99999999'],
])('ao colar %p o campo mostra %p', (text, shown) => {
  expect(formatMoneyInput(text)).toBe(shown);
});

test('apagar tira o último número, até o campo ficar vazio', () => {
  expect(formatMoneyInput('125,9', '125,97')).toBe('12,59');
  expect(formatMoneyInput('0,0', '0,05')).toBe('');
});
