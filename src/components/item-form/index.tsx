import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Chips } from '@/components/chips';
import { Field } from '@/components/field';
import { Sheet } from '@/components/sheet';
import { showUndo } from '@/components/toast';
import { Txt } from '@/components/txt';
import { useAppStore, useReceiptStore } from '@/hooks/use-app-store';
import { usePaidPrices } from '@/hooks/use-paid-prices';
import { Icon } from '@/components/icon';
import { CATEGORIES, CATEGORY_LABELS, categorize, type Category } from '@/utils/lists/categorize';
import { slotsInUse } from '@/utils/lists/list-selectors';
import type { Item, List, Prices, StoreNames } from '@/utils/lists/list-types';
import { formatAmount, formatMoneyInput, parseMoney } from '@/utils/prices/money';
import type { QuickAdd } from '@/utils/lists/parse-quick-add';
import { colors, listColors, radius, space } from '@/utils/ui/theme';
import { formatQuantity, parseQuantity, UNIT_LABELS, UNITS, type Unit } from '@/utils/lists/units';
import {
  EMPTY_RECEIPT_DATA,
  formatPaidDay,
  linkProduct,
  paidPrice,
  rankProducts,
  storeProducts,
  unlinkProduct,
  type ProductLink,
  type StoreProduct,
} from '@/utils/receipts/receipt-data';

import { DueField } from './due-field';
import { ProductPicker } from './product-picker';

const UNIT_OPTIONS = UNITS.map((value) => ({ value, label: UNIT_LABELS[value].long }));
const CATEGORY_OPTIONS = CATEGORIES.map((value) => ({ value, label: CATEGORY_LABELS[value] }));

const replaceAt = (values: string[], index: number, value: string) => values.map((v, i) => (i === index ? value : v));

/** Escolha feita no formulário, por coluna: um produto da nota, ou `null` para tirar o vínculo. Vale ao salvar. */
type LinkChoices = Record<number, StoreProduct | null>;

/** Os vínculos como ficam depois de salvar, para o formulário já mostrar o preço da escolha. */
function applyChoices(links: Record<string, ProductLink>, name: string, storeIds: (string | null)[], choices: LinkChoices) {
  let data = { ...EMPTY_RECEIPT_DATA, links };
  for (const [slot, choice] of Object.entries(choices)) {
    const storeId = storeIds[Number(slot)];
    if (!storeId) continue;
    data = choice ? linkProduct(data, name, storeId, choice) : unlinkProduct(data, name, storeId);
  }
  return data.links;
}

type Props = {
  list: List;
  /** Item existente para editar, ou o que foi digitado para adicionar. */
  source: { item: Item } | { draft: QuickAdd };
  onClose: () => void;
  onSaved: () => void;
};

