import type { AppStoreApi } from '@/hooks/use-app-store';

import { ACTIVE_KEY, GUEST_KEY, receiptsKey, storageKey, type DeviceStorage } from '../account/device-storage';
import type { SyncedData } from './ops';

/** Conta que está recebendo as listas feitas sem login, até o servidor confirmar todas. */
const ADOPTING_KEY = 'listahub:adopting';

const read = <T>(storage: DeviceStorage, key: string): T | null => {
  const raw = storage.getItem(key);
  return raw === null ? null : (JSON.parse(raw) as T);
};

/** Abre os dados da conta e leva para ela as listas feitas sem login. Repetir não duplica nada. */
export function openAccount(store: AppStoreApi, userId: string): void {
  const { storage } = store;
  store.persist.setOptions({ name: storageKey(userId) });
  void store.persist.rehydrate();
  store.setState({ account: userId });
  openReceipts(store, userId);

  const guest = read<{ state: Partial<SyncedData> }>(storage, GUEST_KEY)?.state;
  const adopting = read<string>(storage, ADOPTING_KEY);
  if (guest && (adopting === null || adopting === userId)) {
    storage.setItem(ADOPTING_KEY, JSON.stringify(userId));
    store.getState().adopt(guest);
  }
  // Por último: se o app fechar antes, ele reabre sem conta e com tudo no lugar.
  storage.setItem(ACTIVE_KEY, JSON.stringify(userId));
}

/** Só apaga as listas sem login quando o servidor já tem todas. */
export function finishAdoption(store: AppStoreApi): void {
  const { storage } = store;
  const { account, outbox, rejected } = store.getState();
  if (!account || outbox.length || rejected.length || read<string>(storage, ADOPTING_KEY) !== account) return;
  storage.removeItem(GUEST_KEY);
  storage.removeItem(ADOPTING_KEY);
}

/** Sai da conta e apaga os dados dela deste aparelho. Com envios pendentes, avise a pessoa antes: eles se perdem. */
export function closeAccount(store: AppStoreApi): void {
  const { storage } = store;
  const { account } = store.getState();
  if (!account) return;
  storage.removeItem(ACTIVE_KEY);
  store.persist.setOptions({ name: GUEST_KEY });
  void store.persist.rehydrate();
  storage.removeItem(storageKey(account));
  // As notas ainda não vão para o servidor (etapa F): saem do aparelho junto com as listas da conta.
  storage.removeItem(receiptsKey(GUEST_KEY));
  store.receipts.persist.setOptions({ name: receiptsKey(GUEST_KEY) });
  void store.receipts.persist.rehydrate();
  storage.removeItem(receiptsKey(storageKey(account)));
}

/** Abre as notas da conta. Sem login nada é guardado, então não há notas sem conta para trazer. */
function openReceipts(store: AppStoreApi, userId: string): void {
  store.receipts.persist.setOptions({ name: receiptsKey(storageKey(userId)) });
  void store.receipts.persist.rehydrate();
}

/** Depois de excluir a conta no servidor: apaga também as listas sem login que ainda estavam indo para ela. */
export function eraseAccount(store: AppStoreApi): void {
  const { storage } = store;
  const { account } = store.getState();
  if (account && read<string>(storage, ADOPTING_KEY) === account) {
    storage.removeItem(GUEST_KEY);
    storage.removeItem(ADOPTING_KEY);
  }
  closeAccount(store);
}
