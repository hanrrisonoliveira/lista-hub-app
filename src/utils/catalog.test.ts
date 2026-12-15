import { normalizeBarcode } from './barcode';
import { catalog, findProduct, itemPrices, searchCatalog, withSitePrices, type Catalog } from './catalog';
import { DEMO_PRODUCTS } from './catalog-demo';
import type { Prices } from './list-types';

const COCA = '07894900011517';
const source: Catalog = {
  products: [
    { barcode: COCA, name: 'Refrigerante Coca-Cola Pet 2 L', prices: { 'boa:1': { cents: 1259, unit: 'unit', seenAt: '2026-12-14T15:00:00Z' } } },
    { barcode: '07896089013634', name: 'Café Pilão Tradicional 500 g', prices: {} },
    { barcode: '07896005800546', name: 'Café 3 Corações Fort 500 g', prices: {} },
    { barcode: '07891000377130', name: 'Biscoito Negresco com Café 90 g', prices: {} },
  ],
  stores: [{ id: 'boa:1', name: 'Boa' }],
  maxDays: 7,
};
const item = (prices: Prices, barcode?: string | null) => ({ prices, unit: 'unit' as const, barcode });

test('sem o modo de demonstração, não há catálogo', () => {
  expect(catalog).toBeNull();
  expect(searchCatalog(catalog, 'café')).toEqual([]);
});

test('acha pelo começo das palavras, sem acento, e põe primeiro o que começa com o digitado', () => {
  expect(searchCatalog(source, 'cafe').map((p) => p.barcode)).toEqual([
    '07896005800546',
    '07896089013634',
    '07891000377130',
  ]);
  expect(searchCatalog(source, 'cafe pil').map((p) => p.name)).toEqual(['Café Pilão Tradicional 500 g']);
  expect(searchCatalog(source, 'c')).toEqual([]);
  expect(searchCatalog(source, 'feijão')).toEqual([]);
});

test('o preço do site entra só com produto escolhido e loja ligada', () => {
  const list = { storeIds: ['boa:1', null, null] as ['boa:1', null, null] };
  const now = new Date('2026-12-15T12:00:00Z');
  expect(itemPrices(item([null, 500, null], COCA), list, source, now)).toMatchObject({
    prices: [1259, 500, null],
    origins: ['site', 'manual', null],
  });
  const plain = item([null, 500, null]);
  const linked = item([null, null, null], COCA);
  expect(withSitePrices([plain, linked], {}, source)).toEqual([plain, linked]);
  expect(withSitePrices([plain, linked], list, null)).toEqual([plain, linked]);
  const [same, priced] = withSitePrices([plain, linked], list, source);
  expect(same).toBe(plain);
  expect(priced.prices).toEqual([1259, null, null]);
  expect(findProduct(source, COCA)?.name).toBe('Refrigerante Coca-Cola Pet 2 L');
});

test('os códigos de barras da demonstração são válidos e não se repetem', () => {
  const codes = DEMO_PRODUCTS.map(([barcode]) => barcode);
  expect(codes.every((code) => normalizeBarcode(code) === code)).toBe(true);
  expect(new Set(codes).size).toBe(codes.length);
});
