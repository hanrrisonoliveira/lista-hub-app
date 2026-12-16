import { StyleSheet, View } from 'react-native';

import { Txt } from '@/components/txt';
import { formatMoney } from '@/utils/prices/money';
import type { Receipt, ReceiptItem } from '@/utils/receipts/receipt';
import { guessStoreKind, STORE_KIND_LABELS } from '@/utils/receipts/store-kind';
import { formatQuantity, UNIT_LABELS } from '@/utils/lists/units';
import { colors, radius, space } from '@/utils/ui/theme';

/** O que foi lido da nota: loja, data, produtos com o preço pago e o total. */
export function ReceiptView({ receipt }: { receipt: Receipt }) {
  const { store, items } = receipt;
  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Txt variant="cardTitle" accessibilityRole="header">{store.name}</Txt>
        <Txt color={colors.textMuted}>
          {[store.address, store.district, store.city].filter(Boolean).join(' · ')}
        </Txt>
        <Txt color={colors.textMuted}>Compra em {formatIssuedAt(receipt.issuedAt)}</Txt>
      </View>

      {receipt.detail === 'summary' && receipt.discountCents > 0 ? (
        <Txt variant="support" color={colors.textMuted}>
          A Fazenda mandou só o resumo da nota: o desconto de {formatMoney(receipt.discountCents)} aparece no total, sem
          dizer em quais produtos.
        </Txt>
      ) : null}

      {receipt.detail === 'tabs' ? <FiscalCodes items={items} /> : null}

      <Txt variant="strong">
        {items.length} {items.length === 1 ? 'produto' : 'produtos'}
      </Txt>
      <View style={styles.card}>
        {items.map((item, index) => (
          <ItemRow
            key={`${index}-${item.name}`}
            item={item}
            detail={receipt.detail}
            last={index === items.length - 1}
          />
        ))}
      </View>

      <View style={styles.card}>
        {receipt.discountCents > 0 ? (
          <>
            <TotalLine label="Produtos" cents={receipt.totalCents} />
            <TotalLine label="Descontos" cents={-receipt.discountCents} />
          </>
        ) : null}
        <TotalLine label="Total pago" cents={receipt.paidCents} strong />
      </View>
    </View>
  );
}

function ItemRow({ item, detail, last }: { item: ReceiptItem; detail: Receipt['detail']; last: boolean }) {
  const unit = UNIT_LABELS[item.unit].short;
  const amount = `${formatQuantity(item.quantity)} ${unit}`;
  const discounted = !!item.discountCents;
  // Com mais de uma unidade (ou peso), o preço por medida ajuda a comparar.
  const showPerUnit = item.quantity !== 1;
  const perUnit = (cents: number) => (showPerUnit ? `${formatMoney(cents)}/${unit}` : null);
  // Com desconto, o preço por medida vai junto do preço e do pago; sem desconto, fica na linha da quantidade.
  const amountLine = !discounted && showPerUnit ? `${amount} · ${perUnit(item.unitPaidCents)}` : amount;
  return (
    <View style={[styles.item, !last && styles.divider]}>
      <View style={styles.row}>
        <View style={styles.rowText}>
          <Txt variant="item">{item.name}</Txt>
          <Txt variant="support" color={colors.textMuted}>
            {amountLine}
            {/* A versão resumida nunca traz o código; só a em abas diz quando falta. */}
            {detail === 'tabs' && !item.barcode ? ' · sem código de barras' : ''}
            {detail === 'tabs' ? ` · ${item.ncm ? `NCM ${item.ncm}` : 'sem NCM'}` : ''}
          </Txt>
        </View>
        {discounted ? null : <Txt variant="strong">{formatMoney(item.paidCents)}</Txt>}
      </View>
      {/* Com desconto: o preço cheio, o desconto e o que foi pago, nesta ordem. */}
      {discounted ? (
        <View style={styles.prices}>
          <PriceLine label="Preço" cents={item.totalCents} perUnit={perUnit(item.unitPriceCents)} />
          <PriceLine label="Desconto" cents={-(item.discountCents ?? 0)} />
          <PriceLine label="Pago" cents={item.paidCents} perUnit={perUnit(item.unitPaidCents)} strong />
        </View>
      ) : null}
    </View>
  );
}

/** Tela de teste: confere se o código fiscal (NCM) foi lido e o tipo de loja que ele indica. */
function FiscalCodes({ items }: { items: ReceiptItem[] }) {
  const withNcm = items.filter((item) => item.ncm).length;
  const guess = guessStoreKind(items.map((item) => item.ncm));
  return (
    <View style={styles.card}>
      <Txt variant="strong">Código fiscal (NCM)</Txt>
      <Txt color={colors.textMuted}>{`Lido em ${withNcm} de ${items.length} produtos.`}</Txt>
      <Txt color={colors.textMuted}>
        {guess.sure ? `Tipo da loja: ${STORE_KIND_LABELS[guess.kind]}.` : 'Tipo da loja: não deu para saber pela nota.'}
      </Txt>
    </View>
  );
}

type PriceLineProps = { label: string; cents: number; perUnit?: string | null; strong?: boolean };

/** "Preço   R$ 25,16 (R$ 62,90/kg)" */
function PriceLine({ label, cents, perUnit, strong }: PriceLineProps) {
  const variant = strong ? 'strong' : 'support';
  const color = strong ? colors.text : colors.textMuted;
  return (
    <View style={styles.total}>
      <Txt variant={variant} color={color}>{label}</Txt>
      <Txt variant={variant} color={color} style={styles.priceValue}>
        {signedMoney(cents)}
        {perUnit ? ` (${perUnit})` : ''}
      </Txt>
    </View>
  );
}

function signedMoney(cents: number): string {
  return cents < 0 ? `-${formatMoney(-cents)}` : formatMoney(cents);
}

function TotalLine({ label, cents, strong }: { label: string; cents: number; strong?: boolean }) {
  return (
    <View style={styles.total}>
      <Txt variant={strong ? 'strong' : 'body'}>{label}</Txt>
      <Txt variant={strong ? 'strong' : 'body'}>{signedMoney(cents)}</Txt>
    </View>
  );
}

/** "2026-11-25T20:41:59-03:00" vira "25/11/2026 às 20:41", no horário da própria nota. */
export function formatIssuedAt(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(iso);
  if (!match) return iso;
  const [, year, month, day, hour, minute] = match;
  return `${day}/${month}/${year} às ${hour}:${minute}`;
}

const styles = StyleSheet.create({
  container: { gap: space.md },
  card: { gap: space.xs, padding: space.lg, borderRadius: radius.card, backgroundColor: colors.surface },
  item: { gap: space.xs, paddingVertical: space.sm },
  row: { flexDirection: 'row', gap: space.md },
  prices: { gap: 2, paddingLeft: space.md },
  priceValue: { flexShrink: 1, textAlign: 'right' },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  rowText: { flex: 1, gap: 2 },
  total: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
});
