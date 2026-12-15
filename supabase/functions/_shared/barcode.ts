// Código de barras (GTIN), igual a src/utils/barcode.ts: o robô e o app precisam gravar do mesmo jeito.
// As Edge Functions não importam de src/; o teste em collect-prices confere que os dois concordam.

const GTIN_LENGTHS = [8, 12, 13, 14];

/**
 * Lê um código de barras e devolve sempre com 14 dígitos.
 * O mesmo produto aparece com 12 ou 13 dígitos conforme a fonte; com 14, todos ficam iguais.
 * Devolve `null` se o código não for válido.
 */
export function normalizeBarcode(text: string): string | null {
  const digits = text.replace(/[\s.-]/g, '');
  if (!/^\d+$/.test(digits) || !GTIN_LENGTHS.includes(digits.length)) return null;
  const gtin = digits.padStart(14, '0');
  if (/^0+$/.test(gtin) || checkDigit(gtin.slice(0, 13)) !== Number(gtin[13])) return null;
  return gtin;
}

/** Dígito verificador do GTIN: pesos 3 e 1 alternados, a partir da direita. */
function checkDigit(body: string): number {
  let sum = 0;
  for (let i = 0; i < body.length; i += 1) {
    const weight = (body.length - i) % 2 === 1 ? 3 : 1;
    sum += Number(body[i]) * weight;
  }
  return (10 - (sum % 10)) % 10;
}
