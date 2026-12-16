import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Txt } from '@/components/txt';
import { formatMoney } from '@/utils/prices/money';
import type { Receipt } from '@/utils/receipts/receipt';
import { colors, fonts, listColors, radius, space } from '@/utils/ui/theme';

import { formatIssuedAt, ItemRow } from './receipt-view';

const { solid, tint, dark } = listColors.market;

type Props = {
  receipt: Receipt;
  /** Nome que a pessoa usa para a loja, ou o da nota quando ela é nova. */
  storeName: string;
  newStore: boolean;
  /** A mistura dos produtos não parece de mercado. */
  notMarket: boolean;
  onSave: () => void;
  onDiscard: () => void;
};

/** "Nota lida": a loja, os números da compra e os produtos, com "Salvar" e "Não salvar". */
export function ReceiptSummary({ receipt, storeName, newStore, notMarket, onSave, onDiscard }: Props) {
  const { store, items } = receipt;
  return (
    <View style={styles.container}>
      {/* No topo, para a pessoa saber antes de percorrer a lista de produtos. */}
      {notMarket ? (
        <View style={styles.warning} accessibilityRole="alert">
          <Txt variant="strong">Essa nota não parece ser de mercado.</Txt>
          <Txt variant="support">Usar os preços mesmo assim? Você escolhe se a loja entra nesta lista no próximo passo.</Txt>
        </View>
      ) : null}
      <View style={styles.card}>
        <View style={styles.titleRow}>
          <Txt variant="cardTitle" accessibilityRole="header" style={styles.fill}>{storeName}</Txt>
          {newStore ? (
            <View style={styles.tag}>
              <Txt variant="small" color={dark} style={styles.tagText}>Loja nova</Txt>
            </View>
          ) : null}
        </View>
        <Txt variant="support" color={colors.textMuted}>
          {[store.address, store.city, formatIssuedAt(receipt.issuedAt)].filter(Boolean).join(' · ')}
        </Txt>
        <View style={styles.numbers}>
          <Figure label="Produtos" value={String(items.length)} />
          <Figure label="Descontos" value={formatMoney(receipt.discountCents)} />
          <Figure label="Você pagou" value={formatMoney(receipt.paidCents)} />
        </View>
      </View>

      <View style={styles.card}>
        {items.map((item, index) => (
          <ItemRow key={`${index}-${item.name}`} item={item} detail={receipt.detail} last={index === items.length - 1} />
        ))}
      </View>

      <Txt variant="support" color={colors.textMuted}>
        Ao salvar, os preços pagos passam a valer nas suas listas. A nota fica guardada na sua conta.
      </Txt>
      <View style={styles.actions}>
        <Button label="Salvar" background={solid} onPress={onSave} />
        <Button label="Não salvar" background="transparent" color={dark} onPress={onDiscard} />
      </View>
    </View>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.number} accessible>
      <Txt variant="small" color={colors.textMuted}>{label}</Txt>
      <Txt variant="strong" numberOfLines={1} adjustsFontSizeToFit>{value}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: space.lg },
  card: { gap: space.xs, padding: space.lg, borderRadius: radius.card, backgroundColor: colors.surface },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  fill: { flex: 1 },
  tag: { borderRadius: radius.price, paddingHorizontal: 10, paddingVertical: 2, backgroundColor: tint },
  tagText: { fontFamily: fonts.bold },
  numbers: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.sm },
  number: { flexGrow: 1, flexBasis: 90, padding: space.sm, borderRadius: radius.price, backgroundColor: colors.priceNeutral },
  warning: { gap: space.xs, padding: space.md, borderRadius: radius.control, backgroundColor: colors.priceBest },
  actions: { gap: space.sm },
});
