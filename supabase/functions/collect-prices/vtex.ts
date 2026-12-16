// Leitura dos sites na plataforma VTEX (Boa e, depois, Covabra).
// Só usa as consultas públicas que o próprio site usa: busca de produtos e simulação do carrinho.

import { normalizeBarcode } from '../_shared/barcode.ts';

export type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

/** Produto como o site mostra, já com o código de barras de 14 dígitos. */
export type FoundProduct = { sku: string; barcode: string; name: string };

/** Preço de um produto em uma loja, em centavos. `null` quando o site não informa. */
export type FoundPrice = { sku: string; cents: number | null; available: boolean };

const PAGE = 50;
const SIMULATION_BATCH = 20;
const TIMEOUT_MS = 30_000;
/** Pausa entre um pedido e outro, para não pesar no site. */
export const PAUSE_MS = 3000;
/** Quando o site pede calma (429), espera e tenta de novo, no máximo estas vezes. */
const RETRIES = 2;
const BUSY_WAIT_MS = 30_000;
export const USER_AGENT = 'ListaHubBot/1.0';

type VtexItem = {
  itemId?: string;
  ean?: string | null;
  measurementUnit?: string;
  unitMultiplier?: number;
};
type VtexProduct = { productName?: string; items?: VtexItem[] };

/**
 * Produtos de uma página da busca. Fica só o que é vendido por unidade e tem código de barras válido:
 * produto a granel (kg) tem outra conta e fica para depois.
 */
export function parseProducts(json: unknown): FoundProduct[] {
  if (!Array.isArray(json)) throw new Error('vtex_unexpected_products');
  const found: FoundProduct[] = [];
  for (const product of json as VtexProduct[]) {
    const name = product.productName?.replace(/\s+/g, ' ').trim();
    if (!name) continue;
    for (const item of product.items ?? []) {
      const barcode = normalizeBarcode(item.ean ?? '');
      if (!item.itemId || !barcode || item.measurementUnit !== 'un' || item.unitMultiplier !== 1) continue;
      found.push({ sku: item.itemId, barcode, name: name.slice(0, 200) });
    }
  }
  return found;
}

type SimulationItem = { id?: string; seller?: string; sellingPrice?: number; availability?: string };

/** Preços da simulação do carrinho, que já vêm em centavos e com as promoções da loja. */
export function parseSimulation(json: unknown, seller: string): FoundPrice[] {
  const items = (json as { items?: unknown } | null)?.items;
  if (!Array.isArray(items)) throw new Error('vtex_unexpected_simulation');
  return (items as SimulationItem[])
    .filter((item) => item.id && item.seller === seller)
    .map((item) => {
      const cents = Number.isInteger(item.sellingPrice) && item.sellingPrice! > 0 ? item.sellingPrice! : null;
      return { sku: item.id!, cents, available: item.availability === 'available' && cents !== null };
    });
}

export const chunk = <T>(rows: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(rows.length / size) }, (_, i) => rows.slice(i * size, (i + 1) * size));

export type VtexSite = {
  /** Endereço da plataforma, como `boa.vtexcommercestable.com.br`. */
  host: string;
  /** Coleção de onde vêm os produtos, como a dos mais vendidos. */
  collection: string;
};

export type ClientOptions = {
  fetcher?: Fetcher;
  wait?: (ms: number) => Promise<void>;
  pauseMs?: number;
  /** Depois deste momento (em ms, como `Date.now()`), não começa pedido novo. */
  deadline?: number;
  now?: () => number;
};

export function vtexClient(site: VtexSite, options: ClientOptions = {}) {
  const { fetcher = fetch, wait = sleep, pauseMs = PAUSE_MS, deadline = Infinity, now = Date.now } = options;
  let requests = 0;

  /** Espera, se ainda der tempo de fazer o pedido seguinte. */
  async function pause(ms: number) {
    if (now() + ms > deadline) throw new Error('deadline');
    await wait(ms);
  }

  async function getJson(path: string, init?: RequestInit, retries = RETRIES): Promise<unknown> {
    if (requests > 0) await pause(pauseMs);
    requests += 1;
    const response = await fetcher(`https://${site.host}${path}`, {
      ...init,
      headers: { 'User-Agent': USER_AGENT, Accept: 'application/json', ...init?.headers },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    // Respeita o limite do site: espera o tempo pedido e, se continuar, desiste.
    if (response.status === 429 && retries > 0) {
      await response.body?.cancel();
      await pause(retryAfterMs(response.headers.get('Retry-After')));
      return getJson(path, init, retries - 1);
    }
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(`vtex_http_${response.status}`);
    }
    return response.json();
  }

  return {
    /** Os mais vendidos da coleção, na ordem do site. */
    async topProducts(count: number): Promise<FoundProduct[]> {
      const found: FoundProduct[] = [];
      for (let from = 0; from < count; from += PAGE) {
        const to = Math.min(from + PAGE, count) - 1;
        const page = await getJson(
          `/api/catalog_system/pub/products/search?fq=productClusterIds:${encodeURIComponent(site.collection)}` +
            `&O=OrderByTopSaleDESC&_from=${from}&_to=${to}`,
        );
        found.push(...parseProducts(page));
        if ((page as unknown[]).length < to - from + 1) break;
      }
      return found;
    },

    /**
     * Preço de cada produto na loja (`seller`) que atende o CEP.
     * Se o site parar de responder no meio, devolve o que já veio e o motivo em `error`.
     */
    async prices(skus: string[], seller: string, postalCode: string): Promise<{ prices: FoundPrice[]; error?: string }> {
      const prices: FoundPrice[] = [];
      for (const batch of chunk(skus, SIMULATION_BATCH)) {
        try {
          const json = await getJson('/api/checkout/pub/orderForms/simulation?sc=1', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              items: batch.map((id) => ({ id, quantity: 1, seller })),
              country: 'BRA',
              postalCode,
            }),
          });
          prices.push(...parseSimulation(json, seller));
        } catch (error) {
          return { prices, error: error instanceof Error ? error.message.slice(0, 80) : 'unknown' };
        }
      }
      return { prices };
    },

    get requests() {
      return requests;
    },
  };
}

export type VtexClient = ReturnType<typeof vtexClient>;

/** `Retry-After` em segundos, limitado a 2 minutos; sem ele, 30 segundos. */
export function retryAfterMs(header: string | null): number {
  const seconds = Number(header);
  return header && Number.isFinite(seconds) && seconds >= 0 ? Math.min(seconds, 120) * 1000 : BUSY_WAIT_MS;
}

function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}
