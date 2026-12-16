/** Catálogo de preços: leitura pública, gravação só pelo robô e agendamento das tarefas. */
import { createClient } from '@supabase/supabase-js';

import { collectStore, refreshProducts } from '../functions/collect-prices/collect.ts';
import { supabaseCatalog } from '../functions/collect-prices/db.ts';
import { vtexClient } from '../functions/collect-prices/vtex.ts';

import { admin, env, sql } from './helpers.js';

const visitor = createClient(env.API_URL, env.PUBLISHABLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const DENIED = '42501';
const BARCODES = ['07891000412855', '07896894900013'];

/** Site falso, com as respostas na ordem. */
function fakeClient(...answers: unknown[]) {
  return vtexClient(
    { host: 'loja.example', collection: '1' },
    { fetcher: async () => Response.json(answers.shift()), wait: async () => {} },
  );
}

async function clean() {
  sql(`
    delete from public.catalog_runs;
    delete from public.catalog_sources where chain = 'boa';
    delete from public.catalog_products where barcode in ('${BARCODES.join("','")}');
    delete from vault.secrets where name in ('project_url', 'collect_prices_secret');
  `);
}
beforeAll(clean);
afterAll(clean);

test('o robô grava produtos, códigos do site e preços, e marca indisponível sem apagar o preço', async () => {
  const db = supabaseCatalog(admin);
  const products = [
    { productName: 'Achocolatado Nescau 350g', items: [{ itemId: '39316', ean: '7891000412855', measurementUnit: 'un', unitMultiplier: 1 }] },
    { productName: 'Açúcar Caravelas 1kg', items: [{ itemId: '1746', ean: '7896894900013', measurementUnit: 'un', unitMultiplier: 1 }] },
  ];
  await refreshProducts('boa', { host: 'loja.example', collection: '1', topCount: 2 }, fakeClient(products), db);

  const offer = (availability: string, price = 1339) => ({
    items: [
      { id: '39316', seller: 'boa006', sellingPrice: price, availability: 'available' },
      { id: '1746', seller: 'boa006', sellingPrice: 359, availability },
    ],
  });
  expect(await collectStore('boa:boa006', fakeClient(offer('available')), db)).toMatchObject({ prices: 2, unavailable: 0 });
  expect(await collectStore('boa:boa006', fakeClient(offer('cannotBeDelivered', 1299)), db)).toMatchObject({
    prices: 1,
    unavailable: 1,
  });

  const { data } = await visitor
    .from('catalog_prices')
    .select('barcode, price_cents, available, unit')
    .eq('store_id', 'boa:boa006')
    .in('barcode', BARCODES)
    .order('barcode');
  expect(data).toEqual([
    { barcode: BARCODES[0], price_cents: 1299, available: true, unit: 'unit' },
    { barcode: BARCODES[1], price_cents: 359, available: false, unit: 'unit' },
  ]);
  const product = await visitor.from('catalog_products').select('name').eq('barcode', BARCODES[0]).single();
  expect(product.data).toEqual({ name: 'Achocolatado Nescau 350g' });

  await db.saveRun('prices:boa:boa006', { prices: 1 }, true);
  await db.saveRun('prices:boa:boa006', { error: 'vtex_http_429' }, false);
  const run = await admin.from('catalog_runs').select('result, succeeded_at').eq('target', 'prices:boa:boa006').single();
  // A falha não apaga a data do último sucesso.
  expect(run.data?.result).toEqual({ error: 'vtex_http_429' });
  expect(run.data?.succeeded_at).not.toBeNull();
});

test('qualquer pessoa lê o catálogo, mas ninguém grava pela API', async () => {
  const stores = await visitor.from('catalog_stores').select('id, chain, postal_code').order('id');
  expect(stores.data).toEqual(
    expect.arrayContaining([
      { id: 'boa:boa006', chain: 'boa', postal_code: '13201000' },
      { id: 'boa:boa008', chain: 'boa', postal_code: '13220000' },
    ]),
  );

  const price = { store_id: 'boa:boa006', barcode: BARCODES[0], price_cents: 1, seen_at: new Date().toISOString() };
  expect((await visitor.from('catalog_prices').insert(price)).error?.code).toBe(DENIED);
  expect((await visitor.from('catalog_products').insert({ barcode: '07894900530032', name: 'x' })).error?.code).toBe(DENIED);
  expect((await visitor.from('catalog_stores').update({ active: false }).eq('id', 'boa:boa006')).error?.code).toBe(DENIED);
  // O que só o robô usa nem pode ser lido.
  expect((await visitor.from('catalog_sources').select()).error?.code).toBe(DENIED);
  expect((await visitor.from('catalog_runs').select()).error?.code).toBe(DENIED);
});

test('o agendamento fica parado sem os segredos e depois pede uma tarefa por vez', () => {
  sql('delete from public.catalog_runs; delete from public.catalog_sources;');
  expect(sql('select private.request_price_collection()')).toBe('');

  // Endereço que não responde: o pedido sai pelo pg_net e falha sem efeito.
  sql(`
    select vault.create_secret('http://127.0.0.1:9', 'project_url');
    select vault.create_secret('teste', 'collect_prices_secret');
  `);
  // Primeiro a lista de produtos; as lojas esperam a rede ter produtos.
  expect(sql('select private.request_price_collection()')).toBe('products:boa');
  expect(sql('select private.request_price_collection()')).toBe('');

  sql(`
    insert into public.catalog_products (barcode, name) values ('${BARCODES[0]}', 'x') on conflict do nothing;
    insert into public.catalog_sources (chain, sku, barcode) values ('boa', '39316', '${BARCODES[0]}');
  `);
  expect(sql('select private.request_price_collection()')).toBe('prices:boa:boa006');
  expect(sql('select private.request_price_collection()')).toBe('prices:boa:boa008');
  expect(sql('select private.request_price_collection()')).toBe('');

  // Loja que deu certo hoje não é pedida de novo; a que falhou volta depois de 50 minutos.
  sql(`
    update public.catalog_runs set succeeded_at = now() where target in ('products:boa', 'prices:boa:boa006');
    update public.catalog_runs set requested_at = now() - interval '51 minutes';
  `);
  expect(sql('select private.request_price_collection()')).toBe('prices:boa:boa008');
  expect(sql("select count(*) from cron.job where jobname = 'collect-prices'")).toBe('1');
});
