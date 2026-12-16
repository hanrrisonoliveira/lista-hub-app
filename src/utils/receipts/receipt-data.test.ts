import type { Receipt, ReceiptItem } from './receipt';
import {
  addManualStore,
  addReceipt,
  buildPriceIndex,
  countReceiptPrices,
  EMPTY_RECEIPT_DATA,
  formatPaidDay,
  linkProduct,
  looksLikeMarket,
  markAsked,
  matchesToConfirm,
  nameCandidates,
  paidPrice,
  patchStore,
  rankProducts,
  receiptPrices,
  removeReceipt,
  slotOfStore,
  storeDisplayName,
  storeIdFor,
  storeProducts,
  suggestedSlot,
  unlinkProduct,
  withReceiptPrices,
  type ReceiptData,
} from './receipt-data';
import { parseReceiptPage } from './receipt';
import { KEY, summaryPage, tabsPage } from './receipt-test-pages';

const NOW = '2026-12-16T12:00:00.000Z';
const CNPJ = '12345678000195';
const STORE = storeIdFor(CNPJ);
const OTHER_CNPJ = '98765432000110';

function parsed(html: string): Receipt {
  const result = parseReceiptPage(html);
  if (!result.ok) throw new Error('a página de exemplo não foi lida');
  return result.receipt;
}

function line(name: string, paidCents: number, extra: Partial<ReceiptItem> = {}): ReceiptItem {
  return {
    name,
    storeCode: null,
    barcode: null,
    ncm: '19052090',
    quantity: 1,
    unit: 'unit',
    rawUnit: 'UN',
    totalCents: paidCents,
    discountCents: 0,
    paidCents,
    unitPriceCents: paidCents,
    unitPaidCents: paidCents,
    ...extra,
  };
}

function receipt(cnpj: string, issuedAt: string, items: ReceiptItem[], name = 'SENDAS DISTRIBUIDORA S/A'): Receipt {
  const paid = items.reduce((sum, item) => sum + item.paidCents, 0);
  return {
    detail: 'tabs',
    store: { name, cnpj, address: 'AV EXEMPLO, 1', district: 'CENTRO', city: 'JUNDIAI', state: 'SP', zip: null },
    issuedAt,
    items,
    totalCents: paid,
    discountCents: 0,
    paidCents: paid,
  };
}

const add = (data: ReceiptData, key: string, r: Receipt) => addReceipt(data, key, r, NOW).data;

