import { act, fireEvent, renderRouter, screen, within } from 'expo-router/testing-library';

import { useAppStore } from '@/hooks/use-app-store';
import { markWelcomeSeen } from '@/hooks/welcome';
import { addReceipt, EMPTY_RECEIPT_DATA, storeIdFor } from '@/utils/receipts/receipt-data';

// Ampliação da letra escolhida no aparelho; cada teste começa com o tamanho normal.
let mockFontScale = 1;
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => {
  const actual = jest.requireActual('react-native/Libraries/Utilities/useWindowDimensions');
  return { __esModule: true, default: () => ({ ...actual.default(), fontScale: mockFontScale }) };
});

const press = (label: string | RegExp) => fireEvent.press(screen.getByRole('button', { name: label }));
const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);

/** Espera o formulário terminar de fechar. */
const formClosed = () => act(async () => jest.advanceTimersByTime(400));

async function addProduct(text: string, prices: [string, string, string]) {
  await type('Adicionar item', text);
  await press('Adicionar');
  const stores = useAppStore.getState().lists[Object.keys(useAppStore.getState().lists)[0]].storeNames;
  for (const [i, price] of prices.entries()) await type(`Preço no ${stores[i]}`, price);
  await press('Adicionar à lista');
  await formClosed();
}

beforeEach(async () => {
  jest.useFakeTimers();
  useAppStore.setState({ lists: {}, items: {} });
  markWelcomeSeen();
  await renderRouter('./src/app', { initialUrl: '/' });
});

afterEach(async () => {
  await act(async () => jest.runOnlyPendingTimers());
  jest.useRealTimers();
  mockFontScale = 1;
});

test('compra completa: cria a lista, informa preços, vê onde compensa e marca', async () => {
  expect(screen.getByText('Boas-vindas ao ListaHub')).toBeTruthy();
  await press('Mercado. Compara 3 mercados');
  expect(screen.getByText('A lista está vazia')).toBeTruthy();

  await addProduct('2 leite', ['5,00', '4,50', '6,00']);
  await addProduct('arroz', ['20,00', '25,00', '22,00']);

  // 2 x 5,00 + 20,00 = 30,00 no primeiro; 34,00 nos outros dois.
  expect(screen.getByText(/R\$\s30,00/)).toBeTruthy();
  expect(screen.getAllByText(/R\$\s34,00/)).toHaveLength(2);
  expect(screen.getByText(/compensa/i)).toBeTruthy();

  await fireEvent.press(screen.getByRole('checkbox', { name: /^Leite/ }));
  expect(screen.getByText(/R\$\s30,00/)).toBeTruthy();
  expect(screen.queryByRole('checkbox', { name: /^Leite/ })).toBeNull();
  expect(screen.getByRole('tab', { name: 'Faltam (1)', selected: true })).toBeTruthy();

  await fireEvent.press(screen.getByRole('tab', { name: 'No carrinho (1)' }));
  expect(screen.getByRole('checkbox', { name: /^Leite/ })).toBeTruthy();
  expect(screen.queryByRole('checkbox', { name: /^Arroz/ })).toBeNull();

  // Item novo volta para "Faltam".
  await addProduct('café', ['1,00', '1,00', '1,00']);
  expect(screen.getByRole('tab', { name: 'Faltam (2)', selected: true })).toBeTruthy();

  // Sem nada marcado, os botões somem.
  await fireEvent.press(screen.getByRole('tab', { name: 'No carrinho (1)' }));
  await fireEvent.press(screen.getByRole('checkbox', { name: /^Leite/ }));
  expect(screen.queryByRole('tab', { name: /^Faltam/ })).toBeNull();
  expect(screen.getAllByRole('checkbox')).toHaveLength(3);
});

test('os marcados aparecem do mais recente para o mais antigo', async () => {
  await press('Tarefas. Organiza por data');
  for (const name of ['Um', 'Dois', 'Três']) {
    await type('Adicionar tarefa', name);
    await press('Adicionar');
  }
  for (const name of ['Dois', 'Três', 'Um']) {
    await act(async () => jest.advanceTimersByTime(1000));
    await fireEvent.press(screen.getByRole('checkbox', { name }));
  }
  expect(screen.getByText('Tudo pronto!')).toBeTruthy();
  await fireEvent.press(screen.getByRole('tab', { name: 'Concluídos (3)' }));
  expect(screen.getAllByRole('checkbox').map((c) => c.props.accessibilityLabel)).toEqual(['Um', 'Três', 'Dois']);
});

