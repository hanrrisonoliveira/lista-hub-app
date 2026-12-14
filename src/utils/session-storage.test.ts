import { createSessionStorage } from './session-storage';

function setup() {
  const secure = new Map<string, string>();
  const device = new Map<string, string>();
  const store = {
    getItemAsync: async (key: string) => secure.get(key) ?? null,
    setItemAsync: async (key: string, value: string) => {
      if (encodeURIComponent(value).replace(/%../g, 'x').length > 2048) throw new Error('valor grande demais');
      secure.set(key, value);
    },
    deleteItemAsync: async (key: string) => void secure.delete(key),
  };
  const session = createSessionStorage(store, {
    getItem: (key) => device.get(key) ?? null,
    setItem: (key, value) => void device.set(key, value),
    removeItem: (key) => void device.delete(key),
  });
  return { secure, device, store, session };
}

const big = (name: string) => JSON.stringify({ name, token: 'x'.repeat(5000), accents: 'ção 🛒'.repeat(300) });

test('guarda uma sessão maior que o limite, com acentos, e a substitui sem deixar sobras', async () => {
  const { secure, session } = setup();
  await session.setItem('sessao', big('Ana'));
  expect(JSON.parse((await session.getItem('sessao'))!)).toEqual(JSON.parse(big('Ana')));

  await session.setItem('sessao', '{"name":"Bia"}');
  expect(await session.getItem('sessao')).toBe('{"name":"Bia"}');
  expect(secure.size).toBe(1);

  await session.removeItem('sessao');
  expect(await session.getItem('sessao')).toBeNull();
  expect(secure.size).toBe(0);
});

test('se a gravação falha no meio, a sessão anterior continua valendo', async () => {
  const { store, session } = setup();
  await session.setItem('sessao', big('Ana'));
  const write = store.setItemAsync;
  let writes = 0;
  store.setItemAsync = async (key, value) => {
    writes += 1;
    if (writes === 2) throw new Error('falhou');
    await write(key, value);
  };
  await expect(session.setItem('sessao', big('Bia'))).rejects.toThrow('falhou');
  expect(JSON.parse((await session.getItem('sessao'))!).name).toBe('Ana');
});

test('ler durante uma gravação não mistura as sessões', async () => {
  const { session } = setup();
  await session.setItem('sessao', big('Ana'));
  const [, during] = await Promise.all([session.setItem('sessao', big('Bia')), session.getItem('sessao')]);
  expect(JSON.parse(during!).name).toBe('Bia');
});

test('reinstalar o app não reabre a conta que ficou no armazenamento seguro', async () => {
  const { device, session } = setup();
  await session.setItem('sessao', big('Ana'));
  device.clear();
  expect(await session.getItem('sessao')).toBeNull();
});
