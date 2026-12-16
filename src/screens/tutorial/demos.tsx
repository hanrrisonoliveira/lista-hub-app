import { type ReactNode, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Icon } from '@/components/icon';
import { ItemTabs, type ItemView } from '@/components/item-tabs';
import { StoreTotals } from '@/components/store-totals';
import { Txt } from '@/components/txt';
import { CATEGORIES, categorize, CATEGORY_LABELS } from '@/utils/lists/categorize';
import type { StoreNames } from '@/utils/lists/list-types';
import { formatMoney, speakMoney } from '@/utils/prices/money';
import { parsePastedItems } from '@/utils/lists/parse-pasted-items';
import { parseQuickAdd, type QuickAdd } from '@/utils/lists/parse-quick-add';
import { colors, fonts, listColors, radius, space } from '@/utils/ui/theme';
import { itemAmount } from '@/utils/lists/units';

// Os exemplos usam as mesmas regras do app, para nunca mostrarem algo que ele não faz.

const { market } = listColors;

function DemoCard({ header, children }: { header?: ReactNode; children?: ReactNode }) {
  return (
    <View style={styles.card}>
      {header ? <View style={styles.header}>{header}</View> : null}
      {children}
    </View>
  );
}

const ListName = () => <Txt variant="cardTitle" color={market.onSolid}>Compras da semana</Txt>;

function Chip({ label, disabled = false, onPress }: { label: string; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, (disabled || pressed) && styles.faded]}>
      <Txt variant="strong" color={market.dark}>{label}</Txt>
    </Pressable>
  );
}

function Row({ item, checked = false }: { item: QuickAdd; checked?: boolean }) {
  return (
    <View style={styles.row}>
      <View style={[styles.mark, checked && styles.checked]}>
        {checked ? <Icon name="check-bold" size={16} color={market.onSolid} /> : null}
      </View>
      <Txt variant="item" color={checked ? colors.textMuted : colors.text} style={[styles.name, checked && styles.done]}>
        {item.name}
      </Txt>
      <Txt color={colors.textMuted}>{itemAmount('market', item)}</Txt>
    </View>
  );
}

const PHRASES = ['2 kg de batata', '1 dúzia de ovos', '3 litros de leite'];

export function AddDemo() {
  const [added, setAdded] = useState<string[]>([]);
  return (
    <>
      <Txt variant="strong" color={colors.brand}>Toque para adicionar:</Txt>
      <View style={styles.chips}>
        {PHRASES.map((text) => (
          <Chip key={text} label={text} disabled={added.includes(text)} onPress={() => setAdded([...added, text])} />
        ))}
      </View>
      <DemoCard header={<ListName />}>
        <View accessibilityLiveRegion="polite">
          <Row item={parseQuickAdd('1 pacote de café')} />
          {added.map((text) => (
            <Animated.View key={text} entering={FadeInDown.duration(300)}>
              <Row item={parseQuickAdd(text)} />
            </Animated.View>
          ))}
        </View>
      </DemoCard>
    </>
  );
}

const STORES: StoreNames = ['Super A', 'Super B', 'Super C'];

export function PricesDemo() {
  const [sale, setSale] = useState(false);
  const items: { name: string; quantity: number; prices: [number, number, number] }[] = [
    { name: 'Arroz, 5 kg', quantity: 1, prices: [2490, 2590, 2390] },
    { name: 'Café', quantity: 1, prices: [1890, 1650, sale ? 1290 : 1990] },
    { name: 'Leite', quantity: 1, prices: [549, 499, 590] },
  ];
  return (
    <>
      <View style={styles.chips}>
        <Chip label={sale ? 'Voltar ao preço anterior' : 'E se o café baixar no Super C?'} onPress={() => setSale(!sale)} />
      </View>
      <DemoCard header={<StoreTotals storeNames={STORES} items={items} />}>
        {items.map(({ name, prices }) => {
          const lowest = Math.min(...prices);
          const spoken = prices.map((p, i) => `${STORES[i]}, ${speakMoney(p)}${p === lowest ? ', menor preço' : ''}`);
          return (
            <View key={name} accessible accessibilityLabel={`${name}. ${spoken.join('. ')}`} style={styles.priced}>
              <Txt variant="item">{name}</Txt>
              <View style={styles.prices}>
                {prices.map((price, i) => (
                  <View key={i} style={[styles.price, price === lowest && styles.best]}>
                    <Txt numberOfLines={1} adjustsFontSizeToFit style={price === lowest && styles.bestText}>
                      {formatMoney(price)}
                    </Txt>
                  </View>
                ))}
              </View>
            </View>
          );
        })}
      </DemoCard>
    </>
  );
}

