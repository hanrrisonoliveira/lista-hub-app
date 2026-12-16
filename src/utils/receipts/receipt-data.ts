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
  /** Lojas em que a pessoa desfez o vínculo: ali o item fica sem o preço da nota. */
  off?: string[];
};

export type ReceiptData = {
  receipts: Record<string, SavedReceipt>;
  stores: Record<string, MyStore>;
  links: Record<string, ProductLink>;
  /** Itens (pelo nome normalizado) já perguntados em "É o mesmo produto?", com as lojas: cada um é perguntado uma vez por loja. */
  asked: Record<string, string[]>;
};

export const EMPTY_RECEIPT_DATA: ReceiptData = { receipts: {}, stores: {}, links: {}, asked: {} };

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

/**
 * Coluna sugerida para a loja da nota, entre as ainda sem loja: primeiro a que já tem o nome dela
 * (a pessoa digitou "Covabra" e a nota é da "Covabra Supermercados"), depois a de nome padrão ("Mercado 2").
 * `null`: nenhuma serve sem trocar outra loja, e a pessoa escolhe.
 */
export function suggestedSlot(list: Pick<List, 'storeIds' | 'storeNames'>, storeNames: string[] = []): number | null {
  const free = [0, 1, 2].filter((i) => !list.storeIds?.[i]);
  const wanted = storeNames.flatMap(words);
  const byName = free.find((i) => {
    if (list.storeNames[i] === DEFAULT_STORES[i]) return false;
    const column = words(list.storeNames[i]);
    return column.length > 0 && column.every((w) => wanted.some((n) => sameWord(w, n)));
  });
  if (byName !== undefined) return byName;
  return free.find((i) => list.storeNames[i] === DEFAULT_STORES[i]) ?? null;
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
  const codes = { ...old.codes };
  // Trocar o produto desta loja: o código antigo dela sai, mesmo que o novo não tenha código interno.
  if (line.storeCode) codes[storeId] = line.storeCode;
  else delete codes[storeId];
  const link: ProductLink = { barcode: line.barcode ?? old.barcode, codes };
  const off = old.off?.filter((id) => id !== storeId);
  if (off?.length) link.off = off;
  return markAsked({ ...data, links: { ...data.links, [name]: link } }, itemName, storeId);
}

/** Desfaz o vínculo do item com os produtos da loja: ali ele fica sem o preço da nota, até a pessoa vincular de novo. */
export function unlinkProduct(data: ReceiptData, itemName: string, storeId: string): ReceiptData {
  const name = normalize(itemName);
  if (!name) return data;
  const old = data.links[name] ?? { barcode: null, codes: {} };
  const codes = { ...old.codes };
  delete codes[storeId];
  const link: ProductLink = { ...old, codes, off: [...(old.off ?? []).filter((id) => id !== storeId), storeId] };
  return markAsked({ ...data, links: { ...data.links, [name]: link } }, itemName, storeId);
}

/** Guarda que o item já foi perguntado nesta loja, com qualquer resposta. */
export function markAsked(data: ReceiptData, itemName: string, storeId: string): ReceiptData {
  const name = normalize(itemName);
  const stores = data.asked[name] ?? [];
  if (!name || stores.includes(storeId)) return data;
  return { ...data, asked: { ...data.asked, [name]: [...stores, storeId] } };
}

// ---------- preços pagos ----------

