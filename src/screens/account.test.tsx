import { router } from 'expo-router';
import { act, cleanup, fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { AppState } from 'react-native';

import { rememberEmail, useAccount } from '@/hooks/use-account';
import { useAppStore } from '@/hooks/use-app-store';
import { markWelcomeSeen, needsWelcome } from '@/hooks/welcome';
import { deviceStorage } from '@/utils/account/device-storage';
import { eraseAccount } from '@/utils/sync/account';

/** Supabase simulado: guarda as linhas em memória e responde como a API. O nome com `mock` é exigido pelo Jest. */
const mockServer = {
  online: true,
  session: null as null | { user: { id: string; email: string } },
  rows: [] as Record<string, unknown>[],
  listeners: new Set<(event: string, session: unknown) => void>(),
  emails: [] as string[],
  sendError: null as null | { code?: string; status: number; name?: string },
  deletions: [] as number[],
  syncs: 0,
  refusedTable: null as null | string,
};
const OFFLINE = { name: 'AuthRetryableFetchError', status: 0 };

const mockEmit = (event: string) => mockServer.listeners.forEach((listener) => listener(event, mockServer.session));

function mockFrom(table: string) {
  let write: null | (() => void) = null;
  const answer = () => {
    if (!mockServer.online) return { data: null, error: { code: '' }, status: 0 };
    if (write && table === mockServer.refusedTable) return { data: null, error: { code: '23514' }, status: 400 };
    write?.();
    return { data: mockServer.rows.filter((row) => row.table === table), error: null, status: 200 };
  };
  let fields: Record<string, unknown> = {};
  const at = new Date(0).toISOString();
  const query = {
    upsert: (rows: Record<string, unknown>[]) => {
      write = () => rows.forEach((row) => mockServer.rows.push({ created_at: at, updated_at: at, ...row, table }));
      return query;
    },
    update: (values: Record<string, unknown>) => {
      fields = values;
      return query;
    },
    match: (key: Record<string, unknown>) => {
      write = () =>
        mockServer.rows
          .filter((row) => row.table === table && Object.entries(key).every(([column, value]) => row[column] === value))
          .forEach((row) => Object.assign(row, fields));
      return query;
    },
    select: () => query,
    gt: () => query,
    or: () => query,
    order: () => query,
    limit: () => query,
    then: (resolve: (value: unknown) => void) => Promise.resolve().then(answer).then(resolve),
  };
  return query;
}

jest.mock('@/utils/account/supabase', () => ({
  supabase: {
    from: (table: string) => mockFrom(table),
    auth: {
      onAuthStateChange: (listener: (event: string, session: unknown) => void) => {
        mockServer.listeners.add(listener);
        listener('INITIAL_SESSION', mockServer.session);
        return { data: { subscription: { unsubscribe: () => mockServer.listeners.delete(listener) } } };
      },
      startAutoRefresh: async () => {},
      stopAutoRefresh: async () => {},
      getSession: async () => {
        mockServer.syncs += 1;
        return { data: { session: mockServer.session }, error: null };
      },
      // Como a biblioteca faz: recusa a renovação, mas guarda a sessão até ela vencer.
      refreshSession: async () => ({ data: { session: null }, error: { status: 400 } }),
      signInWithOtp: async ({ email }: { email: string }) => {
        if (!mockServer.online) return { error: OFFLINE };
        if (!mockServer.sendError) mockServer.emails.push(email);
        return { error: mockServer.sendError };
      },
      verifyOtp: async ({ email, token }: { email: string; token: string }) => {
        if (!mockServer.online) return { data: { session: null }, error: OFFLINE };
        if (token !== '123456') return { data: { session: null }, error: { code: 'otp_expired', status: 403 } };
        mockServer.session = { user: { id: `id-${email}`, email } };
        mockEmit('SIGNED_IN');
        return { data: { session: mockServer.session }, error: null };
      },
      signOut: async () => {
        mockServer.session = null;
        mockEmit('SIGNED_OUT');
        return { error: mockServer.online ? null : OFFLINE };
      },
    },
    functions: {
      invoke: async () => {
        const status = mockServer.deletions.shift() ?? 200;
        return status === 200 ? { data: { ok: true }, error: null } : { data: null, error: { context: { status } } };
      },
    },
  },
}));

/** Muda a internet do celular, como o sistema avisa. */
const mockNetwork = new Set<(state: { isConnected: boolean }) => void>();
jest.mock('expo-network', () => ({
  addNetworkStateListener: (listener: (state: { isConnected: boolean }) => void) => {
    mockNetwork.add(listener);
    return { remove: () => mockNetwork.delete(listener) };
  },
}));

const press = (label: string | RegExp) => fireEvent.press(screen.getByRole('button', { name: label }));
const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);
const wait = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
const app = () => useAppStore.getState();
const savedLists = () => mockServer.rows.filter((row) => row.table === 'lists').map((row) => row.name);

