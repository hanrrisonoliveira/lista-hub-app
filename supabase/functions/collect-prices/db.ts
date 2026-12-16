// Gravação do catálogo no Supabase, com a chave de serviço. O app só lê essas tabelas.

import type { SupabaseClient } from '@supabase/supabase-js';

import type { CatalogDb, PriceRow } from './collect.ts';
import { chunk, type FoundProduct } from './vtex.ts';

const BATCH = 500;

async function check<T>(query: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await query;
  if (error) throw new Error(`db:${error.message}`.slice(0, 80));
  return data;
}

export function supabaseCatalog(admin: SupabaseClient): CatalogDb {
  return {
    async store(id) {
      const row = await check(
        admin.from('catalog_stores').select('id, chain, postal_code').eq('id', id).eq('active', true).maybeSingle(),
      );
      return row ? { id: row.id as string, chain: row.chain as string, postalCode: row.postal_code as string } : null;
    },

    async knownProducts(chain) {
      const all: { sku: string; barcode: string }[] = [];
      // A API devolve até 1.000 linhas por vez.
      for (let from = 0; ; from += 1000) {
        const rows = await check(
          admin.from('catalog_sources').select('sku, barcode').eq('chain', chain).order('sku').range(from, from + 999),
        );
        all.push(...((rows ?? []) as { sku: string; barcode: string }[]));
        if (!rows || rows.length < 1000) return all;
      }
    },

    async saveProducts(chain, products: FoundProduct[]) {
      for (const batch of chunk(products, BATCH)) {
        // O nome do primeiro mercado que trouxe o produto fica; outro mercado não o troca.
        await check(
          admin
            .from('catalog_products')
            .upsert(
              unique(batch, (p) => p.barcode).map(({ barcode, name }) => ({ barcode, name })),
              { onConflict: 'barcode', ignoreDuplicates: true },
            ),
        );
        await check(
          admin.from('catalog_sources').upsert(
            unique(batch, (p) => p.sku).map(({ sku, barcode }) => ({ chain, sku, barcode })),
            { onConflict: 'chain,sku' },
          ),
        );
      }
    },

    async saveRun(target, result, ok) {
      // Sem `succeeded_at` na falha, para o agendamento pedir a tarefa de novo.
      const row: Record<string, unknown> = { target, result };
      if (ok) row.succeeded_at = new Date().toISOString();
      await check(admin.from('catalog_runs').upsert(row, { onConflict: 'target' }));
    },

    async savePrices(rows: PriceRow[]) {
      const key = (row: PriceRow) => `${row.storeId}|${row.barcode}`;
      const available = unique(rows.filter((row) => row.available && row.cents !== null), key);
      for (const batch of chunk(available, BATCH)) {
        await check(
          admin.from('catalog_prices').upsert(
            batch.map((row) => ({
              store_id: row.storeId,
              barcode: row.barcode,
              unit: 'unit',
              price_cents: row.cents,
              available: true,
              seen_at: row.seenAt,
            })),
            { onConflict: 'store_id,barcode' },
          ),
        );
      }
      // Indisponível: mantém o último preço, marcado como indisponível. Produto sem preço anterior não entra.
      const unavailable = unique(rows.filter((row) => !row.available || row.cents === null), key);
      const byStore = Map.groupBy(unavailable, (row) => row.storeId);
      for (const [storeId, storeRows] of byStore) {
        for (const batch of chunk(storeRows, 200)) {
          await check(
            admin
              .from('catalog_prices')
              .update({ available: false, seen_at: batch[0].seenAt })
              .eq('store_id', storeId)
              .in(
                'barcode',
                batch.map((row) => row.barcode),
              ),
          );
        }
      }
    },
  };
}

function unique<T>(rows: T[], key: (row: T) => string): T[] {
  const seen = new Set<string>();
  return rows.filter((row) => !seen.has(key(row)) && seen.add(key(row)));
}
