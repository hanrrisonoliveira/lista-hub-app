import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { formatAmountWithUnit } from '@/features/items/units';
import { openList } from '@/features/lists/openList';
import { searchItems } from '@/features/lists/selectors';
import { useAppStore } from '@/features/lists/store';
import { Field } from '@/ui/Field';
import { Screen } from '@/ui/Screen';
import { colors, listColors, radius, space } from '@/ui/theme';
import { Txt } from '@/ui/Txt';

export default function SearchScreen() {
  const [query, setQuery] = useState('');
  const lists = useAppStore((s) => s.lists);
  const items = useAppStore((s) => s.items);
  const results = searchItems(lists, items, query);

  return (
    <Screen title="Buscar">
      <Field
        accessibilityLabel="Buscar item nas suas listas"
        placeholder="Item em qualquer lista"
        value={query}
        onChangeText={setQuery}
        returnKeyType="search"
        clearButtonMode="while-editing"
      />
      {results.length > 0 ? (
        <View style={styles.results}>
          {results.map(({ item, list }) => (
            <Pressable key={item.id} accessibilityRole="button" onPress={() => openList(list.id)} style={styles.row}>
              <View style={[styles.dot, { backgroundColor: listColors[list.type].solid }]} />
              <View style={styles.text}>
                <Txt variant="item">{item.name}</Txt>
                <Txt variant="support" color={colors.textMuted}>
                  {`Em ${list.name}${item.checkedAt ? ', concluído' : ''}`}
                </Txt>
              </View>
              {list.type === 'tasks' ? null : (
                <Txt color={colors.textMuted}>{formatAmountWithUnit(item.quantity, item.unit)}</Txt>
              )}
            </Pressable>
          ))}
        </View>
      ) : (
        <Txt color={colors.textMuted} accessibilityLiveRegion="polite" style={styles.empty}>
          {query.trim() ? 'Nenhum item encontrado.' : 'Digite o nome de um item para ver em qual lista ele está.'}
        </Txt>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  results: { backgroundColor: colors.surface, borderRadius: radius.card, paddingVertical: space.xs },
  row: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  dot: { width: 12, height: 12, borderRadius: 6 },
  text: { flex: 1 },
  empty: { paddingHorizontal: space.xs },
});
