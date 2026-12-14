import Constants from 'expo-constants';
import { StyleSheet, View } from 'react-native';

import { archivedLists, TRASH_DAYS, trashDaysLeft, trashedLists } from '@/features/lists/selectors';
import { useAppStore } from '@/features/lists/store';
import type { List } from '@/features/lists/types';
import { useToday } from '@/features/lists/useToday';
import { Button } from '@/ui/Button';
import { ListBadge } from '@/ui/Icon';
import { Screen } from '@/ui/Screen';
import { colors, radius, space } from '@/ui/theme';
import { Txt } from '@/ui/Txt';

export default function ProfileScreen() {
  const today = useToday();
  const lists = useAppStore((s) => s.lists);
  const { setListArchived, setListDeleted } = useAppStore.getState();
  const archived = archivedLists(lists);
  const trashed = trashedLists(lists, today);

  return (
    <Screen title="Perfil">
      <View style={styles.card}>
        <Txt variant="cardTitle">Suas listas ficam neste aparelho</Txt>
        <Txt color={colors.textMuted}>
          O ListaHub funciona sem conta e sem internet. Se você desinstalar o app, as listas podem ser perdidas.
        </Txt>
      </View>

      <Txt variant="cardTitle" accessibilityRole="header" style={styles.heading}>Listas arquivadas</Txt>
      {archived.length === 0 ? (
        <Txt color={colors.textMuted} style={styles.inset}>Nenhuma lista arquivada.</Txt>
      ) : (
        archived.map((list) => (
          <RestoreRow key={list.id} list={list} onRestore={() => setListArchived(list.id, false)} />
        ))
      )}

      <Txt variant="cardTitle" accessibilityRole="header" style={styles.heading}>Excluídas recentemente</Txt>
      <Txt color={colors.textMuted} style={styles.inset}>
        {`As listas excluídas ficam aqui por ${TRASH_DAYS} dias e depois são apagadas de vez.`}
      </Txt>
      {trashed.map((list) => {
        const days = trashDaysLeft(list.deletedAt, today);
        return (
          <RestoreRow
            key={list.id}
            list={list}
            detail={days === 1 ? 'Falta 1 dia' : `Faltam ${days} dias`}
            onRestore={() => setListDeleted(list.id, false)}
          />
        );
      })}

      <Txt variant="support" color={colors.textMuted} style={styles.version}>
        {`ListaHub ${Constants.expoConfig?.version ?? ''}`}
      </Txt>
    </Screen>
  );
}

function RestoreRow({ list, detail, onRestore }: { list: List; detail?: string; onRestore: () => void }) {
  return (
    <View style={[styles.card, styles.row]}>
      <ListBadge type={list.type} />
      <View style={styles.name}>
        <Txt variant="item">{list.name}</Txt>
        {detail ? <Txt variant="support" color={colors.textMuted}>{detail}</Txt> : null}
      </View>
      <Button label="Restaurar" accessibilityLabel={`Restaurar ${list.name}`} onPress={onRestore} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.card, padding: space.lg, gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  name: { flex: 1 },
  heading: { paddingTop: space.sm, paddingHorizontal: space.xs },
  inset: { paddingHorizontal: space.xs },
  version: { paddingTop: space.md, textAlign: 'center' },
});
