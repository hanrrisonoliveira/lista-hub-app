import Storage from 'expo-sqlite/kv-store';
import type { StateStorage } from 'zustand/middleware';

/**
 * Leitura e escrita síncronas: a primeira tela já nasce com os dados
 * e fechar o app logo após marcar um item não perde a mudança.
 */
export const deviceStorage: StateStorage = {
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
