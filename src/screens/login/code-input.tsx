import { type Ref, useState } from 'react';
import { StyleSheet, TextInput, type TextInputInstance, View } from 'react-native';

import { Txt } from '@/components/txt';
import { colors, fonts, radius, space } from '@/utils/ui/theme';

export const CODE_LENGTH = 6;

type Props = {
  value: string;
  error: string | null;
  onChangeText: (text: string) => void;
  ref?: Ref<TextInputInstance>;
};

/** Um campo só, transparente, sobre seis quadros: assim colar e o preenchimento automático funcionam. */
export function CodeInput({ value, error, onChangeText, ref }: Props) {
  const [focused, setFocused] = useState(false);
  const current = Math.min(value.length, CODE_LENGTH - 1);
  return (
    <View style={styles.container}>
      <View>
        <View style={styles.boxes} aria-hidden>
          {Array.from({ length: CODE_LENGTH }, (_, i) => (
            <View key={i} style={[styles.box, error ? styles.wrong : null, focused && i === current && styles.current]}>
              <Txt style={styles.digit} maxFontSizeMultiplier={1.3}>{value[i] ?? ''}</Txt>
            </View>
          ))}
        </View>
        <TextInput
          ref={ref}
          autoFocus
          accessibilityLabel="Código de 6 números"
          value={value}
          onChangeText={onChangeText}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          keyboardType="number-pad"
          // Oferece o código recebido acima do teclado, no iPhone e no Android.
          autoComplete="one-time-code"
          caretHidden
          selectionColor="transparent"
          underlineColorAndroid="transparent"
          style={styles.input}
        />
      </View>
      {error ? (
        <Txt variant="support" color={colors.danger} accessibilityLiveRegion="polite">{error}</Txt>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: space.sm },
  boxes: { flexDirection: 'row', gap: space.sm },
  box: {
    flex: 1,
    minHeight: 58,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.inputBorder,
    borderRadius: radius.control,
    backgroundColor: colors.surface,
  },
  wrong: { borderWidth: 2, borderColor: colors.danger },
  current: { borderWidth: 3, borderColor: colors.brand },
  digit: { fontFamily: fonts.bold, fontSize: 25, lineHeight: 32 },
  input: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    padding: 0,
    fontSize: 16,
    color: 'transparent',
    backgroundColor: 'transparent',
  },
});
