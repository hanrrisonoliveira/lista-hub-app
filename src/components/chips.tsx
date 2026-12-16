import { useRef } from 'react';
import { Pressable, ScrollView, type ScrollViewInstance, StyleSheet } from 'react-native';

import { colors, fonts, space } from '@/utils/ui/theme';

import { Txt } from './txt';

type Props<T extends string> = {
  options: readonly { value: T; label: string }[];
  selected: T | null;
  onSelect: (value: T) => void;
  color?: string;
  label: string;
};

/** Escolha única em linha rolável. */
export function Chips<T extends string>({ options, selected, onSelect, color = colors.brand, label }: Props<T>) {
  const scroll = useRef<ScrollViewInstance>(null);
  const placed = useRef(false);
  return (
    <ScrollView
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={styles.scroll}
      contentContainerStyle={styles.row}>
      {options.map((option) => {
        const active = option.value === selected;
        return (
          <Pressable
            key={option.value}
            onPress={() => onSelect(option.value)}
            onLayout={(e) => {
              // Só na abertura: deixa a opção escolhida à vista.
              if (!active || placed.current) return;
              placed.current = true;
              scroll.current?.scrollTo({ x: Math.max(0, e.nativeEvent.layout.x - 48), animated: false });
            }}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            style={[styles.chip, active && { backgroundColor: color, borderColor: color }]}>
            <Txt variant="support" color={active ? '#FFFFFF' : colors.text} style={styles.text}>
              {option.label}
            </Txt>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  row: { gap: space.sm },
  chip: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  text: { fontFamily: fonts.semibold },
});
