import { Pressable, StyleSheet, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, space } from '@/utils/ui/theme';

import { Icon, type IconName } from './icon';
import { Txt } from './txt';

type ButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  label: string;
  background?: string;
  color?: string;
  style?: StyleProp<ViewStyle>;
};

export function Button({ label, background = colors.brand, color = '#FFFFFF', style, ...props }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      {...props}
      style={({ pressed }) => [styles.button, { backgroundColor: background }, pressed && styles.pressed, style]}>
      <Txt variant="strong" color={color} style={styles.label}>
        {label}
      </Txt>
    </Pressable>
  );
}

type IconButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  icon: IconName;
  label: string;
  color?: string;
  background?: string;
  size?: number;
};

export function IconButton({ icon, label, color, background = 'transparent', size = 26, ...props }: IconButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      {...props}
      style={({ pressed }) => [styles.icon, { backgroundColor: background }, pressed && styles.pressed]}>
      <Icon name={icon} size={size} color={color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 54,
    borderRadius: radius.button,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontSize: 17, textAlign: 'center' },
  icon: { width: 48, height: 48, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
});
