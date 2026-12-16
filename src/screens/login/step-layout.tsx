import { type ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, IconButton } from '@/components/button';
import { Txt } from '@/components/txt';
import { colors, CONTENT_WIDTH, radius, space } from '@/utils/ui/theme';

type Props = {
  onBack: () => void;
  /** Mostra o atalho para a ajuda no topo. */
  onHelp?: () => void;
  /** Texto da espera. Enquanto existe, cobre a tela e impede outro toque. */
  waiting: string | null;
  children: ReactNode;
};

/** Base das telas com campo: voltar no topo e conteúdo que rola acima do teclado. */
export function StepLayout({ onBack, onHelp, waiting, children }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.screen}>
      {/* No iPhone quem desvia do teclado é a rolagem; somar os dois deixaria um vão. */}
      <KeyboardAvoidingView behavior="padding" enabled={Platform.OS !== 'ios'} style={styles.fill}>
        <View style={[styles.top, { paddingTop: insets.top + space.sm }]}>
          <IconButton icon="chevron-left" label="Voltar" size={30} onPress={onBack} />
          {onHelp ? <Button label="Ajuda" background="transparent" color={colors.brand} onPress={onHelp} /> : null}
        </View>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xl }]}>
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
      {waiting ? (
        <View style={styles.scrim} accessibilityViewIsModal>
          <View style={styles.waiting}>
            <ActivityIndicator size="large" color={colors.brand} />
            <Txt variant="strong" accessibilityLiveRegion="polite">{waiting}</Txt>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  fill: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.sm },
  content: { width: '100%', maxWidth: CONTENT_WIDTH, alignSelf: 'center', paddingHorizontal: space.xl, gap: space.lg },
  scrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xxl,
    backgroundColor: colors.scrim,
  },
  waiting: {
    minWidth: 240,
    alignItems: 'center',
    gap: space.md,
    padding: space.xxl,
    borderRadius: radius.feature,
    backgroundColor: colors.surface,
  },
});
