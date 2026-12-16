/** Formata centavos como "R$ 1.234,50", sem depender do Intl do aparelho. */
export function formatMoney(cents: number): string {
  return `R$ ${formatAmount(cents)}`;
}

/** Formata centavos como "1.234,50". */
export function formatAmount(cents: number): string {
  const whole = Math.floor(cents / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${whole},${(cents % 100).toString().padStart(2, '0')}`;
}

/** Texto lido pelo leitor de tela: "7 reais e 90 centavos". */
export function speakMoney(cents: number): string {
  const reais = Math.floor(cents / 100);
  const rest = cents % 100;
  const parts: string[] = [];
  if (reais > 0 || rest === 0) parts.push(`${reais} ${reais === 1 ? 'real' : 'reais'}`);
  if (rest > 0) parts.push(`${rest} ${rest === 1 ? 'centavo' : 'centavos'}`);
  return parts.join(' e ');
}

export type ParsedMoney = { ok: true; cents: number | null } | { ok: false };

const MAX_CENTS = 99_999_99;

/** Aceita "2,49", "2.49", "R$ 2,49" e "1.234,50". Vazio significa sem preço. */
export function parseMoney(text: string): ParsedMoney {
  const clean = text.replace(/R\$/i, '').replace(/\s/g, '');
  if (clean === '') return { ok: true, cents: null };

  let whole: string;
  let fraction: string;
  const grouped = /^(\d{1,3}(?:\.\d{3})+)(?:,(\d{1,2}))?$/.exec(clean);
  const plain = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(clean);
  if (grouped) {
    whole = grouped[1].replace(/\./g, '');
    fraction = grouped[2] ?? '';
  } else if (plain) {
    whole = plain[1];
    fraction = plain[2] ?? '';
  } else {
    return { ok: false };
  }

  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return cents > 0 && cents <= MAX_CENTS ? { ok: true, cents } : { ok: false };
}

/**
 * Formata o preço enquanto a pessoa digita. Os dois últimos números são os centavos: "12597" vira "125,97".
 * `previous` é o texto que estava no campo. O que não parece preço volta igual, para o erro aparecer ao salvar.
 */
export function formatMoneyInput(text: string, previous = ''): string {
  const clean = text.replace(/R\$/i, '').replace(/\s/g, '');
  if (/[^\d.,]/.test(clean)) return text;

  // Valor colado já com separador, como "2.5" ou "1.234": vale o que está escrito.
  const pasted = clean.length > previous.length + 1;
  if (pasted && /[.,]/.test(clean)) {
    const parsed = parseMoney(clean);
    if (parsed.ok && parsed.cents !== null) return formatAmount(parsed.cents);
  }

  const cents = Number(clean.replace(/\D/g, ''));
  if (cents > MAX_CENTS) return pasted ? text : previous;
  return cents === 0 ? '' : formatAmount(cents);
}