const openProfile = () => fireEvent.press(screen.getByLabelText('Perfil'));

async function openLogin() {
  await press('Entrar ou criar conta');
  await wait(0);
}

async function signIn(email = 'ana@casa.com') {
  await openLogin();
  await type('E-mail', email);
  await press('Receber código');
  await wait(0);
  await type('Código de 6 números', '123456');
  await wait(0);
}

/** Entra e volta ao Perfil, com tudo salvo. */
async function signedInProfile() {
  await signIn();
  await press('Ir para minhas listas');
  await openProfile();
  await wait(2000);
  expect(screen.getByText('Tudo salvo na sua conta')).toBeTruthy();
}

beforeEach(async () => {
  jest.useFakeTimers();
  Object.assign(mockServer, {
    online: true, session: null, rows: [], emails: [], sendError: null, deletions: [], syncs: 0, refusedTable: null,
  });
  useAppStore.setState({ lists: {}, items: {}, outbox: [], rejected: [] });
  markWelcomeSeen();
  await renderRouter('./src/app', { initialUrl: '/profile' });
});

afterEach(async () => {
  // A biblioteca já tirou a tela, o que desliga o motor.
  if (app().account) eraseAccount(useAppStore);
  rememberEmail(null);
  jest.clearAllTimers();
  jest.useRealTimers();
});

test('entrar leva as listas do aparelho para a conta', async () => {
  await act(async () => void app().createList('home', 'Reforma'));
  expect(screen.queryByText('Guarde suas listas')).toBeNull();
  await signIn();

  expect(mockServer.emails).toEqual(['ana@casa.com']);
  expect(screen.getByText('Tudo pronto!')).toBeTruthy();
  expect(screen.getByText(/já estavam neste celular/)).toBeTruthy();
  await press('Ir para minhas listas');
  expect(screen).toHavePathname('/');
  expect(screen.getByText('Reforma')).toBeTruthy();
  expect(savedLists()).toEqual(['Reforma']);

  await openProfile();
  expect(screen.getByText('ana@casa.com')).toBeTruthy();
  expect(screen.getByText('Tudo salvo na sua conta')).toBeTruthy();

  // O que muda depois vai sozinho.
  await act(async () => void app().createList('tasks', 'Semana'));
  expect(screen.getByText('Salvando…')).toBeTruthy();
  await wait(1500);
  expect(savedLists()).toEqual(['Reforma', 'Semana']);
});

test('e-mail inválido e falhas no envio são explicados', async () => {
  await openLogin();
  await press('Receber código');
  expect(screen.getByText('Digite seu e-mail para receber o código.')).toBeTruthy();
  await type('E-mail', 'ana@casa');
  await press('Receber código');
  expect(screen.getByText('Confira o e-mail. Exemplo: voce@exemplo.com')).toBeTruthy();

  await type('E-mail', ' ana@casa.com ');
  mockServer.online = false;
  await press('Receber código');
  expect(screen.getByText('Sem conexão. Confira a internet e tente de novo.')).toBeTruthy();
  mockServer.online = true;
  mockServer.sendError = { code: 'over_email_send_rate_limit', status: 429 };
  await press('Receber código');
  expect(screen.getByText('Muitas tentativas. Espere um pouco e tente de novo.')).toBeTruthy();

  await press('Continuar sem conta');
  expect(screen).toHavePathname('/profile');
  expect(app().account).toBeNull();
});

test('código errado pode ser corrigido; sem internet, ele continua na tela', async () => {
  await openLogin();
  await type('E-mail', 'ana@casa.com');
  await press('Receber código');
  const code = () => screen.getByLabelText('Código de 6 números');

  await type('Código de 6 números', '999999');
  expect(screen.getByText('Código incorreto ou vencido. Confira os números ou peça outro.')).toBeTruthy();
  expect(code()).toHaveDisplayValue('');
  expect(app().account).toBeNull();

  mockServer.online = false;
  await type('Código de 6 números', 'Seu código: 123 456');
  expect(screen.getByText('Sem conexão. Confira a internet e tente de novo.')).toBeTruthy();
  expect(code()).toHaveDisplayValue('123456');
  mockServer.online = true;
  await press('Conferir código');
  expect(screen.getByText('Tudo pronto!')).toBeTruthy();
});

