// Notas fiscais guardadas no aparelho, "Minhas lojas" e os preços pagos (etapa D da fase 6, PLANEJAMENTO.md).
// Tudo aqui é função pura: o estado fica em `src/hooks/use-receipt-store.ts`.
//
// Ainda não vai para a conta (etapa F). Nada aqui guarda CPF ou nome: `parseReceiptPage` já os descarta.

import { DEFAULT_STORES, type Item, type List, type Prices } from '../lists/list-types';
import type { Receipt, ReceiptItem } from './receipt';
import { guessStoreKind, isFoodStore, productGroup, type StoreKind } from './store-kind';
import { capitalize, normalize } from '../text';
import type { Unit } from '../lists/units';

export type SavedReceipt = Receipt & {
  /** Chave de acesso de 44 números: a mesma nota lida duas vezes não se repete. */
  key: string;
  /** Loja em "Minhas lojas". */
  storeId: string;
  /** Quando a pessoa leu a nota, em ISO. */
  savedAt: string;
};

export type MyStore = {
  /** `cnpj:<CNPJ>` para as lojas das notas, `manual:<uuid>` para as criadas à mão. Cabe em `list_stores.store_id`. */
  id: string;
  cnpj: string | null;
  /** Nome que a pessoa vê e pode trocar ("Assaí"). Começa pela razão social, que costuma ser outra ("SENDAS DISTRIBUIDORA S/A"). */
  name: string;
  /** Como a nota escreve. Vazio nas lojas criadas à mão. */
  legalName: string;
  address: string;
  city: string;
  /** `null`: ainda não se sabe; o app pergunta à pessoa quando precisar. */
  kind: StoreKind | null;
  /** Escolhido pela pessoa: a mistura das notas não muda mais. */
  kindByPerson: boolean;
  createdAt: string;
  updatedAt: string;
};

/** Produto da nota ligado a um item, pelo nome do item (normalizado). Vale para todas as listas. */
export type ProductLink = {
  /** Código de barras do produto, quando a nota traz. */
  barcode: string | null;
  /** Código interno de cada loja, para os produtos sem código de barras (frutas, carnes, pão). */
  codes: Record<string, string>;
};

export type ReceiptData = {
  receipts: Record<string, SavedReceipt>;
  stores: Record<string, MyStore>;
  links: Record<string, ProductLink>;
};

export const EMPTY_RECEIPT_DATA: ReceiptData = { receipts: {}, stores: {}, links: {} };

export const storeIdFor = (cnpj: string) => `cnpj:${cnpj}`;

const LEGAL_SUFFIXES = /\b(ltda|s\/?a|eireli|epp|me|comercio de alimentos|com(ercio)?\.?)\.?$/i;

/** "MERCADO EXEMPLO LTDA" vira "Mercado Exemplo". A pessoa pode trocar depois. */
export function storeDisplayName(legalName: string): string {
  let name = legalName.trim();
  for (let previous = ''; previous !== name; ) {
    previous = name;
    name = name.replace(LEGAL_SUFFIXES, '').replace(/[\s,.-]+$/, '');
  }
  const words = (name || legalName).toLowerCase().split(/\s+/);
  return words.map((word) => (['de', 'da', 'do', 'das', 'dos', 'e'].includes(word) ? word : capitalize(word))).join(' ');
}

export type AddReceiptResult = {
  data: ReceiptData;
  /** `duplicate`: a nota já estava guardada e nada mudou. `upgraded`: a versão resumida foi trocada pela em abas. */
  status: 'added' | 'duplicate' | 'upgraded';
  storeId: string;
  /** Loja vista pela primeira vez. */
  newStore: boolean;
};

