import { Pressable, StyleSheet, View } from 'react-native';

import { Field } from '@/components/field';
import { Txt } from '@/components/txt';
import { UNIT_LABELS } from '@/utils/lists/units';
import { formatMoney } from '@/utils/prices/money';
import { formatPaidDay, type StoreProduct } from '@/utils/receipts/receipt-data';
import { colors, listColors, radius, space } from '@/utils/ui/theme';

const { solid, dark } = listColors.market;

type Props = {
  storeName: string;
  /** Já em ordem: os mais parecidos com o item primeiro. */
  products: StoreProduct[];
  query: string;
  onQuery: (text: string) => void;
  picked: StoreProduct | null;
  onPick: (product: StoreProduct) => void;
  /** O item já tem um produto desta loja: dá para tirar o vínculo. */
  onUnlink: (() => void) | null;
};

const productId = (p: StoreProduct) => p.barcode ?? `code:${p.storeCode}`;

/** "Vincular a um produto da nota": os produtos das notas da loja, com busca. */
export function ProductPicker({ storeName, products, query, onQuery, picked, onPick, onUnlink }: Props) {
  return (
    <View style={styles.container}>
      <Txt color={colors.textMuted}>
        {`Produtos das suas notas do ${storeName}. Depois de vincular, as próximas notas trazem o preço sozinhas.`}
      </Txt>
      <Field
        label="Buscar produto da nota"
        placeholder="Ex.: refri, cola"
        value={query}
        onChangeText={onQuery}
        autoCorrect={false}
        returnKeyType="search"
      />

      <View style={styles.list} accessibilityRole="radiogroup">
        {products.length === 0 ? (
          <Txt color={colors.textMuted} style={styles.empty}>{`Nenhum produto com esse nome nas notas do ${storeName}.`}</Txt>
        ) : null}
        {products.map((product, index) => {
          const on = picked !== null && productId(picked) === productId(product);
          const price = `${formatMoney(product.cents)}${product.unit === 'unit' ? '' : `/${UNIT_LABELS[product.unit].short}`}`;
          const detail = `${price} · pago em ${formatPaidDay(product.paidAt)}`;
          return (
            <Pressable
              key={productId(product)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${product.name}. ${detail}`}
              onPress={() => onPick(product)}
              style={[styles.row, index < products.length - 1 && styles.divider]}>
              <View style={[styles.ring, on && styles.ringOn]}>{on ? <View style={styles.dot} /> : null}</View>
              <View style={styles.fill}>
                <Txt variant="item">{product.name}</Txt>
                <Txt variant="support" color={colors.textMuted}>{detail}</Txt>
              </View>
            </Pressable>
          );
        })}
      </View>

      {onUnlink ? (
        <Pressable accessibilityRole="button" onPress={onUnlink} style={styles.unlink}>
          <Txt variant="strong" color={dark}>Não é nenhum destes: tirar o vínculo</Txt>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: space.md },
  list: { paddingHorizontal: space.md, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 60, paddingVertical: space.sm },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  fill: { flex: 1 },
  empty: { paddingVertical: space.lg },
  ring: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.inputBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringOn: { borderColor: solid },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: solid },
  unlink: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
});
