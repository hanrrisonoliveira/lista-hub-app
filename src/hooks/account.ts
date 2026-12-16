import type { Session } from '@supabase/supabase-js';
import { addNetworkStateListener } from 'expo-network';
import { AppState } from 'react-native';

import { describeLoginError } from '@/utils/account/account-messages';
import { supabase } from '@/utils/account/supabase';
import { closeAccount, eraseAccount, openAccount } from '@/utils/sync/account';
import { startSync } from '@/utils/sync/engine';

import { rememberEmail, useAccount } from './use-account';
import { useAppStore } from './use-app-store';

/** Sem servidor configurado, nada de conta aparece no app. */
export const hasAccounts = supabase !== null;

/** O único motor ligado. Fica fora dos componentes para a remontagem da tela não criar outro. */
let sync: (ReturnType<typeof startSync> & { account: string }) | null = null;
/** Saindo ou excluindo: os avisos da sessão não podem reabrir a conta no meio. */
let leaving = false;

function stopAccountSync() {
  sync?.stop();
  sync = null;
}

/** Liga o motor da conta aberta. Se ele já está ligado, não faz nada. */
function startAccountSync() {
  const { account } = useAppStore.getState();
  if (!supabase || !account || sync?.account === account) return;
  stopAccountSync();
  useAccount.setState({ status: 'syncing' });
  sync = { ...startSync(supabase, useAppStore, (status) => useAccount.setState({ status })), account };
}

function openSession({ user }: Session) {
  if (useAppStore.getState().account !== user.id) {
    stopAccountSync();
    openAccount(useAppStore, user.id);
  }
  rememberEmail(user.email ?? null);
  startAccountSync();
}

/** Acompanha a sessão, a rede e a volta ao app. Chame uma vez, na raiz; devolve a função que encerra. */
export function connectAccount(): () => void {
  if (!supabase) return () => {};
  const { auth } = supabase;

  startAccountSync();
  const { data } = auth.onAuthStateChange((_event, session) => {
    if (leaving) return;
    if (session) openSession(session);
    // Sessão perdida não apaga nada: o motor confere e pede para entrar de novo.
    else sync?.request();
  });

  // O acesso só é renovado com o app na tela.
  const onAppState = (state: string) => {
    if (state !== 'active') return void auth.stopAutoRefresh();
    void auth.startAutoRefresh();
    sync?.request();
  };
  if (AppState.currentState !== 'background') void auth.startAutoRefresh();
  const appState = AppState.addEventListener('change', onAppState);

  let online = true;
  const network = addNetworkStateListener(({ isConnected, isInternetReachable }) => {
    const before = online;
    online = isConnected !== false && isInternetReachable !== false;
    if (online && !before) sync?.request();
  });

  return () => {
    data.subscription.unsubscribe();
    appState.remove();
    network.remove();
    void auth.stopAutoRefresh();
    stopAccountSync();
  };
}

/** Envia o código. Devolve o aviso para a pessoa, ou `null` se deu certo. */
export async function sendCode(email: string): Promise<string | null> {
  try {
    const { error } = await supabase!.auth.signInWithOtp({ email });
    return error ? describeLoginError(error) : null;
  } catch (error) {
    return describeLoginError(error);
  }
}

type Verified = { error: null; broughtLists: boolean } | { error: string; wrongCode: boolean };

/** Confere o código e abre a conta. `broughtLists`: havia listas feitas sem login, que foram para ela. */
export async function verifyCode(email: string, token: string): Promise<Verified> {
  const { account, lists } = useAppStore.getState();
  const guestLists = account ? [] : Object.values(lists).filter((list) => !list.deletedAt);
  // Ao entrar de novo na mesma conta, o motor recomeça: ele pode estar terminando uma tentativa sem sessão.
  stopAccountSync();
  try {
    const { data, error } = await supabase!.auth.verifyOtp({ email, token, type: 'email' });
    if (error || !data.session) {
      return { error: describeLoginError(error), wrongCode: error?.code === 'otp_expired' };
    }
    openSession(data.session);
  } catch (error) {
    return { error: describeLoginError(error), wrongCode: false };
  } finally {
    startAccountSync();
  }
  const opened = useAppStore.getState().lists;
  return { error: null, broughtLists: guestLists.some((list) => opened[list.id]) };
}

/** Tenta salvar tudo agora. Devolve se não sobrou nada para enviar. */
export function saveNow(): Promise<boolean> {
  return new Promise((resolve) => {
    const done = () => resolve(useAppStore.getState().outbox.length === 0);
    if (!sync) return done();
    sync.request();
    const unsubscribe = useAccount.subscribe(({ status }) => {
      const left = useAppStore.getState().outbox.length > 0;
      // Mudança feita durante o envio: o motor já marcou outra rodada.
      if (status === 'syncing' || (status === 'idle' && left)) return;
      unsubscribe();
      done();
    });
  });
}

/** Encerra a sessão só neste aparelho. Ela sai daqui mesmo se o servidor não responder. */
async function endSession() {
  try {
    await supabase!.auth.signOut({ scope: 'local' });
  } catch {
    // Sem servidor, o acesso antigo vence sozinho.
  }
}

/** Sai da conta e tira os dados dela do aparelho. Avise antes se houver algo por enviar. */
export async function signOut(): Promise<void> {
  leaving = true;
  stopAccountSync();
  try {
    await endSession();
    closeAccount(useAppStore);
    rememberEmail(null);
  } finally {
    leaving = false;
  }
}

const DELETE_FAILED = 'Não foi possível excluir a conta. Confira a internet e tente de novo.';

async function requestDeletion(): Promise<'deleted' | 'unauthorized' | 'failed'> {
  const { data, error } = await supabase!.functions.invoke('delete-account', { method: 'POST' });
  if (!error) return data?.ok === true ? 'deleted' : 'failed';
  return error.context?.status === 401 ? 'unauthorized' : 'failed';
}

/** Exclui a conta. Só mexe no aparelho depois que o servidor confirma. Devolve o aviso, ou `null`. */
export async function deleteAccount(): Promise<string | null> {
  leaving = true;
  stopAccountSync();
  try {
    let result = await requestDeletion();
    if (result === 'unauthorized') {
      const { error } = await supabase!.auth.refreshSession();
      if (!error) result = await requestDeletion();
      else if (!error.status || error.status >= 500) result = 'failed';
    }
    if (result === 'unauthorized') {
      // A sessão foi encerrada em outro lugar, mas a biblioteca a guarda até vencer, por até 1 hora.
      // Sem ela, o Perfil já pede para entrar de novo. As listas continuam no aparelho.
      await endSession();
      return 'A conta não foi excluída. Entre de novo e tente outra vez.';
    }
    if (result === 'failed') return DELETE_FAILED;
    await endSession();
    eraseAccount(useAppStore);
    rememberEmail(null);
    return null;
  } catch {
    return DELETE_FAILED;
  } finally {
    leaving = false;
    // Se a conta continua aberta, volta a salvar como antes.
    startAccountSync();
  }
}
