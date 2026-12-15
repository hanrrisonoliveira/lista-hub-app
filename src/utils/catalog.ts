// Catálogo de produtos com preço por loja. Por enquanto só existe o de demonstração;
// o de verdade virá do servidor na etapa 2 (PLANEJAMENTO.md, fase 6).

import { DEMO_PRODUCTS, DEMO_SEEN_AT, DEMO_STORES } from './catalog-demo';
import type { Item, List, StoreIds } from './list-types';
import { resolvePrices, type ResolvedPrices, type SitePrice, type SitePriceLookup } from './site-prices';
import { normalize } from './text';

export type CatalogProduct = {
  barcode: string;
  name: string;
  /** Preço por loja, como `boa:boa006`. */
  prices: Record<string, SitePrice>;
};

export type Catalog = {
  products: CatalogProduct[];
  /** Lojas que o catálogo liga às colunas quando a pessoa escolhe o primeiro produto. */
  stores: readonly { id: string; name: string }[];
  /** Por quantos dias um preço do site vale. */
  maxDays: number;
};

const demo: Catalog = {
  products: DEMO_PRODUCTS.map(([barcode, name, boa, covabra]) => ({
    barcode,
    name,
    prices: {
      [DEMO_STORES[0].id]: { cents: boa, unit: 'unit', seenAt: DEMO_SEEN_AT },
      [DEMO_STORES[1].id]: { cents: covabra, unit: 'unit', seenAt: DEMO_SEEN_AT },
    },
  })),
  stores: DEMO_STORES,
  // Na demonstração, os preços de 14/12 continuam valendo para poder testar depois.
  maxDays: Infinity,
};

/** O catálogo ativo. `null`: o app funciona como antes, só com os preços digitados. */
export const catalog: Catalog | null = process.env.EXPO_PUBLIC_PRICE_DEMO === '1' ? demo : null;

const MIN_SEARCH = 2;
const MAX_RESULTS = 5;

/** Produtos que têm todas as palavras digitadas, os que começam pelo que foi digitado primeiro. */
export function searchCatalog(source: Catalog | null, text: string): CatalogProduct[] {
  const words = normalize(text).split(' ').filter(Boolean);
  if (!source || normalize(text).length < MIN_SEARCH) return [];
  return source.products
    .map((product) => ({ product, name: normalize(product.name) }))
    .filter(({ name }) => words.every((word) => name.includes(word)))
    .sort((a, b) => Number(b.name.startsWith(words[0])) - Number(a.name.startsWith(words[0])) || a.name.length - b.name.length)
    .slice(0, MAX_RESULTS)
    .map(({ product }) => product);
}

export const findProduct = (source: Catalog | null, barcode: string | null | undefined): CatalogProduct | null =>
  (barcode && source?.products.find((p) => p.barcode === barcode)) || null;

/** Lojas a ligar às colunas: as do catálogo, e a terceira coluna continua livre para digitar. */
export function catalogStoreIds(source: Catalog): StoreIds {
  return [source.stores[0]?.id ?? null, source.stores[1]?.id ?? null, source.stores[2]?.id ?? null];
}

const lookupIn =
  (source: Catalog): SitePriceLookup =>
  (storeId, barcode) =>
    findProduct(source, barcode)?.prices[storeId];

/** Preços de um item, com os do site onde não há digitado. */
export function itemPrices(
  item: Pick<Item, 'prices' | 'unit' | 'barcode'>,
  list: Pick<List, 'storeIds'>,
  source: Catalog | null = catalog,
  now = new Date(),
): ResolvedPrices {
  if (!source) {
    return {
      prices: item.prices,
      origins: item.prices.map((p) => (p === null ? null : 'manual')) as ResolvedPrices['origins'],
      seenAt: [null, null, null],
    };
  }
  return resolvePrices(item, list, lookupIn(source), now, source.maxDays);
}

/** Itens com os preços que entram na soma. Use só para calcular: para editar, use os itens originais. */
export function withSitePrices<T extends Pick<Item, 'prices' | 'unit' | 'barcode'>>(
  items: T[],
  list: Pick<List, 'storeIds'>,
  source: Catalog | null = catalog,
): T[] {
  if (!source || !list.storeIds) return items;
  return items.map((item) => {
    const { prices } = itemPrices(item, list, source);
    return prices.every((p, i) => p === item.prices[i]) ? item : { ...item, prices };
  });
}
