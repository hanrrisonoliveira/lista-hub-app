import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Txt } from '@/components/txt';
import { compareStores, lineTotal } from '@/utils/prices/compare-stores';
import { slotsInUse } from '@/utils/lists/list-selectors';
import type { Item, List } from '@/utils/lists/list-types';
import { formatAmount, speakMoney } from '@/utils/prices/money';
import { colors, fonts, LARGE_TEXT, radius, space } from '@/utils/ui/theme';
import { formatAmountWithUnit } from '@/utils/lists/units';

type Props = {
  list: List;
  items: Item[];
  /** Os mesmos itens com o preço das notas, na mesma ordem: só para mostrar e somar. */
  priced: Item[];
  onSelect: (item: Item) => void;
};

export function PriceTable({ list, items, priced, onSelect }: Props) {
  // Só as colunas na comparação; `names`, `values` e os totais seguem a ordem delas.
  const slots = slotsInUse(list);
  const names = slots.map((slot) => list.storeNames[slot]);
  const comparison = compareStores(priced, slots);
  const totals = comparison.totals ? slots.map((slot) => comparison.totals?.[slot] ?? 0) : null;
  // Com letra grande, as colunas ficam estreitas demais e cortam os nomes: cada item vira um bloco, um mercado por linha.
  const stacked = useWindowDimensions().fontScale > LARGE_TEXT;

  const rows = items.map((item, index) => {
    const values = slots.map((slot) => priced[index].prices[slot]).map((p) => (p === null ? null : lineTotal(item.quantity, p)));
    const known = values.filter((v) => v !== null);
    const lowest = known.length > 1 ? Math.min(...known) : null;
    return { item, values, best: values.map((v) => v !== null && v === lowest) };
  });
  const { winners } = comparison;
  const bestTotals = totals?.map((_, i) => winners.length < slots.length && winners.includes(slots[i]));

  if (stacked) {
    return (
      <View style={styles.table}>
        {rows.map(({ item, values, best }) => (
          <Pressable
            key={item.id}
            onPress={() => onSelect(item)}
            accessibilityRole="button"
            accessibilityLabel={describe(item, values, names)}
            style={[styles.block, styles.line]}>
            <Txt variant="support" style={styles.semibold}>{item.name}</Txt>
            <Txt variant="small" color={colors.textMuted}>{formatAmountWithUnit(item.quantity, item.unit)}</Txt>
            {values.map((value, i) => (
              <StoreLine
                key={i}
                name={names[i]}
                value={value === null ? '–' : formatAmount(value)}
                highlight={best[i] ? colors.priceBest : undefined}
              />
            ))}
          </Pressable>
        ))}

        {totals && bestTotals ? (
          <View style={[styles.block, styles.total]}>
            <Txt variant="strong">Total</Txt>
            {totals.map((total, i) => (
              <StoreLine
                key={i}
                name={names[i]}
                value={formatAmount(total)}
                highlight={bestTotals[i] ? colors.totalBest : undefined}
                bold
              />
            ))}
          </View>
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.table}>
      <View style={styles.row}>
        <Txt variant="support" color={colors.textMuted} style={[styles.name, styles.bold]}>Item</Txt>
        {names.map((name, i) => (
          <Txt key={i} variant="small" color={colors.textMuted} numberOfLines={2} style={[styles.cell, styles.bold]}>
            {name}
          </Txt>
        ))}
      </View>

      {rows.map(({ item, values, best }) => (
        <Pressable
          key={item.id}
          onPress={() => onSelect(item)}
          accessibilityRole="button"
          accessibilityLabel={describe(item, values, names)}
          style={[styles.row, styles.line]}>
          <View style={styles.name}>
            <Txt variant="support" style={styles.semibold}>{item.name}</Txt>
            <Txt variant="small" color={colors.textMuted}>{formatAmountWithUnit(item.quantity, item.unit)}</Txt>
          </View>
          {values.map((value, i) => (
            <View key={i} style={[styles.cellBox, best[i] && { backgroundColor: colors.priceBest }]}>
              <Txt
                variant="support"
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[styles.center, best[i] && styles.bold]}>
                {value === null ? '–' : formatAmount(value)}
              </Txt>
            </View>
          ))}
        </Pressable>
      ))}

      {totals && bestTotals ? (
        <View style={[styles.row, styles.total]}>
          <Txt variant="strong" style={styles.name}>Total</Txt>
          {totals.map((total, i) => (
            <View key={i} style={[styles.cellBox, bestTotals[i] && { backgroundColor: colors.totalBest }]}>
              <Txt variant="support" numberOfLines={1} adjustsFontSizeToFit style={[styles.center, styles.bold]}>
                {formatAmount(total)}
              </Txt>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function describe(item: Item, values: (number | null)[], names: string[]) {
  const spoken = values.map((v, i) => `${names[i]}, ${v === null ? 'sem preço' : speakMoney(v)}`);
  return `Alterar preços de ${item.name}. ${spoken.join('. ')}`;
}

/** Um mercado e o valor, na mesma linha; o valor desce quando não cabe ao lado do nome. */
function StoreLine({ name, value, highlight, bold }: { name: string; value: string; highlight?: string; bold?: boolean }) {
  return (
    <View style={[styles.storeLine, highlight !== undefined && { backgroundColor: highlight }]}>
      <Txt variant="small" color={highlight ? colors.text : colors.textMuted} numberOfLines={2} style={styles.storeName}>
        {name}
      </Txt>
      <Txt variant="support" numberOfLines={1} style={[styles.right, (bold || highlight) && styles.bold]}>
        {value}
      </Txt>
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
  block: { paddingHorizontal: 14, paddingVertical: space.sm, gap: space.xs },
  storeLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: space.md,
    borderRadius: radius.price,
    paddingHorizontal: space.sm,
    paddingVertical: 5,
  },
  storeName: { flexShrink: 1 },
  right: { marginLeft: 'auto' },
});
