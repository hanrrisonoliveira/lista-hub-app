// Soma a lista nos supermercados em uso (1, 2 ou 3) e indica onde compensa comprar tudo.
// Dinheiro em centavos inteiros; quantidade com até 3 casas decimais.

export type PriceTriple = readonly [number | null, number | null, number | null];

export type PricedItem = {
  quantity: number;
  /** Preço por medida, em centavos. null = não informado. */
  prices: PriceTriple;
};

/** As 3 colunas, quando todas estão na comparação. */
export const ALL_SLOTS: readonly number[] = [0, 1, 2];

export type Comparison = {
  /** Colunas na comparação, em ordem. */
  slots: readonly number[];
  /** Total de cada coluna, em centavos; `null` nas que estão fora. O todo é `null` quando nenhum item entra. */
  totals: [number | null, number | null, number | null] | null;
  /** Colunas com o menor total. Todas as em uso = empate geral. */
  winners: number[];
  /** Diferença entre o maior e o menor total, em centavos. */
  savings: number;
  /** Itens fora da soma por falta de preço em alguma coluna em uso. */
  excludedCount: number;
};

/** Multiplica em milésimos inteiros para evitar erro de ponto flutuante. */
export function lineTotal(quantity: number, unitCents: number): number {
  return Math.round((Math.round(quantity * 1000) * unitCents) / 1000);
}

/**
 * Passe todos os itens não excluídos, inclusive os já marcados.
 * Só entra na soma o item com preço em todas as colunas em uso: um mercado com preço faltando pareceria mais barato.
 */
export function compareStores(items: readonly PricedItem[], slots: readonly number[] = ALL_SLOTS): Comparison {
  const sums = [0, 0, 0];
  let included = 0;

  for (const { quantity, prices } of items) {
    if (slots.some((slot) => prices[slot] === null)) continue;
    included += 1;
    for (const slot of slots) sums[slot] += lineTotal(quantity, prices[slot] as number);
  }

  const excludedCount = items.length - included;
  if (included === 0 || slots.length === 0) return { slots, totals: null, winners: [], savings: 0, excludedCount };

  const totals = [0, 1, 2].map((slot) => (slots.includes(slot) ? sums[slot] : null)) as Comparison['totals'] & {};
  const inUse = slots.map((slot) => sums[slot]);
  const lowest = Math.min(...inUse);
  return {
    slots,
    totals,
    winners: slots.filter((slot) => sums[slot] === lowest),
    savings: Math.max(...inUse) - lowest,
    excludedCount,
  };
}