test('reenvia o código só depois de 30 segundos e permite trocar o e-mail', async () => {
  await openLogin();
  await type('E-mail', 'ana@caza.com');
  await press('Receber código');
  expect(screen.getByRole('button', { name: 'Reenviar em 30 s' })).toBeDisabled();
  await wait(29_000);
  expect(screen.getByRole('button', { name: 'Reenviar em 1 s' })).toBeDisabled();
  await wait(1000);
  await press('Reenviar código');
  expect(mockServer.emails).toHaveLength(2);
  expect(screen.getByRole('button', { name: 'Reenviar em 30 s' })).toBeDisabled();

  await press('Trocar e-mail');
  expect(screen.getByLabelText('E-mail')).toHaveDisplayValue('ana@caza.com');
  await type('E-mail', 'ana@casa.com');
  await press('Receber código');
  expect(mockServer.emails[2]).toBe('ana@casa.com');
});

test('sair sem pendências tira as listas do aparelho, e entrar as traz de volta', async () => {
  await signedInProfile();
  await act(async () => void app().createList('home', 'Reforma'));
  await wait(1500);
  await press('Sair');
  expect(screen.getByText(/é só entrar/)).toBeTruthy();
  await fireEvent.press(screen.getAllByRole('button', { name: 'Sair' }).at(-1)!);
  expect(app()).toMatchObject({ account: null, lists: {} });
  expect(mockServer.session).toBeNull();
  expect(screen.getByRole('button', { name: 'Entrar ou criar conta' })).toBeTruthy();

  await signIn();
  await press('Ir para minhas listas');
  await wait(0);
  expect(screen.getByText('Reforma')).toBeTruthy();
});

test('sair com pendências avisa, e só sai depois de salvar ou de a pessoa insistir', async () => {
  await signedInProfile();
  mockServer.online = false;
  await act(async () => void app().createList('tasks', 'Semana'));
  await wait(1500);
  expect(screen.getByText('Sem conexão')).toBeTruthy();

  await press('Sair');
  expect(screen.getByText(/ainda não foram salvas na conta/)).toBeTruthy();
  await press('Salvar e sair');
  expect(screen.getByText('Não deu para salvar agora. Confira a internet e tente de novo.')).toBeTruthy();
  expect(app().account).toBe('id-ana@casa.com');

  mockServer.online = true;
  await press('Salvar e sair');
  await wait(0);
  expect(savedLists()).toEqual(['Semana']);
  expect(app().account).toBeNull();
});

test('ao recuperar a internet, salva sem esperar a próxima tentativa', async () => {
  await signedInProfile();
  mockServer.online = false;
  await act(async () => mockNetwork.forEach((listener) => listener({ isConnected: false })));
  await act(async () => void app().createList('tasks', 'Semana'));
  await wait(1500);
  expect(screen.getByText(/quando a internet voltar/)).toBeTruthy();
  mockServer.online = true;
  await act(async () => mockNetwork.forEach((listener) => listener({ isConnected: true })));
  await wait(0);
  expect(savedLists()).toEqual(['Semana']);
});

test('sair sem salvar descarta as pendências, mesmo sem internet', async () => {
  await signedInProfile();
  mockServer.online = false;
  await act(async () => void app().createList('tasks', 'Semana'));
  await press('Sair');
  await press('Sair sem salvar');
  expect(app()).toMatchObject({ account: null, lists: {}, outbox: [] });
  expect(savedLists()).toEqual([]);
});

