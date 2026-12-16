import { useEffect, useState } from 'react';
import { AccessibilityInfo, Keyboard, Pressable, StyleSheet } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { create } from 'zustand';

import { colors, radius, space } from '@/utils/ui/theme';

import { Txt } from './txt';

type ToastState = { id: number; message: string | null; undo: (() => void) | null; sheets: number };

const useToast = create<ToastState>(() => ({ id: 0, message: null, undo: null, sheets: 0 }));

export function showUndo(message: string, undo: () => void) {
  useToast.setState((s) => ({ id: s.id + 1, message, undo }));
}

/** Aviso curto, sem botão: confirma algo que acabou de acontecer. */
export function showMessage(message: string) {
  useToast.setState((s) => ({ id: s.id + 1, message, undo: null }));
}

/** Enquanto um painel cobre a tela, o aviso espera. Devolve a função que libera. */
export function holdToast() {
  useToast.setState((s) => ({ sheets: s.sheets + 1 }));
  return () => useToast.setState((s) => ({ sheets: s.sheets - 1 }));
}

const hide = () => useToast.setState({ message: null, undo: null });

function useKeyboardHeight() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => setHeight(e.endCoordinates.height));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setHeight(0));
    return () => {
      show.remove();
      hidden.remove();
    };
  }, []);
  return height;
}

export function Toast({ bottom }: { bottom: number }) {
  const { id, message, undo, sheets } = useToast();
  const keyboard = useKeyboardHeight();
  const covered = sheets > 0;

  useEffect(() => {
    if (!message) return;
    AccessibilityInfo.announceForAccessibility(undo ? `${message}. Botão Desfazer disponível.` : message);
  }, [id, message, undo]);

  useEffect(() => {
    if (!message || covered) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    // Com leitor de tela, chegar até o botão leva mais tempo.
    AccessibilityInfo.isScreenReaderEnabled().then((reader) => {
      if (active) timer = setTimeout(hide, undo ? (reader ? 20000 : 5000) : 3000);
    });
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [id, message, covered, undo]);

  if (!message) return null;
  return (
    <Animated.View
      key={id}
      testID="toast"
      entering={FadeInDown.duration(200)}
      exiting={FadeOutDown.duration(150)}
      style={[styles.toast, { bottom: keyboard > 0 ? Math.max(bottom, keyboard + 120) : bottom }]}>
      <Txt color="#FFFFFF" numberOfLines={2} style={[styles.message, !undo && styles.alone]}>
        {message}
      </Txt>
      {undo ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            // Esconde antes: o próprio desfazer pode mostrar outro aviso.
            hide();
            undo();
          }}
          style={styles.action}>
          <Txt variant="strong" color={colors.totalBest}>
            Desfazer
          </Txt>
        </Pressable>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: space.lg,
    right: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: space.lg,
    borderRadius: radius.button,
    backgroundColor: colors.text,
  },
  message: { flex: 1, paddingVertical: space.md },
  alone: { paddingRight: space.lg },
  action: { minHeight: 48, paddingHorizontal: space.lg, justifyContent: 'center' },
});
