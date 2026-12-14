import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ItemForm } from '@/features/items/ItemForm';
import { createAndOpen, openList } from '@/features/lists/openList';
import { activeLists, itemsOf } from '@/features/lists/selectors';
import { useAppStore } from '@/features/lists/store';
import type { Item } from '@/features/lists/types';
import { compareStores, lineTotal } from '@/features/prices/compareStores';
import { describeComparison } from '@/features/prices/describeComparison';
import { formatMoney } from '@/features/prices/money';
import { PriceTable } from '@/features/prices/PriceTable';
import { Button } from '@/ui/Button';
import { Chips } from '@/ui/Chips';
import { Screen } from '@/ui/Screen';
import { colors, listColors, radius, space } from '@/ui/theme';
import { Txt } from '@/ui/Txt';

export default function PricesScreen() {
  const lists = activeLists(useAppStore((s) => s.lists)).filter((l) => l.type === 'market');
  const allItems = useAppStore((s) => s.items);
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
  const result = compareStores(items);
  const verdict = describeComparison(result, list.storeNames);
  const best = result.totals && result.winners.length > 0 ? result.totals[result.winners[0]] : null;

  // Quanto custaria comprar cada item onde ele é mais barato.
  const split = items.reduce((sum, item) => {
    if (item.prices.includes(null)) return sum;
    return sum + Math.min(...item.prices.map((p) => lineTotal(item.quantity, p as number)));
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
          <PriceTable list={list} items={items} onSelect={setEditing} />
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