/** Guarda a nota inteira e a loja dela em "Minhas lojas". */
export function addReceipt(data: ReceiptData, key: string, receipt: Receipt, now = new Date().toISOString()): AddReceiptResult {
  const storeId = storeIdFor(receipt.store.cnpj);
  const old = data.receipts[key];
  const newStore = !data.stores[storeId];
  if (old && !(old.detail === 'summary' && receipt.detail === 'tabs')) {
    return { data, status: 'duplicate', storeId, newStore };
  }

  const receipts = { ...data.receipts, [key]: { ...receipt, key, storeId, savedAt: old?.savedAt ?? now } };
  const current = data.stores[storeId];
  const store: MyStore = {
    id: storeId,
    cnpj: receipt.store.cnpj,
    name: current?.name ?? storeDisplayName(receipt.store.name),
    legalName: receipt.store.name,
    address: receipt.store.address,
    city: receipt.store.city,
    kind: current?.kindByPerson ? current.kind : guessKindOf(receipts, storeId),
    kindByPerson: current?.kindByPerson ?? false,
    createdAt: current?.createdAt ?? now,
    updatedAt: now,
  };
  return {
    data: { ...data, receipts, stores: { ...data.stores, [storeId]: store } },
    status: old ? 'upgraded' : 'added',
    storeId,
    newStore,
  };
}

/** Todas as notas da loja juntas: uma compra pequena sozinha engana. */
function guessKindOf(receipts: Record<string, SavedReceipt>, storeId: string): StoreKind | null {
  const ncms = Object.values(receipts)
    .filter((r) => r.storeId === storeId)
    .flatMap((r) => r.items.map((item) => item.ncm));
  return guessStoreKind(ncms).kind;
}

/**
 * Desfaz `addReceipt`: tira a nota e, se a loja tinha entrado com ela, tira a loja também.
 * Uma nota trocada pela versão em abas (`upgraded`) não deve ser desfeita por aqui.
 */
export function removeReceipt(data: ReceiptData, key: string, dropStore: boolean): ReceiptData {
  const receipt = data.receipts[key];
  if (!receipt) return data;
  const receipts = { ...data.receipts };
  delete receipts[key];
  const stores = { ...data.stores };
  const stillUsed = Object.values(receipts).some((r) => r.storeId === receipt.storeId);
  if (dropStore && !stillUsed) delete stores[receipt.storeId];
  return { ...data, receipts, stores };
}

/**
 * Se a nota parece de mercado. Escanear pela lista de Mercado já diz que sim; só uma nota com os códigos
 * fiscais (versão em abas) pode dizer que não. O tipo escolhido pela pessoa vale mais que a mistura.
 */
export function looksLikeMarket(receipt: Receipt, store: MyStore | undefined): boolean {
  if (store?.kindByPerson) return isFoodStore(store.kind);
  // Com menos de 2 produtos classificados, a nota não diz nada sozinha.
  const ncms = receipt.items.map((item) => item.ncm);
  if (ncms.filter((ncm) => productGroup(ncm) !== null).length < 2) return true;
  return isFoodStore(guessStoreKind(ncms).kind);
}

/** Coluna da lista ligada à loja, ou `null`. */
export function slotOfStore(list: Pick<List, 'storeIds'>, storeId: string): number | null {
  const slot = list.storeIds?.indexOf(storeId) ?? -1;
  return slot >= 0 ? slot : null;
}

/** Coluna sugerida para uma loja nova: a primeira ainda sem loja e com o nome padrão ("Mercado 2"). */
export function suggestedSlot(list: Pick<List, 'storeIds' | 'storeNames'>): number | null {
  const slot = [0, 1, 2].find((i) => !list.storeIds?.[i] && list.storeNames[i] === DEFAULT_STORES[i]);
  return slot ?? null;
}

/** Loja criada à mão, sem nota. */
export function addManualStore(data: ReceiptData, id: string, name: string, now = new Date().toISOString()): ReceiptData {
  const store: MyStore = {
    id: `manual:${id}`,
    cnpj: null,
    name: name.trim(),
    legalName: '',
    address: '',
    city: '',
    kind: 'market',
    kindByPerson: true,
    createdAt: now,
    updatedAt: now,
  };
  return { ...data, stores: { ...data.stores, [store.id]: store } };
}

export function patchStore(
  data: ReceiptData,
  id: string,
  patch: Partial<Pick<MyStore, 'name' | 'kind'>>,
  now = new Date().toISOString(),
): ReceiptData {
  const store = data.stores[id];
  if (!store) return data;
  const name = patch.name?.trim() || store.name;
  const kindByPerson = store.kindByPerson || patch.kind !== undefined;
  return {
    ...data,
    stores: { ...data.stores, [id]: { ...store, ...patch, name, kindByPerson, updatedAt: now } },
  };
}

