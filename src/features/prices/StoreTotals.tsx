import { StyleSheet, View } from 'react-native';

import { colors, fonts, listColors, radius, space } from '@/ui/theme';
import { Txt } from '@/ui/Txt';

import type { Item, List } from '../lists/types';
import { compareStores } from './compareStores';
import { describeComparison } from './describeComparison';
import { formatMoney } from './money';

/** Total da lista em cada supermercado e a conclusão. */
export function StoreTotals({ list, items }: { list: List; items: Item[] }) {
  const result = compareStores(items);
  const verdict = describeComparison(result, list.storeNames);
  const { onSolid, dark } = listColors.market;

  return (
    <View style={styles.container}>
      {result.totals ? (
        <View style={styles.row}>
          {result.totals.map((total, i) => {
            const best = result.winners.length < 3 && result.winners.includes(i);
            const color = best ? colors.text : onSolid;
            return (
              <View key={i} accessible style={[styles.box, { backgroundColor: best ? colors.totalBest : dark }]}>
                <Txt variant="support" color={color} numberOfLines={1}>{list.storeNames[i]}</Txt>
                <Txt variant="strong" color={color} numberOfLines={1} adjustsFontSizeToFit style={styles.total}>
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
  box: { flex: 1, borderRadius: radius.button, paddingHorizontal: 10, paddingVertical: space.sm },
  total: { fontSize: 17 },
  verdict: { fontFamily: fonts.bold },
});
