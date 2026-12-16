import { router, useNavigation } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useIsFocused } from 'expo-router/react-navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, SectionList, StyleSheet, type TextInputInstance, useWindowDimensions, View } from 'react-native';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { ItemForm } from '@/components/item-form';
import { ItemTabs, type ItemView } from '@/components/item-tabs';
import { ListMenu, type ListMenuStart } from '@/components/list-menu';
import { StoreTotals } from '@/components/store-totals';
import { Txt } from '@/components/txt';
import { useAppStore } from '@/hooks/use-app-store';
import { usePaidPrices } from '@/hooks/use-paid-prices';
import { useToday } from '@/hooks/use-today';
import { doneItems, itemsOf, pendingSections, slotsInUse, type Section } from '@/utils/lists/list-selectors';
import { withReceiptPrices } from '@/utils/receipts/receipt-data';
import type { Item } from '@/utils/lists/list-types';
import { parseQuickAdd, type QuickAdd } from '@/utils/lists/parse-quick-add';
import { colors, fonts, LARGE_TEXT, listColors, radius, space } from '@/utils/ui/theme';

import { AddBar } from './add-bar';
import { ItemRow } from './item-row';
import { ListHeader } from './list-header';
import { ScanButton } from './scan-button';

type Editing = { item: Item } | { draft: QuickAdd; clear: () => void } | null;

/** Tempo para o formulário terminar de fechar. Abrir outro antes disso falha no iPhone. */
const CLOSING_MS = 350;

const goHome = () => router.dismissTo('/');

export function ListScreen({ id, rename }: { id: string; rename?: string }) {
  const list = useAppStore((s) => s.lists[id]);
  const allItems = useAppStore((s) => s.items);
  const items = useMemo(() => itemsOf(allItems, id), [allItems, id]);
  const paid = usePaidPrices();
  // As notas só são guardadas com conta aberta: sem ela, o botão de escanear nem aparece.
  const hasAccount = useAppStore((s) => s.account !== null);
  const today = useToday();
  const focused = useIsFocused();
  const { fontScale, height } = useWindowDimensions();
  const addInput = useRef<TextInputInstance>(null);

  const [editing, setEditing] = useState<Editing>(null);
  const [menu, setMenu] = useState<ListMenuStart | null>(rename ? { mode: 'rename' } : null);
  const navigation = useNavigation();
  const [view, setView] = useState<ItemView>('pending');
  const done = useMemo(() => doneItems(items), [items]);
  const pendingCount = items.length - done.length;
  const [counts, setCounts] = useState({ total: items.length, pending: pendingCount });
  if (counts.total !== items.length || counts.pending !== pendingCount) {
    setCounts({ total: items.length, pending: pendingCount });
    // Item novo entra em "Faltam"; sem nada marcado, os botões somem.
    const added = items.length > counts.total && pendingCount > counts.pending;
    if (added || done.length === 0) setView('pending');
  }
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
  // Para somar, o preço da nota entra onde não há digitado; para editar, os itens originais.
  const priced = withReceiptPrices(items, list, paid.index, paid.links);
  const hasTotals = list.type === 'market' && items.length > 0;
  // Com letra grande ou tela baixa, os totais rolam junto para sobrar espaço para os itens.
  const totalsScroll = hasTotals && (fontScale > LARGE_TEXT || height < 700);
  const sections: Section[] = pendingSections(list, items, today);
  const allDone = items.length > 0 && sections.length === 0;
  const showingDone = view === 'done' && done.length > 0;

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
      <ListHeader list={list} items={items} priced={priced} showTotals={hasTotals && !totalsScroll} onBack={goHome} onMenu={() => setMenu({ mode: 'options' })} />

      {done.length > 0 ? (
        <ItemTabs type={list.type} view={view} pending={pendingCount} done={done.length} onChange={setView} />
      ) : null}

      <View style={styles.list}>
        {/* Continua montada por baixo dos concluídos, para não perder o ponto da rolagem. */}
        <View
          style={styles.list}
          accessibilityElementsHidden={showingDone}
          importantForAccessibility={showingDone ? 'no-hide-descendants' : 'auto'}>
          <SectionList
            sections={sections}
            keyExtractor={(item) => item.id}
            stickySectionHeadersEnabled={false}
            keyboardShouldPersistTaps="handled"
            style={styles.list}
            contentContainerStyle={styles.content}
            ListHeaderComponent={
              <>
                {list.type === 'market' && hasAccount ? <ScanButton listId={list.id} /> : null}
                {totalsScroll ? (
                  <View style={[styles.totals, { backgroundColor: theme.solid }]}>
                    <StoreTotals storeNames={list.storeNames} items={priced} slots={slotsInUse(list)} />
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
              section.title ? (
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
        </View>
        {showingDone ? (
          <FlatList
            data={done}
            keyExtractor={(item) => item.id}
            keyboardShouldPersistTaps="handled"
            style={styles.done}
            contentContainerStyle={styles.content}
            renderItem={({ item, index }) => (
              <ItemRow item={item} list={list} today={today} first={index === 0} last={index === done.length - 1} onEdit={edit} />
            )}
          />
        ) : null}
      </View>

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
  done: { ...StyleSheet.absoluteFill, backgroundColor: colors.background },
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
