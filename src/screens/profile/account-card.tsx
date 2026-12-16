import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Icon, type IconName } from '@/components/icon';
import { Txt } from '@/components/txt';
import { hasAccounts } from '@/hooks/account';
import { useAccount } from '@/hooks/use-account';
import { useAppStore } from '@/hooks/use-app-store';
import { describeRejected, describeSync, type SyncView } from '@/utils/account/account-messages';
import { colors, radius, space } from '@/utils/ui/theme';

import { DeleteAccountSheet } from './delete-account-sheet';
import { SignOutSheet } from './sign-out-sheet';

const ICONS: Record<SyncView['state'], IconName> = {
  ok: 'cloud-check-outline',
  busy: 'cloud-sync-outline',
  waiting: 'cloud-off-outline',
  'signed-out': 'account-alert-outline',
};

const login = () => router.push('/login');

export function AccountCard() {
  const hasAccount = useAppStore((s) => s.account !== null);
  return hasAccounts && hasAccount ? <SignedIn /> : <Guest />;
}

function Guest() {
  return (
    <View style={styles.card}>
      <Txt variant="cardTitle">Suas listas ficam neste aparelho</Txt>
      <Txt color={colors.textMuted}>
        O ListaHub funciona sem conta e sem internet. Se você desinstalar o app, as listas podem ser perdidas.
      </Txt>
      {hasAccounts ? <Button label="Entrar ou criar conta" onPress={login} style={styles.button} /> : null}
    </View>
  );
}

function SignedIn() {
  const { email, status } = useAccount();
  const pending = useAppStore((s) => s.outbox.length);
  const rejected = useAppStore((s) => s.rejected.length);
  const [sheet, setSheet] = useState<'sign-out' | 'delete' | null>(null);
  const view = describeSync(status, pending);
  const refused = describeRejected(rejected);
  const signedOut = view.state === 'signed-out';

  return (
    <View style={styles.card}>
      <Txt variant="cardTitle">Sua conta</Txt>
      {email ? <Txt color={colors.textMuted}>{email}</Txt> : null}
      <View style={styles.row}>
        <Icon name={ICONS[view.state]} color={signedOut ? colors.danger : colors.brand} />
        <View style={styles.fill}>
          <Txt variant="strong">{view.title}</Txt>
          {view.detail ? <Txt variant="support" color={colors.textMuted}>{view.detail}</Txt> : null}
        </View>
      </View>
      {refused ? (
        <View style={styles.row}>
          <Icon name="alert-circle-outline" color={colors.danger} />
          <Txt color={colors.danger} style={styles.fill}>{refused}</Txt>
        </View>
      ) : null}
      {signedOut ? <Button label="Entrar de novo" onPress={login} style={styles.button} /> : null}
      <View style={styles.actions}>
        <Button
          label="Sair"
          background={colors.priceNeutral}
          color={colors.text}
          onPress={() => setSheet('sign-out')}
          style={styles.fill}
        />
        {/* O servidor só exclui a conta de quem está com a sessão válida. */}
        {signedOut && sheet !== 'delete' ? null : (
          <Button
            label="Excluir conta"
            background="transparent"
            color={colors.danger}
            onPress={() => setSheet('delete')}
            style={styles.fill}
          />
        )}
      </View>
      {sheet === 'sign-out' ? <SignOutSheet onClose={() => setSheet(null)} /> : null}
      {sheet === 'delete' ? <DeleteAccountSheet onClose={() => setSheet(null)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.card, padding: space.lg, gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingTop: space.xs },
  fill: { flexGrow: 1, flexShrink: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, paddingTop: space.sm },
  button: { marginTop: space.sm },
});
