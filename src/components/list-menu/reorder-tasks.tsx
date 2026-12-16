import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  type AnimatedRef,
  measure,
  scrollTo,
  type SharedValue,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Icon } from '@/components/icon';
import { Txt } from '@/components/txt';
import { useAppStore } from '@/hooks/use-app-store';
import { formatDay } from '@/utils/lists/due-date';
import type { Item } from '@/utils/lists/list-types';
import { indexAt, moveTo, type TaskDay, topOf } from '@/utils/lists/reorder';
import { colors, radius, space } from '@/utils/ui/theme';

/** Perto da borda, a lista rola sozinha para alcançar o que está fora da tela. */
const EDGE = 56;
const SCROLL_SPEED = 0.5;

/** Tarefa sendo arrastada. `y` é o dedo na tela; `grab`, a distância do dedo ao topo da linha, já somada a rolagem. */
type Drag = { id: string; y: number; grab: number } | null;

type Shared = {
  drag: SharedValue<Drag>;
  scrollY: SharedValue<number>;
};

const tick = () => {
  Haptics.selectionAsync().catch(() => {});
};

/** Arrastar pela alça muda a ordem, gravada ao soltar. */
export function ReorderTasks({ days, today }: { days: TaskDay[]; today: Date }) {
  const scroll = useAnimatedRef<Animated.ScrollView>();
  const drag = useSharedValue<Drag>(null);
  const scrollY = useSharedValue(0);
  const contentHeight = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.set(e.contentOffset.y);
  });

  return (
    // No Android, o Modal é outra janela e precisa da própria raiz de gestos.
    <GestureHandlerRootView style={styles.root}>
      <Txt variant="support" color={colors.textMuted}>
        Arraste pela alça. A ordem vale entre tarefas do mesmo dia.
      </Txt>
      <Animated.ScrollView
        ref={scroll}
        onScroll={onScroll}
        scrollEventThrottle={16}
        onContentSizeChange={(_, height) => contentHeight.set(height)}
        style={styles.scroll}
        contentContainerStyle={styles.content}>
        {days.map(({ day, items }) => (
          <View key={day ?? 'none'} style={styles.day}>
            <Txt variant="strong" accessibilityRole="header">{day ? formatDay(day, today) : 'Sem data'}</Txt>
            <DayTasks items={items} scroll={scroll} contentHeight={contentHeight} drag={drag} scrollY={scrollY} />
          </View>
        ))}
      </Animated.ScrollView>
    </GestureHandlerRootView>
  );
}

type DayProps = Shared & {
  items: Item[];
  scroll: AnimatedRef<Animated.ScrollView>;
  contentHeight: SharedValue<number>;
};

function DayTasks({ items, scroll, contentHeight, drag, scrollY }: DayProps) {
  // As linhas são montadas sempre nesta ordem e só mudam de lugar na tela: trocá-las ao soltar faria a lista piscar.
  const [initial] = useState(() => items.map((i) => i.id));
  const order = useSharedValue(initial);
  const heights = useSharedValue<Record<string, number>>({});

  useFrameCallback(({ timeSincePreviousFrame }) => {
    const current = drag.get();
    if (!current || !initial.includes(current.id)) return;
    const view = measure(scroll);
    if (view) {
      const above = view.pageY + EDGE - current.y;
      const below = current.y - (view.pageY + view.height - EDGE);
      const push = above > 0 ? -Math.min(above, EDGE) : below > 0 ? Math.min(below, EDGE) : 0;
      const max = Math.max(0, contentHeight.get() - view.height);
      const next = Math.min(max, Math.max(0, scrollY.get() + (push / EDGE) * SCROLL_SPEED * (timeSincePreviousFrame ?? 16)));
      if (next !== scrollY.get()) {
        scrollY.set(next);
        scrollTo(scroll, 0, next, false);
      }
    }
    const top = current.y + scrollY.get() - current.grab;
    const index = indexAt(order.get(), heights.get(), current.id, top);
    if (index !== order.get().indexOf(current.id)) {
      order.set(moveTo(order.get(), current.id, index));
      scheduleOnRN(tick);
    }
  });

  return (
    <View style={styles.rows}>
      {items.map((item) => (
        <TaskRow key={item.id} item={item} initial={initial} order={order} heights={heights} drag={drag} scrollY={scrollY} />
      ))}
    </View>
  );
}

