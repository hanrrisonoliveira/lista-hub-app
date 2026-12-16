import * as SecureStore from 'expo-secure-store';

import { deviceStorage, type DeviceStorage } from './device-storage';

type SecureStorage = Pick<typeof SecureStore, 'getItemAsync' | 'setItemAsync' | 'deleteItemAsync'>;
/** Onde está a sessão em uso: qual das duas cópias e em quantas partes. */
type Head = { copy: 'a' | 'b'; parts: number };

/** O armazenamento seguro pode recusar valores acima de 2.048 bytes, e uma sessão passa disso. */
const PART_SIZE = 2000;

/** Só caracteres de 1 byte, para o tamanho em letras ser o tamanho em bytes. O conteúdo é sempre JSON. */
const toAscii = (json: string) =>
  json.replace(/[^\x20-\x7e]/g, (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`);

/**
 * Guarda a sessão no armazenamento seguro, dividida em partes. A nova é escrita ao lado da atual e só
 * então passa a valer: fechar o app no meio não deixa uma sessão misturada.
 *
 * O índice, sem nada secreto, fica nos dados comuns do app. O iPhone mantém o armazenamento seguro depois
 * de desinstalar; sem o índice, uma reinstalação não abre a conta antiga sozinha.
 */
export function createSessionStorage(secure: SecureStorage = SecureStore, device: DeviceStorage = deviceStorage) {
  const headKey = (key: string) => `listahub:secure:${key}`;
  const partKey = (key: string, copy: string, i: number) => `${key}.${copy}.${i}`;
  const readHead = (key: string): Head | null => {
    const raw = device.getItem(headKey(key));
    return raw === null ? null : (JSON.parse(raw) as Head);
  };
  const removeParts = async (key: string, { copy, parts }: Head) => {
    for (let i = 0; i < parts; i += 1) await secure.deleteItemAsync(partKey(key, copy, i));
  };

  // Uma operação por vez: ler no meio de uma gravação juntaria partes de sessões diferentes.
  let last: Promise<unknown> = Promise.resolve();
  const inOrder = <T>(task: () => Promise<T>): Promise<T> => {
    const result = last.then(task);
    last = result.catch(() => {});
    return result;
  };

  return {
    getItem: (key: string) =>
      inOrder(async () => {
        const head = readHead(key);
        if (!head) return null;
        let value = '';
        for (let i = 0; i < head.parts; i += 1) {
          const part = await secure.getItemAsync(partKey(key, head.copy, i));
          if (part === null) return null;
          value += part;
        }
        return value;
      }),
    setItem: (key: string, value: string) =>
      inOrder(async () => {
        const old = readHead(key);
        const text = toAscii(value);
        const head: Head = { copy: old?.copy === 'a' ? 'b' : 'a', parts: Math.ceil(text.length / PART_SIZE) };
        for (let i = 0; i < head.parts; i += 1) {
          await secure.setItemAsync(partKey(key, head.copy, i), text.slice(i * PART_SIZE, (i + 1) * PART_SIZE));
        }
        device.setItem(headKey(key), JSON.stringify(head));
        if (old) await removeParts(key, old).catch(() => {});
      }),
    removeItem: (key: string) =>
      inOrder(async () => {
        const head = readHead(key);
        if (!head) return;
        device.removeItem(headKey(key));
        await removeParts(key, head).catch(() => {});
      }),
  };
}
