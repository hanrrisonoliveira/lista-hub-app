import { useState } from 'react';

import { Button } from '@/components/button';
import { Sheet } from '@/components/sheet';
import { Txt } from '@/components/txt';
import { deleteAccount } from '@/hooks/account';
import { colors } from '@/utils/ui/theme';

export function DeleteAccountSheet({ onClose }: { onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    setError(null);
    setBusy(true);
    const failure = await deleteAccount();
    // Se deu certo, a conta fechou e o painel já saiu da tela.
    if (!failure) return;
    setBusy(false);
    setError(failure);
  };

  return (
    <Sheet title="Excluir a conta?" onClose={busy ? () => {} : onClose}>
      <Txt>
        Sua conta e todas as listas dela serão apagadas do servidor e deste aparelho. Não dá para desfazer nem
        recuperar depois.
      </Txt>
      {error ? <Txt color={colors.danger} accessibilityLiveRegion="polite">{error}</Txt> : null}
      <Button
        label={busy ? 'Excluindo…' : 'Excluir conta e listas'}
        disabled={busy}
        background={colors.danger}
        onPress={confirm}
      />
      <Button
        label="Manter a conta"
        disabled={busy}
        background={colors.priceNeutral}
        color={colors.text}
        onPress={onClose}
      />
    </Sheet>
  );
}
