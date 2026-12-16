import { limitTypedKey, parseReceiptKey, parseReceiptPage, receiptUnit, SP_RECEIPT_URL } from './receipt';
import { CPF, ITEMS, KEY, PERSON, summaryPage, tabsPage } from './receipt-test-pages';

describe('parseReceiptKey', () => {
  test('lê o link do QR code', () => {
    const url = `${SP_RECEIPT_URL}?p=${KEY}%7C3%7C1`;
    expect(parseReceiptKey(url)).toEqual({ ok: true, key: KEY, cnpj: '12345678000195', url });
  });

  test('lê o QR code antigo, com mais campos depois da chave', () => {
    const url = `${SP_RECEIPT_URL}?p=${KEY}|2|1|1|ABCDEF0123`;
    expect(parseReceiptKey(url)).toMatchObject({ ok: true, key: KEY, url });
  });

  test('lê a chave digitada com espaços e monta o link', () => {
    const typed = KEY.replace(/(\d{4})/g, '$1 ');
    expect(parseReceiptKey(typed)).toEqual({
      ok: true,
      key: KEY,
      cnpj: '12345678000195',
      url: `${SP_RECEIPT_URL}?p=${KEY}%7C3%7C1`,
    });
  });


  test('não segue link de outro site, mesmo com uma chave válida', () => {
    expect(parseReceiptKey(`https://exemplo.com/nota?p=${KEY}|3|1`)).toMatchObject({
      ok: true,
      url: `${SP_RECEIPT_URL}?p=${KEY}%7C3%7C1`,
    });
  });

  test.each([
    ['dígito errado', KEY.slice(0, 43) + '9'],
    ['curta', KEY.slice(0, 40)],
    ['texto qualquer', 'café'],
    ['vazio', ''],
    ['com letra', '3526121A2B3C4D5E0012650010000012341123456787'],
    ['com letra minúscula no lugar de um número', KEY.slice(0, 10) + 'a' + KEY.slice(11)],
    ['com pontos', KEY.replace(/(\d{4})(?=\d)/g, '$1.')],
    ['com traços', KEY.replace(/(\d{4})(?=\d)/g, '$1-')],
    ['com outro sinal', KEY.slice(0, 43) + '#'],
    ['com 45 números', KEY + '0'],
    ['no link do QR code, com letra', `${SP_RECEIPT_URL}?p=3526121A2B3C4D5E0012650010000012341123456787%7C3%7C1`],
    ['no link do QR code, com sinal', `${SP_RECEIPT_URL}?p=${KEY.slice(0, 43)}%2B%7C3%7C1`],
  ])('recusa a chave: %s', (_, text) => {
    expect(parseReceiptKey(text)).toEqual({ ok: false, reason: 'invalid' });
  });

  test('recusa nota que não é de consumidor (modelo 55)', () => {
    expect(parseReceiptKey('35261212345678000195550010000012341123456785')).toEqual({ ok: false, reason: 'not-nfce' });
  });

  test('ainda não lê notas de outros estados', () => {
    expect(parseReceiptKey('33261212345678000195650010000012341123456783')).toEqual({
      ok: false,
      reason: 'unsupported-state',
    });
  });
});

test('o campo da chave fica só com os números, até 44; link não entra', () => {
  expect(limitTypedKey(`${KEY}123`)).toBe(KEY);
  expect(limitTypedKey('3526 1212 34-56')).toBe('352612123456');
  expect(limitTypedKey(`${SP_RECEIPT_URL}?p=${KEY}%7C3%7C1`)).not.toContain('https');
});