export type PaidPrice = {
  /** Preço pago por medida, com desconto, em centavos. */
  cents: number;
  unit: Unit;
  /** Data da compra, em ISO. */
  paidAt: string;
  /** Como a nota escreve o produto ("REFRIG COCA COLA 2L"). */
  name: string;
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
    const lines = new Map<
      string,
      { codes: [Map<string, PaidPrice>, string][]; paid: number; quantity: number; unit: Unit; name: string }
    >();
    for (const item of receipt.items) {
      const id = item.barcode ?? (item.storeCode ? `code:${item.storeCode}` : null);
      if (!id) continue;
      const line = lines.get(id) ?? { codes: [], paid: 0, quantity: 0, unit: item.unit, name: item.name };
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
      const price: PaidPrice = {
        cents: Math.round(line.paid / line.quantity),
        unit: line.unit,
        paidAt: receipt.issuedAt,
        name: line.name,
      };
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
  if (link?.off?.includes(storeId)) return undefined;
  // O produto que a pessoa escolheu nesta loja vale mais que o código de barras.
  const code = link?.codes[storeId];
  const byCode = code ? index.byCode.get(indexKey(storeId, code)) : undefined;
  if (byCode) return byCode;
  const barcode = item.barcode ?? link?.barcode;
  return barcode ? index.byBarcode.get(indexKey(storeId, barcode)) : undefined;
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

// ---------- vincular produtos ----------

/** Um produto das notas de uma loja, com o preço pago mais recente. */
export type StoreProduct = {
  name: string;
  barcode: string | null;
  storeCode: string | null;
  unit: Unit;
  /** Preço pago por medida, em centavos. */
  cents: number;
  paidAt: string;
};

/** Os produtos das notas da loja, sem repetir, da compra mais recente para a mais antiga. */
export function storeProducts(receipts: Record<string, SavedReceipt>, storeId: string): StoreProduct[] {
  const sorted = Object.values(receipts)
    .filter((r) => r.storeId === storeId)
    .sort((a, b) => Date.parse(b.issuedAt) - Date.parse(a.issuedAt));
  const seen = new Set<string>();
  const products: StoreProduct[] = [];
  for (const receipt of sorted) {
    for (const item of receipt.items) {
      // Sem código nenhum, o produto não pode ser vinculado: a próxima nota não teria como achá-lo.
      if (!item.barcode && !item.storeCode) continue;
      const id = item.barcode ?? `code:${item.storeCode}`;
      if (seen.has(id)) continue;
      seen.add(id);
      products.push({
        name: item.name,
        barcode: item.barcode,
        storeCode: item.storeCode,
        unit: item.unit,
        cents: item.unitPaidCents,
        paidAt: receipt.issuedAt,
      });
    }
  }
  return products;
}

/** Quanto do nome do item aparece no nome da nota, de 0 a 1. */
function nameScore(wanted: string[], name: string): number {
  if (wanted.length === 0) return 0;
  const found = words(name);
  return wanted.filter((w) => found.some((f) => sameWord(w, f))).length / wanted.length;
}

/**
 * Lista do "Vincular a um produto da nota": os mais parecidos com o item primeiro, depois os mais recentes.
 * A busca deixa só os produtos com todas as palavras digitadas ("refri cola").
 */
export function rankProducts<T extends Pick<StoreProduct, 'name' | 'paidAt'>>(itemName: string, products: readonly T[], query = ''): T[] {
  const typed = normalize(query).split(/[^a-z0-9]+/).filter(Boolean);
  const wanted = words(itemName);
  return products
    .filter((p) => {
      const found = normalize(p.name).split(/[^a-z0-9]+/);
      return typed.every((t) => found.some((f) => f.startsWith(t) || sameWord(t, f)));
    })
    .map((product, order) => ({ product, order, score: nameScore(wanted, product.name) }))
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .map(({ product }) => product);
}

/** `typed`: preço digitado na coluna, que o "Sim" troca pelo da nota (decidido pelo dono em 16/12/2026). */
export type MatchToConfirm<T> = { item: T; line: ReceiptItem; typed: number | null };

/**
 * "É o mesmo produto?": itens da lista que parecem estar na nota, inclusive os com preço digitado na coluna.
 * Fica de fora o que já tem o preço da nota e o que já foi perguntado nesta loja.
 * Só entra produto com a mesma medida do item, senão o preço não serviria.
 */
export function matchesToConfirm<T extends Pick<Item, 'name' | 'barcode' | 'prices' | 'unit'>>(
  items: readonly T[],
  slot: number,
  receipt: Pick<SavedReceipt, 'items' | 'storeId'>,
  data: Pick<ReceiptData, 'links' | 'asked'>,
  index: PriceIndex,
): MatchToConfirm<T>[] {
  const lines = receipt.items.filter((line) => line.barcode || line.storeCode);
  return items.flatMap((item) => {
    if (data.asked[normalize(item.name)]?.includes(receipt.storeId)) return [];
    if (paidPrice(item, receipt.storeId, index, data.links)) return [];
    const best = nameCandidates(
      item.name,
      lines.filter((line) => line.unit === item.unit),
    )[0];
    return best ? [{ item, line: best.line, typed: item.prices[slot] }] : [];
  });
}
