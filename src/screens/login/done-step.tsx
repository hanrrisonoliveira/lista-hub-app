import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Txt } from '@/components/txt';
import { colors, listColors, radius, space } from '@/utils/theme';

import { CardsArt } from './illustrations';

export function DoneStep({ broughtLists, onContinue }: { broughtLists: boolean; onContinue: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={[styles.hero, { paddingTop: insets.top + space.md }]}>
        <CardsArt />
      </View>
      <View style={[styles.text, { paddingBottom: insets.bottom + space.xl }]}>
        <Txt variant="tabTitle" accessibilityRole="header">Tudo pronto!</Txt>
        <Txt color={colors.textMuted}>
          {broughtLists
            ? 'As listas que já estavam neste celular agora também ficam guardadas na sua conta.'
            : 'O que você criar ou mudar fica guardado na sua conta e aparece em todo celular em que você entrar.'}
        </Txt>
        <Button label="Ir para minhas listas" onPress={onContinue} style={styles.button} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1 },
  hero: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingBottom: space.md,
    borderBottomLeftRadius: radius.sheet,
    borderBottomRightRadius: radius.sheet,
    backgroundColor: listColors.tasks.solid,
  },
  text: { paddingHorizontal: space.xl, paddingTop: space.xxl, gap: space.md },
  button: { marginTop: space.xs },
});