const SHOPPING = [...PHRASES, '1 pacote de café'].map((text) => parseQuickAdd(text));

export function CheckDemo() {
  const [view, setView] = useState<ItemView>('pending');
  const [checked, setChecked] = useState<string[]>([SHOPPING[0].name]);
  const inCart = view === 'done';
  const visible = SHOPPING.filter(({ name }) => checked.includes(name) === inCart);
  const toggle = (name: string) => setChecked(inCart ? checked.filter((n) => n !== name) : [...checked, name]);

  return (
    <>
      <Txt variant="strong" color={colors.brand}>Toque nos itens para marcar:</Txt>
      <DemoCard header={<ListName />}>
        <ItemTabs
          type="market"
          view={view}
          pending={SHOPPING.length - checked.length}
          done={checked.length}
          onChange={setView}
        />
        {visible.map((item) => (
          <Pressable
            key={item.name}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: inCart }}
            accessibilityLabel={`${item.name}, ${itemAmount('market', item)}`}
            onPress={() => toggle(item.name)}>
            <Row item={item} checked={inCart} />
          </Pressable>
        ))}
        {visible.length === 0 ? (
          <Txt color={colors.textMuted} style={styles.empty}>
            {inCart ? 'Nada no carrinho ainda.' : 'Tudo no carrinho. Boa compra!'}
          </Txt>
        ) : null}
      </DemoCard>
    </>
  );
}

const MESSAGE = '2 kg de batata\npão de forma\n1 dúzia de ovos\ndetergente';
const PASTED = parsePastedItems(MESSAGE, 'market').items;
const AISLES = CATEGORIES.map((category) => ({
  category,
  items: PASTED.filter(({ name }) => categorize(name) === category),
})).filter(({ items }) => items.length > 0);

export function PasteDemo() {
  const [pasted, setPasted] = useState(false);
  return (
    <>
      <View style={styles.message}>
        <Txt>{MESSAGE}</Txt>
      </View>
      <View style={styles.chips}>
        <Chip label={pasted ? 'Desfazer' : 'Colar na minha lista'} onPress={() => setPasted(!pasted)} />
      </View>
      {pasted ? (
        <Animated.View entering={FadeInDown.duration(300)} accessibilityLiveRegion="polite">
          <DemoCard>
            {AISLES.map(({ category, items }) => (
              <View key={category}>
                <Txt variant="support" color={market.dark} style={styles.aisle}>{CATEGORY_LABELS[category]}</Txt>
                {items.map((item) => <Row key={item.name} item={item} />)}
              </View>
            ))}
          </DemoCard>
        </Animated.View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.feature,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
  header: {
    padding: space.lg,
    borderBottomLeftRadius: radius.feature,
    borderBottomRightRadius: radius.feature,
    backgroundColor: market.solid,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    minHeight: 48,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderRadius: radius.control,
    justifyContent: 'center',
    backgroundColor: market.tint,
  },
  faded: { opacity: 0.45 },
  row: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  mark: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: market.solid,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checked: { backgroundColor: market.solid },
  name: { flex: 1 },
  done: { textDecorationLine: 'line-through' },
  priced: { paddingHorizontal: space.lg, paddingVertical: space.sm, gap: space.xs },
  prices: { flexDirection: 'row', gap: 6 },
  price: {
    flex: 1,
    alignItems: 'center',
    borderRadius: radius.price,
    backgroundColor: colors.priceNeutral,
    paddingHorizontal: space.xs,
    paddingVertical: 5,
  },
  best: { backgroundColor: colors.priceBest },
  bestText: { fontFamily: fonts.bold },
  empty: { padding: space.xl, textAlign: 'center' },
  message: {
    alignSelf: 'flex-start',
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderRadius: radius.card,
    borderBottomLeftRadius: space.xs,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  aisle: { paddingHorizontal: space.lg, paddingTop: space.md, fontFamily: fonts.bold },
});