describe('addReceipt', () => {
  test('guarda a nota inteira e a loja em "Minhas lojas"', () => {
    const { data, status, storeId, newStore } = addReceipt(EMPTY_RECEIPT_DATA, KEY, parsed(tabsPage()), NOW);
    expect({ status, storeId, newStore }).toEqual({ status: 'added', storeId: STORE, newStore: true });
    expect(data.receipts[KEY]).toMatchObject({ key: KEY, storeId: STORE, savedAt: NOW, paidCents: 3217 });
    expect(data.receipts[KEY].items).toHaveLength(3);
    expect(data.stores[STORE]).toEqual({
      id: STORE,
      cnpj: CNPJ,
      name: 'Mercado Exemplo',
      legalName: 'MERCADO EXEMPLO LTDA',
      address: 'RUA DAS FLORES, 100',
      city: 'JUNDIAI',
      // Refrigerante, banana e goma de mascar: comida.
      kind: 'market',
      kindByPerson: false,
      createdAt: NOW,
      updatedAt: NOW,
    });
  });

  test('a mesma nota lida de novo não se repete', () => {
    const first = add(EMPTY_RECEIPT_DATA, KEY, parsed(tabsPage()));
    const again = addReceipt(first, KEY, parsed(tabsPage()), '2026-12-17T10:00:00.000Z');
    expect(again.status).toBe('duplicate');
    expect(again.newStore).toBe(false);
    expect(again.data).toBe(first);
  });

  test('a versão em abas substitui a resumida, mas a resumida não substitui a em abas', () => {
    const summary = add(EMPTY_RECEIPT_DATA, KEY, parsed(summaryPage()));
    const upgraded = addReceipt(summary, KEY, parsed(tabsPage()), NOW);
    expect(upgraded.status).toBe('upgraded');
    expect(upgraded.data.receipts[KEY].detail).toBe('tabs');
    expect(addReceipt(upgraded.data, KEY, parsed(summaryPage()), NOW).status).toBe('duplicate');
  });

  test('o tipo escolhido pela pessoa não muda com as notas seguintes', () => {
    const first = add(EMPTY_RECEIPT_DATA, KEY, parsed(tabsPage()));
    const chosen = patchStore(first, STORE, { kind: 'bakery' }, NOW);
    const later = add(chosen, 'outra', receipt(CNPJ, '2026-12-10T10:00:00-03:00', [line('ARROZ', 2500, { ncm: '10063021' })]));
    expect(later.stores[STORE]).toMatchObject({ kind: 'bakery', kindByPerson: true });
  });

  test('o tipo da loja vem de todas as notas dela, não só da última', () => {
    const food = ['10063021', '02013000', '04012010', '07020000', '15079011', '17019900'];
    const big = receipt(CNPJ, '2026-12-01T10:00:00-03:00', food.map((ncm, i) => line(`ITEM ${i}`, 500, { ncm })));
    const bread = receipt(CNPJ, '2026-12-02T10:00:00-03:00', [
      line('PAO FRANCES', 300, { ncm: '19052090' }),
      line('CAFE', 1800, { ncm: '09012100' }),
    ]);
    const data = add(add(EMPTY_RECEIPT_DATA, 'a', big), 'b', bread);
    expect(data.stores[STORE].kind).toBe('market');
    // Só a compra de pão, sozinha, pareceria padaria.
    expect(add(EMPTY_RECEIPT_DATA, 'b', bread).stores[STORE].kind).toBe('bakery');
  });

  test('o nome trocado pela pessoa fica', () => {
    const first = add(EMPTY_RECEIPT_DATA, KEY, parsed(tabsPage()));
    const renamed = patchStore(first, STORE, { name: ' Assaí ' }, NOW);
    expect(renamed.stores[STORE]).toMatchObject({ name: 'Assaí', kindByPerson: false });
    expect(add(renamed, 'outra', receipt(CNPJ, '2026-12-10T10:00:00-03:00', [line('PAO', 100)])).stores[STORE].name).toBe('Assaí');
    // Nome vazio não apaga o anterior.
    expect(patchStore(renamed, STORE, { name: '  ' }, NOW).stores[STORE].name).toBe('Assaí');
  });
});

test('loja criada à mão', () => {
  const data = addManualStore(EMPTY_RECEIPT_DATA, '0b6f6b0e-1111-4222-8333-944455556666', ' Sacolão ', NOW);
  expect(data.stores['manual:0b6f6b0e-1111-4222-8333-944455556666']).toMatchObject({ name: 'Sacolão', cnpj: null, kind: 'market' });
});

test.each([
  ['MERCADO EXEMPLO LTDA', 'Mercado Exemplo'],
  ['SENDAS DISTRIBUIDORA S/A', 'Sendas Distribuidora'],
  ['PADARIA DO JOAO EIRELI', 'Padaria do Joao'],
  ['COVABRA SUPERMERCADOS LTDA.', 'Covabra Supermercados'],
  ['LTDA', 'Ltda'],
])('nome da loja: %s', (legal, name) => {
  expect(storeDisplayName(legal)).toBe(name);
});

