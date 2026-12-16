import { router } from 'expo-router';

import type { ListType } from '@/utils/lists/list-types';

import { useAppStore } from './use-app-store';

/** Abre a lista na aba Início, deixando o Início como tela anterior. */
export function openList(id: string, options: { rename?: boolean } = {}) {
  router.navigate(
    { pathname: '/list/[id]', params: options.rename ? { id, rename: '1' } : { id } },
    { withAnchor: true },
  );
}

/** "Outra" pede um nome; as demais já nascem com o nome do tipo. */
export function createAndOpen(type: ListType) {
  openList(useAppStore.getState().createList(type), { rename: type === 'custom' });
}
