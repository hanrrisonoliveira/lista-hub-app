import { FeaturedListCard, ListCard } from '@/features/lists/ListCards';
import { createAndOpen, openList } from '@/features/lists/openList';
import { activeLists, itemsOf } from '@/features/lists/selectors';
import { useAppStore } from '@/features/lists/store';
import { TypeGrid } from '@/features/lists/TypeGrid';
import { useToday } from '@/features/lists/useToday';
import { Screen } from '@/ui/Screen';
import { colors } from '@/ui/theme';
import { Txt } from '@/ui/Txt';

export default function HomeScreen() {
  const today = useToday();
  const allLists = useAppStore((s) => s.lists);
  const allItems = useAppStore((s) => s.items);
  const lists = activeLists(allLists);

  if (lists.length === 0) {
    return (
      <Screen title="Boas-vindas ao ListaHub">
        <Txt color={colors.textMuted}>Escolha o tipo da sua primeira lista. Tudo fica salvo neste aparelho.</Txt>
        <TypeGrid onSelect={createAndOpen} />
      </Screen>
    );
  }

  const featured = lists.find((l) => l.type === 'market') ?? lists[0];
  return (
    <Screen title="Suas listas">
      <FeaturedListCard
        list={featured}
        items={itemsOf(allItems, featured.id)}
        onPress={() => openList(featured.id)}
      />
      {lists
        .filter((l) => l.id !== featured.id)
        .map((list) => (
          <ListCard
            key={list.id}
            list={list}
            items={itemsOf(allItems, list.id)}
            today={today}
            onPress={() => openList(list.id)}
          />
        ))}
    </Screen>
  );
}
