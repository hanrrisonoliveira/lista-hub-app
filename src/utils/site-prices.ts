// Junta o preço digitado com o preço visto no site do mercado.
// Ainda sem tela: o catálogo e o robô de coleta vêm na etapa 2 (PLANEJAMENTO.md, fase 6).

import type { Item, List, Prices } from './list-types';
import type { Unit } from './units';

/** Preço de um produto em uma loja, como veio do catálogo. */
export type SitePrice = {
  /** Preço por medida, em centavos. */
  cents: number;
  unit: Unit;
  /** Quando o robô viu o preço, em ISO. */
  seenAt: string;
};

/** Busca no catálogo guardado no aparelho. */
export type SitePriceLookup = (storeId: string, barcode: string) => SitePrice | undefined;

/** `receipt`: pago numa nota fiscal (fase 6). */
export type PriceOrigin = 'manual' | 'site' | 'receipt' | null;
type Triple<T> = [T, T, T];

export type ResolvedPrices = {
  /** O que entra na comparação. */
  prices: Prices;
  origins: Triple<PriceOrigin>;
  /** Quando o preço do site foi visto; `null` nos digitados. */
  seenAt: Triple<string | null>;
};

/** Promoções mudam toda semana; preço mais velho que isso não entra na soma. */
export const SITE_PRICE_MAX_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Preço de cada mercado para um item. O digitado sempre vale mais.
 * O do site só entra se o item tiver produto, a coluna tiver loja, a medida for a mesma e o preço for recente.
 */
export function resolvePrices(
  item: Pick<Item, 'prices' | 'unit' | 'barcode'>,
  list: Pick<List, 'storeIds'>,
  lookup: SitePriceLookup,
  now = new Date(),
  maxDays = SITE_PRICE_MAX_DAYS,
): ResolvedPrices {
  const resolved: ResolvedPrices = {
    prices: [null, null, null],
    origins: [null, null, null],
    seenAt: [null, null, null],
  };
  for (const slot of [0, 1, 2] as const) {
    const typed = item.prices[slot];
    if (typed !== null) {
      resolved.prices[slot] = typed;
      resolved.origins[slot] = 'manual';
      continue;
    }
    const storeId = list.storeIds?.[slot];
    const site = item.barcode && storeId ? lookup(storeId, item.barcode) : undefined;
    if (!site || site.unit !== item.unit || !isFresh(site.seenAt, now, maxDays)) continue;
    resolved.prices[slot] = site.cents;
    resolved.origins[slot] = 'site';
    resolved.seenAt[slot] = site.seenAt;
  }
  return resolved;
}

/** Data no futuro conta como recente: o relógio do celular pode estar atrasado. */
function isFresh(seenAt: string, now: Date, maxDays: number): boolean {
  return now.getTime() - Date.parse(seenAt) <= maxDays * DAY_MS;
}
