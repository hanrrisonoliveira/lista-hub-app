import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { type ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';

import type { ListType } from '@/utils/lists/list-types';
import { colors, listColors, radius } from '@/utils/ui/theme';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const LIST_ICONS: Record<ListType, IconName> = {
  market: 'cart-outline',
  pharmacy: 'pill',
  tasks: 'format-list-checks',
  home: 'home-outline',
  travel: 'bag-suitcase-outline',
  custom: 'pencil-outline',
};

/** Ícone decorativo: o rótulo de acessibilidade fica no controle que o contém. */
export function Icon({ name, size = 24, color = colors.text }: { name: IconName; size?: number; color?: string }) {
  return <MaterialCommunityIcons name={name} size={size} color={color} aria-hidden />;
}

export function ListIcon({ type, size, color }: { type: ListType; size?: number; color?: string }) {
  return <Icon name={LIST_ICONS[type]} size={size} color={color} />;
}

export function ListBadge({ type }: { type: ListType }) {
  const { solid, onSolid } = listColors[type];
  return (
    <View style={[styles.badge, { backgroundColor: solid }]}>
      <ListIcon type={type} color={onSolid} />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { width: 48, height: 48, borderRadius: radius.control, alignItems: 'center', justifyContent: 'center' },
});
