import type { ListType } from './list-types';

export const LIST_TYPE_LABELS: Record<ListType, string> = {
  market: 'Mercado',
  pharmacy: 'Farmácia',
  tasks: 'Tarefas',
  home: 'Casa',
  travel: 'Viagem',
  custom: 'Outra',
};

export const LIST_TYPE_HINTS: Record<ListType, string> = {
  market: 'Compara 3 mercados',
  pharmacy: 'Dose e observação',
  tasks: 'Organiza por data',
  home: 'Reparos e utensílios',
  travel: 'O que levar na mala',
  custom: 'Do seu jeito',
};

/** Exemplo exibido no campo de adicionar. */
export const ADD_PLACEHOLDERS: Record<ListType, string> = {
  market: 'Ex.: 3 detergente',
  pharmacy: 'Ex.: 2 soro fisiológico',
  tasks: 'Nova tarefa',
  home: 'Ex.: 4 lâmpada',
  travel: 'Ex.: 3 camiseta',
  custom: 'Novo item',
};
