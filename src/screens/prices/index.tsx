import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Chips } from '@/components/chips';
import { ItemForm } from '@/components/item-form';
import { Screen } from '@/components/screen';
import { Txt } from '@/components/txt';
import { createAndOpen, openList } from '@/hooks/open-list';
import { useAppStore } from '@/hooks/use-app-store';
import { usePaidPrices } from '@/hooks/use-paid-prices';
import { compareStores, lineTotal } from '@/utils/prices/compare-stores';
import { describeComparison } from '@/utils/prices/describe-comparison';
import { activeLists, itemsOf, slotsInUse } from '@/utils/lists/list-selectors';
import { withReceiptPrices } from '@/utils/receipts/receipt-data';
import type { Item } from '@/utils/lists/list-types';
import { formatMoney } from '@/utils/prices/money';
import { colors, listColors, radius, space } from '@/utils/ui/theme';

import { PriceTable } from './price-table';

export function PricesScreen() {
  const lists = activeLists(useAppStore((s) => s.lists)).filter((l) => l.type === 'market');
  const allItems = useAppStore((s) => s.items);
  const paid = usePaidPrices();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Item | null>(null);

  const list = lists.find((l) => l.id === selectedId) ?? lists[0];
  if (!list) {
    return (
      <Screen title="Preços">
        <Txt color={colors.textMuted}>
          Crie uma lista de mercado, informe o preço de cada produto em 3 supermercados e veja onde compensa comprar.
        </Txt>
        <Button
          label="Criar lista de mercado"
          background={listColors.market.solid}
          onPress={() => createAndOpen('market')}
        />
      </Screen>
    );
  }

  const items = itemsOf(allItems, list.id);
  // Para somar, o preço da nota entra onde não há digitado; para editar, a tabela recebe os itens originais.
  const priced = withReceiptPrices(items, list, paid.index, paid.links);
  const slots = slotsInUse(list);
  const result = compareStores(priced, slots);
  const verdict = describeComparison(result, list.storeNames);
  const best = result.totals && result.winners.length > 0 ? (result.totals[result.winners[0]] ?? null) : null;

  // Quanto custaria comprar cada item onde ele é mais barato, entre as lojas em uso.
  const split = priced.reduce((sum, item) => {
    const prices = slots.map((slot) => item.prices[slot]);
    if (prices.includes(null)) return sum;
    return sum + Math.min(...prices.map((p) => lineTotal(item.quantity, p as number)));
  }, 0);

  return (
    <Screen title="Preços">
      {lists.length > 1 ? (
        <Chips
          label="Lista de mercado"
          options={lists.map((l) => ({ value: l.id, label: l.name }))}
          selected={list.id}
          onSelect={setSelectedId}
          color={listColors.market.solid}
        />
      ) : (
        <Txt color={colors.textMuted} style={styles.inset}>{`Todos os itens de ${list.name}, em reais`}</Txt>
      )}

      {items.length === 0 ? (
        <>
          <Txt style={styles.inset}>Esta lista ainda não tem itens.</Txt>
          <Button label="Adicionar itens" background={listColors.market.solid} onPress={() => openList(list.id)} />
        </>
      ) : (
        <>
          <View style={[styles.verdict, best === null && styles.neutral]} accessible accessibilityLiveRegion="polite">
            <Txt variant="cardTitle">{verdict.title}</Txt>
            {best !== null ? <Txt variant="listTitle">{formatMoney(best)}</Txt> : null}
            <Txt variant="support">{verdict.detail}</Txt>
          </View>
          <PriceTable list={list} items={items} priced={priced} onSelect={setEditing} />
          {best !== null && split < best ? (
            <Txt style={styles.inset}>
              {`Comprando cada item onde é mais barato, o total seria ${formatMoney(split)}.`}
            </Txt>
          ) : null}
        </>
      )}

      {editing ? (
        <ItemForm
          list={list}
          source={{ item: editing }}
          onClose={() => setEditing(null)}
          onSaved={() => setEditing(null)}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  inset: { paddingHorizontal: space.xs },
  verdict: { backgroundColor: colors.totalBest, borderRadius: radius.feature, padding: space.lg, gap: space.xs },
  neutral: { backgroundColor: colors.surface },
});
