import type { SupabaseClient } from '@supabase/supabase-js';

import type { Rows } from './merge';
import { KEYS, rowId, SHARED_VALUE, TABLES, type Op, type Row, type Table } from './ops';

/**
 * `retry`: sem rede ou servidor fora. `signed-out`: precisa entrar de novo. `rejected`: nunca será aceito.
 * `paused`: a sincronização foi pausada no servidor.
 */
export class SyncError extends Error {
  constructor(
    readonly reason: 'retry' | 'signed-out' | 'rejected' | 'paused',
    /** Só o código: a mensagem do banco pode trazer o conteúdo da lista. */
    readonly code: string,
  ) {
    super(`${reason}: ${code}`);
  }
}

type Response<T> = { data: T | null; error: { code?: string } | null; status: number };

async function send<T>(request: PromiseLike<Response<T>>): Promise<T | null> {
  const { data, error, status } = await request;
  if (!error) return data;
  const code = error.code || String(status);
  if (status === 401) throw new SyncError('signed-out', code);
  const permanent = status >= 400 && status < 500 && status !== 408 && status !== 429;
  throw new SyncError(permanent ? 'rejected' : 'retry', code);
}

/** A chave do servidor que pausa a sincronização de todos (CONTINGENCIA.md). */
export async function syncPaused(client: SupabaseClient): Promise<boolean> {
  try {
    const rows = await send<{ paused: boolean }[]>(client.from('sync_control').select('paused').limit(1));
    return rows?.[0]?.paused === true;
  } catch (error) {
    // Banco sem a chave: segue normalmente. Sem rede ou sem acesso, quem decide é o erro.
    if (error instanceof SyncError && error.reason === 'rejected') return false;
    throw error;
  }
}

/** Envia mudanças da mesma tabela: vários inserts juntos ou um patch. Repetir dá o mesmo resultado. */
export async function pushOps(client: SupabaseClient, ops: Op[]): Promise<void> {
  const [{ table, kind }] = ops;
  if (kind === 'patch') {
    for (const op of ops) await send(client.from(table).update(op.fields).match(op.key));
    return;
  }
  const rows = ops.map((op) => ({ ...op.key, ...op.fields }));
  const shared = SHARED_VALUE[table];
  if (!shared) {
    await send(client.from(table).upsert(rows, { ignoreDuplicates: true }));
    return;
  }
  const created = await send<unknown>(
    client.from(table).upsert(rows, { ignoreDuplicates: true }).select(KEYS[table].join(',')),
  );
  const createdIds = new Set((created as Row[]).map((row) => rowId(table, row)));
  for (const op of ops) {
    if (createdIds.has(rowId(table, op.key))) continue;
    const values = Object.fromEntries(shared.filter((column) => column in op.fields).map((c) => [c, op.fields[c]]));
    await send(client.from(table).update(values).match(op.key));
  }
}

const PAGE = 1000;
// Uma transação pode terminar depois de outra mais nova. A sobreposição evita pular a linha dela.
const OVERLAP_MS = 60_000;

export type Cursors = Partial<Record<Table, string>>;

const quote = (value: unknown) => `"${String(value).replace(/["\\]/g, '\\$&')}"`;

/** Linhas depois desta, na ordem de `updated_at` e da chave. */
function after(columns: readonly string[], row: Row): string {
  return columns
    .map((column, i) => {
      const equal = columns.slice(0, i).map((c) => `${c}.eq.${quote(row[c])}`);
      return `and(${[...equal, `${column}.gt.${quote(row[column])}`].join(',')})`;
    })
    .join(',');
}

async function pullTable(client: SupabaseClient, table: Table, cursor: string | undefined): Promise<Row[]> {
  const columns = ['updated_at', ...KEYS[table]];
  const rows: Row[] = [];
  for (;;) {
    let query = client.from(table).select();
    if (rows.length) query = query.or(after(columns, rows[rows.length - 1]));
    else if (cursor) query = query.gt('updated_at', new Date(Date.parse(cursor) - OVERLAP_MS).toISOString());
    for (const column of columns) query = query.order(column);
    const page = (await send<Row[]>(query.limit(PAGE))) ?? [];
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}

/** Busca o que mudou desde os cursores. Sem cursores, busca tudo. */
export async function pullRows(client: SupabaseClient, cursors: Cursors): Promise<{ rows: Rows; cursors: Cursors }> {
  const rows = {} as Rows;
  const next = { ...cursors };
  // Do preço para a lista: o que for criado no meio da busca nunca chega sem aquilo de que depende.
  for (const table of [...TABLES].reverse()) {
    rows[table] = await pullTable(client, table, cursors[table]);
    const last = rows[table][rows[table].length - 1];
    if (last) next[table] = last.updated_at as string;
  }
  return { rows, cursors: next };
}
