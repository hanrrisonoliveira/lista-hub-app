import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Txt } from '@/components/txt';
import { hasAccounts } from '@/hooks/account';
import { finishWelcome } from '@/hooks/welcome';
import { colors, CONTENT_WIDTH, radius, space } from '@/utils/ui/theme';

import { GroceriesArt } from './illustration';

/** Primeira abertura do app. */
export function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.grow} bounces={false}>
      <StatusBar style="light" />
      <View style={[styles.hero, { paddingTop: insets.top }]}>
        <GroceriesArt />
      </View>
      <View style={[styles.content, { paddingBottom: insets.bottom + space.lg }]}>
        <Txt variant="tabTitle" accessibilityRole="header" style={styles.title}>
          Suas listas prontas, e a compra mais barata
        </Txt>
        <Txt color={colors.textMuted}>
          Monte a lista, compare 3 supermercados e veja em qual compensa comprar tudo.
        </Txt>
        <Button
          label="Ver como funciona"
          onPress={() => router.push({ pathname: '/tutorial', params: { from: 'welcome' } })}
          style={styles.first}
        />
        {hasAccounts ? (
          <Button
            label="Entrar ou criar conta"
            background={colors.surface}
            color={colors.text}
            onPress={() => router.push({ pathname: '/login', params: { from: 'welcome' } })}
            style={styles.outline}
          />
        ) : null}
        <Button
          label={hasAccounts ? 'Usar sem conta' : 'Começar a usar'}
          background="transparent"
          color={colors.brand}
          onPress={finishWelcome}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  grow: { flexGrow: 1 },
  hero: {
    flexGrow: 1,
    minHeight: 300,
    overflow: 'hidden',
    borderBottomLeftRadius: radius.sheet,
    borderBottomRightRadius: radius.sheet,
    backgroundColor: colors.brand,
  },
  content: {
    width: '100%',
    maxWidth: CONTENT_WIDTH,
    alignSelf: 'center',
    paddingHorizontal: space.xl,
    paddingTop: space.xxl,
    gap: space.md,
  },
  title: { fontSize: 32, lineHeight: 38 },
  first: { marginTop: space.xs },
  outline: { borderWidth: 1.5, borderColor: colors.inputBorder },
});
