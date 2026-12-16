import { buildPriceIndex, type PriceIndex, type ProductLink, type SavedReceipt } from '@/utils/receipts/receipt-data';

import { useReceiptStore } from './use-app-store';

// Um índice por conjunto de notas: cada linha da lista consulta o mesmo, sem montar outro.
const indexes = new WeakMap<Record<string, SavedReceipt>, PriceIndex>();

function indexOf(receipts: Record<string, SavedReceipt>): PriceIndex {
  let index = indexes.get(receipts);
  if (!index) {
    index = buildPriceIndex(receipts);
    indexes.set(receipts, index);
  }
  return index;
}

/**
 * Preços pagos nas notas guardadas, para `withReceiptPrices` e `receiptPrices`.
 * Sem conta aberta não há notas, e só o preço digitado vale.
 */
export function usePaidPrices(): { index: PriceIndex; links: Record<string, ProductLink> } {
  const receipts = useReceiptStore((s) => s.receipts);
  const links = useReceiptStore((s) => s.links);
  return { index: indexOf(receipts), links };
}