describe('preços pagos', () => {
  const coke = { barcode: '07894900011517', storeCode: '501' };
  const march = receipt(CNPJ, '2026-03-01T10:00:00-03:00', [line('REFRIG COLA 2L', 1000, coke)]);
  const november = receipt(CNPJ, '2026-11-25T10:00:00-03:00', [line('REFRIG COLA 2L', 1159, coke)]);
  const other = receipt(OTHER_CNPJ, '2026-12-01T10:00:00-03:00', [line('REFRIGERANTE COLA 2 LITROS', 1199, { barcode: coke.barcode, storeCode: 'X9' })]);
  // Lida fora de ordem: vale a data da compra, não a da leitura.
  const data = add(add(add(EMPTY_RECEIPT_DATA, 'nov', november), 'mar', march), 'other', other);
  const index = buildPriceIndex(data.receipts);
  const cola = { name: 'Refrigerante', barcode: '07894900011517' };

  test('vale a nota mais recente de cada loja, com a data', () => {
    expect(paidPrice(cola, STORE, index, {})).toMatchObject({ cents: 1159, unit: 'unit', paidAt: '2026-11-25T10:00:00-03:00' });
    expect(paidPrice(cola, storeIdFor(OTHER_CNPJ), index, {})?.cents).toBe(1199);
  });

  test('sem código de barras no item, usa a ligação feita antes', () => {
    const linked = linkProduct(EMPTY_RECEIPT_DATA, 'Coca', STORE, coke);
    expect(paidPrice({ name: 'coca', barcode: undefined }, STORE, index, linked.links)?.cents).toBe(1159);
    expect(paidPrice({ name: 'Pepsi', barcode: undefined }, STORE, index, linked.links)).toBeUndefined();
  });

  test('produto por peso: pelo código interno de cada loja', () => {
    const banana = (cnpj: string, code: string, cents: number) =>
      receipt(cnpj, '2026-12-05T10:00:00-03:00', [
        line('BANANA NANICA KG', Math.round(cents * 1.25), { storeCode: code, quantity: 1.25, unit: 'kg', rawUnit: 'KG' }),
      ]);
    const both = add(add(EMPTY_RECEIPT_DATA, 'a', banana(CNPJ, '77', 599)), 'b', banana(OTHER_CNPJ, '3301', 649));
    const linked = linkProduct(linkProduct(both, 'Banana', STORE, { barcode: null, storeCode: '77' }), 'Banana', storeIdFor(OTHER_CNPJ), {
      barcode: null,
      storeCode: '3301',
    });
    const bananaIndex = buildPriceIndex(linked.receipts);
    expect(linked.links.banana).toEqual({ barcode: null, codes: { [STORE]: '77', [storeIdFor(OTHER_CNPJ)]: '3301' } });
    expect(paidPrice({ name: 'Banana', barcode: undefined }, STORE, bananaIndex, linked.links)).toMatchObject({ cents: 599, unit: 'kg' });
    expect(paidPrice({ name: 'Banana', barcode: undefined }, storeIdFor(OTHER_CNPJ), bananaIndex, linked.links)?.cents).toBe(649);
  });

  test('o mesmo produto em duas linhas da nota: preço médio pago', () => {
    const twice = receipt(CNPJ, '2026-12-10T10:00:00-03:00', [line('COLA', 1100, coke), line('COLA', 1200, coke)]);
    const twiceIndex = buildPriceIndex(add(EMPTY_RECEIPT_DATA, 't', twice).receipts);
    expect(paidPrice(cola, STORE, twiceIndex, {})?.cents).toBe(1150);
  });

  describe('receiptPrices', () => {
    const list = { storeIds: [STORE, storeIdFor(OTHER_CNPJ), null] as [string, string, null] };

    test('preenche as colunas ligadas às lojas, com a data', () => {
      const item = { ...cola, prices: [null, null, null] as [null, null, null], unit: 'unit' as const };
      expect(receiptPrices(item, list, index, {})).toEqual({
        prices: [1159, 1199, null],
        origins: ['receipt', 'receipt', null],
        paidAt: ['2026-11-25T10:00:00-03:00', '2026-12-01T10:00:00-03:00', null],
      });
    });

    test('o preço digitado sempre vale mais', () => {
      const item = { ...cola, prices: [999, null, 1500] as [number, null, number], unit: 'unit' as const };
      expect(receiptPrices(item, list, index, {})).toMatchObject({
        prices: [999, 1199, 1500],
        origins: ['manual', 'receipt', 'manual'],
      });
    });

    test('medida diferente não entra: preço por kg não vale por unidade', () => {
      const item = { ...cola, prices: [null, null, null] as [null, null, null], unit: 'kg' as const };
      expect(receiptPrices(item, list, index, {}).prices).toEqual([null, null, null]);
    });

    test('lista sem lojas ligadas fica só com o digitado', () => {
      const item = { ...cola, prices: [null, 700, null] as [null, number, null], unit: 'unit' as const };
      expect(receiptPrices(item, {}, index, {}).prices).toEqual([null, 700, null]);
    });
  });

  describe('withReceiptPrices', () => {
    const list = { storeIds: [STORE, null, null] as [string, null, null] };
    const unit = 'unit' as const;

    test('põe o preço da nota onde não há digitado, sem mexer nos outros itens', () => {
      const coca = { ...cola, prices: [null, 650, null] as [null, number, null], unit };
      const rice = { name: 'Arroz', barcode: null, prices: [2590, null, null] as [number, null, null], unit };
      const [pricedCoca, pricedRice] = withReceiptPrices([coca, rice], list, index, {});
      expect(pricedCoca.prices).toEqual([1159, 650, null]);
      expect(coca.prices).toEqual([null, 650, null]);
      expect(pricedRice).toBe(rice);
    });

    test('sem notas ou sem lojas ligadas, os itens voltam iguais', () => {
      const coca = { ...cola, prices: [null, null, null] as [null, null, null], unit };
      expect(withReceiptPrices([coca], {}, index, {})[0]).toBe(coca);
      expect(withReceiptPrices([coca], list, buildPriceIndex({}), {})[0]).toBe(coca);
    });
  });

  test('a data do preço pago é o dia da própria nota', () => {
    expect(formatPaidDay('2026-11-25T23:30:00-03:00')).toBe('25/11');
  });
});

