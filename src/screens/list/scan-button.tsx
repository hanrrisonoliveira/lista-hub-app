import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Txt } from '@/components/txt';
import { colors, listColors, radius, space } from '@/utils/ui/theme';

const { solid, tint, dark } = listColors.market;

/** "Escanear nota fiscal", logo abaixo do topo da lista de Mercado. Só aparece com conta aberta. */
export function ScanButton({ listId }: { listId: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Escanear nota fiscal. Os preços que você pagou entram na lista"
      onPress={() => router.push({ pathname: '/receipt', params: { listId } })}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
      <View style={styles.icon}>
        <Icon name="qrcode-scan" size={24} color={dark} />
      </View>
      <View style={styles.text}>
        <Txt variant="strong" color={dark}>Escanear nota fiscal</Txt>
        <Txt variant="support" color={colors.textMuted}>Os preços que você pagou entram na lista</Txt>
      </View>
      <Icon name="chevron-right" size={22} color={dark} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 64,
    padding: space.md,
    marginBottom: space.lg,
    borderRadius: radius.button,
    borderWidth: 1.5,
    borderColor: solid,
    backgroundColor: colors.surface,
  },
  icon: { width: 40, height: 40, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center', backgroundColor: tint },
  text: { flex: 1, gap: 2 },
  pressed: { opacity: 0.7 },
});
