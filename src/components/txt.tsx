import { Text, type TextProps } from 'react-native';

import { colors, type } from '@/utils/ui/theme';

type Props = TextProps & { variant?: keyof typeof type; color?: string };

export function Txt({ variant = 'body', color = colors.text, style, ...props }: Props) {
  return <Text {...props} style={[type[variant], { color }, style]} />;
}