type RowProps = Shared & {
  item: Item;
  initial: string[];
  order: SharedValue<string[]>;
  heights: SharedValue<Record<string, number>>;
};

function TaskRow({ item, initial, order, heights, drag, scrollY }: RowProps) {
  const reducedMotion = useReducedMotion();
  const { id, name } = item;

  const save = (ids: string[]) => useAppStore.getState().reorderItems(ids);

  const pan = usePanGesture({
    minDistance: 1,
    maxPointers: 1,
    onActivate: (e) => {
      'worklet';
      if (drag.get()) return;
      const y = e.absoluteY;
      const start = y - e.translationY;
      drag.set({ id, y, grab: start + scrollY.get() - topOf(order.get(), heights.get(), id) });
      scheduleOnRN(tick);
    },
    onUpdate: (e) => {
      'worklet';
      const current = drag.get();
      if (current?.id === id) drag.set({ ...current, y: e.absoluteY });
    },
    onFinalize: () => {
      'worklet';
      if (drag.get()?.id !== id) return;
      drag.set(null);
      scheduleOnRN(save, order.get());
    },
  });

  const style = useAnimatedStyle(() => {
    const natural = topOf(initial, heights.get(), id);
    const current = drag.get();
    if (current?.id === id) {
      const last = initial.reduce((sum, other) => sum + (heights.get()[other] ?? 0), 0) - (heights.get()[id] ?? 0);
      const top = Math.min(last, Math.max(0, current.y + scrollY.get() - current.grab));
      return { zIndex: 1, elevation: 4, shadowOpacity: 0.2, transform: [{ translateY: top - natural }] };
    }
    const offset = topOf(order.get(), heights.get(), id) - natural;
    return {
      zIndex: 0,
      elevation: 0,
      shadowOpacity: 0,
      transform: [{ translateY: reducedMotion ? offset : withTiming(offset, { duration: 180 }) }],
    };
  });

  /** Caminho sem arrastar, para o leitor de tela. */
  const step = (by: number) => {
    const ids = order.get();
    const index = ids.indexOf(id) + by;
    if (index < 0 || index >= ids.length) return;
    const next = moveTo(ids, id, index);
    order.set(next);
    save(next);
    AccessibilityInfo.announceForAccessibility(`${name}, posição ${index + 1} de ${ids.length}`);
  };

  return (
    <Animated.View
      onLayout={(e) => {
        const { height } = e.nativeEvent.layout;
        // Na thread da tela: várias linhas medem juntas, e `set` aqui perderia as alturas umas das outras.
        heights.modify((all) => {
          'worklet';
          return { ...all, [id]: height };
        });
      }}
      style={[styles.row, style]}>
      <Txt variant="item" style={styles.name}>{name}</Txt>
      <GestureDetector gesture={pan}>
        <View
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={`Mover ${name}`}
          accessibilityActions={[
            { name: 'increment', label: 'Mover para cima' },
            { name: 'decrement', label: 'Mover para baixo' },
          ]}
          onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? -1 : 1)}
          style={styles.handle}>
          <Icon name="drag-horizontal-variant" color={colors.textMuted} />
        </View>
      </GestureDetector>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { flexShrink: 1, gap: space.md },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { gap: space.lg, paddingBottom: space.sm },
  day: { gap: space.sm },
  rows: { borderRadius: radius.control, backgroundColor: colors.background },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: space.lg,
    borderRadius: radius.control,
    backgroundColor: colors.background,
    shadowColor: colors.text,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  name: { flex: 1, paddingVertical: space.sm },
  handle: { width: 56, alignSelf: 'stretch', minHeight: 56, alignItems: 'center', justifyContent: 'center' },
});
