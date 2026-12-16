import { type Ref, useMemo, useState } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, TextInput, type TextInputInstance, View } from 'react-native';

import { IconButton } from '@/components/button';
import { Txt } from '@/components/txt';
import { useAppStore } from '@/hooks/use-app-store';
import { ADD_PLACEHOLDERS } from '@/utils/lists/list-templates';
import type { List } from '@/utils/lists/list-types';
import type { QuickAdd } from '@/utils/lists/parse-quick-add';
import { selectionProps } from '@/utils/ui/selection';
import { suggestItems } from '@/utils/lists/suggest-items';
import { colors, fonts, listColors, radius, space } from '@/utils/ui/theme';

type Props = {
  list: List;
  /** Chame `clear` quando o item for salvo; até lá o texto continua no campo. */
  onSubmit: (text: string, clear: () => void) => void;
  /** Sugestão tocada, já com a quantidade digitada. */
  onPick: (item: QuickAdd, clear: () => void) => void;
  ref?: Ref<TextInputInstance>;
};

export function AddBar({ list, onSubmit, onPick, ref }: Props) {
  const [text, setText] = useState('');
  const { type } = list;
  const theme = listColors[type];
  const lists = useAppStore((s) => s.lists);
  const items = useAppStore((s) => s.items);
  const suggestions = useMemo(() => suggestItems(lists, items, list, text), [lists, items, list, text]);

  const clear = () => setText('');
  const submit = () => onSubmit(text.trim(), clear);

  return (
    <View style={styles.bar}>
      {suggestions.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="always"
          accessibilityLabel="Itens já usados"
          style={styles.suggestions}
          contentContainerStyle={styles.suggestionsRow}>
          {suggestions.map((item) => (
            <Pressable
              key={item.name}
              accessibilityRole="button"
              accessibilityLabel={`Adicionar ${item.name}`}
              onPress={() => onPick(item, clear)}
              style={({ pressed }) => [styles.suggestion, { backgroundColor: theme.tint }, pressed && styles.pressed]}>
              <Txt variant="support" numberOfLines={1} style={styles.suggestionText}>{item.name}</Txt>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      <View style={styles.box}>
        <TextInput
          ref={ref}
          value={text}
          onChangeText={setText}
          onSubmitEditing={() => (text.trim() ? submit() : Keyboard.dismiss())}
          submitBehavior="submit"
          returnKeyType="done"
          maxLength={120}
          accessibilityLabel={type === 'tasks' ? 'Adicionar tarefa' : 'Adicionar item'}
          placeholder={ADD_PLACEHOLDERS[type]}
          placeholderTextColor={colors.textMuted}
          {...selectionProps}
          style={styles.input}
        />
        <IconButton icon="plus" label="Adicionar" background={theme.solid} color={theme.onSolid} onPress={submit} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.md, backgroundColor: colors.background },
  // Vai até a borda da tela, para mostrar que a linha rola.
  suggestions: { flexGrow: 0, marginHorizontal: -space.lg, marginBottom: space.sm },
  suggestionsRow: { gap: space.sm, paddingHorizontal: space.lg },
  suggestion: { minHeight: 48, maxWidth: 260, paddingHorizontal: space.lg, borderRadius: 24, justifyContent: 'center' },
  suggestionText: { fontFamily: fonts.semibold },
  pressed: { opacity: 0.7 },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: space.xs,
    paddingLeft: space.lg,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
  },
  input: { flex: 1, minHeight: 48, paddingVertical: 0, fontFamily: fonts.medium, fontSize: 18, color: colors.text },
});
