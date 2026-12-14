import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useIsFocused } from 'expo-router/react-navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Pressable, SectionList, StyleSheet, type TextInputInstance, useWindowDimensions, View } from 'react-native';

import { AddBar } from '@/features/items/AddBar';
import { ItemForm } from '@/features/items/ItemForm';
import { ItemRow } from '@/features/items/ItemRow';
import { parseQuickAdd, type QuickAdd } from '@/features/items/parseQuickAdd';
import { ListHeader } from '@/features/lists/ListHeader';
import { ListMenu, type ListMenuStart } from '@/features/lists/ListMenu';
import { itemsOf, pendingSections, type Section } from '@/features/lists/selectors';
import { useAppStore } from '@/features/lists/store';
import type { Item } from '@/features/lists/types';
import { useToday } from '@/features/lists/useToday';
import { StoreTotals } from '@/features/prices/StoreTotals';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { colors, fonts, LARGE_TEXT, listColors, radius, space } from '@/ui/theme';
import { Txt } from '@/ui/Txt';

type Editing = { item: Item } | { draft: QuickAdd; clear: () => void } | null;

/** Tempo para o formulário terminar de fechar. Abrir outro antes disso falha no iPhone. */
const CLOSING_MS = 350;

const goHome = () => router.dismissTo('/');