describe('nameCandidates', () => {
  const lines = [
    line('BISCOITO RENATA 360 GR', 549),
    line('BISC AGUA E SAL RENATA 360G', 531),
    line('BANANA NANICA KG', 749),
    line('PAO FRANCES KG', 1999),
  ];
  const names = (itemName: string) => nameCandidates(itemName, lines).map(({ line: l }) => l.name);

  test('acha o produto mesmo com abreviação, medida e maiúsculas', () => {
    expect(names('Biscoito Renata')).toEqual(['BISCOITO RENATA 360 GR', 'BISC AGUA E SAL RENATA 360G']);
    expect(names('banana')).toEqual(['BANANA NANICA KG']);
    expect(names('Pão')).toEqual(['PAO FRANCES KG']);
  });

  test('nada parecido: nenhuma sugestão', () => {
    expect(names('Detergente')).toEqual([]);
    expect(names('1 kg')).toEqual([]);
  });
});

describe('salvar a nota pela lista', () => {
  const bread = receipt(CNPJ, '2026-12-01T10:00:00-03:00', [line('PAO', 100, { barcode: '07891000000001' })]);

  test('desfazer tira a nota e a loja que entrou com ela; loja com outras notas fica', () => {
    const first = addReceipt(EMPTY_RECEIPT_DATA, 'a', bread, NOW).data;
    expect(removeReceipt(first, 'a', true)).toEqual(EMPTY_RECEIPT_DATA);
    const second = addReceipt(first, 'b', receipt(CNPJ, '2026-12-02T10:00:00-03:00', [line('LEITE', 500)]), NOW).data;
    expect(Object.keys(removeReceipt(second, 'b', true).stores)).toEqual([STORE]);
    expect(removeReceipt(second, 'x', true)).toBe(second);
  });

  test('nota de farmácia não parece de mercado; resumo sem códigos fiscais, sim; o tipo escolhido vale mais', () => {
    const pharmacy = receipt(CNPJ, NOW, [line('DIPIRONA', 900, { ncm: '30049099' }), line('PARACETAMOL', 800, { ncm: '30049069' })]);
    expect(looksLikeMarket(pharmacy, undefined)).toBe(false);
    expect(looksLikeMarket(bread, undefined)).toBe(true);
    const noCodes = receipt(CNPJ, NOW, [line('DIPIRONA', 900, { ncm: null })]);
    expect(looksLikeMarket(noCodes, undefined)).toBe(true);
    const store = addReceipt(EMPTY_RECEIPT_DATA, 'p', pharmacy, NOW).data.stores[STORE];
    expect(looksLikeMarket(pharmacy, { ...store, kind: 'market', kindByPerson: true })).toBe(true);
  });

  test('coluna sugerida: a primeira sem loja e com o nome padrão', () => {
    expect(suggestedSlot({ storeNames: ['Mercado 1', 'Mercado 2', 'Mercado 3'] })).toBe(0);
    expect(suggestedSlot({ storeNames: ['Covabra', 'Boa', 'Mercado 3'] })).toBe(2);
    expect(suggestedSlot({ storeNames: ['Mercado 1', 'Boa', 'Extra'], storeIds: ['cnpj:1', null, null] })).toBeNull();
    // Coluna já com o nome da loja, sem loja ligada: é ela, mesmo com o nome da nota mais comprido.
    expect(suggestedSlot({ storeNames: ['Assaí', 'Covabra', 'Boa'] }, ['Covabra Supermercados', 'COVABRA SUPERMERCADOS LTDA'])).toBe(1);
    expect(suggestedSlot({ storeNames: ['Assaí', 'Covabra', 'Mercado 3'] }, ['Sendas Distribuidora', 'SENDAS DISTRIBUIDORA S/A'])).toBe(2);
    // Nome padrão não conta como nome de loja.
    expect(suggestedSlot({ storeNames: ['Mercado 1', 'Mercado 2', 'Mercado 3'] }, ['Mercado Exemplo'])).toBe(0);
    expect(suggestedSlot({ storeNames: ['Assaí', 'Covabra', 'Boa'] }, ['Sendas Distribuidora'])).toBeNull();
    expect(slotOfStore({ storeIds: [null, STORE, null] }, STORE)).toBe(1);
    expect(slotOfStore({}, STORE)).toBeNull();
  });

  test('conta os itens que passaram a usar o preço da nota', () => {
    const data = addReceipt(EMPTY_RECEIPT_DATA, 'a', bread, NOW).data;
    const items = [
      { name: 'Pão', barcode: '07891000000001', prices: [null, null, null] as [null, null, null], unit: 'unit' as const },
      { name: 'Pão de forma', barcode: '07891000000001', prices: [300, null, null] as [number, null, null], unit: 'unit' as const },
      { name: 'Leite', barcode: null, prices: [null, null, null] as [null, null, null], unit: 'unit' as const },
    ];
    expect(countReceiptPrices(items, { storeIds: [STORE, null, null] }, 0, buildPriceIndex(data.receipts), {})).toBe(1);
  });
});

