import { type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from './Button';
import { colors, radius, space } from './theme';
import { Txt } from './Txt';

type Props = { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode };

/** Painel que sobe de baixo. Monte só quando estiver aberto. */
export function Sheet({ title, onClose, children, footer }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        <Pressable style={styles.scrim} onPress={onClose} accessible={false} />
        <View
          accessibilityViewIsModal
          style={[styles.sheet, { marginTop: insets.top + space.lg, paddingBottom: insets.bottom + space.lg }]}>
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
