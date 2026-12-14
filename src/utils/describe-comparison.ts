import type { Comparison } from './compare-stores';
import { formatMoney } from './money';

export type Verdict = { title: string; detail: string };

export function describeComparison(result: Comparison, storeNames: readonly string[]): Verdict {
  const { totals, winners, savings, excludedCount } = result;
  if (!totals) {
    return {
      title: 'Informe os preços para comparar',
      detail: 'Cada item precisa do preço nos 3 supermercados.',
    };
  }

  const excluded =
    excludedCount === 0
      ? ''
      : excludedCount === 1
        ? ' 1 item ficou fora da soma por falta de preço.'
        : ` ${excludedCount} itens ficaram fora da soma por falta de preço.`;

  if (winners.length === 3) {
    return {
      title: 'Dá no mesmo nos 3 supermercados',
      detail: `A compra total custa ${formatMoney(totals[0])}.${excluded}`,
    };
  }

  const highest = storeNames[totals.indexOf(Math.max(...totals))];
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