test('troca o nome do supermercado e recusa preço inválido', async () => {
  await press('Mercado. Compara 3 mercados');
  await type('Adicionar item', 'café');
  await press('Adicionar');
  await type('Nome do supermercado 1', 'Mercado da Praça');
  await type('Preço no Mercado da Praça', 'abc');
  await press('Adicionar à lista');
  expect(screen.getByText('Ex.: 7,90')).toBeTruthy();

  await type('Preço no Mercado da Praça', '18,90');
  await press('Adicionar à lista');
  expect(screen.getByRole('button', { name: /^Alterar preços de Café\. Mercado da Praça, / })).toBeTruthy();
});

test('com letra grande, os preços do item mostram o nome inteiro de cada mercado', async () => {
  mockFontScale = 2;
  await press('Mercado. Compara 3 mercados');
  await type('Adicionar item', 'café');
  await press('Adicionar');
  await type('Nome do supermercado 1', 'Supermercado Bom Preço da Praça');
  await type('Preço no Supermercado Bom Preço da Praça', '18,90');
  await press('Adicionar à lista');
  await formClosed();

  // Um mercado por linha, com espaço para o nome ocupar duas linhas.
  const row = screen.getByRole('button', { name: /^Alterar preços de Café/ });
  expect(within(row).getByText('Supermercado Bom Preço da Praça').props.numberOfLines).toBe(2);
});

test('tarefas: adiciona direto, remove e desfaz', async () => {
  await press('Tarefas. Organiza por data');
  await type('Adicionar tarefa', 'pagar a conta de luz');
  await press('Adicionar');
  await press('Editar Pagar a conta de luz');
  await press('Remover da lista');
  expect(screen.queryByRole('checkbox')).toBeNull();
  await press('Desfazer');
  expect(screen.getByRole('checkbox', { name: 'Pagar a conta de luz' })).toBeTruthy();
});

test.each(['Farmácia. Dose e observação', 'Casa. Reparos e utensílios', 'Viagem. O que levar na mala', 'Outra. Do seu jeito'])(
  '%s: pede a quantidade ao adicionar, sem medida',
  async (card) => {
    await press(card);
    if (card.startsWith('Outra')) await press('Fechar');
    await type('Adicionar item', 'pilha');
    await press('Adicionar');
    expect(screen.getByLabelText('Quantidade')).toHaveDisplayValue('1');
    expect(screen.queryByRole('radio', { name: 'kg' })).toBeNull();
    await type('Quantidade', '3');
    await press('Adicionar à lista');
    expect(screen.getByRole('checkbox', { name: 'Pilha, 3' })).toBeTruthy();
    expect(screen.getByLabelText('Adicionar item')).toHaveDisplayValue('');
  },
);

test('Mercado continua com a medida', async () => {
  await press('Mercado. Compara 3 mercados');
  await type('Adicionar item', '2 kg de batata');
  await press('Adicionar');
  expect(screen.getByRole('radio', { name: 'kg' })).toBeTruthy();
});

test('"Outra" pede o nome da lista; arquivar leva ao Perfil e permite restaurar', async () => {
  await press('Outra. Do seu jeito');
  await type('Nome', 'Festa da Ana');
  await press('Salvar');
  await press('Opções da lista');
  await press('Arquivar');
  expect(screen.getByText('Boas-vindas ao ListaHub')).toBeTruthy();

  await fireEvent.press(screen.getByRole('button', { name: /Perfil/ }));
  await press('Restaurar Festa da Ana');
  expect(Object.values(useAppStore.getState().lists)[0].archivedAt).toBeNull();
});