describe('parseReceiptPage, versão em abas', () => {
  const result = parseReceiptPage(tabsPage());
  if (!result.ok) throw new Error('a página de exemplo não foi lida');
  const { receipt } = result;

  test('lê a loja e a data', () => {
    expect(receipt.detail).toBe('tabs');
    expect(receipt.store).toEqual({
      name: 'MERCADO EXEMPLO LTDA',
      cnpj: '12345678000195',
      address: 'RUA DAS FLORES, 100',
      district: 'CENTRO',
      city: 'JUNDIAI',
      state: 'SP',
      zip: '13200-000',
    });
    expect(receipt.issuedAt).toBe('2026-12-05T18:20:07-03:00');
  });

  test('lê cada item com código de barras e desconto', () => {
    expect(receipt.items).toEqual([
      {
        name: 'REFRIGERANTE COLA 2L',
        storeCode: '501',
        barcode: '07894900011517',
        ncm: '22021000',
        quantity: 2,
        unit: 'unit',
        rawUnit: 'UN',
        totalCents: 2518,
        discountCents: 200,
        paidCents: 2318,
        unitPriceCents: 1259,
        unitPaidCents: 1159,
      },
      {
        name: 'BANANA NANICA KG',
        storeCode: '77',
        barcode: null,
        ncm: '08039000',
        quantity: 1.25,
        unit: 'kg',
        rawUnit: 'KG',
        totalCents: 749,
        discountCents: 0,
        paidCents: 749,
        unitPriceCents: 599,
        unitPaidCents: 599,
      },
      expect.objectContaining({ name: 'GOMA DE MASCAR', barcode: '00000096385074', paidCents: 150 }),
    ]);
  });

  test('os totais batem com a soma dos itens', () => {
    expect(receipt).toMatchObject({ totalCents: 3417, discountCents: 200, paidCents: 3217 });
    expect(receipt.items.reduce((sum, item) => sum + item.paidCents, 0)).toBe(receipt.paidCents);
  });

  test('não traz o CPF nem o nome do consumidor', () => {
    const json = JSON.stringify(result);
    expect(json).not.toContain(CPF);
    expect(json).not.toContain('12345678909');
    expect(json).not.toContain(PERSON);
  });

  test('NCM com pontos ou inválido', () => {
    const items = [
      { ...ITEMS[0], ncm: '2202.10.00' },
      { ...ITEMS[1], ncm: '' },
      { ...ITEMS[2], ncm: '123' },
    ];
    const page = parseReceiptPage(tabsPage(items));
    expect(page.ok && page.receipt.items.map((item) => item.ncm)).toEqual(['22021000', null, null]);
  });

  test('desconto maior que o item deixa a página ilegível, em vez de preço negativo', () => {
    const broken = [{ ...ITEMS[0], discount: '99,000' }];
    expect(parseReceiptPage(tabsPage(broken))).toEqual({ ok: false, reason: 'unreadable' });
  });
});

describe('parseReceiptPage, versão resumida', () => {
  test('lê loja, data, itens e totais, sem código de barras', () => {
    const result = parseReceiptPage(summaryPage());
    if (!result.ok) throw new Error('a página de exemplo não foi lida');
    const { receipt } = result;
    expect(receipt).toMatchObject({
      detail: 'summary',
      issuedAt: '2026-12-05T18:20:07-03:00',
      totalCents: 3417,
      discountCents: 200,
      paidCents: 3217,
      store: {
        name: 'MERCADO EXEMPLO LTDA',
        cnpj: '12345678000195',
        address: 'RUA DAS FLORES, 100',
        district: 'CENTRO',
        city: 'JUNDIAI',
        state: 'SP',
        zip: null,
      },
    });
    expect(receipt.items[0]).toEqual({
      name: 'REFRIGERANTE COLA 2L',
      storeCode: '501',
      barcode: null,
      ncm: null,
      quantity: 2,
      unit: 'unit',
      rawUnit: 'UN',
      totalCents: 2518,
      // A resumida não diz em qual item entrou o desconto.
      discountCents: null,
      paidCents: 2518,
      unitPriceCents: 1259,
      unitPaidCents: 1259,
    });
    expect(receipt.items[1]).toMatchObject({ quantity: 1.25, unit: 'kg', unitPaidCents: 599 });
  });

  test('sem desconto na compra, cada item tem desconto zero', () => {
    const result = parseReceiptPage(summaryPage({ discount: false }));
    expect(result).toMatchObject({ ok: true, receipt: { totalCents: 3417, discountCents: 0, paidCents: 3417 } });
    if (result.ok) expect(result.receipt.items.every((item) => item.discountCents === 0)).toBe(true);
  });

  test('não traz o CPF nem o nome do consumidor', () => {
    const json = JSON.stringify(parseReceiptPage(summaryPage()));
    expect(json).not.toContain(CPF);
    expect(json).not.toContain(PERSON);
  });
});

describe('páginas que não são uma nota', () => {
  test('o firewall da Fazenda recusou', () => {
    const html =
      "<html><head><title>Request Rejected</title></head><body>The requested URL was rejected.</body></html>";
    expect(parseReceiptPage(html)).toEqual({ ok: false, reason: 'rejected' });
  });

  test.each(['', '<html><body>Nota não encontrada</body></html>', tabsPage([])])('página sem nota', (html) => {
    expect(parseReceiptPage(html)).toEqual({ ok: false, reason: 'unreadable' });
  });
});

test.each([
  ['KG', 'kg'],
  ['kg', 'kg'],
  ['LT', 'liter'],
  ['DZ', 'dozen'],
  ['PC', 'pack'],
  ['PCT', 'pack'],
  ['PT', 'unit'],
  ['UN', 'unit'],
  ['CX', 'unit'],
])('a medida %p vira %p', (raw, unit) => {
  expect(receiptUnit(raw)).toBe(unit);
});