export function ItemForm({ list, source, onClose, onSaved }: Props) {
  const item = 'item' in source ? source.item : null;
  const initial = 'item' in source ? source.item : source.draft;
  const theme = listColors[list.type];
  const isMarket = list.type === 'market';
  const isTask = list.type === 'tasks';

  const overrides = useAppStore((s) => s.categoryOverrides);
  const [name, setName] = useState(initial.name);
  const [quantity, setQuantity] = useState(formatQuantity(initial.quantity));
  const [unit, setUnit] = useState<Unit>(initial.unit);
  const [stores, setStores] = useState<string[]>([...list.storeNames]);
  const [prices, setPrices] = useState<string[]>(
    item ? item.prices.map((p) => (p === null ? '' : formatAmount(p))) : ['', '', ''],
  );
  const [chosenCategory, setChosenCategory] = useState<Category | null>(item?.category ?? null);
  const [note, setNote] = useState(item?.note ?? '');
  const [dueOn, setDueOn] = useState(item?.dueOn ?? null);
  const [submitted, setSubmitted] = useState(false);

  // Preços das notas: só aparecem nas colunas ligadas a uma loja, e só com conta (sem conta não há notas).
  const paid = usePaidPrices();
  const receipts = useReceiptStore((s) => s.receipts);
  const [choices, setChoices] = useState<LinkChoices>({});
  const [picking, setPicking] = useState<{ slot: number; query: string; picked: StoreProduct | null } | null>(null);
  const storeIds = [0, 1, 2].map((i) => list.storeIds?.[i] ?? null);
  const linkName = name.trim() || initial.name;
  const links = applyChoices(paid.links, linkName, storeIds, choices);
  const paidAt = (slot: number) => {
    const storeId = storeIds[slot];
    return storeId ? paidPrice({ name: linkName, barcode: item?.barcode ?? null }, storeId, paid.index, links) : undefined;
  };

  const snapshot = JSON.stringify([name, quantity, unit, stores, prices, chosenCategory, note, dueOn, choices]);
  const [untouched] = useState(snapshot);

  const category = chosenCategory ?? categorize(name, overrides);
  const parsedQuantity = parseQuantity(quantity);
  const parsedPrices = prices.map(parseMoney);
  const nameError = submitted && !name.trim() ? 'Informe o nome.' : null;
  const quantityError = submitted && parsedQuantity === null ? 'Use um número maior que zero.' : null;

  const invalid = !name.trim() || parsedQuantity === null || parsedPrices.some((p) => !p.ok);

  const save = () => {
    setSubmitted(true);
    if (invalid) return;

    const draft = {
      name,
      quantity: parsedQuantity,
      unit,
      note: note.trim(),
      dueOn,
      category,
      prices: parsedPrices.map((p) => (p.ok ? p.cents : null)) as Prices,
    };
    const { addItem, updateItem, setStoreNames } = useAppStore.getState();
    if (isMarket && stores.some((s, i) => s !== list.storeNames[i])) setStoreNames(list.id, stores as StoreNames);
    if (item) updateItem(item.id, draft);
    else addItem(list.id, draft);
    const receiptStore = useReceiptStore.getState();
    for (const [slot, choice] of Object.entries(choices)) {
      const storeId = storeIds[Number(slot)];
      if (!storeId) continue;
      if (choice) receiptStore.linkProduct(name, storeId, choice);
      else receiptStore.unlinkProduct(name, storeId);
    }
    onSaved();
  };

  const remove = () => {
    if (!item) return;
    const { setItemDeleted } = useAppStore.getState();
    setItemDeleted(item.id, true);
    onClose();
    showUndo(`${item.name} saiu da lista`, () => setItemDeleted(item.id, false));
  };

  const title = isTask ? (item ? 'Editar tarefa' : 'Nova tarefa') : item ? 'Editar item' : 'Adicionar item';

  if (picking) {
    const storeId = storeIds[picking.slot] ?? '';
    // Só os da mesma medida do item: um produto por kg não dá preço a um item por unidade.
    const sameUnit = storeProducts(receipts, storeId).filter((product) => product.unit === unit);
    const products = rankProducts(linkName, sameUnit, picking.query);
    const back = () => setPicking(null);
    return (
      <Sheet
        title={`Qual produto da nota é ${linkName}?`}
        onClose={back}
        footer={
          <View style={styles.group}>
            <Button
              label="Vincular ao produto escolhido"
              disabled={!picking.picked}
              background={picking.picked ? theme.solid : colors.border}
              color={picking.picked ? theme.onSolid : colors.textMuted}
              onPress={() => {
                setChoices({ ...choices, [picking.slot]: picking.picked });
                back();
              }}
            />
            <Button label="Voltar para o item" background="transparent" color={theme.dark} onPress={back} />
          </View>
        }>
        <ProductPicker
          storeName={stores[picking.slot]}
          products={products}
          query={picking.query}
          onQuery={(query) => setPicking({ ...picking, query })}
          picked={picking.picked}
          onPick={(picked) => setPicking({ ...picking, picked })}
          onUnlink={
            paidAt(picking.slot)
              ? () => {
                  setChoices({ ...choices, [picking.slot]: null });
                  back();
                }
              : null
          }
        />
      </Sheet>
    );
  }

  const anyPaid = [0, 1, 2].some((i) => slotsInUse(list).includes(i) && prices[i] === '' && paidAt(i));

  return (
    <Sheet
      title={title}
      onClose={onClose}
      dirty={snapshot !== untouched}
      footer={
        <View style={styles.group}>
          {submitted && invalid ? (
            <Txt variant="support" color={colors.danger} accessibilityLiveRegion="polite">
              Confira os campos marcados em vermelho.
            </Txt>
          ) : null}
          <Button
            label={item ? 'Salvar' : 'Adicionar à lista'}
            onPress={save}
            background={theme.solid}
            color={theme.onSolid}
          />
        </View>
      }>
      <Field
        label={isTask ? 'Tarefa' : isMarket ? 'Produto' : 'Item'}
        value={name}
        onChangeText={setName}
        maxLength={120}
        autoFocus={!item && !name}
        error={nameError}
      />

      {isTask ? null : (
        <View style={styles.group}>
          <Field
            label="Quantidade"
            value={quantity}
            onChangeText={setQuantity}
            keyboardType="decimal-pad"
            selectTextOnFocus
            error={quantityError}
          />
          {isMarket ? <Chips label="Medida" options={UNIT_OPTIONS} selected={unit} onSelect={setUnit} /> : null}
        </View>
      )}

      {isMarket ? (
        <View style={styles.group}>
          <Txt variant="strong" accessibilityRole="header">{`Preço por ${UNIT_LABELS[unit].long}`}</Txt>
          {/* Coluna fora da comparação não aparece; o preço guardado nela continua como estava. */}
          {stores.map((store, i) => {
            if (!slotsInUse(list).includes(i)) return null;
            const fromReceipt = prices[i] === '' ? paidAt(i) : undefined;
            const storeId = storeIds[i];
            const canLink =
              !fromReceipt && prices[i] === '' && storeId && storeProducts(receipts, storeId).some((p) => p.unit === unit);
            const openPicker = () => setPicking({ slot: i, query: '', picked: null });
            return (
              <View key={i} style={styles.group}>
                <View style={styles.priceRow}>
                  <View style={styles.store}>
                    <Field
                      accessibilityLabel={`Nome do supermercado ${i + 1}`}
                      value={store}
                      onChangeText={(text) => setStores(replaceAt(stores, i, text))}
                      maxLength={60}
                      selectTextOnFocus
                    />
                  </View>
                  <View style={styles.price}>
                    <Field
                      accessibilityLabel={`Preço no ${store || `supermercado ${i + 1}`}`}
                      prefix="R$"
                      placeholder={fromReceipt ? `${formatAmount(fromReceipt.cents)}, da nota` : '0,00'}
                      value={prices[i]}
                      onChangeText={(text) => setPrices(replaceAt(prices, i, formatMoneyInput(text, prices[i])))}
                      keyboardType="decimal-pad"
                      error={submitted && !parsedPrices[i].ok ? 'Ex.: 7,90' : null}
                    />
                  </View>
                </View>
                {fromReceipt ? (
                  <View style={styles.paidRow}>
                    <Txt variant="small" color={colors.textMuted} style={styles.fill}>
                      {`pago em ${formatPaidDay(fromReceipt.paidAt)} · ${fromReceipt.name}`}
                    </Txt>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Trocar o produto da nota do ${store}`}
                      onPress={openPicker}
                      style={styles.swap}>
                      <Txt variant="strong" color={theme.dark}>Trocar</Txt>
                    </Pressable>
                  </View>
                ) : canLink ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Vincular a um produto da nota do ${store}`}
                    onPress={openPicker}
                    style={[styles.link, { backgroundColor: theme.tint }]}>
                    <Icon name="link-variant" size={20} color={theme.dark} />
                    <Txt variant="strong" color={theme.dark}>Vincular a um produto da nota</Txt>
                  </Pressable>
                ) : null}
              </View>
            );
          })}
          <Txt variant="support" color={colors.textMuted}>
            Toque no nome para trocar o supermercado. Se ainda não souber um preço, deixe em branco.
          </Txt>
          {anyPaid ? (
            <Txt variant="support" color={colors.textMuted}>O preço que você digitar sempre vale mais que o da nota.</Txt>
          ) : null}
        </View>
      ) : null}

      {isMarket ? (
        <View style={styles.group}>
          <Txt variant="strong">{`Corredor: ${CATEGORY_LABELS[category]}`}</Txt>
          <Chips label="Corredor" options={CATEGORY_OPTIONS} selected={category} onSelect={setChosenCategory} />
        </View>
      ) : null}

      {isTask ? <DueField value={dueOn} onChange={setDueOn} color={theme.solid} /> : null}

      <Field
        label="Observação (opcional)"
        value={note}
        onChangeText={setNote}
        maxLength={500}
        placeholder={list.type === 'pharmacy' ? 'Ex.: 1 comprimido de 8 em 8 horas' : undefined}
      />

      {item ? (
        <Pressable accessibilityRole="button" onPress={remove} style={styles.remove}>
          <Txt variant="strong" color={colors.danger}>Remover da lista</Txt>
        </Pressable>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.sm },
  priceRow: { flexDirection: 'row', gap: space.sm },
  store: { flex: 3 },
  price: { flex: 2 },
  remove: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  fill: { flex: 1 },
  paidRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  swap: { minHeight: 44, paddingHorizontal: space.xs, justifyContent: 'center' },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 44,
    paddingHorizontal: space.md,
    borderRadius: radius.control,
  },
});