test('busca encontra o item e abre a lista; Voltar leva ao Início', async () => {
  let id = '';
  await act(async () => {
    id = useAppStore.getState().createList('market');
    useAppStore.getState().addItem(id, { name: 'Maçã', prices: [100, 200, 300] });
  });

  await fireEvent.press(screen.getByRole('button', { name: /Buscar/ }));
  await type('Buscar item nas suas listas', 'maca');
  await fireEvent.press(screen.getByText('Em Mercado'));
  expect(screen).toHavePathname(`/list/${id}`);
  await press('Voltar');
  expect(screen).toHavePathname('/');
  expect(within(screen.root!).getByText('Suas listas')).toBeTruthy();
});

test('lista com tudo marcado vai para as finalizadas e volta ao ser reaberta', async () => {
  let item = '';
  await act(async () => {
    const store = useAppStore.getState();
    store.createList('travel');
    item = store.addItem(store.createList('home'), { name: 'Lâmpada' });
  });
  expect(screen.getByText('Casa')).toBeTruthy();
  expect(screen.queryByText(/finalizadas/)).toBeNull();

  await act(async () => useAppStore.getState().toggleItem(item));
  expect(screen.queryByText('Casa')).toBeNull();
  // Lista vazia ainda não foi finalizada.
  expect(screen.getByText('Viagem')).toBeTruthy();
  await press('Mostrar finalizadas (1)');
  expect(screen.getByText('Casa')).toBeTruthy();
  await press('Ocultar finalizadas (1)');

  await act(async () => useAppStore.getState().toggleItem(item));
  expect(screen.getByText('Casa')).toBeTruthy();
  expect(screen.queryByText(/finalizadas/)).toBeNull();
});

test('com todas finalizadas, o Início avisa que não há lista em aberto', async () => {
  await act(async () => {
    const store = useAppStore.getState();
    store.toggleItem(store.addItem(store.createList('market'), { name: 'Leite' }));
  });
  expect(screen.getByText(/Nenhuma lista em aberto/)).toBeTruthy();
  expect(screen.getByText('Mostrar finalizadas (1)')).toBeTruthy();
});

test('segurar a lista no Início abre as opções, sem entrar nela', async () => {
  await act(async () => {
    const store = useAppStore.getState();
    store.createList('market');
    store.createList('home');
  });
  const hold = (name: RegExp) => fireEvent(screen.getByRole('button', { name }), 'longPress');

  await hold(/^Mercado\. /);
  await press('Mudar o nome');
  await type('Nome', 'Feira');
  await press('Salvar');
  expect(screen).toHavePathname('/');
  expect(screen.getByText('Feira')).toBeTruthy();

  await hold(/^Casa\. /);
  await press('Excluir lista');
  expect(screen).toHavePathname('/');
  expect(screen.queryByText('Casa')).toBeNull();
  await press('Desfazer');
  expect(screen.getByText('Casa')).toBeTruthy();
  expect(screen.queryByText('Excluir lista')).toBeNull();
});

test('o aviso Desfazer fica junto do menu no Início e acima do campo de adicionar na lista', async () => {
  await act(async () => {
    const store = useAppStore.getState();
    store.createList('market');
    store.addItem(store.createList('home'), { name: 'Lâmpada' });
  });
  await fireEvent(screen.getByRole('button', { name: /^Mercado\. / }), 'longPress');
  await press('Excluir lista');
  expect(screen.getByTestId('toast')).toHaveStyle({ bottom: 72 });

  await fireEvent.press(screen.getByRole('button', { name: /^Casa\. / }));
  await press('Editar Lâmpada');
  await press('Remover da lista');
  expect(screen.getByTestId('toast')).toHaveStyle({ bottom: 144 });
});

test('lista excluída aparece no Perfil e pode ser restaurada', async () => {
  await act(async () => {
    const store = useAppStore.getState();
    store.setListDeleted(store.createList('home'), true);
  });
  await fireEvent.press(screen.getByRole('button', { name: /Perfil/ }));
  expect(screen.getByText('Faltam 30 dias')).toBeTruthy();
  await press('Restaurar Casa');
  expect(screen.queryByText('Faltam 30 dias')).toBeNull();
  expect(Object.values(useAppStore.getState().lists)[0].deletedAt).toBeNull();
});

