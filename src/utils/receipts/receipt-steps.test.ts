import { nextReceiptStep, receiptTimeout } from './receipt-steps';
import { summaryPage, tabsPage } from './receipt-test-pages';

const REJECTED = '<html><head><title>Request Rejected</title></head><body></body></html>';

function summaryReceipt() {
  const step = nextReceiptStep(summaryPage(), null);
  if (step.kind !== 'open-tabs') throw new Error('a página resumida de exemplo deveria abrir as abas');
  return step.summary;
}

test('da página resumida, abre a versão em abas', () => {
  expect(nextReceiptStep(summaryPage(), null)).toMatchObject({
    kind: 'open-tabs',
    summary: { detail: 'summary', paidCents: 3217 },
  });
});

test('a versão em abas encerra a leitura', () => {
  expect(nextReceiptStep(tabsPage(), summaryReceipt())).toMatchObject({
    kind: 'done',
    result: { ok: true, receipt: { detail: 'tabs' } },
  });
});

test.each([
  ['recusada', REJECTED],
  ['sem nota', '<html><body>Erro</body></html>'],
  ['de novo a resumida', summaryPage()],
])('se a versão em abas vier %s, fica com a resumida', (_, html) => {
  expect(nextReceiptStep(html, summaryReceipt())).toMatchObject({
    kind: 'done',
    result: { ok: true, receipt: { detail: 'summary' } },
  });
});

test('página resumida sem formulário encerra com ela', () => {
  const html = summaryPage().replace(/<input type="hidden" name="__VIEWSTATE"[^>]*>/, '');
  expect(nextReceiptStep(html, null)).toMatchObject({ kind: 'done', result: { ok: true, receipt: { detail: 'summary' } } });
});

test('a Fazenda recusou a primeira página', () => {
  expect(nextReceiptStep(REJECTED, null)).toEqual({ kind: 'done', result: { ok: false, reason: 'rejected' } });
});

test('página sem nota', () => {
  expect(nextReceiptStep('<html><body>Chave inválida</body></html>', null)).toEqual({
    kind: 'done',
    result: { ok: false, reason: 'unreadable' },
  });
});

test('demorou demais: usa a resumida, se já veio', () => {
  expect(receiptTimeout(null)).toEqual({ ok: false, reason: 'offline' });
  expect(receiptTimeout(summaryReceipt())).toMatchObject({ ok: true, receipt: { detail: 'summary' } });
});
