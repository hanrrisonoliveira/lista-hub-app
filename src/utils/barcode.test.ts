import { normalizeBarcode } from './barcode';

test.each([
  ['7894900011517', '07894900011517'], // Coca-Cola 2 L, com 13 dígitos
  ['07894900011517', '07894900011517'],
  ['789 4900 01151-7', '07894900011517'],
  ['036000291452', '00036000291452'], // 12 dígitos (UPC)
  ['96385074', '00000096385074'], // 8 dígitos
])('lê o código %p', (text, gtin) => {
  expect(normalizeBarcode(text)).toBe(gtin);
});

test.each(['7894900011518', '789490001151', 'abc', '', '0000000000000', '1234567890123'])(
  'recusa o código %p',
  (text) => {
    expect(normalizeBarcode(text)).toBeNull();
  },
);
