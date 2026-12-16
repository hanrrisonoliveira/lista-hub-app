import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from '@/components/button';
import { ProgressBar } from '@/components/progress-bar';
import { StoreTotals } from '@/components/store-totals';
import { Txt } from '@/components/txt';
import { slotsInUse } from '@/utils/lists/list-selectors';
import type { Item, List } from '@/utils/lists/list-types';
import { listColors, radius, space } from '@/utils/ui/theme';

type Props = {
  list: List;
  items: Item[];
  /** Os itens com o preço das notas, só para os totais. */
  priced: Item[];
  showTotals: boolean;
  onBack: () => void;
  onMenu: () => void;
};

export function ListHeader({ list, items, priced, showTotals, onBack, onMenu }: Props) {
  const insets = useSafeAreaInsets();
  const theme = listColors[list.type];
  const done = items.filter((i) => i.checkedAt).length;

  return (
    <View style={[styles.header, { backgroundColor: theme.solid, paddingTop: insets.top + space.xs }]}>
      <View style={styles.row}>
        <IconButton icon="arrow-left" label="Voltar" color={theme.onSolid} onPress={onBack} />
        <Txt variant="listTitle" color={theme.onSolid} numberOfLines={1} accessibilityRole="header" style={styles.title}>
          {list.name}
        </Txt>
        {/* Com algo marcado, os botões "Faltam" e "No carrinho" já mostram os números. */}
        {items.length > 0 && done === 0 ? (
          <Txt variant="strong" color={theme.onSolid} accessibilityLabel={`${done} de ${items.length} marcados`}>
            {`${done} de ${items.length}`}
          </Txt>
        ) : null}
        <IconButton icon="dots-horizontal" label="Opções da lista" color={theme.onSolid} onPress={onMenu} />
      </View>
      {items.length > 0 ? (
        <ProgressBar value={done / items.length} color={theme.onSolid} track={theme.dark} />
      ) : null}
      {showTotals ? <StoreTotals storeNames={list.storeNames} items={priced} slots={slotsInUse(list)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: space.lg,
    paddingBottom: space.lg,
    gap: space.sm,
    borderBottomLeftRadius: radius.sheet,
    borderBottomRightRadius: radius.sheet,
  },
  row: { flexDirection: 'row', alignItems: 'center', marginHorizontal: -space.sm },
  title: { flex: 1 },
});
