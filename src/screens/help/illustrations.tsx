import { type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { colors, listColors, radius } from '@/utils/ui/theme';

const { market, travel, tasks, home } = listColors;
const LINE = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const FADED = '#B9A3DC';

/** Desenhos decorativos: o título ao lado já diz o assunto. */
function Art({ background, children }: { background: string; children: ReactNode }) {
  return (
    <View style={[styles.art, { backgroundColor: background }]}>
      <Svg width={60} height={60} viewBox="0 0 60 60">{children}</Svg>
    </View>
  );
}

export const PricesArt = () => (
  <Art background={market.tint}>
    <Path fill={market.solid} d="M9 30h12v21H9zM24 22h12v29H24z" />
    <Path fill={colors.totalBest} d="M39 37h12v14H39z" />
    <Path d="M40 27l4 4 7-8" stroke={colors.text} strokeWidth={3} {...LINE} />
  </Art>
);

export const PasteArt = () => (
  <Art background={travel.tint}>
    <Rect x={13} y={11} width={34} height={40} rx={5} fill={colors.surface} />
    <Rect x={22} y={7} width={16} height={9} rx={3} fill={travel.solid} />
    <Path d="M20 25h20M20 33h15M20 41h18" stroke={travel.solid} strokeWidth={3} {...LINE} />
  </Art>
);

export const ReorderArt = () => (
  <Art background={tasks.tint}>
    <Rect x={13} y={9} width={38} height={11} rx={4} fill={FADED} />
    <Rect x={5} y={24} width={38} height={12} rx={4} fill={tasks.solid} />
    <Rect x={13} y={40} width={38} height={11} rx={4} fill={FADED} />
    <Path d="M51 25v10M47 32l4 4 4-4" stroke={colors.text} strokeWidth={2.5} {...LINE} />
  </Art>
);

export const ArchiveArt = () => (
  <Art background={home.tint}>
    <Path fill={home.solid} d="M10 15h40v12H10z" />
    <Path fill="#D4951A" d="M13 27h34v22H13z" />
    <Path d="M24 34h12" stroke={colors.text} strokeWidth={3.5} {...LINE} />
  </Art>
);

const styles = StyleSheet.create({
  art: { width: 60, height: 60, borderRadius: radius.control, overflow: 'hidden' },
});
