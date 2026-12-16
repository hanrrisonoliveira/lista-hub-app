import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Alert, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { showMessage } from '@/components/toast';
import { ListBadge } from '@/components/icon';
import { Screen } from '@/components/screen';
import { Txt } from '@/components/txt';
import { clearReceiptsForTesting } from '@/hooks/save-receipt';
import { useAppStore } from '@/hooks/use-app-store';
import { useToday } from '@/hooks/use-today';
import { archivedLists, TRASH_DAYS, trashDaysLeft, trashedLists } from '@/utils/lists/list-selectors';
import type { List } from '@/utils/lists/list-types';
import { colors, radius, space } from '@/utils/ui/theme';

import { AccountCard } from './account-card';

export function ProfileScreen() {
  const today = useToday();
  const lists = useAppStore((s) => s.lists);
  const { setListArchived, setListDeleted } = useAppStore.getState();
  const archived = archivedLists(lists);
  const trashed = trashedLists(lists, today);

  return (
    <Screen title="Perfil">
      <AccountCard />
      <Button label="Como usar o app" background={colors.surface} color={colors.brand} onPress={() => router.push('/help')} />
      {/* Só em desenvolvimento (Expo Go): a leitura de notas ainda não guarda os preços. */}
      {__DEV__ ? (
        <Button
          label="Escanear nota fiscal (teste)"
          background={colors.surface}
          color={colors.brand}
          onPress={() => router.push('/receipt')}
        />
      ) : null}
      {__DEV__ ? (
        <Button
          label="Apagar todas as notas (teste)"
          background={colors.surface}
          color={colors.danger}
          onPress={() =>
            Alert.alert('Apagar todas as notas?', 'Saem as notas, Minhas lojas e os vínculos de produtos. As listas ficam.', [
              { text: 'Cancelar', style: 'cancel' },
              {
                text: 'Apagar',
                style: 'destructive',
                onPress: () => {
                  clearReceiptsForTesting();
                  showMessage('Notas apagadas.');
                },
              },
            ])
          }
        />
      ) : null}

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
