import { normalizeBarcode as appBarcode } from '@/utils/barcode';

import { normalizeBarcode } from '../_shared/barcode.ts';
import { collectStore, refreshProducts, type CatalogDb, type PriceRow } from './collect.ts';
import { parseProducts, parseSimulation, retryAfterMs, vtexClient, type FoundProduct } from './vtex.ts';

const SITE = { host: 'loja.example', collection: '10' };

const product = (itemId: string, ean: string | null, name = `Produto ${itemId}`, unit = 'un', multiplier = 1) => ({
  productName: `  ${name}  `,
  items: [{ itemId, ean, measurementUnit: unit, unitMultiplier: multiplier }],
});

const simulation = (seller: string, items: [string, number, string][]) => ({
  items: items.map(([id, sellingPrice, availability]) => ({ id, seller, sellingPrice, availability })),
});

/** Site falso: responde na ordem dada e guarda os pedidos. */
function fakeSite(...answers: (unknown | { status: number; retryAfter?: string })[]) {
  const requests: { url: string; body?: unknown }[] = [];
  const waits: number[] = [];
  const fetcher = jest.fn(async (url: string, init?: RequestInit) => {
    requests.push({ url, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    const answer = answers.shift();
    const status = (answer as { status?: number })?.status;
    if (status) {
      const headers = (answer as { retryAfter?: string }).retryAfter ? { 'Retry-After': (answer as { retryAfter: string }).retryAfter } : undefined;
      return new Response('Too Many Requests', { status, headers });
    }
    return Response.json(answer);
  });
  const wait = jest.fn(async (ms: number) => void waits.push(ms));
  return { fetcher, wait, requests, waits };
}

function memoryDb(known: Pick<FoundProduct, 'sku' | 'barcode'>[] = []) {
  const saved = { products: [] as FoundProduct[], prices: [] as PriceRow[], runs: [] as unknown[] };
  const db: CatalogDb = {
    store: async (id) => (id === 'boa:boa006' ? { id, chain: 'boa', postalCode: '13201000' } : null),
    knownProducts: async () => [...known, ...saved.products],
    saveProducts: async (_chain, products) => void saved.products.push(...products),
    savePrices: async (rows) => void saved.prices.push(...rows),
    saveRun: async (...run) => void saved.runs.push(run),
  };
  return { db, saved };
}

describe('código de barras do robô', () => {
  it('grava igual ao app', () => {
    for (const code of ['7891000412855', '07891000412855', '789100041285', '96385074', '0000000000000', 'abc', '7891000412856']) {
      expect(normalizeBarcode(code)).toBe(appBarcode(code));
    }
  });
});

describe('parseProducts', () => {
  it('fica só com produto por unidade e código de barras válido', () => {
    const found = parseProducts([
      product('1', '7891000412855', 'Achocolatado   Nescau 350g'),
      product('2', '70847033929'), // código inválido
      product('3', null),
      product('4', '7896894900013', 'Banana', 'kg', 0.5),
      product('5', '7896894900013', 'Açúcar Caravelas 1kg'),
    ]);
    expect(found).toEqual([
      { sku: '1', barcode: '07891000412855', name: 'Achocolatado Nescau 350g' },
      { sku: '5', barcode: '07896894900013', name: 'Açúcar Caravelas 1kg' },
    ]);
  });

  it('recusa resposta fora do formato', () => {
    expect(() => parseProducts({ error: 'x' })).toThrow('vtex_unexpected_products');
  });
});

describe('parseSimulation', () => {
  it('lê o preço da loja pedida, em centavos', () => {
    const json = simulation('boa006', [
      ['1', 1339, 'available'],
      ['2', 559, 'cannotBeDelivered'],
      ['3', 0, 'available'],
    ]);
    json.items.push({ id: '4', seller: '1', sellingPrice: 100, availability: 'available' });
    expect(parseSimulation(json, 'boa006')).toEqual([
      { sku: '1', cents: 1339, available: true },
      { sku: '2', cents: 559, available: false },
      { sku: '3', cents: null, available: false },
    ]);
  });
});

describe('vtexClient', () => {
  it('pede os mais vendidos em páginas e espera entre os pedidos', async () => {
    const page1 = Array.from({ length: 50 }, (_, i) => product(String(i + 1), '7891000412855'));
    const site = fakeSite(page1, [product('51', '7896894900013')]);
    const client = vtexClient(SITE, { fetcher: site.fetcher, wait: site.wait, pauseMs: 3000 });
    const found = await client.topProducts(120);
    expect(found).toHaveLength(51);
    expect(site.requests.map((r) => r.url)).toEqual([
      'https://loja.example/api/catalog_system/pub/products/search?fq=productClusterIds:10&O=OrderByTopSaleDESC&_from=0&_to=49',
      'https://loja.example/api/catalog_system/pub/products/search?fq=productClusterIds:10&O=OrderByTopSaleDESC&_from=50&_to=99',
    ]);
    expect(site.waits).toEqual([3000]);
    expect(site.fetcher.mock.calls[0][1]?.headers).toMatchObject({ 'User-Agent': 'ListaHubBot/1.0' });
  });

  it('consulta preços em pacotes de 20, com a loja e o CEP', async () => {
    const skus = Array.from({ length: 45 }, (_, i) => String(i));
    const site = fakeSite(simulation('boa006', []), simulation('boa006', []), simulation('boa006', [['44', 100, 'available']]));
    const client = vtexClient(SITE, { fetcher: site.fetcher, wait: site.wait });
    const { prices, error } = await client.prices(skus, 'boa006', '13201000');
    expect(error).toBeUndefined();
    expect(prices).toEqual([{ sku: '44', cents: 100, available: true }]);
    expect(site.requests.map((r) => (r.body as { items: unknown[] }).items.length)).toEqual([20, 20, 5]);
    expect(site.requests[0].body).toMatchObject({ country: 'BRA', postalCode: '13201000' });
    expect((site.requests[0].body as { items: unknown[] }).items[0]).toEqual({ id: '0', quantity: 1, seller: 'boa006' });
  });

  it('respeita o limite do site: espera, tenta de novo e desiste guardando o que veio', async () => {
    const skus = Array.from({ length: 40 }, (_, i) => String(i));
    const site = fakeSite(
      simulation('boa006', [['0', 100, 'available']]),
      { status: 429, retryAfter: '10' },
      { status: 429 },
      { status: 429 },
    );
    const client = vtexClient(SITE, { fetcher: site.fetcher, wait: site.wait, pauseMs: 3000 });
    const { prices, error } = await client.prices(skus, 'boa006', '13201000');
    expect(prices).toEqual([{ sku: '0', cents: 100, available: true }]);
    expect(error).toBe('vtex_http_429');
    expect(site.waits).toEqual([3000, 10_000, 3000, 30_000, 3000]);
  });

  it('não começa pedido depois do prazo', async () => {
    let clock = 0;
    const site = fakeSite(simulation('boa006', []), simulation('boa006', []));
    const client = vtexClient(SITE, {
      fetcher: site.fetcher,
      wait: async (ms) => void (clock += ms),
      pauseMs: 3000,
      deadline: 5000,
      now: () => clock,
    });
    const { error } = await client.prices(Array.from({ length: 60 }, (_, i) => String(i)), 'boa006', '13201000');
    expect(site.requests).toHaveLength(2);
    expect(error).toBe('deadline');
  });

  it('lê o Retry-After com limite', () => {
    expect(retryAfterMs('5')).toBe(5000);
    expect(retryAfterMs('9999')).toBe(120_000);
    expect(retryAfterMs(null)).toBe(30_000);
    expect(retryAfterMs('Wed, 21 Oct 2026 07:28:00 GMT')).toBe(30_000);
  });
});

describe('coleta', () => {
  const chain = { ...SITE, topCount: 50 };

  it('grava os mais vendidos e depois o preço de cada um na loja', async () => {
    const { db, saved } = memoryDb();
    const site = fakeSite(
      [product('1', '7891000412855'), product('2', '7896894900013'), product('3', '7891000412855')],
      simulation('boa006', [
        ['1', 1339, 'available'],
        ['2', 359, 'cannotBeDelivered'],
      ]),
    );
    const client = vtexClient(SITE, { fetcher: site.fetcher, wait: site.wait });
    expect(await refreshProducts('boa', chain, client, db)).toEqual({ chain: 'boa', products: 3 });

    const result = await collectStore('boa:boa006', client, db, () => new Date('2026-12-16T09:40:00Z'));
    expect(result).toEqual({ store: 'boa:boa006', prices: 1, unavailable: 1, missing: 0 });
    // O terceiro cadastro tem o mesmo código de barras do primeiro e não é consultado.
    expect((site.requests[1].body as { items: { id: string }[] }).items.map((i) => i.id)).toEqual(['1', '2']);
    expect(saved.prices).toEqual([
      { storeId: 'boa:boa006', barcode: '07891000412855', cents: 1339, available: true, seenAt: '2026-12-16T09:40:00.000Z' },
      { storeId: 'boa:boa006', barcode: '07896894900013', cents: 359, available: false, seenAt: '2026-12-16T09:40:00.000Z' },
    ]);
  });

  it('informa quantos produtos ficaram sem consulta quando o site para', async () => {
    const known = Array.from({ length: 30 }, (_, i) => ({ sku: String(i), barcode: String(i).padStart(14, '0') }));
    const { db, saved } = memoryDb(known);
    const site = fakeSite(simulation('boa006', [['0', 100, 'available']]), { status: 500 });
    const client = vtexClient(SITE, { fetcher: site.fetcher, wait: site.wait });
    const result = await collectStore('boa:boa006', client, db);
    expect(result).toMatchObject({ prices: 1, missing: 29, error: 'vtex_http_500' });
    expect(saved.prices).toHaveLength(1);
  });

  it('não consulta o site para loja desconhecida ou rede sem produtos', async () => {
    const site = fakeSite();
    const client = vtexClient(SITE, { fetcher: site.fetcher, wait: site.wait });
    await expect(collectStore('boa:boa999', client, memoryDb().db)).rejects.toThrow('unknown_store');
    expect(await collectStore('boa:boa006', client, memoryDb().db)).toMatchObject({ prices: 0 });
    expect(site.fetcher).not.toHaveBeenCalled();
  });
});