export default function ListScreen() {
  const { id, rename } = useLocalSearchParams<{ id: string; rename?: string }>();
  const list = useAppStore((s) => s.lists[id]);
  const allItems = useAppStore((s) => s.items);
  const items = useMemo(() => itemsOf(allItems, id), [allItems, id]);
  const today = useToday();
  const focused = useIsFocused();
  const { fontScale, height } = useWindowDimensions();
  const addInput = useRef<TextInputInstance>(null);

  const [editing, setEditing] = useState<Editing>(null);
  const [menu, setMenu] = useState<ListMenuStart | null>(rename ? { mode: 'rename' } : null);
  const navigation = useNavigation();
  const [showDone, setShowDone] = useState(false);
  const closing = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => clearTimeout(closing.current ?? undefined), []);

  const openForm = useCallback((next: Editing) => {
    if (!closing.current) setEditing(next);
  }, []);
  const closeForm = (onClosed?: () => void) => {
    setEditing(null);
    clearTimeout(closing.current ?? undefined);
    closing.current = setTimeout(() => {
      closing.current = null;
      onClosed?.();
    }, CLOSING_MS);
  };
  const edit = useCallback((item: Item) => openForm({ item }), [openForm]);

  if (!list || list.deletedAt) {
    return (
      <View style={styles.missing}>
        <Txt variant="cardTitle">Esta lista não existe mais</Txt>
        <Button label="Ver suas listas" onPress={goHome} />
      </View>
    );
  }

  const theme = listColors[list.type];
  const hasTotals = list.type === 'market' && items.length > 0;
  // Com letra grande ou tela baixa, os totais rolam junto para sobrar espaço para os itens.
  const totalsScroll = hasTotals && (fontScale > LARGE_TEXT || height < 700);
  const done = items.filter((i) => i.checkedAt);
  const sections: Section[] = pendingSections(list, items, today);
  const allDone = items.length > 0 && sections.length === 0;
  if (done.length > 0) sections.push({ key: 'done', title: null, data: showDone ? done : [] });

  const add = (text: string, clear: () => void) => {
    // Só a tarefa entra direto; nas outras listas o formulário mostra a quantidade (e os preços, no Mercado).
    if (list.type !== 'tasks' || !text) {
      openForm({ draft: parseQuickAdd(text, list.type === 'market'), clear });
    } else {
      useAppStore.getState().addItem(list.id, { name: text });
      clear();
    }
  };

  const pick = (item: QuickAdd, clear: () => void) => {
    if (list.type !== 'tasks') {
      openForm({ draft: item, clear });
    } else {
      useAppStore.getState().addItem(list.id, item);
      clear();
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      {focused ? <StatusBar style={theme.onSolid === '#FFFFFF' ? 'light' : 'dark'} /> : null}
      <ListHeader list={list} items={items} showTotals={hasTotals && !totalsScroll} onBack={goHome} onMenu={() => setMenu({ mode: 'options' })} />

      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        stickySectionHeadersEnabled={false}
        keyboardShouldPersistTaps="handled"
        style={styles.list}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <>
            {totalsScroll ? (
              <View style={[styles.totals, { backgroundColor: theme.solid }]}>
                <StoreTotals list={list} items={items} />
              </View>
            ) : null}
            {allDone ? (
              <View style={styles.message}>
                <Icon name="check-circle-outline" size={40} color={theme.dark} />
                <Txt variant="cardTitle" style={styles.center}>
                  {list.type === 'market' ? 'Tudo no carrinho. Boa compra!' : 'Tudo pronto!'}
                </Txt>
              </View>
            ) : null}
          </>
        }
        ListEmptyComponent={
          items.length === 0 ? (
            <View style={styles.message}>
              <Txt variant="cardTitle" style={styles.center}>A lista está vazia</Txt>
              <Txt color={colors.textMuted} style={styles.center}>
                {list.type === 'market'
                  ? 'Digite um produto abaixo e informe o preço nos 3 supermercados.'
                  : 'Digite abaixo para adicionar o primeiro.'}
              </Txt>
              <Button
                label="Colar vários itens"
                background={theme.tint}
                color={colors.text}
                onPress={() => setMenu({ mode: 'paste', text: '' })}
              />
            </View>
          ) : undefined
        }
        renderSectionHeader={({ section }) =>
          section.key === 'done' ? (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: showDone }}
              onPress={() => setShowDone(!showDone)}
              style={styles.doneHeader}>
              <Txt variant="strong">{`${showDone ? 'Ocultar' : 'Mostrar'} concluídos (${done.length})`}</Txt>
            </Pressable>
          ) : section.title ? (
            <Txt variant="support" color={theme.dark} accessibilityRole="header" style={styles.sectionTitle}>
              {section.title}
            </Txt>
          ) : null
        }
        renderItem={({ item, index, section }) => (
          <ItemRow
            item={item}
            list={list}
            today={today}
            first={index === 0}
            last={index === section.data.length - 1}
            onEdit={edit}
          />
        )}
        renderSectionFooter={() => <View style={styles.sectionGap} />}
      />

      <AddBar ref={addInput} list={list} onSubmit={add} onPick={pick} />

      {editing ? (
        <ItemForm
          list={list}
          source={editing}
          onClose={() => closeForm()}
          onSaved={() => {
            if ('draft' in editing) {
              editing.clear();
              // Espera o painel sair para o teclado voltar ao campo e seguir adicionando.
              closeForm(() => addInput.current?.focus());
            } else {
              closeForm();
            }
          }}
        />
      ) : null}
      {menu ? (
        <ListMenu
          list={list}
          start={menu}
          onClose={() => setMenu(null)}
          onLeave={() => {
            setMenu(null);
            goHome();
          }}
          onPasteUndone={(text) => {
            if (navigation.isFocused()) setMenu({ mode: 'paste', text });
          }}
        />
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  list: { flex: 1 },
  content: { paddingHorizontal: space.lg, paddingTop: space.lg, paddingBottom: space.sm },
  sectionTitle: { fontFamily: fonts.bold, paddingHorizontal: space.lg, paddingBottom: 6 },
  sectionGap: { height: space.lg },
  doneHeader: { minHeight: 48, paddingHorizontal: space.lg, justifyContent: 'center' },
  message: {
    alignItems: 'center',
    gap: space.sm,
    padding: space.xxl,
    marginBottom: space.lg,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
  },
  totals: { padding: space.lg, marginBottom: space.lg, borderRadius: radius.card },
  center: { textAlign: 'center' },
  missing: { flex: 1, justifyContent: 'center', gap: space.lg, padding: space.xxl, backgroundColor: colors.background },
});
