import { guessStoreKind, isFoodStore, productGroup, STORE_KINDS } from './store-kind';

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

  test('hortifruti: quase só frutas, legumes e verduras', () => {
    const produce = ['08039000', '07020000', '08051000', '07031019', '07049000', '08081000', '07099300'];
    expect(guessStoreKind([...produce, '04070011'])).toEqual({ kind: 'greengrocer', sure: true });
  });

  test('açougue: carnes, frango e linguiça', () => {
    const meat = ['02013000', '02023000', '02071400', '16010000', '02032900'];
    expect(guessStoreKind([...meat, '25010020'])).toEqual({ kind: 'butcher', sure: true });
  });

  test('compra de mercado com bastante fruta continua sendo de mercado', () => {
    const fruits = ['08039000', '08051000', '07020000', '08081000'];
    expect(guessStoreKind([...fruits, ...FOOD.slice(0, 5)])).toEqual({ kind: 'market', sure: true });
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

test('lojas de comida entram na lista de Mercado sem aviso', () => {
  expect(STORE_KINDS.filter(isFoodStore)).toEqual(['market', 'greengrocer', 'butcher', 'bakery']);
  expect(isFoodStore(null)).toBe(false);
});
