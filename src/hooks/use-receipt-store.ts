import { randomUUID } from 'expo-crypto';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { ACTIVE_KEY, GUEST_KEY, receiptsKey, storageKey, type DeviceStorage } from '@/utils/account/device-storage';
import type { Receipt, ReceiptItem } from '@/utils/receipts/receipt';
import {
  addManualStore,
  addReceipt,
  EMPTY_RECEIPT_DATA,
  linkProduct,
  markAsked,
  patchStore,
  removeReceipt,
  unlinkProduct,
  type AddReceiptResult,
  type MyStore,
  type ReceiptData,
} from '@/utils/receipts/receipt-data';

/** Sem conta aberta, nada é guardado: a tela deve convidar a pessoa a entrar. */
export type SaveReceiptResult = Omit<AddReceiptResult, 'data'> | { status: 'needs-account' };

type Actions = {
  /** Guarda a nota e a loja dela, só com conta aberta. Ler a mesma nota de novo não a repete. */
  saveReceipt: (key: string, receipt: Receipt) => SaveReceiptResult;
  /** Desfaz `saveReceipt` (o "Desfazer" do aviso). `dropStore`: a loja tinha entrado com esta nota. */
  removeReceipt: (key: string, dropStore: boolean) => void;
  /** Cria uma loja sem nota e devolve o id dela; `null` sem conta aberta. */
  addStore: (name: string) => string | null;
  updateStore: (id: string, patch: Partial<Pick<MyStore, 'name' | 'kind'>>) => void;
  /** Liga o produto da nota ao item, depois que a pessoa confirma. */
  linkProduct: (itemName: string, storeId: string, line: Pick<ReceiptItem, 'barcode' | 'storeCode'>) => void;
  /** Tira o preço da nota do item nesta loja, até a pessoa vincular de novo. */
  unlinkProduct: (itemName: string, storeId: string) => void;
  /** "Não é o mesmo": não pergunta de novo nesta loja. */
  markAsked: (itemName: string, storeId: string) => void;
};

export type ReceiptStore = ReceiptData & Actions;

/**
 * As notas, "Minhas lojas" e as ligações de produtos só são guardadas com a conta aberta
 * (decidido pelo dono em 16/12/2026); sem login, cada ação não faz nada.
 *
 * Ficam numa gravação só delas, ao lado das listas (`<chave da conta>:receipts`):
 * crescem a cada compra e não precisam ser regravadas a cada item marcado. E uma versão anterior do app,
 * que não as conhece, não as apaga ao gravar as listas (CONTINGENCIA.md, regra 5).
 */
export const createReceiptStore = (storage: DeviceStorage, hasAccount: () => boolean) =>
  create<ReceiptStore>()(
    persist(
      (write, get) => {
        const set = (change: (s: ReceiptData) => ReceiptData) => {
          if (hasAccount()) write((s) => change(pick(s)));
        };
        return {
          ...EMPTY_RECEIPT_DATA,

          saveReceipt: (key, receipt) => {
            if (!hasAccount()) return { status: 'needs-account' };
            const { data, ...result } = addReceipt(pick(get()), key, receipt);
            if (result.status !== 'duplicate') set(() => data);
            return result;
          },
          removeReceipt: (key, dropStore) => set((s) => removeReceipt(s, key, dropStore)),
          addStore: (name) => {
            if (!hasAccount()) return null;
            const id = randomUUID();
            set((s) => addManualStore(s, id, name));
            return `manual:${id}`;
          },
          updateStore: (id, patch) => set((s) => patchStore(s, id, patch)),
          linkProduct: (itemName, storeId, line) => set((s) => linkProduct(s, itemName, storeId, line)),
          unlinkProduct: (itemName, storeId) => set((s) => unlinkProduct(s, itemName, storeId)),
          markAsked: (itemName, storeId) => set((s) => markAsked(s, itemName, storeId)),
        };
      },
      {
        name: receiptsKey(activeKey(storage)),
        version: 1,
        // Mesmo motivo das listas: voltar de versão não pode descartar o que a mais nova gravou.
        migrate: (saved) => saved as ReceiptData,
        storage: createJSONStorage(() => storage),
        partialize: (s) => pick(s),
        merge: (saved, current) => ({ ...current, ...EMPTY_RECEIPT_DATA, ...(saved as Partial<ReceiptData>) }),
      },
    ),
  );

export type ReceiptStoreApi = ReturnType<typeof createReceiptStore>;

// `asked` veio depois: gravações antigas não o têm.
const pick = ({ receipts, stores, links, asked }: ReceiptData): ReceiptData => ({ receipts, stores, links, asked: asked ?? {} });

function activeKey(storage: DeviceStorage): string {
  const active = storage.getItem(ACTIVE_KEY);
  return active === null ? GUEST_KEY : storageKey(JSON.parse(active) as string);
}
