import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { Icon, type IconName } from '@/ui/Icon';
import { Sheet } from '@/ui/Sheet';
import { colors, listColors, space } from '@/ui/theme';
import { showUndo } from '@/ui/Toast';
import { Txt } from '@/ui/Txt';

import { openList } from './openList';
import { useAppStore } from './store';
import type { List } from './types';

type Props = { list: List; startRenaming: boolean; onClose: () => void; onLeave: () => void };

export function ListMenu({ list, startRenaming, onClose, onLeave }: Props) {
  const [renaming, setRenaming] = useState(startRenaming);
  const [name, setName] = useState(startRenaming ? '' : list.name);
  const actions = useAppStore.getState();
  const hasChecked = useAppStore((s) =>
    Object.values(s.items).some((i) => i.listId === list.id && i.checkedAt && !i.deletedAt),
  );

  if (renaming) {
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

  return (
    <Sheet title={list.name} onClose={onClose}>
      <View>
        <Option icon="pencil-outline" label="Mudar o nome" onPress={() => setRenaming(true)} />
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
});
