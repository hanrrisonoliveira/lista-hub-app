import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { Txt } from '@/components/txt';
import { compareStores, type PricedItem } from '@/utils/prices/compare-stores';
import { describeComparison } from '@/utils/prices/describe-comparison';
import type { StoreNames } from '@/utils/lists/list-types';
import { formatMoney } from '@/utils/prices/money';
import { colors, fonts, LARGE_TEXT, listColors, radius, space } from '@/utils/ui/theme';

/** Total da lista em cada supermercado e a conclusão. */
type Props = {
  storeNames: StoreNames;
  items: PricedItem[];
  /** Colunas na comparação (`slotsInUse`); sem ela, as 3. */
  slots?: readonly number[];
};

export function StoreTotals({ storeNames, items, slots }: Props) {
  const result = compareStores(items, slots);
  const { totals } = result;
  const verdict = describeComparison(result, storeNames);
  const { onSolid, dark } = listColors.market;
  // Com letra grande, um mercado por linha: lado a lado, os nomes seriam cortados e ficariam iguais.
  const stacked = useWindowDimensions().fontScale > LARGE_TEXT;

  return (
    <View style={styles.container}>
      {totals ? (
        <View style={stacked ? styles.stack : styles.row}>
          {result.slots.map((i) => {
            const total = totals[i] ?? 0;
            const best = result.winners.length < result.slots.length && result.winners.includes(i);
            const color = best ? colors.text : onSolid;
            return (
              <View
                key={i}
                accessible
                style={[styles.box, stacked ? styles.line : styles.column, { backgroundColor: best ? colors.totalBest : dark }]}>
                <Txt variant="support" color={color} numberOfLines={stacked ? 2 : 1} style={styles.name}>{storeNames[i]}</Txt>
                <Txt variant="strong" color={color} numberOfLines={1} adjustsFontSizeToFit style={[styles.total, stacked && styles.right]}>
                  {formatMoney(total)}
                </Txt>
              </View>
            );
          })}
        </View>
      ) : null}
      <View accessible accessibilityLiveRegion="polite">
        <Txt variant="item" color={onSolid} style={styles.verdict}>{verdict.title}</Txt>
        <Txt variant="support" color={onSolid}>{verdict.detail}</Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: space.sm },
  row: { flexDirection: 'row', gap: space.sm },
  stack: { gap: space.sm },
  column: { flex: 1 },
  // O total desce para a linha de baixo quando não cabe ao lado do nome.
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: space.md },
  name: { flexShrink: 1 },
  box: { borderRadius: radius.button, paddingHorizontal: 10, paddingVertical: space.sm },
  total: { fontSize: 17 },
  right: { marginLeft: 'auto' },
  verdict: { fontFamily: fonts.bold },
});