test('aba Preços mostra o total e a tabela', async () => {
  await act(async () => {
    const id = useAppStore.getState().createList('market');
    useAppStore.getState().addItem(id, { name: 'Pão', prices: [1000, 900, 1100] });
    useAppStore.getState().addItem(id, { name: 'Queijo', prices: [2000, 2500, 2400] });
  });
  await fireEvent.press(screen.getByRole('button', { name: /Preços/ }));
  expect(screen.getByText('30,00')).toBeTruthy();
  expect(screen.getByText(/comprando cada item onde é mais barato, o total seria R\$\s29,00/i)).toBeTruthy();
});

test('coluna fora da comparação some das telas e não tira o item da soma', async () => {
  let id = '';
  await act(async () => {
    id = useAppStore.getState().createList('market');
    useAppStore.getState().setStoreNames(id, ['Assaí', 'Covabra', 'Boa']);
    useAppStore.getState().setStoreInUse(id, 1, false);
    useAppStore.getState().addItem(id, { name: 'Pão', prices: [1000, null, 800] });
  });
  // Início: o Pão entra na soma, mesmo sem preço no Covabra.
  expect(screen.getByText('Compensa no Boa')).toBeTruthy();

  await press(/^Mercado/);
  expect(screen.getByText('Compensa comprar tudo no Boa')).toBeTruthy();
  expect(screen.queryByText('Covabra')).toBeNull();
  await press('Editar Pão');
  expect(screen.getByLabelText('Preço no Assaí')).toBeTruthy();
  expect(screen.queryByLabelText('Preço no Covabra')).toBeNull();
});

test('preço da nota entra na soma e aparece com a data da compra', async () => {
  const cnpj = '12345678000195';
  const paidCents = 1159;
  const { data } = addReceipt(EMPTY_RECEIPT_DATA, '3526'.padEnd(44, '0'), {
    detail: 'tabs',
    store: { name: 'SENDAS DISTRIBUIDORA S/A', cnpj, address: 'AV EXEMPLO, 1', district: 'CENTRO', city: 'JUNDIAI', state: 'SP', zip: null },
    issuedAt: '2026-11-25T10:00:00-03:00',
    items: [
      {
        name: 'REFRIG COCA COLA 2L',
        storeCode: '501',
        barcode: '07894900011517',
        ncm: '22021000',
        quantity: 1,
        unit: 'unit',
        rawUnit: 'UN',
        totalCents: paidCents,
        discountCents: 0,
        paidCents,
        unitPriceCents: paidCents,
        unitPaidCents: paidCents,
      },
    ],
    totalCents: paidCents,
    discountCents: 0,
    paidCents,
  });
  await act(async () => {
    useAppStore.receipts.setState(data);
    const id = useAppStore.getState().createList('market');
    useAppStore.getState().setStoreNames(id, ['Assaí', 'Covabra', 'Boa']);
    useAppStore.getState().setStoreIds(id, [storeIdFor(cnpj), null, null]);
    useAppStore.getState().addItem(id, { name: 'Coca-Cola', barcode: '07894900011517', prices: [null, 1200, 1300] });
  });
  try {
    // Sem digitar o preço do Assaí, o da nota completa os 3 e decide.
    expect(screen.getByText('Compensa no Assaí')).toBeTruthy();
    await press(/^Mercado/);
    expect(screen.getByText('Compensa comprar tudo no Assaí')).toBeTruthy();
    expect(screen.getByText('pago em 25/11')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Assaí, [^.]*, pago em 25\/11, menor preço/ })).toBeTruthy();
  } finally {
    useAppStore.receipts.setState(EMPTY_RECEIPT_DATA);
  }
});

