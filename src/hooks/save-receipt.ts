import { itemsOf } from '@/utils/lists/list-selectors';
import type { StoreIds, StoreNames } from '@/utils/lists/list-types';
import type { Receipt } from '@/utils/receipts/receipt';
import { buildPriceIndex, countReceiptPrices, slotOfStore } from '@/utils/receipts/receipt-data';

import { useAppStore, useReceiptStore } from './use-app-store';

export type SaveToListResult =
  | { status: 'saved'; message: string; undo: () => void }
  | { status: 'duplicate' }
  | { status: 'needs-account' };

const replaceAt = <T extends unknown[]>(values: T, slot: number, value: T[number]) =>
  values.map((v, i) => (i === slot ? value : v)) as T;

/**
 * Guarda a nota lida pela lista de Mercado. `slot`: coluna onde a loja entra (`null` mantém as colunas como estão);
 * `name`: nome que a pessoa deu à loja nova. Devolve o aviso e como desfazer tudo, a nota e as colunas.
 */
export function saveReceiptToList(
  listId: string,
  key: string,
  receipt: Receipt,
  choice: { slot: number | null; name?: string },
): SaveToListResult {
  const receipts = useReceiptStore.getState();
  const result = receipts.saveReceipt(key, receipt);
  if (result.status === 'needs-account' || result.status === 'duplicate') return { status: result.status };

  const { storeId } = result;
  const name = choice.name?.trim();
  if (name && name !== useReceiptStore.getState().stores[storeId]?.name) receipts.updateStore(storeId, { name });
  const storeName = useReceiptStore.getState().stores[storeId]?.name ?? '';

  const app = useAppStore.getState();
  const before = app.lists[listId];
  const { slot } = choice;
  if (before && slot !== null) {
    app.setStoreIds(listId, replaceAt<StoreIds>(before.storeIds ?? [null, null, null], slot, storeId));
    app.setStoreNames(listId, replaceAt<StoreNames>(before.storeNames, slot, storeName));
    if (before.storesInUse && !before.storesInUse[slot]) app.setStoreInUse(listId, slot, true);
  }

  const after = useAppStore.getState();
  const list = after.lists[listId];
  const column = list ? slotOfStore(list, storeId) : null;
  const { receipts: saved, links } = useReceiptStore.getState();
  const count =
    list && column !== null
      ? countReceiptPrices(itemsOf(after.items, listId), list, column, buildPriceIndex(saved), links)
      : 0;
  // O nome da coluna, que é o que a pessoa vê na lista.
  const message =
    count === 0
      ? 'Nota salva.'
      : `Nota salva. ${count} ${count === 1 ? 'preço' : 'preços'} do ${list?.storeNames[column ?? 0]} ${count === 1 ? 'entrou' : 'entraram'} na lista.`;

  const undo = () => {
    // A versão resumida trocada pela em abas não volta: a em abas é melhor e a mesma compra.
    if (result.status === 'added') useReceiptStore.getState().removeReceipt(key, result.newStore);
    if (!before || slot === null) return;
    const store = useAppStore.getState();
    store.setStoreIds(listId, before.storeIds ?? [null, null, null]);
    store.setStoreNames(listId, before.storeNames);
    if (before.storesInUse && !before.storesInUse[slot]) store.setStoreInUse(listId, slot, false);
  };
  return { status: 'saved', message, undo };
}