/** Liga o produto de uma nota ao item, para os preços daquela loja chegarem a ele nas próximas notas. */
export function linkProduct(
  data: ReceiptData,
  itemName: string,
  storeId: string,
  line: Pick<ReceiptItem, 'barcode' | 'storeCode'>,
): ReceiptData {
  const name = normalize(itemName);
  if (!name || (!line.barcode && !line.storeCode)) return data;
  const old = data.links[name] ?? { barcode: null, codes: {} };
  const link: ProductLink = {
    barcode: line.barcode ?? old.barcode,
    codes: line.storeCode ? { ...old.codes, [storeId]: line.storeCode } : old.codes,
  };
  return { ...data, links: { ...data.links, [name]: link } };
}

// ---------- preços pagos ----------

export type PaidPrice = {
  /** Preço pago por medida, com desconto, em centavos. */
  cents: number;
  unit: Unit;
  /** Data da compra, em ISO. */
  paidAt: string;
};

/** Preço mais recente de cada produto em cada loja. Monte uma vez e consulte por item. */
export type PriceIndex = {
  byBarcode: Map<string, PaidPrice>;
  byCode: Map<string, PaidPrice>;
};

const indexKey = (storeId: string, code: string) => `${storeId}|${code}`;

/**
 * O preço da nota não vence: vale o da nota mais recente de cada loja (decidido em 16/12/2026).
 * Se o mesmo produto aparece em mais de uma linha da nota, vale o preço médio pago.
 */
export function buildPriceIndex(receipts: Record<string, SavedReceipt>): PriceIndex {
  const index: PriceIndex = { byBarcode: new Map(), byCode: new Map() };
  const sorted = Object.values(receipts).sort((a, b) => Date.parse(a.issuedAt) - Date.parse(b.issuedAt));
  for (const receipt of sorted) {
    const lines = new Map<string, { codes: [Map<string, PaidPrice>, string][]; paid: number; quantity: number; unit: Unit }>();
    for (const item of receipt.items) {
      const id = item.barcode ?? (item.storeCode ? `code:${item.storeCode}` : null);
      if (!id) continue;
      const line = lines.get(id) ?? { codes: [], paid: 0, quantity: 0, unit: item.unit };
      if (line.unit !== item.unit) continue;
      if (line.codes.length === 0) {
        if (item.barcode) line.codes.push([index.byBarcode, indexKey(receipt.storeId, item.barcode)]);
        if (item.storeCode) line.codes.push([index.byCode, indexKey(receipt.storeId, item.storeCode)]);
      }
      line.paid += item.paidCents;
      line.quantity += item.quantity;
      lines.set(id, line);
    }
    for (const line of lines.values()) {
      const price: PaidPrice = { cents: Math.round(line.paid / line.quantity), unit: line.unit, paidAt: receipt.issuedAt };
      for (const [map, key] of line.codes) map.set(key, price);
    }
  }
  return index;
}

/** Preço pago pelo item numa loja: primeiro pelo código de barras, depois pelo código interno da loja. */
export function paidPrice(
  item: Pick<Item, 'name' | 'barcode'>,
  storeId: string,
  index: PriceIndex,
  links: Record<string, ProductLink>,
): PaidPrice | undefined {
  const link = links[normalize(item.name)];
  const barcode = item.barcode ?? link?.barcode;
  const byBarcode = barcode ? index.byBarcode.get(indexKey(storeId, barcode)) : undefined;
  if (byBarcode) return byBarcode;
  const code = link?.codes[storeId];
  return code ? index.byCode.get(indexKey(storeId, code)) : undefined;
}

/** De onde veio o preço de uma coluna: digitado pela pessoa ou pago numa nota fiscal. */
export type PriceOrigin = 'manual' | 'receipt' | null;
type Triple<T> = [T, T, T];

export type ResolvedPrices = {
  /** O que entra na comparação. */
  prices: Prices;
  origins: Triple<PriceOrigin>;
  /** Data da compra, em ISO, nos preços das notas; `null` nos digitados. */
  paidAt: Triple<string | null>;
};

/**
 * Preço de cada coluna para um item. O digitado sempre vale mais; sem ele, entra o da nota mais recente
 * da loja ligada à coluna, se a medida for a mesma. Entra sozinho na soma, sem a pessoa confirmar.
 */
