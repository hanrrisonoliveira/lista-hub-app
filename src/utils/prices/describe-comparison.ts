import type { Comparison } from './compare-stores';
import { formatMoney } from './money';

export type Verdict = { title: string; detail: string };

/** A conclusão da comparação, com os nomes de todas as colunas (as que estão fora são ignoradas). */
export function describeComparison(result: Comparison, storeNames: readonly string[]): Verdict {
  const { slots, totals, winners, savings, excludedCount } = result;
  const only = slots.length === 1 ? storeNames[slots[0]] : null;
  if (!totals) {
    return only
      ? { title: 'Informe os preços para somar', detail: `Cada item precisa do preço no ${only}.` }
      : {
          title: 'Informe os preços para comparar',
          detail: `Cada item precisa do preço nos ${slots.length} supermercados.`,
        };
  }

  const excluded =
    excludedCount === 0
      ? ''
      : excludedCount === 1
        ? ' 1 item ficou fora da soma por falta de preço.'
        : ` ${excludedCount} itens ficaram fora da soma por falta de preço.`;
  const total = (slot: number) => totals[slot] ?? 0;

  if (only) {
    return { title: `Total no ${only}`, detail: `A compra custa ${formatMoney(total(slots[0]))}.${excluded}` };
  }
  if (winners.length === slots.length) {
    return {
      title: `Dá no mesmo nos ${slots.length} supermercados`,
      detail: `A compra total custa ${formatMoney(total(winners[0]))}.${excluded}`,
    };
  }

  const highest = storeNames[slots.reduce((top, slot) => (total(slot) > total(top) ? slot : top))];
  if (winners.length === 2) {
    return {
      title: `Empate: ${winners.map((i) => storeNames[i]).join(' e ')}`,
      detail: `${formatMoney(savings)} a menos que no ${highest}.${excluded}`,
    };
  }
  return {
    title: `Compensa comprar tudo no ${storeNames[winners[0]]}`,
    detail: `Você gasta ${formatMoney(savings)} a menos que no ${highest}.${excluded}`,
  };
}
