import { type Ref, useState } from 'react';
import { Keyboard, StyleSheet, TextInput, type TextInputInstance, View } from 'react-native';

import { IconButton } from '@/ui/Button';
import { colors, fonts, listColors, radius, space } from '@/ui/theme';

import { ADD_PLACEHOLDERS } from '../lists/templates';
import type { ListType } from '../lists/types';

type Props = {
  type: ListType;
  /** Chame `clear` quando o item for salvo; até lá o texto continua no campo. */
  onSubmit: (text: string, clear: () => void) => void;
  ref?: Ref<TextInputInstance>;
};

export function AddBar({ type, onSubmit, ref }: Props) {
  const [text, setText] = useState('');
  const theme = listColors[type];

  const submit = () => onSubmit(text.trim(), () => setText(''));

  return (
    <View style={styles.bar}>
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
          selectionColor={colors.brand}
          style={styles.input}
        />
        <IconButton icon="plus" label="Adicionar" background={theme.solid} color={theme.onSolid} onPress={submit} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.md, backgroundColor: colors.background },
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
