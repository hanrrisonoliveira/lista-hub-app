import type { ListType } from './list-types';
import { parseQuickAdd, type QuickAdd } from './parse-quick-add';
import { capitalize, normalize, truncate } from '../text';

const MAX_NAME = 120;
// Marcas invisíveis que o WhatsApp põe no texto, e os asteriscos e tis de negrito e riscado.
const NOISE = /[\u200b\u200e\u200f\ufeff*~]/g;
// "[14/12/2026 10:30] Ana: leite", ao copiar várias mensagens.
const CHAT_PREFIX = /^\[[^\]]*\d{1,2}:\d{2}[^\]]*\]\s*[^:]+:\s*/;
const BULLET = /^(?:(?:[-–—•·▪◦‣✓✔✅☐☑]\ufe0f?|\[[ xX]?\])\s*)+/u;
const NUMBERED = /^\d{1,3}[.)]\s+/;
const DASH_NUMBER = /^(\d{1,3})\s+[-–—]\s+/;

function toLines(text: string): string[] {
  const clean = text.replace(NOISE, '');
  const lines = clean.split(/[\r\n\u2028]+/).filter((l) => l.trim());
  // Em uma linha só, separa por vírgula; "1,5 kg" continua inteiro.
  const parts = lines.length === 1 ? lines[0].split(/;|,(?!\d)/) : lines;
  return parts
    .map((l) => l.trim().replace(CHAT_PREFIX, '').replace(BULLET, '').replace(NUMBERED, '').trim())
    // "Hortifruti:" é título, não item.
    .filter((l) => /[a-z0-9]/.test(normalize(l)) && !l.endsWith(':'));
}

/** Cada linha vira um item. Nomes repetidos, no texto ou em `existing`, entram em `skipped`. */
export function parsePastedItems(
  text: string,
  type: ListType,
  existing: readonly string[] = [],
): { items: QuickAdd[]; skipped: number } {
  const lines = toLines(text);
  // "1 - leite, 2 - café" é numeração; "2 - leite" solto é quantidade.
  const numbered = lines.length > 1 && lines.every((l, i) => Number(DASH_NUMBER.exec(l)?.[1]) === i + 1);

  const seen = new Set(existing.map(normalize));
  const items: QuickAdd[] = [];
  let skipped = 0;
  for (const raw of lines) {
    const line = raw.replace(DASH_NUMBER, numbered ? '' : '$1 ');
    const item: QuickAdd =
      type === 'tasks'
        ? { name: capitalize(line), quantity: 1, unit: 'unit' }
        : parseQuickAdd(line.replace(/^(\d+)\s*x\s+/i, '$1 '), type === 'market');
    const name = truncate(item.name, MAX_NAME).trim();
    const key = normalize(name);
    if (seen.has(key)) {
      skipped += 1;
      continue;
    }
    seen.add(key);
    items.push({ ...item, name });
  }
  return { items, skipped };
}
