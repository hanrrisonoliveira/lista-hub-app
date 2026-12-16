import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Field } from '@/components/field';
import { Icon, type IconName } from '@/components/icon';
import { Sheet } from '@/components/sheet';
import { showUndo } from '@/components/toast';
import { Txt } from '@/components/txt';
import { openList } from '@/hooks/open-list';
import { useAppStore } from '@/hooks/use-app-store';
import { useToday } from '@/hooks/use-today';
import type { List } from '@/utils/lists/list-types';
import { parsePastedItems } from '@/utils/lists/parse-pasted-items';
import { reorderableDays } from '@/utils/lists/reorder';
import { colors, listColors, radius, space } from '@/utils/ui/theme';
import { itemAmount } from '@/utils/lists/units';

import { ReorderTasks } from './reorder-tasks';

/** Por onde o painel começa. `text` devolve ao campo o que tinha sido colado. */
export type ListMenuStart = { mode: 'options' | 'rename' } | { mode: 'paste'; text: string };

type Props = {
  list: List;
  start: ListMenuStart;
  onClose: () => void;
  onLeave: () => void;
  /** Ao desfazer a colagem, reabre o painel com o texto, para corrigir sem copiar de novo. */
  onPasteUndone: (text: string) => void;
};

export function ListMenu({ list, start, onClose, onLeave, onPasteUndone }: Props) {
  const [mode, setMode] = useState<ListMenuStart['mode'] | 'reorder'>(start.mode);
  const today = useToday();
  const [days] = useState(() =>
    list.type === 'tasks'
      ? reorderableDays(Object.values(useAppStore.getState().items).filter((i) => i.listId === list.id))
      : [],
  );
  const [name, setName] = useState(start.mode === 'rename' ? '' : list.name);
  const [pasted, setPasted] = useState(start.mode === 'paste' ? start.text : '');
  const actions = useAppStore.getState();
  const hasChecked = useAppStore((s) =>
    Object.values(s.items).some((i) => i.listId === list.id && i.checkedAt && !i.deletedAt),
  );

  // Os modos devolvem o mesmo `Sheet`, que troca de conteúdo sem fechar e abrir de novo.
  if (mode === 'rename') {
    const save = () => {
      actions.renameList(list.id, name);
      onClose();
    };
    return (
      <Sheet title="Nome da lista" onClose={onClose}>
        <Field
          label="Nome"
          autoFocus
          maxLength={80}
          value={name}
          onChangeText={setName}
          onSubmitEditing={save}
          returnKeyType="done"
          placeholder="Ex.: Festa da Ana"
        />
        <Button
          label="Salvar"
          onPress={save}
          background={listColors[list.type].solid}
          color={listColors[list.type].onSolid}
        />
      </Sheet>
    );
  }

  if (mode === 'paste') {
    const pending = Object.values(actions.items).filter((i) => i.listId === list.id && !i.deletedAt && !i.checkedAt);
    const { items, skipped } = parsePastedItems(pasted, list.type, pending.map((i) => i.name));
    const theme = listColors[list.type];
    const save = () => {
      if (items.length === 0) return;
      const undo = actions.addItems(list.id, items);
      onClose();
      showUndo(items.length === 1 ? '1 item adicionado' : `${items.length} itens adicionados`, () => {
        undo();
        onPasteUndone(pasted);
      });
    };
    return (
      <Sheet
        title="Colar vários itens"
        onClose={onClose}
        dirty={pasted.trim() !== ''}
        scrolls={false}
        footer={
          <Button
            label={items.length === 0 ? 'Adicionar' : items.length === 1 ? 'Adicionar 1 item' : `Adicionar ${items.length} itens`}
            disabled={items.length === 0}
            onPress={save}
            background={theme.solid}
            color={theme.onSolid}
            style={items.length === 0 && styles.disabled}
          />
        }>
        <Field
          label="Um item por linha"
          autoFocus
          multiline
          maxLength={20000}
          style={styles.pasted}
          value={pasted}
          onChangeText={setPasted}
          placeholder={list.type === 'tasks' ? 'Pagar a luz\nMarcar dentista' : '2 leite\nPão francês\nCafé'}
        />
        {skipped > 0 ? (
          <Txt variant="support" color={colors.textMuted} accessibilityLiveRegion="polite">
            {skipped === 1 ? '1 repetido ficou de fora.' : `${skipped} repetidos ficaram de fora.`}
          </Txt>
        ) : null}
        {items.length > 0 ? (
          <View style={styles.preview}>
            <Txt variant="strong" accessibilityRole="header">Como vai ficar</Txt>
            {/* Rola separado do texto colado, para comparar os dois. Arrastar fecha o teclado e abre espaço. */}
            <FlatList
              data={items}
              keyExtractor={(item) => item.name}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              persistentScrollbar
              initialNumToRender={20}
              style={styles.previewList}
              contentContainerStyle={styles.previewContent}
              renderItem={({ item }) => (
                <View style={styles.previewRow} accessible>
                  <Txt style={styles.previewName}>{item.name}</Txt>
                  <Txt color={colors.textMuted}>{itemAmount(list.type, item)}</Txt>
                </View>
              )}
            />
          </View>
        ) : null}
      </Sheet>
    );
  }

  if (mode === 'reorder') {
    const theme = listColors[list.type];
    return (
      <Sheet
        title="Mudar a ordem"
        onClose={onClose}
        scrolls={false}
        footer={<Button label="Pronto" onPress={onClose} background={theme.solid} color={theme.onSolid} />}>
        <ReorderTasks days={days} today={today} />
      </Sheet>
    );
  }

  return (
    <Sheet title={list.name} onClose={onClose}>
      <View>
        <Option icon="clipboard-text-outline" label="Colar vários itens" onPress={() => setMode('paste')} />
        {days.length > 0 ? (
          <Option icon="swap-vertical" label="Mudar a ordem" onPress={() => setMode('reorder')} />
        ) : null}
        <Option icon="pencil-outline" label="Mudar o nome" onPress={() => setMode('rename')} />
        {hasChecked ? (
          <Option
            icon="checkbox-blank-circle-outline"
            label="Desmarcar tudo"
            onPress={() => {
              const undo = actions.uncheckAll(list.id);
              onClose();
              showUndo('Todos os itens foram desmarcados', undo);
            }}
          />
        ) : null}
        <Option
          icon="content-copy"
          label="Duplicar lista"
          onPress={() => {
            const copy = actions.duplicateList(list.id);
            onClose();
            if (copy) openList(copy);
          }}
        />
        <Option
          icon="archive-outline"
          label="Arquivar"
          onPress={() => {
            actions.setListArchived(list.id, true);
            onLeave();
            showUndo(`${list.name} foi para as arquivadas`, () => actions.setListArchived(list.id, false));
          }}
        />
        <Option
          icon="trash-can-outline"
          label="Excluir lista"
          color={colors.danger}
          onPress={() => {
            actions.setListDeleted(list.id, true);
            onLeave();
            showUndo(`Lista ${list.name} excluída`, () => actions.setListDeleted(list.id, false));
          }}
        />
      </View>
    </Sheet>
  );
}

type OptionProps = { icon: IconName; label: string; color?: string; onPress: () => void };

function Option({ icon, label, color = colors.text, onPress }: OptionProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.option, pressed && styles.pressed]}>
      <Icon name={icon} color={color} />
      <Txt variant="item" color={color}>{label}</Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  option: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: space.lg },
  pressed: { opacity: 0.6 },
  disabled: { opacity: 0.4 },
  pasted: { minHeight: 96, maxHeight: 160 },
  preview: { flexShrink: 1, gap: space.sm, overflow: 'hidden' },
  previewList: { flexGrow: 0, flexShrink: 1, borderRadius: radius.control, backgroundColor: colors.background },
  previewContent: { gap: space.sm, padding: space.md },
  previewRow: { flexDirection: 'row', gap: space.md },
  previewName: { flex: 1 },
});
