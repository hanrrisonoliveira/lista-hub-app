import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path, Rect, Text } from 'react-native-svg';

import { colors, fonts, listColors } from '@/utils/ui/theme';

const WHITE = colors.surface;
const { market, travel, home } = listColors;
const LINE = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

function Bread() {
  return (
    <G transform="rotate(14 150 120)">
      <Rect x={126} y={62} width={44} height={180} rx={22} fill="#E2A458" />
      <Path d="M152 62h-4c14 4 8 180 0 180c12 0 22-10 22-22V84c0-12-6-22-18-22Z" fill="#C98538" />
      <Path d="M134 100l24-12M134 130l26-13M134 160l26-13" stroke="#FBE0B0" strokeWidth={6} {...LINE} />
    </G>
  );
}

function Milk() {
  return (
    <>
      <Path d="M52 138l14-30h38l14 30v120H52Z" fill={WHITE} />
      <Path d="M96 108h8l14 30v120H96Z" fill="#D5DEEC" />
      <Rect x={66} y={92} width={38} height={17} rx={4} fill={travel.solid} />
      <Path d="M52 150h66v32H52Z" fill={travel.solid} />
      <Path d="M98 150h20v32H98Z" fill={travel.dark} />
      <Text x={84} y={172} fill={WHITE} fontSize={16} textAnchor="middle" fontFamily={fonts.bold}>leite</Text>
    </>
  );
}

function Banana() {
  return (
    <>
      <Path d="M186 206c-12-50 2-92 30-112l10 8c-12 30-8 66 12 104Z" fill={home.solid} />
      <Path d="M204 206c-8-46 0-80 18-106l4 2c-12 30-8 66 12 104Z" fill="#D4951A" />
      <Path d="M214 96l4-12 10 4-2 14Z" fill="#6B4A1B" />
    </>
  );
}

function Bag() {
  return (
    <>
      <Path d="M36 190H232L222 366H46Z" fill="#D9A56B" />
      <Path d="M180 190h52l-10 176h-38Z" fill="#BF8649" />
      <Path
        d="M36 190l16 10 16-10 16 10 16-10 16 10 16-10 16 10 16-10 16 10 16-10 16 10 20-10-2 22H38Z"
        fill="#E9BD88"
      />
      <Circle cx={112} cy={288} r={34} fill={market.solid} />
      <Path d="M97 289l11 11 20-23" stroke={WHITE} strokeWidth={8} {...LINE} />
    </>
  );
}

function ListSheet() {
  return (
    <G transform="translate(-9 0) rotate(5 290 220)">
      <Rect x={216} y={134} width={150} height={196} rx={20} fill="#16273F" opacity={0.35} />
      <Rect x={210} y={124} width={150} height={196} rx={20} fill={WHITE} />
      <Path d="M210 168v-24a20 20 0 0 1 20-20h110a20 20 0 0 1 20 20v24Z" fill={market.solid} />
      <Text x={226} y={153} fill={WHITE} fontSize={18} fontFamily={fonts.bold}>Mercado</Text>
      {['Pão', 'Leite', 'Tomate'].map((name, i) => (
        <Text key={name} x={262} y={201 + i * 38} fill={colors.text} fontSize={16} fontFamily={fonts.semibold}>
          {name}
        </Text>
      ))}
      <Circle cx={239} cy={195} r={11} fill={market.solid} />
      <Circle cx={239} cy={233} r={11} fill={market.solid} />
      <Path d="M234 195l4 4 7-8M234 233l4 4 7-8" stroke={WHITE} strokeWidth={2.6} {...LINE} />
      <Circle cx={239} cy={271} r={10} fill="none" stroke={market.solid} strokeWidth={2.5} />
      <Rect x={220} y={289} width={130} height={22} rx={8} fill={colors.totalBest} />
      <Text x={285} y={305} textAnchor="middle" fill={colors.text} fontSize={13} fontFamily={fonts.bold}>
        Super B compensa
      </Text>
    </G>
  );
}

function Tomatoes() {
  return (
    <>
      <Circle cx={252} cy={348} r={27} fill="#D6452B" />
      <Path d="M262 323a27 27 0 0 1-20 50a27 27 0 0 0 20-50Z" fill="#A93420" />
      <Path d="M252 326l-12-5 9-2 3-8 4 8 9 1-10 6Z" fill="#4E7D3A" />
      <Circle cx={303} cy={354} r={22} fill="#E0573A" />
      <Path d="M311 334a22 22 0 0 1-17 40a22 22 0 0 0 17-40Z" fill="#B53C24" />
      <Path d="M303 336l-10-4 8-2 2-6 3 6 8 1-8 5Z" fill="#4E7D3A" />
    </>
  );
}

/** Ocupa todo o topo. Em telas largas, o desenho fica no centro e a bancada continua até as bordas. */
export function GroceriesArt() {
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="Sacola de compras com pão, leite, banana e tomates ao lado de uma lista com itens marcados"
      style={styles.art}>
      <Svg width="100%" height="100%" viewBox="0 0 390 400" preserveAspectRatio="xMidYMax meet">
        <Circle cx={205} cy={225} r={172} fill="#38588A" />
        <Path d="M-1000 352H1390V400H-1000Z" fill="#21375A" />
        <Bread />
        <Milk />
        <Banana />
        <Bag />
        <ListSheet />
        <Tomatoes />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({ art: { flex: 1 } });
