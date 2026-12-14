import { type ReactNode, useEffect, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from './Button';
import { colors, radius, space } from './theme';
import { holdToast } from './Toast';
import { Txt } from './Txt';

type Props = {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  /** Com alterações não salvas, tocar fora não fecha o painel. */
  dirty?: boolean;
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

/** Painel que sobe de baixo. Monte só quando estiver aberto. */
export function Sheet({ title, onClose, children, footer, dirty = false }: Props) {
  const insets = useSafeAreaInsets();
  // O teclado já cobre a área da barra de início; somá-la deixaria um vão abaixo do botão.
  const paddingBottom = useIosKeyboardOpen() ? space.md : insets.bottom + space.lg;
  useEffect(() => holdToast(), []);

  const pressOutside = () => {
    if (Keyboard.isVisible()) Keyboard.dismiss();
    else if (!dirty) onClose();
  };

  return (
    <Modal transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      {/* No Android a janela do Modal já encolhe com o teclado; somar o padding esconderia os campos. */}
      <KeyboardAvoidingView behavior="padding" enabled={Platform.OS === 'ios'} style={styles.fill}>
        <Pressable style={styles.scrim} onPress={pressOutside} accessible={false} />
        <View
          testID="sheet"
          accessibilityViewIsModal
          style={[styles.sheet, { marginTop: insets.top + space.lg, paddingBottom }]}>
          <View style={styles.header}>
            <Txt variant="cardTitle" accessibilityRole="header" style={styles.title}>
              {title}
            </Txt>
            <IconButton icon="close" label="Fechar" onPress={onClose} />
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            style={styles.scroll}
            contentContainerStyle={styles.content}>
            {children}
          </ScrollView>
          {footer}
        </View>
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
