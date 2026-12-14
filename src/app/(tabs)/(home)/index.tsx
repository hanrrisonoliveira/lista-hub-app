import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { FeaturedListCard, ListCard } from '@/features/lists/ListCards';
import { ListMenu } from '@/features/lists/ListMenu';
import { createAndOpen, openList } from '@/features/lists/openList';
import { activeLists, isFinished, itemsOf } from '@/features/lists/selectors';
import { useAppStore } from '@/features/lists/store';
import type { List } from '@/features/lists/types';
import { TypeGrid } from '@/features/lists/TypeGrid';
import { useToday } from '@/features/lists/useToday';
import { Screen } from '@/ui/Screen';
import { colors, space } from '@/ui/theme';
import { Txt } from '@/ui/Txt';

export default function HomeScreen() {
  const today = useToday();
  const allLists = useAppStore((s) => s.lists);
  const allItems = useAppStore((s) => s.items);
  const lists = activeLists(allLists);
  const [showFinished, setShowFinished] = useState(false);
  const [menuId, setMenuId] = useState<string | null>(null);

  if (lists.length === 0) {
    return (
      <Screen title="Boas-vindas ao ListaHub">
        <Txt color={colors.textMuted}>Escolha o tipo da sua primeira lista. Tudo fica salvo neste aparelho.</Txt>
        <TypeGrid onSelect={createAndOpen} />
      </Screen>
    );
  }

  const finished = lists.filter((l) => isFinished(itemsOf(allItems, l.id)));
  const open = lists.filter((l) => !finished.includes(l));
  const featured = open.find((l) => l.type === 'market') ?? open[0];
  const card = (list: List) => (
    <ListCard
      key={list.id}
      list={list}
      items={itemsOf(allItems, list.id)}
      today={today}
      onPress={() => openList(list.id)}
      onOptions={() => setMenuId(list.id)}
    />
  );

  const menuList = lists.find((l) => l.id === menuId);
  const closeMenu = () => setMenuId(null);

  return (
    <>
      <Screen title="Suas listas">
        {featured ? (
          <FeaturedListCard
            list={featured}
            items={itemsOf(allItems, featured.id)}
            onPress={() => openList(featured.id)}
            onOptions={() => setMenuId(featured.id)}
          />
        ) : (
          <Txt color={colors.textMuted}>Nenhuma lista em aberto. Toque em Nova lista para começar outra.</Txt>
        )}
        {open.filter((l) => l !== featured).map(card)}
        {finished.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: showFinished }}
            onPress={() => setShowFinished(!showFinished)}
            style={styles.finishedHeader}>
            <Txt variant="strong">{`${showFinished ? 'Ocultar' : 'Mostrar'} finalizadas (${finished.length})`}</Txt>
          </Pressable>
        ) : null}
        {showFinished ? finished.map(card) : null}
      </Screen>
      {menuList ? <ListMenu list={menuList} startRenaming={false} onClose={closeMenu} onLeave={closeMenu} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  finishedHeader: { minHeight: 48, paddingHorizontal: space.xs, justifyContent: 'center' },
});