describe('vincular produtos da nota', () => {
  const cola = line('REFRIG COCA COLA 2L', 1159, { barcode: '07894900011517', storeCode: '501' });
  const banana = line('BANANA NANICA KG', 599, { storeCode: '77', unit: 'kg', rawUnit: 'KG' });
  const guarana = line('REFRIG GUARANA ANTARCT 2L', 849, { barcode: '07891991000833', storeCode: '502' });
  const noCode = line('SACOLA', 10);
  const nov = receipt(CNPJ, '2026-11-10T10:00:00-03:00', [line('REFRIG COCA COLA 2L', 1199, { barcode: '07894900011517', storeCode: '501' }), banana]);
  const dec = receipt(CNPJ, '2026-12-01T10:00:00-03:00', [cola, guarana, noCode]);
  const data = addReceipt(addReceipt(EMPTY_RECEIPT_DATA, 'nov', nov, NOW).data, 'dec', dec, NOW).data;
  const index = buildPriceIndex(data.receipts);
  const none = [null, null, null] as [null, null, null];

  test('produtos da loja: sem repetir, o preço mais recente primeiro, e sem os que não têm código', () => {
    const products = storeProducts(data.receipts, STORE);
    expect(products.map((p) => [p.name, p.cents])).toEqual([
      ['REFRIG COCA COLA 2L', 1159],
      ['REFRIG GUARANA ANTARCT 2L', 849],
      ['BANANA NANICA KG', 599],
    ]);
    expect(storeProducts(data.receipts, storeIdFor(OTHER_CNPJ))).toEqual([]);
  });

  test('os mais parecidos primeiro; a busca filtra por todas as palavras', () => {
    const products = storeProducts(data.receipts, STORE);
    expect(rankProducts('Guaraná', products).map((p) => p.name)[0]).toBe('REFRIG GUARANA ANTARCT 2L');
    expect(rankProducts('Coca', products, 'refri').map((p) => p.name)).toEqual(['REFRIG COCA COLA 2L', 'REFRIG GUARANA ANTARCT 2L']);
    expect(rankProducts('Coca', products, 'refri gua').map((p) => p.name)).toEqual(['REFRIG GUARANA ANTARCT 2L']);
    expect(rankProducts('Coca', products, 'pepsi')).toEqual([]);
  });

  test('É o mesmo produto?: itens com a mesma medida, perguntados uma vez, inclusive os com preço digitado', () => {
    const items = [
      { name: 'Coca cola', barcode: null, prices: none, unit: 'unit' as const },
      { name: 'Guaraná', barcode: null, prices: [500, null, null] as [number, null, null], unit: 'unit' as const },
      { name: 'Banana', barcode: null, prices: none, unit: 'unit' as const },
      { name: 'Arroz', barcode: null, prices: none, unit: 'unit' as const },
      { name: 'Refrigerante', barcode: '07894900011517', prices: none, unit: 'unit' as const },
    ];
    const saved = data.receipts.dec;
    const found = matchesToConfirm(items, 0, saved, data, index);
    // Guaraná entra com o preço digitado; banana na nota é por kg; arroz não está; o último já tem o preço pelo código.
    expect(found.map((m) => [m.item.name, m.line.name, m.typed])).toEqual([
      ['Coca cola', 'REFRIG COCA COLA 2L', null],
      ['Guaraná', 'REFRIG GUARANA ANTARCT 2L', 500],
    ]);
    const asked = markAsked(markAsked(data, 'coca cola', STORE), 'guaraná', STORE);
    expect(matchesToConfirm(items, 0, saved, asked, index)).toEqual([]);
    expect(matchesToConfirm(items, 0, saved, markAsked(data, 'coca cola', 'cnpj:outra'), index)).toHaveLength(2);
  });

  test('vincular dá o preço e marca como perguntado; trocar e desfazer valem só nesta loja', () => {
    const coca = { name: 'Coca', barcode: null };
    const linked = linkProduct(data, 'Coca', STORE, guarana);
    expect(paidPrice(coca, STORE, index, linked.links)).toMatchObject({ cents: 849, name: 'REFRIG GUARANA ANTARCT 2L' });
    expect(linked.asked.coca).toEqual([STORE]);
    const swapped = linkProduct(linked, 'Coca', STORE, cola);
    expect(paidPrice(coca, STORE, index, swapped.links)?.cents).toBe(1159);
    const off = unlinkProduct(swapped, 'Coca', STORE);
    expect(paidPrice(coca, STORE, index, off.links)).toBeUndefined();
    // Mesmo com o código de barras no próprio item, a pessoa disse que não é.
    expect(paidPrice({ name: 'Coca', barcode: '07894900011517' }, STORE, index, off.links)).toBeUndefined();
    expect(paidPrice(coca, STORE, index, linkProduct(off, 'Coca', STORE, cola).links)?.cents).toBe(1159);
  });
});
