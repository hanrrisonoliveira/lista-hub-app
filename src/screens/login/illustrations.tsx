import { type ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Rect, Text } from 'react-native-svg';

import { colors, fonts, type ListColors, listColors } from '@/utils/ui/theme';

const { market, pharmacy, tasks, home, travel } = listColors;
const WHITE = colors.surface;
const LINE = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

type ArtProps = { label: string; width: number; height: number; children: ReactNode };

function Art({ label, width, height, children }: ArtProps) {
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      style={{ width: '100%', aspectRatio: width / height }}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`}>{children}</Svg>
    </View>
  );
}

function Phone() {
  return (
    <>
      <Path d="M62 130V34a14 14 0 0 1 14-14h48a14 14 0 0 1 14 14v96Z" fill={colors.text} />
      <Path d="M68 130V35a9 9 0 0 1 9-9h46a9 9 0 0 1 9 9v95Z" fill={WHITE} />
      <Path d="M68 54V35a9 9 0 0 1 9-9h46a9 9 0 0 1 9 9v19Z" fill={market.solid} />
      {[70, 92, 114].map((y) => <Circle key={y} cx={80} cy={y} r={6} fill={market.solid} />)}
      <Path d="M93 70h30M93 92h22M93 114h27" stroke="#AAB2C0" strokeWidth={6} {...LINE} />
    </>
  );
}

export function PhonesArt() {
  return (
    <Art label="Listas passando de um celular para outro com segurança" width={350} height={130}>
      <Rect width={350} height={130} rx={20} fill={travel.tint} />
      <Path d="M140 62H212" stroke={colors.brand} strokeWidth={4} strokeDasharray="1 11" {...LINE} />
      <Phone />
      <G x={150}><Phone /></G>
      <Circle cx={175} cy={62} r={26} fill={colors.brand} />
      <Path d="M175 47l13 5v10c0 8-6 13-13 16-7-3-13-8-13-16V52Z" fill={WHITE} />
      <Path d="M169 62l5 5 8-9" stroke={colors.brand} strokeWidth={3} {...LINE} />
    </Art>
  );
}

export function EnvelopeArt() {
  return (
    <Art label="Envelope com um código dentro" width={350} height={160}>
      <Rect width={350} height={160} rx={20} fill={market.tint} />
      <Path d="M105 70L175 24l70 46v66a10 10 0 0 1-10 10H115a10 10 0 0 1-10-10Z" fill={market.dark} />
      <Rect x={122} y={34} width={106} height={84} rx={8} fill={WHITE} />
      {[137, 152, 167, 182, 197, 212].map((x) => <Circle key={x} cx={x} cy={62} r={5} fill={colors.text} />)}
      <Path d="M105 72l70 46 70-46v64a10 10 0 0 1-10 10H115a10 10 0 0 1-10-10Z" fill={market.solid} />
      <Path d="M110 141l48-32M240 141l-48-32" stroke={market.dark} strokeWidth={3} {...LINE} />
    </Art>
  );
}

function Card({ y, color, name, children }: { y: number; color: ListColors; name: string; children: ReactNode }) {
  return (
    <>
      <Rect x={90} y={y} width={210} height={66} rx={16} fill={color.tint} />
      <Rect x={102} y={y + 12} width={42} height={42} rx={12} fill={color.solid} />
      {children}
      <Text x={158} y={y + 39} fill={colors.text} fontFamily={fonts.bold} fontSize={19}>{name}</Text>
    </>
  );
}

export function CardsArt() {
  return (
    <Art label="Cartões de listas guardados e marcados como prontos" width={390} height={320}>
      <Circle cx={195} cy={165} r={140} fill="#7F60B5" />
      <G transform="rotate(-7 195 100)">
        <Card y={62} color={home} name="Casa">
          <Path d="M112 96l11-10 11 10v11h-22Z" stroke={home.onSolid} strokeWidth={2.5} {...LINE} />
        </Card>
      </G>
      <G transform="rotate(4 195 160)">
        <Card y={132} color={pharmacy} name="Farmácia">
          <Path d="M123 154v22M112 165h22" stroke={WHITE} strokeWidth={4} {...LINE} />
        </Card>
      </G>
      <G transform="rotate(-2 195 235)">
        <Card y={204} color={market} name="Mercado">
          <Path d="M110 226h5l4 17h14l3-12h-19" stroke={WHITE} strokeWidth={2.5} {...LINE} />
          <Circle cx={121} cy={249} r={2.5} fill={WHITE} />
          <Circle cx={131} cy={249} r={2.5} fill={WHITE} />
        </Card>
      </G>
      <Circle cx={298} cy={226} r={33} fill={WHITE} />
      <Path d="M284 227l10 10 19-22" stroke={tasks.solid} strokeWidth={7} {...LINE} />
    </Art>
  );
}
