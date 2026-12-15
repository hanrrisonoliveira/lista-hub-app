import type { Prices } from './list-types';
import { resolvePrices, type SitePrice } from './site-prices';
import type { Unit } from './units';

const NOW = new Date('2026-12-15T12:00:00Z');
const COCA = '07894900011517';
const list = { storeIds: ['boa:boa006', 'covabra:covabra17', null] as [string, string, null] };
const catalog: Record<string, SitePrice> = {
  [`boa:boa006|${COCA}`]: { cents: 1259, unit: 'unit', seenAt: '2026-12-15T03:00:00Z' },
  [`covabra:covabra17|${COCA}`]: { cents: 1299, unit: 'unit', seenAt: '2026-12-15T03:00:00Z' },
};
const lookup = (storeId: string, barcode: string) => catalog[`${storeId}|${barcode}`];
const item = (prices: Prices, extra: { barcode?: string | null; unit?: Unit } = {}) => ({
  prices,
  unit: 'unit' as Unit,
  barcode: COCA,
  ...extra,
});

test('usa o preço do site onde não há preço digitado', () => {
  expect(resolvePrices(item([null, null, 1350]), list, lookup, NOW)).toEqual({
    prices: [1259, 1299, 1350],
    origins: ['site', 'site', 'manual'],
    seenAt: ['2026-12-15T03:00:00Z', '2026-12-15T03:00:00Z', null],
  });
});

test('o preço digitado sempre vale mais que o do site', () => {
  const resolved = resolvePrices(item([1199, null, null]), list, lookup, NOW);
  expect(resolved.prices).toEqual([1199, 1299, null]);
  expect(resolved.origins).toEqual(['manual', 'site', null]);
});

test('sem produto escolhido ou sem loja ligada, fica como hoje', () => {
  expect(resolvePrices(item([null, 500, null], { barcode: null }), list, lookup, NOW).prices).toEqual([null, 500, null]);
  expect(resolvePrices(item([null, null, null]), {}, lookup, NOW).prices).toEqual([null, null, null]);
});

test('ignora preço do site com outra medida', () => {
  expect(resolvePrices(item([null, null, null], { unit: 'kg' }), list, lookup, NOW).prices).toEqual([null, null, null]);
});

test('preço do site com mais de 7 dias não entra na soma', () => {
  expect(resolvePrices(item([null, null, null]), list, lookup, new Date('2026-12-22T03:00:00Z')).prices).toEqual([
    1259, 1299, null,
  ]);
  expect(resolvePrices(item([null, null, null]), list, lookup, new Date('2026-12-22T03:00:01Z')).prices).toEqual([
    null, null, null,
  ]);
});

test('relógio do celular atrasado não descarta o preço', () => {
  expect(resolvePrices(item([null, null, null]), list, lookup, new Date('2026-12-14T12:00:00Z')).origins).toEqual([
    'site', 'site', null,
  ]);
});
