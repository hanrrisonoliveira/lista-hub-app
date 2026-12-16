import { router } from 'expo-router';

import { deviceStorage } from '@/utils/account/device-storage';

import { useAppStore } from './use-app-store';

const SEEN_KEY = 'listahub:welcome-seen';

/** A entrada só aparece para quem nunca passou por ela e ainda não tem listas nem conta neste aparelho. */
export function needsWelcome(): boolean {
  const { account, lists } = useAppStore.getState();
  return account === null && Object.keys(lists).length === 0 && deviceStorage.getItem(SEEN_KEY) === null;
}

export const markWelcomeSeen = () => deviceStorage.setItem(SEEN_KEY, 'true');

/** Fecha a entrada e abre o Início, sem deixar as boas-vindas para trás no botão Voltar. */
export function finishWelcome() {
  markWelcomeSeen();
  if (router.canDismiss()) router.dismissAll();
  router.replace('/');
}
