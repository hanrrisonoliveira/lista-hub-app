// Tipo da loja pela mistura dos produtos da nota, usando a classificação fiscal (NCM) de cada item.
// Decidido em 16/12/2026 (PLANEJAMENTO.md, fase 6): mercado vende de tudo, então vale a nota inteira,
// nunca um item sozinho. Na dúvida, o app pergunta à pessoa.

export type ProductGroup = 'food' | 'medicine' | 'hygiene' | 'cleaning' | 'construction' | 'other';
/**
 * Lista fixa, decidida com o dono em 16/12/2026: tipo novo só entra com a regra que o reconhece.
 * `other` só é escolhido pela pessoa; a nota nunca diz "outra".
 */
export const STORE_KINDS = ['market', 'greengrocer', 'butcher', 'bakery', 'pharmacy', 'construction', 'other'] as const;
export type StoreKind = (typeof STORE_KINDS)[number];

export const STORE_KIND_LABELS: Record<StoreKind, string> = {
  market: 'Mercado',
  greengrocer: 'Hortifruti',
  butcher: 'Açougue',
  bakery: 'Padaria',
  pharmacy: 'Farmácia',
  construction: 'Construção',
  other: 'Outra',
};

/** Lojas de comida: a nota delas entra na lista de Mercado sem aviso. As demais pedem confirmação. */
export const isFoodStore = (kind: StoreKind | null) =>
  kind === 'market' || kind === 'greengrocer' || kind === 'butcher' || kind === 'bakery';

/** Itens do que a padaria vende: pães e bolos, café, leite e queijos, frios. */
const BAKERY_PREFIXES = ['1905', '0901', '2101', '0401', '0402', '0403', '0406', '1601', '1602'];

/** Frutas, legumes e verduras. */
const PRODUCE_PREFIXES = ['07', '08'];
/** Carnes, frango, peixe e embutidos. */
const MEAT_PREFIXES = ['02', '03', '1601', '1602'];

/** Materiais de obra. Panelas, louças e copos (7323, 6911, 7013...) ficam de fora: o mercado também vende. */
const CONSTRUCTION_PREFIXES = [
  '25', // cimento, cal, areia
  '68', // pedra, gesso, cimento-amianto
  '72', // ferro e aço em barras
  '3208', '3209', '3210', '3214', // tintas, vernizes, massa
  '3917', '3922', '3925', // canos, louça sanitária e peças de plástico para obra
  '4418', // portas e janelas de madeira
  '6907', '6908', '6910', // pisos, azulejos e louça sanitária
  '7306', '7308', '7317', '7318', // tubos, estruturas, pregos e parafusos
  '8301', '8302', // fechaduras e ferragens
  '8481', // torneiras e registros
  '8536', '8544', // interruptores, tomadas e fios
];

const HYGIENE_PREFIXES = ['33', '3401', '4818', '9619']; // beleza, sabonete, papel higiênico, fraldas
const CLEANING_PREFIXES = ['3402', '3405', '3808', '9603']; // detergente, cera, desinfetante, vassoura

const startsWithAny = (ncm: string, prefixes: readonly string[]) => prefixes.some((p) => ncm.startsWith(p));

/** Grupo do produto pelos primeiros dígitos do NCM. */
export function productGroup(ncm: string | null): ProductGroup | null {
  if (!ncm || !/^\d{8}$/.test(ncm)) return null;
  const chapter = Number(ncm.slice(0, 2));
  if (startsWithAny(ncm, CONSTRUCTION_PREFIXES)) return 'construction';
  if (startsWithAny(ncm, HYGIENE_PREFIXES)) return 'hygiene';
  if (startsWithAny(ncm, CLEANING_PREFIXES)) return 'cleaning';
  if (chapter === 30) return 'medicine';
  if (chapter >= 1 && chapter <= 22) return 'food';
  return 'other';
}

export type StoreKindGuess =
  /** A nota deixa claro o tipo da loja. */
  | { kind: StoreKind; sure: true }
  /** Sem dados bastantes (versão resumida, sem NCM) ou mistura que não diz: perguntar à pessoa. */
  | { kind: null; sure: false };

/** Proporções conferidas com notas inventadas; ajuste com notas reais se errar. */
const MARKET_MIN_FOOD = 0.4;
/** Hortifruti e açougue quase só vendem isso; mercado com muita fruta na compra não chega a tanto. */
const SPECIALTY_MIN_SHARE = 0.7;
const BAKERY_MAX_ITEMS = 10;
const BAKERY_MIN_SHARE = 0.6;
const PHARMACY_MIN_MEDICINE = 0.3;
const CONSTRUCTION_MIN_SHARE = 0.5;
/** Abaixo disso a nota não diz nada sozinha. */
const MIN_ITEMS_WITH_NCM = 2;

/** Tipo da loja pelos NCMs dos itens da nota. Conta itens, não valores: um item caro não decide sozinho. */
export function guessStoreKind(ncms: readonly (string | null)[]): StoreKindGuess {
  const known = ncms.filter((ncm): ncm is string => productGroup(ncm) !== null);
  if (known.length < MIN_ITEMS_WITH_NCM) return { kind: null, sure: false };

  const share = (test: (ncm: string) => boolean) => known.filter(test).length / known.length;
  const ofGroup = (group: ProductGroup) => share((ncm) => productGroup(ncm) === group);

  if (ofGroup('construction') >= CONSTRUCTION_MIN_SHARE) return { kind: 'construction', sure: true };
  if (ofGroup('medicine') >= PHARMACY_MIN_MEDICINE && ofGroup('food') < MARKET_MIN_FOOD) {
    return { kind: 'pharmacy', sure: true };
  }
  if (share((ncm) => startsWithAny(ncm, MEAT_PREFIXES)) >= SPECIALTY_MIN_SHARE) return { kind: 'butcher', sure: true };
  if (share((ncm) => startsWithAny(ncm, PRODUCE_PREFIXES)) >= SPECIALTY_MIN_SHARE) {
    return { kind: 'greengrocer', sure: true };
  }
  if (known.length <= BAKERY_MAX_ITEMS && share((ncm) => startsWithAny(ncm, BAKERY_PREFIXES)) >= BAKERY_MIN_SHARE) {
    return { kind: 'bakery', sure: true };
  }
  if (ofGroup('food') >= MARKET_MIN_FOOD) return { kind: 'market', sure: true };
  return { kind: null, sure: false };
}
