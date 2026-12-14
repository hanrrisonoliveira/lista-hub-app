// Soma a lista em 3 supermercados e indica onde compensa comprar tudo.
// Dinheiro em centavos inteiros; quantidade com até 3 casas decimais.

export type PriceTriple = readonly [number | null, number | null, number | null];

export type PricedItem = {
  quantity: number;
  /** Preço por medida, em centavos. null = não informado. */
  prices: PriceTriple;
};

export type Comparison = {
  /** Totais em centavos; null quando nenhum item tem os 3 preços. */
  totals: [number, number, number] | null;
  /** Índices dos supermercados com o menor total. Três índices = empate geral. */
  winners: number[];
  /** Diferença entre o maior e o menor total, em centavos. */
  savings: number;
  /** Itens fora da soma por falta de algum preço. */
  excludedCount: number;
};

/** Multiplica em milésimos inteiros para evitar erro de ponto flutuante. */
export function lineTotal(quantity: number, unitCents: number): number {
  return Math.round((Math.round(quantity * 1000) * unitCents) / 1000);
}

/** Passe todos os itens não excluídos, inclusive os já marcados. */
export function compareStores(items: readonly PricedItem[]): Comparison {
  const totals: [number, number, number] = [0, 0, 0];
  let included = 0;

  for (const { quantity, prices } of items) {
    const [a, b, c] = prices;
    if (a === null || b === null || c === null) continue;
    included += 1;
    totals[0] += lineTotal(quantity, a);
    totals[1] += lineTotal(quantity, b);
    totals[2] += lineTotal(quantity, c);
  }

  const excludedCount = items.length - included;
  if (included === 0) return { totals: null, winners: [], savings: 0, excludedCount };

  const lowest = Math.min(...totals);
  return {
    totals,
    winners: [0, 1, 2].filter((i) => totals[i] === lowest),
    savings: Math.max(...totals) - lowest,
    excludedCount,
  };
}
