import { Pressable, StyleSheet, View } from 'react-native';

import { Txt } from '@/components/txt';
import type { ListType } from '@/utils/lists/list-types';
import { colors, fonts, listColors, radius, space } from '@/utils/ui/theme';

export type ItemView = 'pending' | 'done';

type Props = { type: ListType; view: ItemView; pending: number; done: number; onChange: (view: ItemView) => void };

/** Alterna entre o que falta e o que já foi marcado. */
export function ItemTabs({ type, view, pending, done, onChange }: Props) {
  const theme = listColors[type];
  const tabs = [
    { key: 'pending', label: `Faltam (${pending})` },
    { key: 'done', label: `${type === 'market' ? 'No carrinho' : 'Concluídos'} (${done})` },
  ] as const;

  return (
    <View accessibilityRole="tablist" style={styles.row}>
      {tabs.map(({ key, label }) => {
        const active = key === view;
        return (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(key)}
            style={[styles.tab, active && { backgroundColor: theme.solid }]}>
            <Txt variant="support" color={active ? theme.onSolid : colors.text} style={styles.text}>
              {label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    marginHorizontal: space.lg,
    marginTop: space.md,
    marginBottom: space.sm,
    borderRadius: radius.button,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
  tab: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: space.sm,
    borderRadius: radius.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { fontFamily: fonts.bold, textAlign: 'center' },
});
