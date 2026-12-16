import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Txt } from '@/components/txt';
import { colors, CONTENT_WIDTH, listColors, radius, space } from '@/utils/ui/theme';

import { CardsArt } from './illustrations';

type Props = { broughtLists: boolean; onContinue: () => void; onHelp: () => void };

export function DoneStep({ broughtLists, onContinue, onHelp }: Props) {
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
        <Button label="Ver dicas de uso" background="transparent" color={colors.brand} onPress={onHelp} />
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
  text: {
    width: '100%',
    maxWidth: CONTENT_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: space.xl,
    paddingTop: space.xxl,
    gap: space.md,
  },
  button: { marginTop: space.xs },
});
