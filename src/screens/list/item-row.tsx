import * as Haptics from 'expo-haptics';
import { memo } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { Icon } from '@/components/icon';
import { Txt } from '@/components/txt';
import { useAppStore } from '@/hooks/use-app-store';
import { usePaidPrices } from '@/hooks/use-paid-prices';
import { lineTotal } from '@/utils/prices/compare-stores';
import { dueGroup, formatDay } from '@/utils/lists/due-date';
import { slotsInUse } from '@/utils/lists/list-selectors';
import type { Item, List } from '@/utils/lists/list-types';
import { formatMoney, speakMoney } from '@/utils/prices/money';
import { formatPaidDay, receiptPrices } from '@/utils/receipts/receipt-data';
import { colors, fonts, LARGE_TEXT, listColors, radius, space } from '@/utils/ui/theme';
import { itemAmount } from '@/utils/lists/units';

type Props = { item: Item; list: List; today: Date; first: boolean; last: boolean; onEdit: (item: Item) => void };

export const ItemRow = memo(function ItemRow({ item, list, today, first, last, onEdit }: Props) {
  const theme = listColors[list.type];
  // O amarelo de Casa some no fundo branco; a versão escura mantém o contorno visível.
  const mark = list.type === 'home' ? theme.dark : theme.solid;
  const checked = !!item.checkedAt;
  const amount = itemAmount(list.type, item);
  const due = item.dueOn ? formatDay(item.dueOn, today) : null;
  const late = !checked && dueGroup(item.dueOn, today) === 'overdue';

  const toggle = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    useAppStore.getState().toggleItem(item.id);
  };

  return (
    <View style={[styles.row, first && styles.first, last && styles.last]}>
      <View style={styles.main}>
        <Pressable
          onPress={toggle}
          onLongPress={() => onEdit(item)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked }}
          accessibilityLabel={[item.name, amount, due, item.note].filter(Boolean).join(', ')}
          style={styles.toggle}>
          <View style={[styles.mark, { borderColor: mark }]}>
            {checked ? (
              <Animated.View entering={ZoomIn.duration(200)} style={[styles.checked, { backgroundColor: mark }]}>
                <Icon name="check-bold" size={16} color="#FFFFFF" />
              </Animated.View>
            ) : null}
          </View>
          <View style={styles.text}>
            <Txt variant="item" color={checked ? colors.textMuted : colors.text} style={checked && styles.done}>
              {item.name}
            </Txt>
            {due || item.note ? (
              <Txt variant="support" color={late ? colors.danger : colors.textMuted}>
                {[due, item.note].filter(Boolean).join('. ')}
              </Txt>
            ) : null}
          </View>
          {amount ? <Txt color={colors.textMuted}>{amount}</Txt> : null}
        </Pressable>
        <Pressable
          onPress={() => onEdit(item)}
          accessibilityRole="button"
          accessibilityLabel={`Editar ${item.name}`}
          style={styles.edit}>
          <Icon name="pencil-outline" size={20} color={colors.textMuted} />
        </Pressable>
      </View>
      {list.type === 'market' && !checked ? <PriceRow item={item} list={list} onPress={() => onEdit(item)} /> : null}
    </View>
  );
});

function PriceRow({ item, list, onPress }: { item: Item; list: List; onPress: () => void }) {
  // Com letra grande, um mercado por linha: lado a lado, os nomes seriam cortados e ficariam iguais.
  const stacked = useWindowDimensions().fontScale > LARGE_TEXT;
  // Só as colunas na comparação; as outras nem aparecem.
  const slots = slotsInUse(list);
  // Onde não há preço digitado, entra o da nota mais recente da loja, com a data da compra.
  const paid = usePaidPrices();
  const resolved = receiptPrices(item, list, paid.index, paid.links);
  const totals = slots.map((slot) => resolved.prices[slot]).map((p) => (p === null ? null : lineTotal(item.quantity, p)));
  const paidDay = (i: number) => {
    const at = resolved.origins[slots[i]] === 'receipt' ? resolved.paidAt[slots[i]] : null;
    return at ? `pago em ${formatPaidDay(at)}` : null;
  };
  const known = totals.filter((t) => t !== null);

  if (known.length === 0) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`Informar preços de ${item.name}`}
        style={styles.ask}>
        <Txt variant="support" color={listColors.market.dark} style={styles.askText}>Informar preços</Txt>
      </Pressable>
    );
  }

  const lowest = known.length > 1 ? Math.min(...known) : null;
  const spoken = totals
    .map((t, i) => {
      const value = t === null ? 'sem preço' : speakMoney(t);
      const day = paidDay(i);
      return `${list.storeNames[slots[i]]}, ${value}${day ? `, ${day}` : ''}${t !== null && t === lowest ? ', menor preço' : ''}`;
    })
    .join('. ');

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Alterar preços de ${item.name}. ${spoken}`}
      style={[styles.prices, stacked && styles.stack]}>
      {totals.map((total, i) => {
        const best = total !== null && total === lowest;
        return (
          <View key={i} style={[styles.price, stacked ? styles.line : styles.column, best && styles.best]}>
            <Txt
              variant="small"
              numberOfLines={stacked ? 2 : 1}
              color={best ? colors.text : colors.textMuted}
              style={styles.name}>
              {list.storeNames[slots[i]]}
            </Txt>
            <View style={stacked && styles.right}>
              <Txt numberOfLines={1} adjustsFontSizeToFit style={[best && styles.bestText, stacked && styles.alignEnd]}>
                {total === null ? 'Sem preço' : formatMoney(total)}
              </Txt>
              {paidDay(i) ? (
                <Txt variant="small" color={best ? colors.text : colors.textMuted} style={stacked && styles.alignEnd}>
                  {paidDay(i)}
                </Txt>
              ) : null}
            </View>
          </View>
        );
      })}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { backgroundColor: colors.surface, paddingLeft: space.lg, paddingRight: space.xs, paddingVertical: space.xs },
  first: { borderTopLeftRadius: radius.card, borderTopRightRadius: radius.card },
  last: { borderBottomLeftRadius: radius.card, borderBottomRightRadius: radius.card },
  main: { flexDirection: 'row', alignItems: 'center' },
  toggle: { flex: 1, minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: space.md },
  mark: { width: 26, height: 26, borderRadius: 13, borderWidth: 2 },
  checked: {
    position: 'absolute',
    top: -2,
    left: -2,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1 },
  done: { textDecorationLine: 'line-through' },
  edit: { width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  prices: { flexDirection: 'row', gap: 6, marginRight: space.md, marginBottom: space.sm },
  stack: { flexDirection: 'column' },
  price: {
    borderRadius: radius.price,
    backgroundColor: colors.priceNeutral,
    paddingHorizontal: space.xs,
    paddingVertical: 5,
  },
  column: { flex: 1, alignItems: 'center' },
  // O preço desce para a linha de baixo quando não cabe ao lado do nome.
  line: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: space.md,
    paddingHorizontal: space.sm,
  },
  name: { flexShrink: 1 },
  right: { marginLeft: 'auto' },
  alignEnd: { textAlign: 'right' },
  best: { backgroundColor: colors.priceBest },
  bestText: { fontFamily: fonts.bold },
  ask: {
    minHeight: 48,
    marginRight: space.md,
    marginBottom: space.sm,
    borderRadius: radius.price,
    backgroundColor: listColors.market.tint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  askText: { fontFamily: fonts.semibold },
});