test('no item, o preço da nota aparece como sugestão, e dá para trocar ou vincular o produto', async () => {
  const cnpj = '12345678000195';
  const storeId = storeIdFor(cnpj);
  const line = (name: string, storeCode: string, barcode: string | null, cents: number) => ({
    name,
    storeCode,
    barcode,
    ncm: '22021000',
    quantity: 1,
    unit: 'unit' as const,
    rawUnit: 'UN',
    totalCents: cents,
    discountCents: 0,
    paidCents: cents,
    unitPriceCents: cents,
    unitPaidCents: cents,
  });
  const { data } = addReceipt(EMPTY_RECEIPT_DATA, '3526'.padEnd(44, '0'), {
    detail: 'tabs',
    store: { name: 'SENDAS DISTRIBUIDORA S/A', cnpj, address: 'AV EXEMPLO, 1', district: 'CENTRO', city: 'JUNDIAI', state: 'SP', zip: null },
    issuedAt: '2026-11-25T10:00:00-03:00',
    items: [
      line('REFRIG COCA COLA 2L', '501', '07894900011517', 1159),
      line('REFRIG GUARANA ANTARCT 2L', '502', '07891991000833', 849),
      // Por kg: não aparece para um item por unidade.
      { ...line('REFRIGERANTE A GRANEL KG', '503', null, 500), unit: 'kg' as const, rawUnit: 'KG' },
    ],
    totalCents: 2508,
    discountCents: 0,
    paidCents: 2508,
  });
  await act(async () => {
    useAppStore.setState({ account: 'bia' });
    useAppStore.receipts.setState(data);
    const id = useAppStore.getState().createList('market');
    useAppStore.getState().setStoreNames(id, ['Assaí', 'Covabra', 'Boa']);
    useAppStore.getState().setStoreIds(id, [storeId, null, null]);
    useAppStore.getState().addItem(id, { name: 'Coca-Cola', barcode: '07894900011517' });
    useAppStore.getState().addItem(id, { name: 'Refri de laranja' });
  });
  try {
    await press(/^Mercado/);

    // Com o preço da nota: sugestão no campo, a data, o nome na nota e "Trocar".
    await press('Editar Coca-Cola');
    expect(screen.getByLabelText('Preço no Assaí').props.placeholder).toBe('11,59, da nota');
    expect(screen.getByText('pago em 25/11 · REFRIG COCA COLA 2L')).toBeTruthy();
    expect(screen.getByText('O preço que você digitar sempre vale mais que o da nota.')).toBeTruthy();
    await press('Trocar o produto da nota do Assaí');
    expect(screen.getByText('Qual produto da nota é Coca-Cola?')).toBeTruthy();
    // O mais parecido primeiro; a busca filtra.
    expect(screen.getAllByRole('radio').map((node) => node.props.accessibilityLabel)).toEqual([
      'REFRIG COCA COLA 2L. R$ 11,59 · pago em 25/11',
      'REFRIG GUARANA ANTARCT 2L. R$ 8,49 · pago em 25/11',
    ]);
    await type('Buscar produto da nota', 'pepsi');
    expect(screen.getByText('Nenhum produto com esse nome nas notas do Assaí.')).toBeTruthy();
    await press('Não é nenhum destes: tirar o vínculo');
    expect(screen.queryByText('pago em 25/11 · REFRIG COCA COLA 2L')).toBeNull();
    expect(screen.getByLabelText('Preço no Assaí').props.placeholder).toBe('0,00');
    await press('Salvar');
    expect(useAppStore.receipts.getState().links['coca-cola'].off).toEqual([storeId]);
    await act(async () => jest.runOnlyPendingTimers());

    // Sem preço da nota: "Vincular a um produto da nota".
    await press('Editar Refri de laranja');
    await press('Vincular a um produto da nota do Assaí');
    expect(screen.getByRole('button', { name: 'Vincular ao produto escolhido' }).props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(screen.getByRole('radio', { name: /^REFRIG GUARANA/ }));
    await press('Vincular ao produto escolhido');
    expect(screen.getByText('pago em 25/11 · REFRIG GUARANA ANTARCT 2L')).toBeTruthy();
    await press('Salvar');
    expect(useAppStore.receipts.getState().links['refri de laranja'].codes[storeId]).toBe('502');
    expect(screen.getAllByText('pago em 25/11')).toHaveLength(1);
  } finally {
    await act(async () => {
      useAppStore.receipts.setState(EMPTY_RECEIPT_DATA);
      useAppStore.setState({ account: null });
    });
  }
});

test('com letra grande, o destaque do Início põe o valor abaixo do mercado que compensa', async () => {
  mockFontScale = 2;
  await act(async () => {
    const id = useAppStore.getState().createList('market');
    useAppStore.getState().addItem(id, { name: 'Pão', prices: [1000, 900, 1100] });
  });
  expect(screen.getByText('Compensa no Mercado 2')).toBeTruthy();
  // Recuo do ícone: o valor fica na linha de baixo, alinhado à frase.
  expect(screen.getByText(/^R\$\s9,00$/)).toHaveStyle({ paddingLeft: 28 });
});

test('com letra grande, a aba Preços mostra um mercado por linha em cada item', async () => {
  mockFontScale = 2;
  await act(async () => {
    const id = useAppStore.getState().createList('market');
    useAppStore.getState().setStoreNames(id, ['Supermercado Bom Preço da Praça', 'Mercado 2', 'Mercado 3']);
    useAppStore.getState().addItem(id, { name: 'Pão', prices: [1000, 900, 1100] });
  });
  await fireEvent.press(screen.getByRole('button', { name: /Preços/ }));

  // Sem o cabeçalho de colunas; o nome aparece no item e no total, com espaço para duas linhas.
  expect(screen.queryByText('Item')).toBeNull();
  const names = screen.getAllByText('Supermercado Bom Preço da Praça');
  expect(names).toHaveLength(2);
  for (const name of names) expect(name.props.numberOfLines).toBe(2);
  expect(screen.getByRole('button', { name: /^Alterar preços de Pão\. Supermercado Bom Preço da Praça, / })).toBeTruthy();
});

test('cancelar o formulário mantém o texto digitado; salvar limpa', async () => {
  await press('Mercado. Compara 3 mercados');
  await type('Adicionar item', '3 detergente');
  await press('Adicionar');
  expect(screen.getByText('Corredor: Limpeza')).toBeTruthy();
  await press('Fechar');
  expect(screen.getByLabelText('Adicionar item')).toHaveDisplayValue('3 detergente');
  await formClosed();

  await press('Adicionar');
  await press('Adicionar à lista');
  expect(screen.getByLabelText('Adicionar item')).toHaveDisplayValue('');
});

test('toque repetido enquanto o formulário fecha não abre outro por cima', async () => {
  await press('Mercado. Compara 3 mercados');
  for (const name of ['leite', 'café', 'arroz']) {
    await type('Adicionar item', name);
    await press('Adicionar');
    await press('Adicionar à lista');
    await press('Adicionar');
    expect(screen.queryByTestId('sheet')).toBeNull();
    await formClosed();
  }
  expect(Object.values(useAppStore.getState().items).map((i) => i.name)).toEqual(['Leite', 'Café', 'Arroz']);
  await press('Adicionar');
  expect(screen.getByTestId('sheet')).toBeTruthy();
});

test('sugestão abre o formulário preenchido; em Tarefas entra direto', async () => {
  let market = '';
  let tasks = '';
  await act(async () => {
    const store = useAppStore.getState();
    store.addItem(store.createList('market'), { name: 'Leite' });
    store.addItem(store.createList('tasks'), { name: 'Pagar a luz' });
    market = store.createList('market');
    tasks = store.createList('tasks');
  });

  await fireEvent.press(screen.getByRole('button', { name: /^Mercado 2\. / }));
  await type('Adicionar item', '2 lei');
  await press('Adicionar Leite');
  expect(screen.getByLabelText('Produto')).toHaveDisplayValue('Leite');
  expect(screen.getByLabelText('Quantidade')).toHaveDisplayValue('2');
  await press('Adicionar à lista');
  await formClosed();
  expect(screen.getByLabelText('Adicionar item')).toHaveDisplayValue('');
  await press('Voltar');

  await fireEvent.press(screen.getByRole('button', { name: /^Tarefas 2\. / }));
  await type('Adicionar tarefa', 'pag');
  await press('Adicionar Pagar a luz');
  expect(screen.getByRole('checkbox', { name: 'Pagar a luz' })).toBeTruthy();
  expect(screen.queryByTestId('sheet')).toBeNull();

  const added = Object.values(useAppStore.getState().items);
  expect(added.filter((i) => i.listId === market)).toMatchObject([{ name: 'Leite', quantity: 2 }]);
  expect(added.filter((i) => i.listId === tasks)).toHaveLength(1);
});

test('cola vários itens, confere, adiciona e desfaz', async () => {
  await press('Mercado. Compara 3 mercados');
  await press('Colar vários itens');
  expect(screen.getByRole('button', { name: 'Adicionar', disabled: true })).toBeTruthy();
  await type('Um item por linha', '2 leite\npão\nPão');
  expect(screen.getByText('1 repetido ficou de fora.')).toBeTruthy();
  await press('Adicionar 2 itens');
  expect(screen.getByRole('checkbox', { name: 'Leite, 2 un' })).toBeTruthy();
  expect(screen.getByRole('checkbox', { name: 'Pão, 1 un' })).toBeTruthy();
  await press('Desfazer');
  expect(screen.queryByRole('checkbox')).toBeNull();

  // O texto volta para corrigir e adicionar de novo.
  expect(screen.getByLabelText('Um item por linha')).toHaveDisplayValue('2 leite\npão\nPão');
  await type('Um item por linha', '2 leite');
  await press('Adicionar 1 item');
  expect(screen.getAllByRole('checkbox')).toHaveLength(1);
});

test('cola vários itens pelo Início, sem entrar na lista', async () => {
  await act(async () => void useAppStore.getState().createList('tasks'));
  await fireEvent(screen.getByRole('button', { name: /^Tarefas\. / }), 'longPress');
  await press('Colar vários itens');
  await type('Um item por linha', '- pagar a luz\n- varrer');
  await press('Adicionar 2 itens');
  expect(screen).toHavePathname('/');
  expect(screen.getByText('2 itens adicionados')).toBeTruthy();
  expect(Object.values(useAppStore.getState().items).map((i) => i.name)).toEqual(['Pagar a luz', 'Varrer']);

  await press('Desfazer');
  expect(screen.getByLabelText('Um item por linha')).toHaveDisplayValue('- pagar a luz\n- varrer');
  await press('Adicionar 2 itens');

  // Em outra aba, só retira os itens.
  await fireEvent.press(screen.getByRole('button', { name: /Perfil/ }));
  await press('Desfazer');
  expect(screen.queryByTestId('sheet')).toBeNull();
  expect(Object.values(useAppStore.getState().items).every((i) => i.deletedAt)).toBe(true);
});

test('Concluído com o campo vazio não abre o formulário', async () => {
  await press('Mercado. Compara 3 mercados');
  await fireEvent(screen.getByLabelText('Adicionar item'), 'submitEditing');
  expect(screen.queryByText('Adicionar à lista')).toBeNull();
});

test('desmarcar tudo pode ser desfeito', async () => {
  await press('Tarefas. Organiza por data');
  await type('Adicionar tarefa', 'varrer');
  await press('Adicionar');
  await press('Opções da lista');
  expect(screen.queryByRole('button', { name: 'Desmarcar tudo' })).toBeNull();
  await press('Fechar');

  await fireEvent.press(screen.getByRole('checkbox', { name: 'Varrer' }));
  await press('Opções da lista');
  await press('Desmarcar tudo');
  expect(screen.getByText('0 de 1')).toBeTruthy();
  await press('Desfazer');
  expect(screen.getByRole('tab', { name: 'Concluídos (1)' })).toBeTruthy();
});

test('muda a ordem das tarefas pelo menu', async () => {
  await press('Tarefas. Organiza por data');
  const names = () => screen.getAllByRole('checkbox').map((c) => c.props.accessibilityLabel);
  await type('Adicionar tarefa', 'varrer');
  await press('Adicionar');
  // Com uma tarefa só, não há o que reordenar.
  await press('Opções da lista');
  expect(screen.queryByRole('button', { name: 'Mudar a ordem' })).toBeNull();
  await press('Fechar');

  for (const name of ['lavar', 'passar']) {
    await type('Adicionar tarefa', name);
    await press('Adicionar');
  }
  await press('Opções da lista');
  await press('Mudar a ordem');
  const move = (label: string, actionName: string) =>
    fireEvent(screen.getByLabelText(label), 'accessibilityAction', { nativeEvent: { actionName } });
  await move('Mover Passar', 'increment');
  await move('Mover Passar', 'increment');
  await move('Mover Passar', 'increment');
  await press('Pronto');
  expect(names()).toEqual(['Passar', 'Varrer', 'Lavar']);
});
