import type { SupabaseClient } from '@supabase/supabase-js';

import type { AppStoreApi } from '@/hooks/use-app-store';

import { finishAdoption } from './account';
import type { Op } from './ops';
import { pullRows, pushOps, SyncError, syncPaused } from './remote';

export type SyncStatus = 'idle' | 'syncing' | 'offline' | 'signed-out' | 'paused';

const BATCH = 200;
const DEBOUNCE_MS = 1_000;
const FIRST_RETRY_MS = 5_000;
const MAX_RETRY_MS = 5 * 60_000;
// O servidor apaga de vez após 90 dias. Antes disso, uma busca completa descobre o que sumiu.
const FULL_PULL_MS = 60 * 24 * 60 * 60_000;

/** Próximos inserts seguidos da mesma tabela, ou um patch. */
function nextBatch(outbox: Op[]): Op[] {
  const [first] = outbox;
  if (first.kind === 'patch') return [first];
  const end = outbox.findIndex((op) => op.table !== first.table || op.kind !== 'insert');
  return outbox.slice(0, Math.min(end < 0 ? outbox.length : end, BATCH));
}

/** `active` avisa se a conta mudou ou se a sincronização foi parada enquanto esperava a resposta. */
async function push(client: SupabaseClient, store: AppStoreApi, active: () => boolean): Promise<void> {
  while (active() && store.getState().outbox.length) {
    const batch = nextBatch(store.getState().outbox);
    try {
      await pushOps(client, batch);
      store.getState().opsSent(batch);
    } catch (error) {
      if (!(error instanceof SyncError) || error.reason !== 'rejected') throw error;
      // Uma mudança inválida não pode travar as outras: descobre qual é e segue.
      for (const op of batch) {
        if (!active()) return;
        try {
          await pushOps(client, [op]);
          store.getState().opsSent([op]);
        } catch (single) {
          if (!(single instanceof SyncError) || single.reason !== 'rejected') throw single;
          // Em outra conta, a recusa não é dela. A mudança continua na fila de quem a fez.
          if (active()) store.getState().opRejected(op);
        }
      }
    }
  }
}

const isOffline = (error: { status?: number }) => !error.status || error.status >= 500;

/** Envia o que está na fila e depois busca o que mudou. Só mexe na conta que estava aberta no começo. */
export async function syncOnce(
  client: SupabaseClient,
  store: AppStoreApi,
  running: () => boolean = () => true,
): Promise<void> {
  const { account } = store.getState();
  if (!account) return;
  const active = () => running() && store.getState().account === account;
  const { data, error } = await client.auth.getSession();
  if (!active()) return;
  // Nunca envia as mudanças de uma conta com o acesso de outra.
  if (data.session?.user.id !== account) {
    throw new SyncError(error && isOffline(error) ? 'retry' : 'signed-out', error?.code ?? 'no_session');
  }

  try {
    await exchange(client, store, active);
  } catch (failure) {
    if (!(failure instanceof SyncError) || failure.reason !== 'signed-out' || !active()) throw failure;
    // Com o relógio do celular atrasado, o acesso vence antes de o aparelho perceber: renova e repete.
    const renewed = await client.auth.refreshSession();
    if (renewed.error) {
      throw new SyncError(isOffline(renewed.error) ? 'retry' : 'signed-out', renewed.error.code ?? 'refresh_failed');
    }
    if (renewed.data.session?.user.id !== account) throw failure;
    await exchange(client, store, active);
  }
}

async function exchange(client: SupabaseClient, store: AppStoreApi, active: () => boolean): Promise<void> {
  if (await syncPaused(client)) throw new SyncError('paused', 'sync_paused');
  if (!active()) return;
  await push(client, store, active);
  if (!active()) return;
  finishAdoption(store);

  const { cursors, pulledAt } = store.getState();
  const full = pulledAt === null || Math.abs(Date.now() - pulledAt) > FULL_PULL_MS;
  const pulled = await pullRows(client, full ? {} : cursors);
  if (active()) store.getState().applyPull(pulled.rows, pulled.cursors, full);
}

/** Sincronização em andamento em cada aparelho. A próxima espera, mesmo que a anterior tenha sido parada. */
const inProgress = new WeakMap<AppStoreApi, Promise<void>>();

/** Mantém a conta aberta em dia: após cada mudança, quando pedido e, se falhar, tentando de novo. */
export function startSync(
  client: SupabaseClient,
  store: AppStoreApi,
  onStatus: (status: SyncStatus) => void = () => {},
): { request: () => void; stop: () => void } {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running = false;
  let again = false;
  let stopped = false;
  let failures = 0;

  const schedule = (delay: number) => {
    clearTimeout(timer);
    timer = setTimeout(run, delay);
  };

  async function run() {
    if (stopped) return;
    if (running) {
      again = true;
      return;
    }
    if (!store.getState().account) return;
    running = true;
    again = false;
    clearTimeout(timer);
    onStatus('syncing');
    let status: SyncStatus = 'idle';
    try {
      await inProgress.get(store);
      const sync = syncOnce(client, store, () => !stopped);
      inProgress.set(store, sync.catch(() => {}));
      await sync;
      failures = 0;
    } catch (error) {
      const reason = error instanceof SyncError ? error.reason : null;
      status = reason === 'signed-out' ? 'signed-out' : reason === 'paused' ? 'paused' : 'offline';
      failures += 1;
    }
    running = false;
    if (stopped) return;
    onStatus(status);
    if (status === 'offline') schedule(Math.min(FIRST_RETRY_MS * 2 ** (failures - 1), MAX_RETRY_MS));
    // Uma pausa costuma durar. Ao voltar para o app, ele também confere.
    else if (status === 'paused') schedule(MAX_RETRY_MS);
    else if (status === 'idle' && again) schedule(DEBOUNCE_MS);
  }

  const unsubscribe = store.subscribe((state, previous) => {
    const newest = state.outbox[state.outbox.length - 1];
    if (!newest || newest === previous.outbox[previous.outbox.length - 1]) return;
    if (running) again = true;
    // Sem rede, uma mudança nova não antecipa a próxima tentativa.
    else if (failures === 0) schedule(DEBOUNCE_MS);
  });

  void run();
  return {
    request: () => void run(),
    stop: () => {
      stopped = true;
      clearTimeout(timer);
      unsubscribe();
    },
  };
}
