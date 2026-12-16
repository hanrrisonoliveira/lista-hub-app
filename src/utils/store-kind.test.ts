import { guessStoreKind, productGroup } from './store-kind';

test.each([
  ['22021000', 'food'], // refrigerante
  ['08039000', 'food'], // banana
  ['19052090', 'food'], // pão
  ['30049099', 'medicine'],
  ['33051000', 'hygiene'], // xampu
  ['34011190', 'hygiene'], // sabonete
  ['48181000', 'hygiene'], // papel higiênico
  ['34022000', 'cleaning'], // detergente
  ['96031000', 'cleaning'], // vassoura
  ['25232910', 'construction'], // cimento
  ['32091010', 'construction'], // tinta
  ['84818019', 'construction'], // torneira
  ['73239300', 'other'], // panela: utilidade, não obra
  ['85061019', 'other'], // pilha
])('o NCM %s é do grupo %s', (ncm, group) => {
  expect(productGroup(ncm)).toBe(group);
});

test.each([null, '', '1234', 'abcdefgh'])('NCM ausente ou inválido não tem grupo: %p', (ncm) => {
  expect(productGroup(ncm)).toBeNull();
});

const FOOD = ['10063021', '02013000', '04012010', '07020000', '15079011', '09012100', '17019900', '22021000'];
const BAKERY = ['19052090', '19052090', '09012100', '04069010', '16010000'];
const MEDICINE = ['30049099', '30049069', '30049045'];
const HOME = ['33051000', '34022000', '73239300', '96031000', '85061019'];
const BUILDING = ['25232910', '32091010', '84818019', '73181500', '85444900'];

describe('guessStoreKind', () => {
  test('mercado: muita comida, mesmo com xampu, detergente e panela', () => {
    expect(guessStoreKind([...FOOD, ...HOME])).toEqual({ kind: 'market', sure: true });
  });

  test('padaria: poucos itens, quase todos pão, café, queijo e frios', () => {
    expect(guessStoreKind(BAKERY)).toEqual({ kind: 'bakery', sure: true });
  });

  test('compra grande com pão e queijo continua sendo de mercado', () => {
    expect(guessStoreKind([...BAKERY, ...FOOD, ...HOME])).toEqual({ kind: 'market', sure: true });
  });

  test('farmácia: remédios e higiene, quase sem comida', () => {
    expect(guessStoreKind([...MEDICINE, '33051000', '34011190', '17049020'])).toEqual({ kind: 'pharmacy', sure: true });
  });

  test('material de construção, mesmo com um refrigerante', () => {
    expect(guessStoreKind([...BUILDING, '22021000'])).toEqual({ kind: 'construction', sure: true });
  });

  test('loja de departamento, sem comida: pergunta', () => {
    expect(guessStoreKind(HOME)).toEqual({ kind: null, sure: false });
  });

  test('nota resumida, sem NCM: pergunta', () => {
    expect(guessStoreKind([null, null, null])).toEqual({ kind: null, sure: false });
  });

  test('um item só não decide', () => {
    expect(guessStoreKind(['22021000'])).toEqual({ kind: null, sure: false });
  });
});
