import { router, useNavigation } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { type ComponentType, useEffect, useRef, useState } from 'react';
import { BackHandler, ScrollView, type ScrollViewInstance, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, IconButton } from '@/components/button';
import { Txt } from '@/components/txt';
import { hasAccounts } from '@/hooks/account';
import { finishWelcome } from '@/hooks/welcome';
import { colors, CONTENT_WIDTH, space } from '@/utils/ui/theme';

import { AddDemo, CheckDemo, PasteDemo, PricesDemo } from './demos';

const STEPS: { title: string; text: string; Demo: ComponentType }[] = [
  {
    title: 'Escreva do seu jeito',
    text: 'O app separa a quantidade e o nome do produto para você.',
    Demo: AddDemo,
  },
  {
    title: 'Veja onde compensa comprar',
    text: 'Você informa os preços, e o app soma a lista em cada supermercado.',
    Demo: PricesDemo,
  },
  {
    title: 'Marque enquanto compra',
    text: 'O que já pegou sai da frente. Funciona mesmo sem internet no mercado.',
    Demo: CheckDemo,
  },
  {
    title: 'Recebeu uma lista? Cole tudo',
    text: 'Copie da conversa e cole no app. Cada linha vira um item, já no corredor certo.',
    Demo: PasteDemo,
  },
];

const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Os exemplos respondem ao toque, mas não mexem nas listas da pessoa. */
export function TutorialScreen({ fromWelcome }: { fromWelcome: boolean }) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { width } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const pages = useRef<ScrollViewInstance>(null);
  const [step, setStep] = useState(0);
  const last = step === STEPS.length - 1;

  const goTo = (next: number) => {
    setStep(next);
    pages.current?.scrollTo({ x: next * width, animated: !reducedMotion });
  };

  const finish = () => {
    if (!fromWelcome) leave();
    else if (hasAccounts) router.push({ pathname: '/login', params: { from: 'welcome' } });
    else finishWelcome();
  };
  const back = () => (step > 0 ? goTo(step - 1) : leave());

  useEffect(() => {
    if (step === 0) return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      // Com o login aberto por cima, é ele que deve fechar.
      if (!navigation.isFocused()) return false;
      setStep(step - 1);
      pages.current?.scrollTo({ x: (step - 1) * width, animated: !reducedMotion });
      return true;
    });
    return () => listener.remove();
  }, [navigation, reducedMotion, step, width]);

  const lastLabel = !fromWelcome ? 'Concluir' : hasAccounts ? 'Guardar minhas listas' : 'Começar a usar';
  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <View style={[styles.top, { paddingTop: insets.top + space.sm }]}>
        <IconButton icon="chevron-left" label="Voltar" size={30} onPress={back} />
        {fromWelcome && !last ? (
          <Button label="Pular" background="transparent" color={colors.brand} onPress={finish} />
        ) : null}
      </View>
      <ScrollView
        ref={pages}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={({ nativeEvent }) => setStep(Math.round(nativeEvent.contentOffset.x / width))}
        style={styles.fill}>
        {STEPS.map(({ title, text, Demo }, i) => (
          <ScrollView
            key={title}
            style={{ width }}
            contentContainerStyle={styles.page}
            accessibilityElementsHidden={i !== step}
            importantForAccessibility={i === step ? 'auto' : 'no-hide-descendants'}>
            <Txt variant="listTitle" accessibilityRole="header">{title}</Txt>
            <Txt color={colors.textMuted}>{text}</Txt>
            <Demo />
          </ScrollView>
        ))}
      </ScrollView>
      <View style={[styles.bottom, { paddingBottom: insets.bottom + space.lg }]}>
        <View accessible accessibilityLabel={`Passo ${step + 1} de ${STEPS.length}`} style={styles.dots}>
          {STEPS.map(({ title }, i) => <View key={title} style={[styles.dot, i === step && styles.current]} />)}
        </View>
        <Button label={last ? lastLabel : 'Continuar'} onPress={() => (last ? finish() : goTo(step + 1))} />
      </View>
    </View>
  );
}

const centered = { width: '100%', maxWidth: CONTENT_WIDTH, alignSelf: 'center', paddingHorizontal: space.xl } as const;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  fill: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.sm },
  page: { ...centered, paddingTop: space.xs, paddingBottom: space.lg, gap: space.md },
  bottom: { ...centered, paddingTop: space.md, gap: space.lg },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: space.md },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.inputBorder },
  current: { width: 24, backgroundColor: colors.brand },
});
