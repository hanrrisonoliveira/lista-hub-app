// Robô de coleta de preços. O banco (pg_cron) pede uma tarefa por vez:
//   { "task": "products", "chain": "boa" }       os mais vendidos entram no catálogo
//   { "task": "prices", "store": "boa:boa006" }  preços de uma loja
// Responde na hora e trabalha em segundo plano; o resultado fica em catalog_runs.

import { createClient } from '@supabase/supabase-js';

import { CHAINS } from './chains.ts';
import { collectStore, refreshProducts } from './collect.ts';
import { supabaseCatalog } from './db.ts';
import { vtexClient } from './vtex.ts';

declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void };

/** O plano gratuito encerra a função em 150 segundos; para de pedir antes, para gravar o que veio. */
const BUDGET_MS = 120_000;

const reply = (status: number, body: Record<string, unknown>) => Response.json(body, { status });

/** Compara sem revelar, pelo tempo de resposta, quantos caracteres acertou. */
function sameSecret(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i += 1) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

const errorCode = (error: unknown) => (error instanceof Error ? error.message : 'unknown').slice(0, 80);

Deno.serve(async (request) => {
  if (request.method !== 'POST') return reply(405, { error: 'method_not_allowed' });

  // Senha própria do robô, guardada nos segredos das funções e no Vault do banco.
  const secret = Deno.env.get('COLLECT_PRICES_SECRET');
  if (!secret) return reply(503, { error: 'not_configured' });
  const token = request.headers.get('Authorization')?.match(/^Bearer (.+)$/i)?.[1] ?? '';
  if (!sameSecret(token, secret)) return reply(401, { error: 'unauthorized' });

  const body = await request.json().catch(() => null);
  const task = body?.task;
  const target = String(task === 'products' ? body?.chain : body?.store ?? '');
  const chainName = task === 'products' ? target : target.split(':')[0];
  const chain = Object.hasOwn(CHAINS, chainName) ? CHAINS[chainName] : undefined;
  if ((task !== 'products' && task !== 'prices') || !chain) return reply(400, { error: 'unknown_target' });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const db = supabaseCatalog(admin);
  const client = vtexClient(chain, { deadline: Date.now() + BUDGET_MS });
  const runTarget = `${task}:${target}`;

  const work = (async () => {
    try {
      const result =
        task === 'products' ? await refreshProducts(chainName, chain, client, db) : await collectStore(target, client, db);
      const ok = !('error' in result && result.error);
      await db.saveRun(runTarget, { ...result, requests: client.requests }, ok);
      console.log('collect-prices', runTarget, JSON.stringify(result));
    } catch (error) {
      console.error('collect-prices', runTarget, errorCode(error));
      await db.saveRun(runTarget, { error: errorCode(error), requests: client.requests }, false).catch(() => {});
    }
  })();
  EdgeRuntime.waitUntil(work);
  return reply(202, { ok: true });
});
