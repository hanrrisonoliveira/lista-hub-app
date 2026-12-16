import { type ReactNode, useEffect, useState } from 'react';
import {
  Animated,
  Easing,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radius, space } from '@/utils/ui/theme';

import { IconButton } from './button';
import { holdToast } from './toast';
import { Txt } from './txt';

type Props = {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  /** Com alterações não salvas, tocar fora não fecha o painel. */
  dirty?: boolean;
  /** `false` quando o conteúdo tem rolagem própria; ele encolhe para caber na tela. */
  scrolls?: boolean;
};

/** Usa os mesmos avisos do KeyboardAvoidingView: no iPhone, desde o começo da animação. */
function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setOpen(true));
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return open;
}

/**
 * Sobe o painel a partir da própria altura.
 * Sem useNativeDriver de propósito: o teclado redesenha o painel durante a subida e, com a animação nativa,
 * esse redesenho podia devolvê-lo ao ponto de partida, deixando só o fundo escuro na tela.
 */
function useSlideUp() {
  const reducedMotion = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(reducedMotion ? 1 : 0));
  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: 280,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [progress]);
  return progress.interpolate({ inputRange: [0, 1], outputRange: ['100%', '0%'] });
}

/** Painel que sobe de baixo. Monte só quando estiver aberto. */
export function Sheet(props: Props) {
  return (
    // "fade" escurece o fundo no lugar; com "slide" ele subiria junto com o painel, como um bloco.
    <Modal transparent animationType="fade" onRequestClose={props.onClose} statusBarTranslucent navigationBarTranslucent>
      {/* Mede a janela do Modal. As margens da aba terminam no menu inferior e deixariam o botão atrás da barra do sistema. */}
      <SafeAreaProvider>
        <SheetPanel {...props} />
      </SafeAreaProvider>
    </Modal>
  );
}

function SheetPanel({ title, onClose, children, footer, dirty = false, scrolls = true }: Props) {
  const insets = useSafeAreaInsets();
  // O teclado já cobre a área da barra de início; somá-la deixaria um vão abaixo do botão.
  const paddingBottom = useKeyboardOpen() ? space.md : insets.bottom + space.lg;
  const translateY = useSlideUp();
  useEffect(() => holdToast(), []);

  const pressOutside = () => {
    if (Keyboard.isVisible()) Keyboard.dismiss();
    else if (!dirty) onClose();
  };

  return (
    // Nem todo Android encolhe a janela do Modal com o teclado. Onde ela encolhe, o espaço somado aqui é zero.
    <KeyboardAvoidingView behavior="padding" style={styles.fill}>
      <Pressable style={styles.scrim} onPress={pressOutside} accessible={false} />
      <Animated.View
        testID="sheet"
        accessibilityViewIsModal
        style={[styles.sheet, { marginTop: insets.top + space.lg, paddingBottom, transform: [{ translateY }] }]}>
        <View style={styles.header}>
          <Txt variant="cardTitle" accessibilityRole="header" style={styles.title}>
            {title}
          </Txt>
          <IconButton icon="close" label="Fechar" onPress={onClose} />
        </View>
        {scrolls ? (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            style={styles.scroll}
            contentContainerStyle={styles.content}>
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.scroll, styles.content]}>{children}</View>
        )}
        {footer}
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  scrim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors.scrim },
  sheet: {
    flexShrink: 1,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingHorizontal: space.xl,
    paddingTop: space.md,
    gap: space.md,
  },
  header: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1, fontSize: 22, lineHeight: 30 },
  scroll: { flexShrink: 1, flexGrow: 0 },
  content: { gap: space.lg, paddingBottom: space.xs },
});
