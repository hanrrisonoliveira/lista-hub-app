import type { ListType } from '../lists/types';

export const UNITS = ['unit', 'kg', 'liter', 'dozen', 'pack'] as const;
export type Unit = (typeof UNITS)[number];

export const UNIT_LABELS: Record<Unit, { short: string; long: string }> = {
  unit: { short: 'un', long: 'unidade' },
  kg: { short: 'kg', long: 'kg' },
  liter: { short: 'L', long: 'litro' },
  dozen: { short: 'dúzia', long: 'dúzia' },
  pack: { short: 'pacote', long: 'pacote' },
};

export function formatQuantity(quantity: number): string {
  return String(Number(quantity.toFixed(3))).replace('.', ',');
}

/** "2 un", "1,5 kg", "2 dúzias" */
export function formatAmountWithUnit(quantity: number, unit: Unit): string {
  const { short } = UNIT_LABELS[unit];
  const plural = quantity > 1 && (unit === 'dozen' || unit === 'pack') ? 's' : '';
  return `${formatQuantity(quantity)} ${short}${plural}`;
}

/** Quantidade exibida ao lado do item. Só o Mercado usa medida; nas outras listas, 1 não precisa aparecer. */
export function itemAmount(type: ListType, { quantity, unit }: { quantity: number; unit: Unit }): string | null {
  if (type === 'tasks') return null;
  // Item antigo salvo com medida continua mostrando-a, para "2 kg" não virar "2".
  if (type === 'market' || unit !== 'unit') return formatAmountWithUnit(quantity, unit);
  return quantity === 1 ? null : formatQuantity(quantity);
}

/** Devolve null quando o texto não é uma quantidade maior que zero. */
export function parseQuantity(text: string): number | null {
  const clean = text.trim().replace(',', '.');
  if (!/^\d{1,4}(\.\d{1,3})?$/.test(clean)) return null;
  const value = Number(clean);
  return value > 0 ? value : null;
}
