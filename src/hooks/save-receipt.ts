import { itemsOf } from '@/utils/lists/list-selectors';
import { DEFAULT_STORES, type Item, type StoreIds, type StoreNames } from '@/utils/lists/list-types';
import type { Receipt } from '@/utils/receipts/receipt';
import {
  addReceipt,
  buildPriceIndex,
  countReceiptPrices,
  EMPTY_RECEIPT_DATA,
  matchesToConfirm,
  slotOfStore,
  storeIdFor,
  type MatchToConfirm,
} from '@/utils/receipts/receipt-data';

import { useAppStore, useReceiptStore } from './use-app-store';

export type SaveToListResult =
  | { status: 'saved'; storeId: string; undo: () => void }
  | { status: 'duplicate' }
  | { status: 'needs-account' };

const replaceAt = <T extends unknown[]>(values: T, slot: number, value: T[number]) =>
  values.map((v, i) => (i === slot ? value : v)) as T;

/**
 * Guarda a nota lida pela lista de Mercado. `slot`: coluna onde a loja entra (`null` mantém as colunas como estão);
 * `name`: nome que a pessoa deu à loja nova. Devolve a loja e como desfazer tudo, a nota e as colunas.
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

  const undo = () => {
    // A versão resumida trocada pela em abas não volta: a em abas é melhor e a mesma compra.
    if (result.status === 'added') useReceiptStore.getState().removeReceipt(key, result.newStore);
    if (!before || slot === null) return;
    const store = useAppStore.getState();
    store.setStoreIds(listId, before.storeIds ?? [null, null, null]);
    store.setStoreNames(listId, before.storeNames);
    if (before.storesInUse && !before.storesInUse[slot]) store.setStoreInUse(listId, slot, false);
  };
  return { status: 'saved', storeId, undo };
}

/**
 * Itens da lista para perguntar "É o mesmo produto?", antes de guardar a nota: calcula como se ela já estivesse salva.
 * `slot`: coluna escolhida para a loja nova; `null` usa a coluna em que a loja já está. Vazio se a loja fica fora da lista.
 */
export function previewMatches(listId: string, key: string, receipt: Receipt, slot: number | null): MatchToConfirm<Item>[] {
  const app = useAppStore.getState();
  const list = app.lists[listId];
  if (!list) return [];
  const { receipts, stores, links, asked } = useReceiptStore.getState();
  const next = addReceipt({ receipts, stores, links, asked }, key, receipt).data;
  const saved = next.receipts[key];
  const column = slot ?? slotOfStore(list, storeIdFor(receipt.store.cnpj));
  if (!saved || column === null) return [];
  return matchesToConfirm(itemsOf(app.items, listId), column, saved, next, buildPriceIndex(next.receipts));
}

/** "Nota salva. 4 preços do Assaí entraram na lista.", com o nome que a coluna tem na lista. */
export function savedMessage(listId: string, storeId: string): string {
  const app = useAppStore.getState();
  const list = app.lists[listId];
  const column = list ? slotOfStore(list, storeId) : null;
  if (!list || column === null) return 'Nota salva.';
  const { receipts, links } = useReceiptStore.getState();
  const count = countReceiptPrices(itemsOf(app.items, listId), list, column, buildPriceIndex(receipts), links);
  if (count === 0) return 'Nota salva.';
  const store = list.storeNames[column];
  return count === 1
    ? `Nota salva. 1 preço do ${store} entrou na lista.`
    : `Nota salva. ${count} preços do ${store} entraram na lista.`;
}

/**
 * Só para testes no Expo Go: apaga as notas, "Minhas lojas", os vínculos e as perguntas já feitas,
 * e solta as colunas ligadas a uma loja, que voltam ao nome padrão ("Mercado 2"). Assim dá para escanear as mesmas notas de novo.
 */
export function clearReceiptsForTesting() {
  useReceiptStore.setState({ ...EMPTY_RECEIPT_DATA });
  const app = useAppStore.getState();
  for (const list of Object.values(app.lists)) {
    if (!list.storeIds?.some(Boolean)) continue;
    app.setStoreNames(list.id, list.storeNames.map((name, i) => (list.storeIds?.[i] ? DEFAULT_STORES[i] : name)) as StoreNames);
    app.setStoreIds(list.id, [null, null, null]);
  }
}
