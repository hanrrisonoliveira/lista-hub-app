import { act, fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { markWelcomeSeen } from '@/hooks/welcome';
import { SP_RECEIPT_URL } from '@/utils/receipts/receipt';
import { KEY, summaryPage, tabsPage } from '@/utils/receipts/receipt-test-pages';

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
  await renderRouter('./src/app', { initialUrl: '/receipt' });
});

test('lê a nota pela câmera e mostra os produtos com o preço pago', async () => {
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
  mockQr = 'https://exemplo.com';
  await press('Abrir a câmera');
  await act(async () => press('Câmera'));
  expect(screen.getByText(/Não reconhecemos esse código/)).toBeTruthy();
  expect(screen.queryByText('Buscando a nota na Fazenda…')).toBeNull();
});

test('chave digitada, sem internet', async () => {
  mockPages = [null];
  await fireEvent.changeText(screen.getByLabelText('Ou cole o link ou digite a chave de acesso'), KEY);
  await act(async () => press('Ler nota'));
  expect(await screen.findByText(/Não conseguimos falar com a Fazenda/)).toBeTruthy();
});

test('pede a câmera antes de abrir', async () => {
  mockPermission = { granted: false, canAskAgain: true };
  await press('Abrir a câmera');
  expect(screen.getByRole('button', { name: 'Permitir a câmera' })).toBeTruthy();
  await press('Voltar');
  expect(screen.getByText('Escanear nota fiscal')).toBeTruthy();
});
