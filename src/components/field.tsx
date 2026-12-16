import { type Ref } from 'react';
import { StyleSheet, TextInput, type TextInputInstance, type TextInputProps, View } from 'react-native';

import { selectionProps } from '@/utils/ui/selection';
import { colors, fonts, radius, space } from '@/utils/ui/theme';

import { Txt } from './txt';

type Props = TextInputProps & {
  /** Rótulo visível. Sem ele, informe `accessibilityLabel`. */
  label?: string;
  error?: string | null;
  prefix?: string;
  ref?: Ref<TextInputInstance>;
};

export function Field({ label, error, prefix, style, ref, ...props }: Props) {
  return (
    <View style={styles.container}>
      {label ? <Txt variant="support" style={styles.label}>{label}</Txt> : null}
      <View style={[styles.box, error ? styles.boxError : null]}>
        {prefix ? <Txt color={colors.textMuted}>{prefix}</Txt> : null}
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          placeholderTextColor={colors.textMuted}
          {...selectionProps}
          {...props}
          style={[styles.input, props.multiline && styles.multiline, style]}
        />
      </View>
      {error ? (
        <Txt variant="support" color={colors.danger} accessibilityLiveRegion="polite">
          {error}
        </Txt>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: space.xs },
  label: { fontFamily: fonts.semibold },
  box: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    borderRadius: radius.control,
    backgroundColor: colors.surface,
  },
  boxError: { borderColor: colors.danger, borderWidth: 2 },
  multiline: { minHeight: 132, maxHeight: 200, paddingVertical: space.md, textAlignVertical: 'top' },
  input: { flex: 1, minHeight: 48, paddingVertical: 0, fontFamily: fonts.medium, fontSize: 17, color: colors.text },
});