test('excluir a conta: com falha nada muda; com sucesso o aparelho fica limpo', async () => {
  await signedInProfile();
  await act(async () => void app().createList('home', 'Reforma'));
  await wait(1500);
  mockServer.deletions = [500];
  await press('Excluir conta');
  expect(screen.getByText(/Não dá para desfazer/)).toBeTruthy();
  await press('Excluir conta e listas');
  expect(screen.getByText('Não foi possível excluir a conta. Confira a internet e tente de novo.')).toBeTruthy();
  expect(Object.values(app().lists).map((list) => list.name)).toEqual(['Reforma']);
  expect(mockServer.session).not.toBeNull();

  // A conta continua salvando.
  await act(async () => void app().createList('tasks', 'Semana'));
  await wait(1500);
  expect(savedLists()).toEqual(['Reforma', 'Semana']);

  await press('Excluir conta e listas');
  expect(app()).toMatchObject({ account: null, lists: {}, items: {} });
  expect(mockServer.session).toBeNull();
  expect(screen.getByRole('button', { name: 'Entrar ou criar conta' })).toBeTruthy();
});

test('excluir com a sessão encerrada em outro lugar pede para entrar de novo', async () => {
  await signedInProfile();
  mockServer.deletions = [401];
  await press('Excluir conta');
  await press('Excluir conta e listas');
  expect(screen.getByText('A conta não foi excluída. Entre de novo e tente outra vez.')).toBeTruthy();
  await press('Manter a conta');
  expect(app().account).toBe('id-ana@casa.com');
  expect(screen.getByRole('button', { name: 'Entrar de novo' })).toBeTruthy();
});

test('sessão perdida mantém as listas, e entrar de novo envia o que faltava', async () => {
  await signedInProfile();
  mockServer.session = null;
  await act(async () => mockEmit('SIGNED_OUT'));
  expect(screen.getByText('Entre de novo para salvar na conta')).toBeTruthy();
  await act(async () => void app().createList('home', 'Reforma'));

  await press('Entrar de novo');
  expect(screen.getByLabelText('E-mail')).toHaveDisplayValue('ana@casa.com');
  await press('Receber código');
  await type('Código de 6 números', '123456');
  await wait(0);
  expect(savedLists()).toEqual(['Reforma']);
  expect(useAccount.getState().status).toBe('idle');
});

test('o que o servidor recusa é avisado no Perfil e na saída', async () => {
  await signedInProfile();
  mockServer.refusedTable = 'lists';
  await act(async () => void app().createList('home', 'Reforma'));
  await wait(1500);
  expect(screen.getByText('1 alteração não foi aceita pela conta. Ela está só neste aparelho.')).toBeTruthy();
  await press('Sair');
  expect(screen.getByText(/Se você sair agora, ela se perde/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Salvar e sair' })).toBeNull();
});

test('há um motor só, mesmo remontando o app, e ele confere ao voltar para a tela', async () => {
  await signedInProfile();
  await screen.unmount();
  const before = mockServer.syncs;
  await wait(60_000);
  await act(async () => void app().createList('home', 'Parado'));
  await wait(60_000);
  expect(mockServer.syncs).toBe(before);

  const listeners = jest.spyOn(AppState, 'addEventListener');
  await renderRouter('./src/app', { initialUrl: '/profile' });
  await wait(0);
  expect(mockServer.syncs).toBe(before + 1);
  expect(savedLists()).toEqual(['Parado']);

  await act(async () => listeners.mock.calls.forEach(([, listener]) => listener('active')));
  expect(mockServer.syncs).toBe(before + 2);
  listeners.mockClear();
});

describe('na primeira abertura', () => {
  beforeEach(async () => {
    await cleanup();
    deviceStorage.removeItem('listahub:welcome-seen');
    await renderRouter('./src/app', { initialUrl: '/' });
  });

  test('o tutorial leva ao login, e a conta pronta abre o Início', async () => {
    expect(screen).toHavePathname('/welcome');
    await press('Ver como funciona');
    for (let i = 0; i < 3; i += 1) await press('Continuar');
    await press('Guardar minhas listas');
    await wait(0);
    expect(screen).toHavePathname('/login');
    await type('E-mail', 'ana@casa.com');
    await press('Receber código');
    await wait(0);
    await type('Código de 6 números', '123456');
    await wait(0);

    await press('Ver dicas de uso');
    expect(screen).toHavePathname('/help');
    await press('Voltar');
    await press('Ir para minhas listas');
    await wait(0);
    expect(screen).toHavePathname('/');
    expect(needsWelcome()).toBe(false);
  });

  test('"Continuar sem conta" abre o Início em vez de voltar às boas-vindas', async () => {
    await press('Entrar ou criar conta');
    await press('Continuar sem conta');
    await wait(0);
    expect(screen).toHavePathname('/');
    expect(router.canGoBack()).toBe(false);
  });
});
