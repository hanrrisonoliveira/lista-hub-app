import { Pressable, StyleSheet, View } from 'react-native';

import { Txt } from '@/components/txt';
import { compareStores, lineTotal } from '@/utils/compare-stores';
import type { Item, List } from '@/utils/list-types';
import { formatAmount, speakMoney } from '@/utils/money';
import { colors, fonts, radius, space } from '@/utils/theme';
import { formatAmountWithUnit } from '@/utils/units';

type Props = { list: List; items: Item[]; onSelect: (item: Item) => void };

export function PriceTable({ list, items, onSelect }: Props) {
  const { totals, winners } = compareStores(items);

  return (
    <View style={styles.table}>
      <View style={styles.row}>
        <Txt variant="support" color={colors.textMuted} style={[styles.name, styles.bold]}>Item</Txt>
        {list.storeNames.map((name, i) => (
          <Txt key={i} variant="small" color={colors.textMuted} numberOfLines={2} style={[styles.cell, styles.bold]}>
            {name}
          </Txt>
        ))}
      </View>

      {items.map((item) => {
        const values = item.prices.map((p) => (p === null ? null : lineTotal(item.quantity, p)));
        const known = values.filter((v) => v !== null);
        const lowest = known.length > 1 ? Math.min(...known) : null;
        const spoken = values.map((v, i) => `${list.storeNames[i]}, ${v === null ? 'sem preço' : speakMoney(v)}`);
        return (
          <Pressable
            key={item.id}
            onPress={() => onSelect(item)}
            accessibilityRole="button"
            accessibilityLabel={`Alterar preços de ${item.name}. ${spoken.join('. ')}`}
            style={[styles.row, styles.line]}>
            <View style={styles.name}>
              <Txt variant="support" style={styles.semibold}>{item.name}</Txt>
              <Txt variant="small" color={colors.textMuted}>{formatAmountWithUnit(item.quantity, item.unit)}</Txt>
            </View>
            {values.map((value, i) => {
              const best = value !== null && value === lowest;
              return (
                <View key={i} style={[styles.cellBox, best && { backgroundColor: colors.priceBest }]}>
                  <Txt
                    variant="support"
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    style={[styles.center, best && styles.bold]}>
                    {value === null ? '–' : formatAmount(value)}
                  </Txt>
                </View>
              );
            })}
          </Pressable>
        );
      })}

      {totals ? (
        <View style={[styles.row, styles.total]}>
          <Txt variant="strong" style={styles.name}>Total</Txt>
          {totals.map((total, i) => {
            const best = winners.length < 3 && winners.includes(i);
            return (
              <View key={i} style={[styles.cellBox, best && { backgroundColor: colors.totalBest }]}>
                <Txt variant="support" numberOfLines={1} adjustsFontSizeToFit style={[styles.center, styles.bold]}>
                  {formatAmount(total)}
                </Txt>
              </View>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  table: { backgroundColor: colors.surface, borderRadius: radius.card, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'stretch', minHeight: 44 },
  line: { borderTopWidth: 1, borderTopColor: colors.border, minHeight: 54 },
  total: { borderTopWidth: 2, borderTopColor: colors.text },
  name: { flex: 1.8, alignSelf: 'center', paddingLeft: 14, paddingRight: space.xs, paddingVertical: space.sm },
  cell: { flex: 1, alignSelf: 'center', textAlign: 'center', paddingHorizontal: 2 },
  cellBox: { flex: 1, justifyContent: 'center', paddingHorizontal: 2 },
  center: { textAlign: 'center' },
  bold: { fontFamily: fonts.bold },
  semibold: { fontFamily: fonts.semibold },
});
