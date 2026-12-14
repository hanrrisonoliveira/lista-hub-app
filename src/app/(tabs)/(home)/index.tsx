import { useNavigation } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { FeaturedListCard, ListCard } from '@/features/lists/ListCards';
import { ListMenu, type ListMenuStart } from '@/features/lists/ListMenu';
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
  const [menu, setMenu] = useState<{ id: string; start: ListMenuStart } | null>(null);
  const navigation = useNavigation();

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
  const openOptions = (id: string) => setMenu({ id, start: { mode: 'options' } });
  const card = (list: List) => (
    <ListCard
      key={list.id}
      list={list}
      items={itemsOf(allItems, list.id)}
      today={today}
      onPress={() => openList(list.id)}
      onOptions={() => openOptions(list.id)}
    />
  );

  const menuList = lists.find((l) => l.id === menu?.id);
  const closeMenu = () => setMenu(null);

  return (
    <>
      <Screen title="Suas listas">
        {featured ? (
          <FeaturedListCard
            list={featured}
            items={itemsOf(allItems, featured.id)}
            onPress={() => openList(featured.id)}
            onOptions={() => openOptions(featured.id)}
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
      {menu && menuList ? (
        <ListMenu
          list={menuList}
          start={menu.start}
          onClose={closeMenu}
          onLeave={closeMenu}
          onPasteUndone={(text) => {
            // O aviso continua visível em outras telas; lá, o painel abriria por cima do que a pessoa está vendo.
            if (navigation.isFocused()) setMenu({ id: menuList.id, start: { mode: 'paste', text } });
          }}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  finishedHeader: { minHeight: 48, paddingHorizontal: space.xs, justifyContent: 'center' },
});
