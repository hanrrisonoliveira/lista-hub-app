import type { ListType } from '../lists/list-types';

export const colors = {
  background: '#F4F5F7',
  surface: '#FFFFFF',
  text: '#1E2633',
  textMuted: '#586173',
  brand: '#2C4770',
  border: '#DDE1E8',
  inputBorder: '#8A94A6',
  priceNeutral: '#F2F3F6',
  priceBest: '#FFE49A',
  totalBest: '#FFD873',
  danger: '#A33820',
  scrim: 'rgba(30, 38, 51, 0.55)',
} as const;

export type ListColors = { solid: string; onSolid: string; tint: string; dark: string };

export const listColors: Record<ListType, ListColors> = {
  market: { solid: '#C2472D', onSolid: '#FFFFFF', tint: '#FBE3DB', dark: '#A33820' },
  pharmacy: { solid: '#1D6E96', onSolid: '#FFFFFF', tint: '#DAEDF6', dark: '#175A7B' },
  tasks: { solid: '#6C4BA3', onSolid: '#FFFFFF', tint: '#EBE3F8', dark: '#593D88' },
  home: { solid: '#F0B429', onSolid: '#1E2633', tint: '#FDEDC8', dark: '#7A5800' },
  travel: { solid: '#2C5FC4', onSolid: '#FFFFFF', tint: '#DFE8FB', dark: '#234D9F' },
  custom: { solid: '#56617A', onSolid: '#FFFFFF', tint: '#E6E9F0', dark: '#434C61' },
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24 } as const;
export const radius = { price: 10, control: 12, button: 14, card: 16, feature: 20, sheet: 24 } as const;

/** Largura máxima do conteúdo das telas de entrada e ajuda, para não esticar no tablet. */
export const CONTENT_WIDTH = 560;

/** Acima desta ampliação da letra, o que fica lado a lado passa a ocupar a largura toda. */
export const LARGE_TEXT = 1.2;

export const fonts = {
  medium: 'Figtree_500Medium',
  semibold: 'Figtree_600SemiBold',
  bold: 'Figtree_700Bold',
} as const;

export const type = {
  tabTitle: { fontFamily: fonts.bold, fontSize: 34, lineHeight: 42 },
  listTitle: { fontFamily: fonts.bold, fontSize: 26, lineHeight: 34 },
  cardTitle: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 27 },
  item: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 24 },
  strong: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 23 },
  body: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 23 },
  support: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 20 },
  small: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16 },
} as const;
