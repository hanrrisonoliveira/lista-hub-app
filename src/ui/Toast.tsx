import { useEffect } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { create } from 'zustand';

import { colors, radius, space } from './theme';
import { Txt } from './Txt';

type ToastState = { id: number; message: string | null; undo: (() => void) | null };

const useToast = create<ToastState>(() => ({ id: 0, message: null, undo: null }));

export function showUndo(message: string, undo: () => void) {
  useToast.setState((s) => ({ id: s.id + 1, message, undo }));
}

const hide = () => useToast.setState({ message: null, undo: null });

export function Toast({ bottom }: { bottom: number }) {
  const { id, message, undo } = useToast();

  useEffect(() => {
    if (!message) return;
    AccessibilityInfo.announceForAccessibility(`${message}. Botão Desfazer disponível.`);
    const timer = setTimeout(hide, 5000);
    return () => clearTimeout(timer);
  }, [id, message]);

  if (!message) return null;
  return (
    <Animated.View
      key={id}
      entering={FadeInDown.duration(200)}
      exiting={FadeOutDown.duration(150)}
      style={[styles.toast, { bottom }]}>
      <Txt color="#FFFFFF" numberOfLines={2} style={styles.message}>
        {message}
      </Txt>
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          undo?.();
          hide();
        }}
        style={styles.action}>
        <Txt variant="strong" color={colors.totalBest}>
          Desfazer
        </Txt>
      </Pressable>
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
  action: { minHeight: 48, paddingHorizontal: space.lg, justifyContent: 'center' },
});
