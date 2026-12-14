import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

/** `value` de 0 a 1. O texto "3 de 9" ao lado é que informa o leitor de tela. */
export function ProgressBar({ value, color, track }: { value: number; color: string; track: string }) {
  const progress = useSharedValue(value);
  useEffect(() => {
    progress.set(withTiming(value, { duration: 350 }));
  }, [progress, value]);
  const fill = useAnimatedStyle(() => ({ width: `${progress.get() * 100}%` }));

  return (
    <View style={[styles.track, { backgroundColor: track }]} accessible={false}>
      <Animated.View style={[styles.fill, { backgroundColor: color }, fill]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
});
