// Coleta de preços, em duas tarefas que cabem no tempo de uma chamada da Edge Function:
// - `refreshProducts`, uma vez por semana: os mais vendidos de uma rede entram no catálogo;
// - `collectStore`, todo dia: o preço de cada produto do catálogo em uma loja.
// Não sabe onde grava: o banco entra por `CatalogDb`, para testar sem servidor.

import type { Chain } from './chains.ts';
import type { FoundProduct, VtexClient } from './vtex.ts';

export type CatalogStore = { id: string; chain: string; postalCode: string };

export type PriceRow = {
  storeId: string;
  barcode: string;
  /** `null`: o site não informou; o preço anterior continua guardado, como indisponível. */
  cents: number | null;
  available: boolean;
  seenAt: string;
};

export interface CatalogDb {
  store(id: string): Promise<CatalogStore | null>;
  /** Produtos que a rede tem no catálogo, com o código de cada um no site. */
  knownProducts(chain: string): Promise<Pick<FoundProduct, 'sku' | 'barcode'>[]>;
  saveProducts(chain: string, products: FoundProduct[]): Promise<void>;
  savePrices(rows: PriceRow[]): Promise<void>;
  /** Resultado da tarefa, como 'products:boa' ou 'prices:boa:boa006'. */
  saveRun(target: string, result: Record<string, unknown>, ok: boolean): Promise<void>;
}

/** Os mais vendidos da rede entram no catálogo. Quem sai da lista continua sendo consultado. */
export async function refreshProducts(name: string, chain: Chain, client: VtexClient, db: CatalogDb) {
  const found = await client.topProducts(chain.topCount);
  await db.saveProducts(name, found);
  return { chain: name, products: found.length };
}

export type StoreResult = {
  store: string;
  /** Preços disponíveis gravados. */
  prices: number;
  unavailable: number;
  /** Produtos que ficaram sem consulta porque o site parou de responder. */
  missing: number;
  error?: string;
};

/** A loja `boa:boa006` corresponde ao vendedor `boa006` no site. */
const sellerOf = (storeId: string) => storeId.slice(storeId.indexOf(':') + 1);

export async function collectStore(
  storeId: string,
  client: VtexClient,
  db: CatalogDb,
  now: () => Date = () => new Date(),
): Promise<StoreResult> {
  const result: StoreResult = { store: storeId, prices: 0, unavailable: 0, missing: 0 };
  const store = await db.store(storeId);
  if (!store) throw new Error('unknown_store');

  // Um código de barras por produto: se o site tiver dois cadastros iguais, vale o primeiro.
  const bySku = new Map<string, string>();
  const seen = new Set<string>();
  for (const { sku, barcode } of await db.knownProducts(store.chain)) {
    if (bySku.has(sku) || seen.has(barcode)) continue;
    bySku.set(sku, barcode);
    seen.add(barcode);
  }
  if (bySku.size === 0) return result;

  const { prices, error } = await client.prices([...bySku.keys()], sellerOf(store.id), store.postalCode);
  const seenAt = now().toISOString();
  const rows = prices
    .filter((price) => bySku.has(price.sku))
    .map((price) => ({ storeId, barcode: bySku.get(price.sku)!, cents: price.cents, available: price.available, seenAt }));
  await db.savePrices(rows);
  result.prices = rows.filter((row) => row.available).length;
  result.unavailable = rows.length - result.prices;
  result.missing = bySku.size - rows.length;
  if (error) result.error = error;
  return result;
}
