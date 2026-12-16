import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { useAppStore } from '@/hooks/use-app-store';
import { markWelcomeSeen } from '@/hooks/welcome';
import { EMPTY_RECEIPT_DATA } from '@/utils/receipts/receipt-data';
import { SP_RECEIPT_URL } from '@/utils/receipts/receipt';
import { ITEMS, KEY, summaryPage, tabsPage } from '@/utils/receipts/receipt-test-pages';

const QR = `${SP_RECEIPT_URL}?p=${KEY}%7C3%7C1`;

// A câmera de mentira: um botão que "lê" o QR code da vez.
let mockQr = QR;
let mockPermission = { granted: true, canAskAgain: true };
jest.mock('expo-camera', () => {
  const { Pressable, Text } = jest.requireActual('react-native');
  return {
    useCameraPermissions: () => [mockPermission, jest.fn()],
    CameraView: ({ onBarcodeScanned }: { onBarcodeScanned: (r: { type: string; data: string }) => void }) => (
      <Pressable accessibilityRole="button" onPress={() => onBarcodeScanned({ type: 'qr', data: mockQr })}>
        <Text>Câmera</Text>
      </Pressable>
    ),
  };
});
// O navegador embutido de mentira: cada carregamento mostra a próxima página da lista.
// `null` imita uma página que não abriu (sem internet).
let mockPages: (string | null)[] = [];
let mockUserAgent: string | undefined;
type MockWebViewProps = {
  onLoadEnd: () => void;
  onMessage: (e: { nativeEvent: { data: string } }) => void;
  onError: () => void;
  userAgent?: string;
};
jest.mock('react-native-webview', () => {
  const { forwardRef, useEffect, useImperativeHandle, useRef } = jest.requireActual('react');
  const { SEND_PAGE_SCRIPT, OPEN_TABS_SCRIPT } = jest.requireActual('@/utils/receipts/receipt-steps');
  const WebView = forwardRef((props: MockWebViewProps, ref: unknown) => {
    const page = useRef(0);
    mockUserAgent = props.userAgent;
    const load = () => {
      const html = mockPages[page.current];
      if (html === null || html === undefined) props.onError();
      else props.onLoadEnd();
    };
    useImperativeHandle(ref, () => ({
      injectJavaScript: (script: string) => {
        if (script === SEND_PAGE_SCRIPT) {
          const html = mockPages[page.current];
          if (typeof html === 'string') props.onMessage({ nativeEvent: { data: html } });
        } else if (script === OPEN_TABS_SCRIPT) {
          page.current += 1;
          setTimeout(load, 0);
        }
      },
    }));
    useEffect(() => {
      setTimeout(load, 0);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    return null;
  });
  return { WebView };
});
jest.mock('@/utils/account/supabase', () => ({ supabase: null }));

const press = (label: string | RegExp) => fireEvent.press(screen.getByRole('button', { name: label }));

beforeEach(async () => {
  mockQr = QR;
  mockPermission = { granted: true, canAskAgain: true };
  mockPages = [];
  markWelcomeSeen();
});

const openTestScreen = () => renderRouter('./src/app', { initialUrl: '/receipt' });

test('lê a nota pela câmera e mostra os produtos com o preço pago', async () => {
  await openTestScreen();
  mockPages = [summaryPage(), tabsPage()];

  await press('Abrir a câmera');
  await act(async () => press('Câmera'));

  expect(await screen.findByText('Nota lida')).toBeTruthy();
  // A versão para computador é a que traz o desconto de cada item.
  expect(mockUserAgent).toMatch(/Windows NT/);
  expect(screen.getByText('MERCADO EXEMPLO LTDA')).toBeTruthy();
  expect(screen.getByText('Compra em 05/12/2026 às 18:20')).toBeTruthy();
  expect(screen.getByText('3 produtos')).toBeTruthy();
  // Refrigerante: preço de 25,18, desconto de 2,00 e pago 23,18, nesta ordem.
  expect(screen.getAllByText(/^(Preço|Pago|Desconto)$/).map((node) => node.props.children)).toEqual([
    'Preço',
    'Desconto',
    'Pago',
  ]);
  // Com 2 unidades, o preço de cada uma vem junto, sem e com desconto.
  expect(screen.getByText('R$ 25,18 (R$ 12,59/un)')).toBeTruthy();
  expect(screen.getByText('R$ 23,18 (R$ 11,59/un)')).toBeTruthy();
  // Sem desconto, só o valor pago: a banana.
  expect(screen.getByText(/R\$\s7,49/)).toBeTruthy();
  // O desconto aparece no item e no total.
  expect(screen.getAllByText(/-R\$\s2,00/)).toHaveLength(2);
  expect(screen.getByText(/R\$\s32,17/)).toBeTruthy();

  await press('Escanear outra nota');
  expect(screen.getByText('Escanear nota fiscal')).toBeTruthy();
});

test('QR code que não é de nota volta com o aviso', async () => {
  await openTestScreen();
  mockQr = 'https://exemplo.com';
  await press('Abrir a câmera');
  await act(async () => press('Câmera'));
  expect(screen.getByText(/Não reconhecemos esse código/)).toBeTruthy();
  expect(screen.queryByText('Buscando a nota na Fazenda…')).toBeNull();
});

test('chave digitada, sem internet', async () => {
  await openTestScreen();
  mockPages = [null];
  const field = () => screen.getByLabelText('Ou digite a chave de acesso');
  // Com menos de 44 números, espera o botão.
  await fireEvent.changeText(field(), KEY.slice(0, 43));
  expect(screen.queryByText('Buscando a nota na Fazenda…')).toBeNull();
  // O 44º número já lê a nota, sem tecla de enviar; o que passa de 44 fica de fora.
  await act(async () => fireEvent.changeText(field(), `${KEY}99`));
  expect(await screen.findByText(/Não conseguimos falar com a Fazenda/)).toBeTruthy();
  expect(field().props.value).toBe(KEY);
});

test('pede a câmera antes de abrir', async () => {
  await openTestScreen();
  mockPermission = { granted: false, canAskAgain: true };
  await press('Abrir a câmera');
  expect(screen.getByRole('button', { name: 'Permitir a câmera' })).toBeTruthy();
  await press('Voltar');
  expect(screen.getByText('Escanear nota fiscal')).toBeTruthy();
});

describe('pela lista de Mercado', () => {
  let listId = '';

  const openList = async ({ account = true }: { account?: boolean } = {}) => {
    await act(async () => {
      useAppStore.setState({ lists: {}, items: {}, account: account ? 'bia' : null });
      useAppStore.receipts.setState(EMPTY_RECEIPT_DATA);
      listId = useAppStore.getState().createList('market', 'Compras da semana');
      useAppStore.getState().setStoreNames(listId, ['Covabra', 'Boa', 'Mercado 3']);
      useAppStore.getState().addItem(listId, { name: 'Refrigerante', barcode: '07894900011517', prices: [1300, 1250, null] });
    });
    await renderRouter('./src/app', { initialUrl: `/list/${listId}` });
  };

  const scan = async () => {
    await press(/^Escanear nota fiscal/);
    await act(async () => press('Câmera'));
    expect(await screen.findByText('Nota lida')).toBeTruthy();
  };

  afterEach(async () => {
    await act(async () => {
      useAppStore.receipts.setState(EMPTY_RECEIPT_DATA);
      useAppStore.setState({ account: null, lists: {}, items: {} });
    });
  });

  test('sem conta, o botão de escanear não aparece', async () => {
    await openList({ account: false });
    expect(screen.getByText('Compras da semana')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Escanear nota fiscal/ })).toBeNull();
  });

  test('salva a nota, dá nome à loja nova, ocupa a coluna sugerida e desfaz', async () => {
    mockPages = [summaryPage(), tabsPage()];
    await openList();
    await scan();
    expect(screen.getByText('Loja nova')).toBeTruthy();
    expect(screen.getByText('Mercado Exemplo')).toBeTruthy();
    expect(screen.queryByText(/não parece ser de mercado/)).toBeNull();

    await press('Salvar');
    expect(screen.getByText('Em qual coluna desta lista?')).toBeTruthy();
    expect(screen.getByText('Na nota: MERCADO EXEMPLO LTDA')).toBeTruthy();
    expect(screen.getByRole('radio', { name: /^Mercado 3\. Coluna ainda sem loja\. Sugerida/ }).props.accessibilityState).toMatchObject({ checked: true });
    await fireEvent.changeText(screen.getByLabelText('Nome da loja'), 'Exemplo');
    expect(screen.getByRole('radio', { name: 'Covabra. Trocar o Covabra pelo Exemplo.' })).toBeTruthy();
    await press('Continuar');

    expect(screen).toHavePathname(`/list/${listId}`);
    expect(screen.getByText('Nota salva. 1 preço do Exemplo entrou na lista.')).toBeTruthy();
    expect(screen.getByText('pago em 05/12')).toBeTruthy();
    const list = useAppStore.getState().lists[listId];
    expect(list.storeNames).toEqual(['Covabra', 'Boa', 'Exemplo']);
    expect(list.storeIds?.[2]).toBe('cnpj:12345678000195');
    expect(Object.keys(useAppStore.receipts.getState().receipts)).toEqual([KEY]);

    await press('Desfazer');
    // Um aviso curto confirma, sem outro "Desfazer".
    expect(screen.getByText('Nota descartada.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Desfazer' })).toBeNull();
    expect(useAppStore.getState().lists[listId].storeNames).toEqual(['Covabra', 'Boa', 'Mercado 3']);
    expect(useAppStore.receipts.getState().receipts).toEqual({});
    expect(useAppStore.receipts.getState().stores).toEqual({});
    expect(screen.queryByText('pago em 05/12')).toBeNull();
  });

  test('não salvar descarta a nota e volta para a lista', async () => {
    mockPages = [summaryPage(), tabsPage()];
    await openList();
    await scan();
    await press('Não salvar');
    expect(screen).toHavePathname(`/list/${listId}`);
    expect(useAppStore.receipts.getState().receipts).toEqual({});
  });

  test('nota que não parece de mercado avisa e não ocupa coluna sem a pessoa escolher', async () => {
    const medicine = { ...ITEMS[2], ncm: '30049099' };
    mockPages = [summaryPage(), tabsPage([{ ...medicine, name: 'DIPIRONA' }, { ...medicine, name: 'PARACETAMOL' }])];
    await openList();
    await scan();
    // O aviso vem antes da loja e dos produtos, logo abaixo do título.
    const texts = screen.getAllByText(/^(Nota lida|Essa nota não parece ser de mercado\.|Mercado Exemplo|DIPIRONA)$/);
    expect(texts.map((node) => node.props.children)).toEqual([
      'Nota lida',
      'Essa nota não parece ser de mercado.',
      'Mercado Exemplo',
      'DIPIRONA',
    ]);
    await press('Salvar');
    expect(screen.getByRole('radio', { name: /^Não colocar nesta lista/ }).props.accessibilityState).toMatchObject({ checked: true });
    await press('Continuar');
    expect(screen.getByText('Nota salva.')).toBeTruthy();
    expect(useAppStore.getState().lists[listId].storeNames).toEqual(['Covabra', 'Boa', 'Mercado 3']);
    expect(Object.keys(useAppStore.receipts.getState().stores)).toEqual(['cnpj:12345678000195']);
  });

  test('loja que já está numa coluna salva direto; a mesma nota de novo só mostra uma mensagem', async () => {
    mockPages = [summaryPage(), tabsPage()];
    await openList();
    await act(async () => useAppStore.getState().setStoreIds(listId, [null, null, 'cnpj:12345678000195']));
    await scan();
    await press('Salvar');
    expect(screen).toHavePathname(`/list/${listId}`);
    expect(screen.getByText(/^Nota salva\. 1 preço do Mercado 3 entrou na lista\.$/)).toBeTruthy();

    // A mesma nota de novo: só a mensagem, sem buscar na Fazenda nem mostrar os produtos.
    mockPages = [];
    await press(/^Escanear nota fiscal/);
    await act(async () => press('Câmera'));
    expect(screen.getByText('Nota já salva')).toBeTruthy();
    expect(screen.getByText(/^Esta nota do Mercado Exemplo, da compra de 05\/12, já está salva\./)).toBeTruthy();
    expect(screen.queryByText('Buscando a nota na Fazenda…')).toBeNull();
    expect(screen.queryByText('REFRIGERANTE COLA 2L')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Salvar' })).toBeNull();
    await press('Voltar para a lista');
    expect(screen).toHavePathname(`/list/${listId}`);
  });
});
