import Constants from 'expo-constants';
import { StyleSheet, View } from 'react-native';

import { archivedLists } from '@/features/lists/selectors';
import { useAppStore } from '@/features/lists/store';
import { Button } from '@/ui/Button';
import { ListBadge } from '@/ui/Icon';
import { Screen } from '@/ui/Screen';
import { colors, radius, space } from '@/ui/theme';
import { Txt } from '@/ui/Txt';

export default function ProfileScreen() {
  const archived = archivedLists(useAppStore((s) => s.lists));
  const restore = useAppStore((s) => s.setListArchived);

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
          <View key={list.id} style={[styles.card, styles.row]}>
            <ListBadge type={list.type} />
            <Txt variant="item" style={styles.name}>{list.name}</Txt>
            <Button
              label="Restaurar"
              accessibilityLabel={`Restaurar ${list.name}`}
              onPress={() => restore(list.id, false)}
            />
          </View>
        ))
      )}

      <Txt variant="support" color={colors.textMuted} style={styles.version}>
        {`ListaHub ${Constants.expoConfig?.version ?? ''}`}
      </Txt>
    </Screen>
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
