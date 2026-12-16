import { create } from 'zustand';

import { deviceStorage } from '@/utils/account/device-storage';
import type { SyncStatus } from '@/utils/sync/engine';

type AccountState = {
  /** E-mail da conta aberta. Fica guardado para ela aparecer, e poder entrar de novo, mesmo sem sessão. */
  email: string | null;
  status: SyncStatus;
};

const EMAIL_KEY = 'listahub:email';

const readEmail = (): string | null => {
  const raw = deviceStorage.getItem(EMAIL_KEY);
  return raw === null ? null : (JSON.parse(raw) as string);
};

/** Situação da conta para as telas. Se há conta aberta, quem diz é `account`, em `useAppStore`. */
export const useAccount = create<AccountState>(() => ({ email: readEmail(), status: 'syncing' }));

export function rememberEmail(email: string | null) {
  if (email === useAccount.getState().email) return;
  if (email === null) deviceStorage.removeItem(EMAIL_KEY);
  else deviceStorage.setItem(EMAIL_KEY, JSON.stringify(email));
  useAccount.setState({ email });
}
