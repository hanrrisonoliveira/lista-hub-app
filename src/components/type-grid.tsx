import { Pressable, StyleSheet, View } from 'react-native';

import { LIST_TYPE_HINTS, LIST_TYPE_LABELS } from '@/utils/lists/list-templates';
import { LIST_TYPES, type ListType } from '@/utils/lists/list-types';
import { colors, listColors, radius, space } from '@/utils/ui/theme';

import { ListBadge } from './icon';
import { Txt } from './txt';

export function TypeGrid({ onSelect }: { onSelect: (type: ListType) => void }) {
  return (
    <View style={styles.grid}>
      {LIST_TYPES.map((type) => (
        <Pressable
          key={type}
          onPress={() => onSelect(type)}
          accessibilityRole="button"
          accessibilityLabel={`${LIST_TYPE_LABELS[type]}. ${LIST_TYPE_HINTS[type]}`}
          style={({ pressed }) => [styles.card, { backgroundColor: listColors[type].tint }, pressed && styles.pressed]}>
          <ListBadge type={type} />
          <View>
            <Txt variant="cardTitle">{LIST_TYPE_LABELS[type]}</Txt>
            <Txt variant="support" color={colors.textMuted}>{LIST_TYPE_HINTS[type]}</Txt>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  card: {
    flexGrow: 1,
    flexBasis: '46%',
    minHeight: 140,
    borderRadius: radius.card,
    padding: space.lg,
    gap: space.md,
    justifyContent: 'space-between',
  },
  pressed: { opacity: 0.8 },
});
