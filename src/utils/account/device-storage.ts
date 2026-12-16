import Storage from 'expo-sqlite/kv-store';

export type DeviceStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
};

/** Cada conta tem seus dados separados dos de quem usa sem login. */
export const GUEST_KEY = 'listahub:guest';
export const ACTIVE_KEY = 'listahub:active';
export const storageKey = (userId: string) => `listahub:user:${userId}`;
/** Notas fiscais e lojas, ao lado das listas da mesma conta. */
export const receiptsKey = (listsKey: string) => `${listsKey}:receipts`;

/**
 * Leitura e escrita síncronas: a primeira tela já nasce com os dados
 * e fechar o app logo após marcar um item não perde a mudança.
 */
export const deviceStorage: DeviceStorage = {
  getItem: (key) => {
    const raw = Storage.getItemSync(key);
    if (raw === null) return null;
    try {
      JSON.parse(raw);
      return raw;
    } catch {
      // Guarda o conteúdo ilegível antes que a próxima gravação o substitua.
      Storage.setItemSync(`${key}:corrupted`, raw);
      return null;
    }
  },
  setItem: (key, value) => Storage.setItemSync(key, value),
  removeItem: (key) => {
    Storage.removeItemSync(key);
  },
};