export function receiptPrices(
  item: Pick<Item, 'name' | 'barcode' | 'prices' | 'unit'>,
  list: Pick<List, 'storeIds'>,
  index: PriceIndex,
  links: Record<string, ProductLink>,
): ResolvedPrices {
  const resolved: ResolvedPrices = { prices: [null, null, null], origins: [null, null, null], paidAt: [null, null, null] };
  for (const slot of [0, 1, 2] as const) {
    const typed = item.prices[slot];
    if (typed !== null) {
      resolved.prices[slot] = typed;
      resolved.origins[slot] = 'manual';
      continue;
    }
    const storeId = list.storeIds?.[slot];
    const paid = storeId ? paidPrice(item, storeId, index, links) : undefined;
    if (!paid || paid.unit !== item.unit) continue;
    resolved.prices[slot] = paid.cents;
    resolved.origins[slot] = 'receipt';
    resolved.paidAt[slot] = paid.paidAt;
  }
  return resolved;
}

/**
 * Itens com os preços que entram na soma: o digitado e, onde não há, o da nota.
 * Use só para calcular e mostrar; para editar, use os itens originais. Item sem mudança volta igual.
 */
export function withReceiptPrices<T extends Pick<Item, 'name' | 'barcode' | 'prices' | 'unit'>>(
  items: readonly T[],
  list: Pick<List, 'storeIds'>,
  index: PriceIndex,
  links: Record<string, ProductLink>,
): T[] {
  if (!list.storeIds || (index.byBarcode.size === 0 && index.byCode.size === 0)) return [...items];
  return items.map((item) => {
    const { prices } = receiptPrices(item, list, index, links);
    return prices.every((p, i) => p === item.prices[i]) ? item : { ...item, prices };
  });
}

/** Quantos itens da lista usam, na coluna, o preço pago numa nota (para o aviso "4 preços do Assaí entraram"). */
export function countReceiptPrices(
  items: readonly Pick<Item, 'name' | 'barcode' | 'prices' | 'unit'>[],
  list: Pick<List, 'storeIds'>,
  slot: number,
  index: PriceIndex,
  links: Record<string, ProductLink>,
): number {
  return items.filter((item) => receiptPrices(item, list, index, links).origins[slot] === 'receipt').length;
}

/** "2026-11-25T20:41:59-03:00" vira "25/11", no dia da própria nota. */
export function formatPaidDay(iso: string): string {
  const match = /^\d{4}-(\d{2})-(\d{2})/.exec(iso);
  return match ? `${match[2]}/${match[1]}` : '';
}

// ---------- ligação pelo nome ----------

/** Medidas e números não ajudam a achar o produto: "360g" e "360 GR" escrevem o mesmo. */
const NOISE = /^(\d+([.,]\d+)?[a-z]*|kg|g|gr|grs|ml|l|lt|un|und|unid|pct|pc|cx|c\/?\d*)$/;

function words(text: string): string[] {
  return normalize(text)
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 1 && !NOISE.test(word));
}

/** Uma palavra abreviada na nota ("BISC") vale para a inteira ("biscoito"), com pelo menos 3 letras. */
const sameWord = (a: string, b: string) =>
  a === b || (Math.min(a.length, b.length) >= 3 && (a.startsWith(b) || b.startsWith(a)));

export type NameCandidate<T> = { line: T; score: number };

const MIN_SCORE = 0.5;
const MAX_CANDIDATES = 5;

/**
 * Produtos da nota que podem ser o item, do mais parecido ao menos. Só sugere:
 * ligar pelo nome precisa da confirmação da pessoa (decidido em 16/12/2026).
 */
export function nameCandidates<T extends Pick<ReceiptItem, 'name'>>(itemName: string, lines: readonly T[]): NameCandidate<T>[] {
  const wanted = words(itemName);
  if (wanted.length === 0) return [];
  return lines
    .map((line) => {
      const found = words(line.name);
      const matched = wanted.filter((w) => found.some((f) => sameWord(w, f))).length;
      // Desempate: menos palavras sobrando na nota é mais parecido.
      const extra = Math.max(found.length - matched, 0);
      return { line, score: matched / wanted.length, extra };
    })
    .filter(({ score }) => score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score || a.extra - b.extra)
    .slice(0, MAX_CANDIDATES)
    .map(({ line, score }) => ({ line, score }));
}
