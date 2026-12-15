import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { useAppStore } from '@/hooks/use-app-store';
import { markWelcomeSeen } from '@/hooks/welcome';

// Liga a demonstração (npm run start:demo) antes de o catálogo ser carregado.
jest.mock('@/utils/catalog', () => {
  process.env.EXPO_PUBLIC_PRICE_DEMO = '1';
  return jest.requireActual('@/utils/catalog');
});

const press = (label: string | RegExp) => fireEvent.press(screen.getByRole('button', { name: label }));
const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);
const app = () => useAppStore.getState();

beforeEach(async () => {
  jest.useFakeTimers();
  useAppStore.setState({ lists: {}, items: {} });
  markWelcomeSeen();
  await renderRouter('./src/app', { initialUrl: '/' });
});

afterEach(async () => {
  await act(async () => jest.runOnlyPendingTimers());
  jest.useRealTimers();
});

test('demonstração: escolhe o produto, os preços do site entram e o digitado vale mais', async () => {
  await press('Mercado. Compara 3 mercados');
  await type('Adicionar item', 'cafe pilao trad');
  await press('Adicionar');

  await press('Escolher Café Pilão Tradicional Abre e Fecha 500 g');
  expect(screen.getByLabelText('Nome do supermercado 1').props.value).toBe('Boa');
  expect(screen.getByLabelText('Nome do supermercado 2').props.value).toBe('Covabra');
  expect(screen.getByText(/vistos em 14\/12/)).toBeTruthy();
  await type('Preço no Mercado 3', '30,00');
  await press('Adicionar à lista');
  await act(async () => jest.advanceTimersByTime(400));

  const [list] = Object.values(app().lists);
  const [item] = Object.values(app().items);
  expect(list.storeIds).toEqual(['boa:boa006', 'covabra:covabra17', null]);
  expect(item).toMatchObject({ barcode: '07896089013634', prices: [null, null, 3000] });
  expect(screen.getByText('Boa · site')).toBeTruthy();
  expect(screen.getAllByText(/R\$\s24,90/).length).toBeGreaterThan(0);
  expect(screen.getByText(/compensa/i)).toBeTruthy();

  // Digitar um preço troca o do site.
  await press(/^Alterar preços de Café Pilão/);
  await type('Preço no Covabra', '35,00');
  await press('Salvar');
  await act(async () => jest.advanceTimersByTime(400));
  expect(app().items[item.id].prices).toEqual([null, 3500, 3000]);
  expect(screen.queryByText('Covabra · site')).toBeNull();
  expect(screen.getByText('Boa · site')).toBeTruthy();
});

test('demonstração: sem escolher um produto, tudo funciona como antes', async () => {
  await press('Mercado. Compara 3 mercados');
  await type('Adicionar item', 'banana');
  await press('Adicionar');
  expect(screen.queryByText('Produtos com preço no site')).toBeNull();
  await press('Adicionar à lista');
  await act(async () => jest.advanceTimersByTime(400));
  expect(Object.values(app().lists)[0].storeIds).toBeUndefined();
  expect('barcode' in Object.values(app().items)[0]).toBe(false);
});
