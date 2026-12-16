import { useState } from 'react';

import { Button } from '@/components/button';
import { Sheet } from '@/components/sheet';
import { Txt } from '@/components/txt';
import { saveNow, signOut } from '@/hooks/account';
import { useAccount } from '@/hooks/use-account';
import { useAppStore } from '@/hooks/use-app-store';
import { describeSignOut } from '@/utils/account/account-messages';
import { colors } from '@/utils/ui/theme';

export function SignOutSheet({ onClose }: { onClose: () => void }) {
  const pending = useAppStore((s) => s.outbox.length);
  const rejected = useAppStore((s) => s.rejected.length);
  const signedOut = useAccount((s) => s.status === 'signed-out');
  const [busy, setBusy] = useState<'saving' | 'leaving' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const unsaved = pending + rejected > 0;

  // Ao terminar, a conta fecha e o painel sai da tela junto com o cartão.
  const leave = () => {
    setBusy('leaving');
    void signOut();
  };
  const save = async () => {
    setError(null);
    setBusy('saving');
    const saved = await saveNow();
    // Se algo foi recusado pelo servidor, a pessoa decide de novo, com o aviso atualizado.
    if (saved && useAppStore.getState().rejected.length === 0) return leave();
    setBusy(null);
    if (!saved) setError('Não deu para salvar agora. Confira a internet e tente de novo.');
  };

  return (
    <Sheet title="Sair da conta?" onClose={busy ? () => {} : onClose}>
      <Txt>{describeSignOut(pending, rejected)}</Txt>
      {error ? <Txt color={colors.danger} accessibilityLiveRegion="polite">{error}</Txt> : null}
      {pending > 0 && !signedOut ? (
        <Button label={busy === 'saving' ? 'Salvando…' : 'Salvar e sair'} disabled={!!busy} onPress={save} />
      ) : null}
      <Button
        label={busy === 'leaving' ? 'Saindo…' : unsaved ? 'Sair sem salvar' : 'Sair'}
        disabled={!!busy}
        background={unsaved ? colors.priceNeutral : colors.brand}
        color={unsaved ? colors.danger : colors.surface}
        onPress={leave}
      />
    </Sheet>
  );
}
