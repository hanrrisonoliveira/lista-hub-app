import { capitalize, normalize } from '../text';
import { parseQuantity, type Unit } from './units';

export type QuickAdd = { name: string; quantity: number; unit: Unit };

const PATTERN =
  /^(\d+(?:[.,]\d+)?)\s*(kg|quilos?|g|gramas?|mg|mcg|ml|l|litros?|un|unidades?|d[uú]zias?|pacotes?|pct)?\s+(?:de\s+)?(.+)$/i;

function toUnit(word: string): Unit {
  if (/^(kg|quilo)/.test(word)) return 'kg';
  if (/^l/.test(word)) return 'liter';
  if (/^d/.test(word)) return 'dozen';
  if (/^p/.test(word)) return 'pack';
  return 'unit';
}

/**
 * "2 kg de batata" → Batata, 2, kg. Gramas, mg e ml ficam no nome: são a embalagem.
 * Sem `withUnits` (listas que não são de mercado), toda medida fica no nome: "Ração 2 kg".
 */
export function parseQuickAdd(text: string, withUnits = true): QuickAdd {
  const clean = text.replace(/\s+/g, ' ').trim();
  const match = PATTERN.exec(clean);
  const quantity = match ? parseQuantity(match[1]) : null;
  if (!match || quantity === null) return { name: capitalize(clean), quantity: 1, unit: 'unit' };

  const word = normalize(match[2] ?? '');
  const name = capitalize(match[3]);
  if (/^(g|ml|mg|mcg)/.test(word)) {
    return { name: `${name} ${match[1]} ${word.startsWith('g') ? 'g' : word}`, quantity: 1, unit: 'unit' };
  }
  const unit = toUnit(word);
  if (!withUnits && unit !== 'unit') return { name: `${name} ${match[1]} ${match[2].toLowerCase()}`, quantity: 1, unit: 'unit' };
  return { name, quantity, unit };
}
