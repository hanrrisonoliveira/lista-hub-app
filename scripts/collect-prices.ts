/// <reference types="node" />
// Ensaio do robô de preços no computador: consulta o site de verdade e não grava nada no banco.
// Uso: node scripts/collect-prices.ts [rede] [quantidade de produtos]   (Node 23.6 ou mais novo)
// Exemplo: node scripts/collect-prices.ts boa 40
// Faz os mesmos pedidos, no mesmo ritmo, que o robô do servidor. Não rode várias vezes seguidas.

import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { CHAINS } from '../supabase/functions/collect-prices/chains.ts';
import {
  collectStore,
  refreshProducts,
  type CatalogDb,
  type CatalogStore,
  type PriceRow,
} from '../supabase/functions/collect-prices/collect.ts';
import { vtexClient, type FoundProduct } from '../supabase/functions/collect-prices/vtex.ts';

// As mesmas lojas da migração 20261215160000_create_catalog.sql.
const STORES: CatalogStore[] = [
  { id: 'boa:boa006', chain: 'boa', postalCode: '13201000' },
  { id: 'boa:boa008', chain: 'boa', postalCode: '13220000' },
];

const name = process.argv[2] ?? 'boa';
const chain = CHAINS[name];
if (!chain) throw new Error(`Rede desconhecida: ${name}. Use uma de: ${Object.keys(CHAINS).join(', ')}`);
const count = Number(process.argv[3] ?? chain.topCount);

const products: FoundProduct[] = [];
const prices: PriceRow[] = [];
const memory: CatalogDb = {
  store: async (id) => STORES.find((store) => store.id === id) ?? null,
  knownProducts: async () => products,
  saveProducts: async (_chain, found) => void products.push(...found),
  savePrices: async (rows) => void prices.push(...rows),
  saveRun: async (target, result, ok) => console.log(target, ok ? 'ok' : 'falhou', result),
};

const started = Date.now();
const client = vtexClient(chain);
console.log(await refreshProducts(name, { ...chain, topCount: count }, client, memory));
for (const store of STORES.filter((s) => s.chain === name)) {
  console.log(await collectStore(store.id, client, memory));
}
console.log(`${client.requests} pedidos ao site em ${Math.round((Date.now() - started) / 1000)} s`);

const real = (cents: number | null) => (cents === null ? '-' : (cents / 100).toFixed(2).replace('.', ','));
const stores = STORES.filter((s) => s.chain === name).map((s) => s.id);
const lines = [['codigo', 'produto', ...stores].join(';')];
for (const product of products) {
  const cells = stores.map((store) => {
    const row = prices.find((p) => p.storeId === store && p.barcode === product.barcode);
    return !row ? '' : row.available ? real(row.cents) : 'indisponível';
  });
  lines.push([product.barcode, product.name, ...cells].join(';'));
}
const file = join(tmpdir(), `precos-${name}.csv`);
writeFileSync(file, lines.join('\n'));
console.log(`Tabela: ${file}`);
