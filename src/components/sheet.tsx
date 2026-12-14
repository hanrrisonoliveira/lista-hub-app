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
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radius, space } from '@/utils/theme';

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

/** No iPhone, acompanha o teclado desde o começo da animação, como o KeyboardAvoidingView. */
function useIosKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const show = Keyboard.addListener('keyboardWillShow', () => setOpen(true));
    const hide = Keyboard.addListener('keyboardWillHide', () => setOpen(false));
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
export function Sheet({ title, onClose, children, footer, dirty = false, scrolls = true }: Props) {
  const insets = useSafeAreaInsets();
  // O teclado já cobre a área da barra de início; somá-la deixaria um vão abaixo do botão.
  const paddingBottom = useIosKeyboardOpen() ? space.md : insets.bottom + space.lg;
  const translateY = useSlideUp();
  useEffect(() => holdToast(), []);

  const pressOutside = () => {
    if (Keyboard.isVisible()) Keyboard.dismiss();
    else if (!dirty) onClose();
  };

  return (
    // "fade" escurece o fundo no lugar; com "slide" ele subiria junto com o painel, como um bloco.
    <Modal transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      {/* No Android a janela do Modal já encolhe com o teclado; somar o padding esconderia os campos. */}
      <KeyboardAvoidingView behavior="padding" enabled={Platform.OS === 'ios'} style={styles.fill}>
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
    </Modal>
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
