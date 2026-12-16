import { router } from 'expo-router';
import { act, cleanup, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { useAppStore } from '@/hooks/use-app-store';
import { deviceStorage } from '@/utils/account/device-storage';

// Sem servidor configurado, como na versão atual: nada de conta aparece.
jest.mock('@/utils/account/supabase', () => ({ supabase: null }));

const press = (label: string | RegExp) => fireEvent.press(screen.getByRole('button', { name: label }));
const open = (initialUrl = '/') => renderRouter('./src/app', { initialUrl });

beforeEach(() => {
  jest.useFakeTimers();
  deviceStorage.removeItem('listahub:welcome-seen');
  useAppStore.setState({ lists: {}, items: {} });
});

afterEach(async () => {
  await act(async () => jest.runOnlyPendingTimers());
  jest.useRealTimers();
});

test('as boas-vindas aparecem uma vez e não voltam', async () => {
  await open();
  expect(screen).toHavePathname('/welcome');
  expect(screen.queryByRole('button', { name: 'Entrar ou criar conta' })).toBeNull();
  await press('Começar a usar');
  expect(screen).toHavePathname('/');
  expect(router.canGoBack()).toBe(false);

  await cleanup();
  await open();
  expect(screen).toHavePathname('/');
});

test('quem já tem lista não vê as boas-vindas', async () => {
  useAppStore.getState().createList('home', 'Reforma');
  await open();
  expect(screen).toHavePathname('/');
  expect(screen.getByText('Reforma')).toBeTruthy();
});

test('o tutorial responde ao toque e não cria nada', async () => {
  await open();
  await press('Ver como funciona');
  await press('2 kg de batata');
  expect(screen.getByText('Batata')).toBeTruthy();
  expect(screen.getByText('2 kg')).toBeTruthy();

  await press('Continuar');
  expect(screen.getByText('Compensa comprar tudo no Super B')).toBeTruthy();
  await press('E se o café baixar no Super C?');
  expect(screen.getByText('Compensa comprar tudo no Super C')).toBeTruthy();

  await press('Continuar');
  expect(screen.getByRole('tab', { name: 'No carrinho (1)' })).toBeTruthy();
  for (const name of [/^Ovos/, /^Leite/, /^Café/]) await fireEvent.press(screen.getByRole('checkbox', { name }));
  expect(screen.getByText('Tudo no carrinho. Boa compra!')).toBeTruthy();

  await press('Voltar');
  expect(screen.getByLabelText('Passo 2 de 4')).toBeTruthy();
  await press('Continuar');
  await press('Continuar');
  await press('Colar na minha lista');
  for (const aisle of ['Hortifruti', 'Padaria', 'Limpeza']) expect(screen.getByText(aisle)).toBeTruthy();

  await press('Começar a usar');
  expect(screen).toHavePathname('/');
  expect(useAppStore.getState().lists).toEqual({});
});

test('a ajuda mostra o passo a passo e reabre o tutorial', async () => {
  useAppStore.getState().createList('home', 'Reforma');
  await open('/profile');
  await press('Como usar o app');
  expect(screen).toHavePathname('/help');
  await press('Colar uma lista recebida');
  expect(screen.getByText(/Colar vários itens/)).toBeTruthy();
  await press('Rever o tutorial');
  for (let i = 0; i < 3; i += 1) await press('Continuar');
  await press('Concluir');
  expect(screen).toHavePathname('/help');
});
