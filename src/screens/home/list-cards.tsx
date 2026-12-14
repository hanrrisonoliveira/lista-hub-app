import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, ListBadge, ListIcon } from '@/components/icon';
import { ProgressBar } from '@/components/progress-bar';
import { Txt } from '@/components/txt';
import { compareStores } from '@/utils/compare-stores';
import { missingSummary, shortSummary } from '@/utils/list-selectors';
import type { Item, List } from '@/utils/list-types';
import { formatMoney } from '@/utils/money';
import { colors, listColors, radius, space } from '@/utils/theme';

type Props = { list: List; items: Item[]; onPress: () => void; onOptions: () => void };

/** Segurar o cartão abre as opções; o leitor de tela recebe a mesma ação pelo nome. */
const optionsProps = (onOptions: () => void) => ({
  onLongPress: () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onOptions();
  },
  accessibilityActions: [{ name: 'options', label: 'Opções da lista' }],
  onAccessibilityAction: onOptions,
});

export function FeaturedListCard({ list, items, onPress, onOptions }: Props) {
  const theme = listColors[list.type];
  const done = items.filter((i) => i.checkedAt).length;
  const { totals, winners } = compareStores(list.type === 'market' ? items : []);
  const best = totals && winners.length === 1 ? winners[0] : null;

  return (
    <Pressable
      onPress={onPress}
      {...optionsProps(onOptions)}
      accessibilityRole="button"
      accessibilityLabel={[
        list.name,
        missingSummary(items),
        totals && best !== null ? `Compensa no ${list.storeNames[best]}, ${formatMoney(totals[best])}` : null,
      ]
        .filter(Boolean)
        .join('. ')}
      style={({ pressed }) => [styles.featured, { backgroundColor: theme.solid }, pressed && styles.pressed]}>
      <View style={styles.row}>
        <Txt variant="listTitle" color={theme.onSolid} numberOfLines={2} style={styles.fill}>
          {list.name}
        </Txt>
        <ListIcon type={list.type} size={34} color={theme.onSolid} />
      </View>
      <Txt color={theme.onSolid}>{missingSummary(items)}</Txt>
      {items.length > 0 ? (
        <View style={styles.row}>
          <View style={styles.fill}>
            <ProgressBar value={done / items.length} color={theme.onSolid} track={theme.dark} />
          </View>
          <Txt variant="strong" color={theme.onSolid}>{`${done} de ${items.length}`}</Txt>
        </View>
      ) : null}
      {totals && best !== null ? (
        <View style={styles.best}>
          <Icon name="tag-outline" size={20} />
          <Txt variant="strong" style={styles.fill}>{`Compensa no ${list.storeNames[best]}`}</Txt>
          <Txt variant="strong">{formatMoney(totals[best])}</Txt>
        </View>
      ) : null}
    </Pressable>
  );
}

export function ListCard({ list, items, today, onPress, onOptions }: Props & { today: Date }) {
  const done = items.length > 0 && items.every((i) => i.checkedAt);
  return (
    <Pressable
      onPress={onPress}
      {...optionsProps(onOptions)}
      accessibilityRole="button"
      accessibilityLabel={`${list.name}. ${shortSummary(list, items, today)}`}
      style={({ pressed }) => [styles.card, { backgroundColor: listColors[list.type].tint }, pressed && styles.pressed]}>
      <ListBadge type={list.type} />
      <View style={styles.fill}>
        <Txt variant="item" numberOfLines={2}>{list.name}</Txt>
        <Txt variant="support" color={colors.textMuted}>{shortSummary(list, items, today)}</Txt>
      </View>
      {done ? <Icon name="check" /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  featured: { borderRadius: radius.feature, padding: space.xl, gap: space.md },
  card: {
    minHeight: 76,
    borderRadius: radius.card,
    padding: space.md,
    paddingRight: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  best: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    backgroundColor: colors.totalBest,
    borderRadius: radius.control,
    paddingHorizontal: space.md,
    paddingVertical: 10,
  },
  fill: { flex: 1 },
  pressed: { opacity: 0.8 },
});
