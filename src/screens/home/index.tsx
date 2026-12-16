import { router, useNavigation } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { Button } from '@/components/button';
import { ListMenu, type ListMenuStart } from '@/components/list-menu';
import { Screen } from '@/components/screen';
import { Txt } from '@/components/txt';
import { TypeGrid } from '@/components/type-grid';
import { createAndOpen, openList } from '@/hooks/open-list';
import { useAppStore } from '@/hooks/use-app-store';
import { useToday } from '@/hooks/use-today';
import { activeLists, isFinished, itemsOf } from '@/utils/lists/list-selectors';
import type { List } from '@/utils/lists/list-types';
import { colors, space } from '@/utils/ui/theme';

import { FeaturedListCard, ListCard } from './list-cards';

export function HomeScreen() {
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
        <Button label="Como usar o app" background="transparent" color={colors.brand} onPress={() => router.push('/help')} />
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
