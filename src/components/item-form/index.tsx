import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Chips } from '@/components/chips';
import { Field } from '@/components/field';
import { Sheet } from '@/components/sheet';
import { showUndo } from '@/components/toast';
import { Txt } from '@/components/txt';
import { useAppStore } from '@/hooks/use-app-store';
import { catalog, catalogStoreIds, findProduct, searchCatalog, type CatalogProduct } from '@/utils/catalog';
import { CATEGORIES, CATEGORY_LABELS, categorize, type Category } from '@/utils/categorize';
import type { Item, List, Prices, StoreNames } from '@/utils/list-types';
import { formatAmount, formatMoney, formatMoneyInput, parseMoney } from '@/utils/money';
import type { QuickAdd } from '@/utils/parse-quick-add';
import { colors, listColors, radius, space } from '@/utils/theme';
import { formatQuantity, parseQuantity, UNIT_LABELS, UNITS, type Unit } from '@/utils/units';

import { DueField } from './due-field';

const UNIT_OPTIONS = UNITS.map((value) => ({ value, label: UNIT_LABELS[value].long }));
const CATEGORY_OPTIONS = CATEGORIES.map((value) => ({ value, label: CATEGORY_LABELS[value] }));

const replaceAt = (values: string[], index: number, value: string) => values.map((v, i) => (i === index ? value : v));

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
  const [barcode, setBarcode] = useState(item?.barcode ?? null);

  const snapshot = JSON.stringify([name, quantity, unit, stores, prices, chosenCategory, note, dueOn, barcode]);
  const [untouched] = useState(snapshot);

  const category = chosenCategory ?? categorize(name, overrides);
  const parsedQuantity = parseQuantity(quantity);
  const parsedPrices = prices.map(parseMoney);
  const nameError = submitted && !name.trim() ? 'Informe o nome.' : null;
  const quantityError = submitted && parsedQuantity === null ? 'Use um número maior que zero.' : null;

  const invalid = !name.trim() || parsedQuantity === null || parsedPrices.some((p) => !p.ok);

  // Catálogo de produtos: só existe na demonstração por enquanto (PLANEJAMENTO.md, fase 6).
  const product = isMarket ? findProduct(catalog, barcode) : null;
  const suggestions = isMarket && !product ? searchCatalog(catalog, name) : [];
  const storeIds = list.storeIds ?? (catalog ? catalogStoreIds(catalog) : null);
  const sitePrice = (slot: number) => {
    const storeId = storeIds?.[slot];
    const site = product && storeId ? product.prices[storeId] : undefined;
    return site && site.unit === unit ? site : null;
  };
  const hasSitePrice = [0, 1, 2].some((slot) => sitePrice(slot) && !prices[slot]);

  const choose = (chosen: CatalogProduct) => {
    setName(chosen.name);
    setUnit('unit');
    setBarcode(chosen.barcode);
    // Na primeira escolha, as colunas passam a ser as lojas do catálogo.
    if (!list.storeIds && catalog) {
      setStores(stores.map((store, i) => catalog?.stores[i]?.name ?? store));
    }
  };
  const rename = (text: string) => {
    setName(text);
    // Mudou o nome: o produto escolhido deixa de valer.
    if (product && text !== product.name) setBarcode(null);
  };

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
      ...(barcode || item?.barcode !== undefined ? { barcode } : {}),
    };
    const { addItem, updateItem, setStoreNames, setStoreIds } = useAppStore.getState();
    if (isMarket && stores.some((s, i) => s !== list.storeNames[i])) setStoreNames(list.id, stores as StoreNames);
    if (product && !list.storeIds && storeIds) setStoreIds(list.id, storeIds);
    if (item) updateItem(item.id, draft);
    else addItem(list.id, draft);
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
        onChangeText={rename}
        maxLength={120}
        autoFocus={!item && !name}
        error={nameError}
      />

      {suggestions.length > 0 ? (
        <View style={styles.suggestions}>
          <Txt variant="support" color={colors.textMuted}>Produtos com preço no site</Txt>
          {suggestions.map((suggestion) => (
            <Pressable
              key={suggestion.barcode}
              accessibilityRole="button"
              accessibilityLabel={`Escolher ${suggestion.name}`}
              onPress={() => choose(suggestion)}
              style={({ pressed }) => [styles.suggestion, pressed && styles.pressed]}>
              <Txt>{suggestion.name}</Txt>
              <Txt variant="small" color={colors.textMuted}>
                {(catalog?.stores ?? [])
                  .map((store) => {
                    const site = suggestion.prices[store.id];
                    return site ? `${store.name} ${formatMoney(site.cents)}` : null;
                  })
                  .filter(Boolean)
                  .join(' · ')}
              </Txt>
            </Pressable>
          ))}
        </View>
      ) : null}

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
          {stores.map((store, i) => (
            <View key={i} style={styles.priceRow}>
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
                  placeholder={sitePrice(i) ? formatAmount(sitePrice(i)!.cents) : '0,00'}
                  value={prices[i]}
                  onChangeText={(text) => setPrices(replaceAt(prices, i, formatMoneyInput(text, prices[i])))}
                  keyboardType="decimal-pad"
                  error={submitted && !parsedPrices[i].ok ? 'Ex.: 7,90' : null}
                />
              </View>
            </View>
          ))}
          <Txt variant="support" color={colors.textMuted}>
            {hasSitePrice
              ? `Os preços em cinza são do site do mercado, vistos em ${formatSeenAt(product)}. Digite um valor para usar o seu.`
              : 'Toque no nome para trocar o supermercado. Se ainda não souber um preço, deixe em branco.'}
          </Txt>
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

/** Data em que o preço do site foi visto, como "14/12". */
function formatSeenAt(product: CatalogProduct | null): string {
  const seenAt = product && Object.values(product.prices)[0]?.seenAt;
  if (!seenAt) return '';
  const date = new Date(seenAt);
  return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}`;
}

const styles = StyleSheet.create({
  group: { gap: space.sm },
  suggestions: { gap: space.xs },
  suggestion: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.control,
    backgroundColor: listColors.market.tint,
  },
  pressed: { opacity: 0.7 },
  priceRow: { flexDirection: 'row', gap: space.sm },
  store: { flex: 3 },
  price: { flex: 2 },
  remove: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
});
