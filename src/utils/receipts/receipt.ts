// Lê a nota fiscal de consumidor (NFC-e) pela página pública da Fazenda de São Paulo.
// Fase 6 do PLANEJAMENTO.md: os preços vêm das notas da própria pessoa.
//
// A página traz o CPF e o nome do consumidor. Nada aqui os lê: só a loja, a data, os itens e os totais.
// A versão em abas ("Visualizar em Abas") traz o código de barras e o desconto de cada item;
// a resumida, que abre pelo QR code, só traz o desconto total.

import { normalizeBarcode } from './barcode';
import type { Unit } from '../lists/units';

/** Página da Fazenda de SP que o QR code abre. */
export const SP_RECEIPT_URL =
  'https://www.nfce.fazenda.sp.gov.br/NFCeConsultaPublica/Paginas/ConsultaQRCode.aspx';

const SP_STATE_CODE = '35';
const NFCE_MODEL = '65';

export type ReceiptKey = {
  /** Chave de acesso: exatamente 44 números. */
  key: string;
  /** CNPJ da loja, só números. */
  cnpj: string;
  /** Endereço a consultar: o do QR code, ou um montado a partir da chave digitada. */
  url: string;
};

export type ReceiptKeyResult =
  | ({ ok: true } & ReceiptKey)
  | { ok: false; reason: 'invalid' | 'not-nfce' | 'unsupported-state' };

/**
 * Lê o que veio do QR code (o link da Fazenda) ou da chave digitada.
 * A chave tem exatamente 44 números. Na digitada, só os espaços entre os grupos são aceitos, como vêm no cupom;
 * letra, ponto, traço ou qualquer outro sinal torna a chave inválida.
 */
/**
 * O que fica no campo enquanto a pessoa digita a chave: só os números, até 44.
 * Link não entra pelo campo: ele só vale quando vem do QR code (decidido pelo dono em 16/12/2026).
 */
export const limitTypedKey = (text: string) => text.replace(/\D/g, '').slice(0, 44);

export function parseReceiptKey(text: string): ReceiptKeyResult {
  const trimmed = text.trim();
  let candidate: string;
  let url: string | null = null;

  const param = /[?&]p=([^&#\s]+)/i.exec(trimmed);
  if (param) {
    let value: string;
    try {
      value = decodeURIComponent(param[1]);
    } catch {
      return { ok: false, reason: 'invalid' };
    }
    candidate = value.split('|')[0];
    url = trimmed;
  } else {
    candidate = trimmed.replace(/\s/g, '');
  }

  const key = candidate;
  if (!/^\d{44}$/.test(key) || accessKeyDigit(key.slice(0, 43)) !== Number(key[43])) {
    return { ok: false, reason: 'invalid' };
  }
  if (key.slice(20, 22) !== NFCE_MODEL) return { ok: false, reason: 'not-nfce' };
  if (key.slice(0, 2) !== SP_STATE_CODE) return { ok: false, reason: 'unsupported-state' };

  // Só seguimos links da própria Fazenda; um QR code qualquer não leva o app a outro site.
  if (url === null || !url.startsWith(`${SP_RECEIPT_URL}?`)) {
    url = `${SP_RECEIPT_URL}?p=${key}%7C3%7C1`;
  }
  return { ok: true, key, cnpj: key.slice(6, 20), url };
}

/** Dígito verificador da chave: módulo 11, pesos de 2 a 9 a partir da direita. */
function accessKeyDigit(body: string): number {
  let sum = 0;
  for (let i = 0; i < body.length; i += 1) {
    const weight = ((body.length - 1 - i) % 8) + 2;
    sum += Number(body[i]) * weight;
  }
  const rest = sum % 11;
  return rest < 2 ? 0 : 11 - rest;
}

export type ReceiptStore = {
  name: string;
  /** Só números e letras. */
  cnpj: string;
  /** Rua e número. */
  address: string;
  district: string;
  city: string;
  state: string;
  zip: string | null;
};

export type ReceiptItem = {
  name: string;
  /** Código interno do mercado. */
  storeCode: string | null;
  /** Código de barras com 14 dígitos; `null` em frutas, carnes e pães por peso ("SEM GTIN") e na versão resumida. */
  barcode: string | null;
  /** Classificação fiscal (NCM), 8 dígitos. Diz se é comida, remédio, limpeza... `null` na versão resumida. */
  ncm: string | null;
  quantity: number;
  unit: Unit;
  /** Como a nota escreve a medida: "UN", "KG", "PC"... */
  rawUnit: string;
  /** Preço do item sem desconto, em centavos. */
  totalCents: number;
  /** Desconto do item; `null` quando a página não diz (versão resumida). */
  discountCents: number | null;
  /** O que a pessoa pagou: total menos desconto. */
  paidCents: number;
  /** Preço por medida (por unidade, por kg...) sem desconto, em centavos. */
  unitPriceCents: number;
  /** Preço pago por medida (por unidade, por kg...), em centavos. É o que entra na lista. */
  unitPaidCents: number;
};

export type Receipt = {
  /** `tabs`: versão em abas, com desconto e código de barras por item. `summary`: versão resumida. */
  detail: 'tabs' | 'summary';
  store: ReceiptStore;
  /** Data e hora da compra, em ISO, com o fuso de Brasília. */
  issuedAt: string;
  items: ReceiptItem[];
  /** Soma dos itens sem desconto. */
  totalCents: number;
  discountCents: number;
  /** Valor pago pela compra. */
  paidCents: number;
};

export type ReceiptPageResult =
  | { ok: true; receipt: Receipt }
  /** `rejected`: o firewall da Fazenda recusou. `unreadable`: a página não é uma nota ou mudou de formato. */
  | { ok: false; reason: 'rejected' | 'unreadable' };

/** Lê a página da nota, em abas ou resumida. */
export function parseReceiptPage(html: string): ReceiptPageResult {
  if (/<title>\s*Request Rejected\s*<\/title>/i.test(html)) return { ok: false, reason: 'rejected' };
  try {
    const receipt = /<div id="Prod"[^>]*class="GeralXslt"/.test(html)
      ? parseTabsPage(html)
      : /id="tabResult"/.test(html)
        ? parseSummaryPage(html)
        : null;
    return receipt ? { ok: true, receipt } : { ok: false, reason: 'unreadable' };
  } catch {
    return { ok: false, reason: 'unreadable' };
  }
}

// ---------- versão em abas ----------

function parseTabsPage(html: string): Receipt | null {
  const sections = splitSections(html);
  const nfe = fieldsOf(sections.NFe);
  const issuer = fieldsOf(sections.Emitente);
  const totals = fieldsOf(sections.Totais);
  const products = sections.Prod;
  if (!products) return null;

  const store = tabsStore(issuer);
  const issuedAt = parseIssuedAt(first(nfe, 'Data de Emissão'));
  const totalCents = parseCents(first(totals, 'Valor Total dos Produtos'));
  const discountCents = parseCents(first(totals, 'Valor Total dos Descontos')) ?? 0;
  const paidCents = parseCents(first(totals, 'Valor Total da NFe'));
  if (!store || !issuedAt || totalCents === null || paidCents === null) return null;

  const items: ReceiptItem[] = [];
  // Cada item é uma linha "toggle" (nome, quantidade...) seguida da tabela "toggable" com os detalhes.
  const blocks = products.split(/<table class="toggle box">/).slice(1);
  for (const block of blocks) {
    const cell = (name: string) =>
      textOf(new RegExp(`<td class="fixo-prod-serv-${name}">\\s*<span>([\\s\\S]*?)</span>`).exec(block)?.[1]);
    const fields = fieldsOf(block);
    const discount = parseCents(first(fields, 'Valor do Desconto')) ?? 0;
    const item = buildItem({
      name: cell('descricao'),
      storeCode: first(fields, 'Código do Produto'),
      barcode: normalizeBarcode(first(fields, 'Código EAN Comercial') ?? ''),
      ncm: normalizeNcm(first(fields, 'Código NCM')),
      quantity: cell('qtd'),
      rawUnit: cell('uc'),
      total: cell('vb'),
      discountCents: discount,
    });
    if (!item) return null;
    items.push(item);
  }
  if (items.length === 0) return null;

  return { detail: 'tabs', store, issuedAt, items, totalCents, discountCents, paidCents };
}

function tabsStore(issuer: Field[]): ReceiptStore | null {
  const name = first(issuer, 'Nome / Razão Social');
  const cnpj = normalizeCnpj(first(issuer, 'CNPJ'));
  if (!name || !cnpj) return null;
  return {
    name,
    cnpj,
    address: first(issuer, 'Endereço') ?? '',
    district: first(issuer, 'Bairro / Distrito') ?? '',
    // "3525904 - JUNDIAI": o código do IBGE não interessa à pessoa.
    city: (first(issuer, 'Município') ?? '').replace(/^\d+\s*-\s*/, ''),
    state: first(issuer, 'UF') ?? '',
    zip: first(issuer, 'CEP'),
  };
}

/**
 * Separa as abas da página. O destinatário (`DestRem`, com CPF e nome) é descartado aqui,
 * para nenhuma regra conseguir lê-lo por engano.
 */
function splitSections(html: string): Record<string, string | undefined> {
  const starts = [...html.matchAll(/<div id="(\w+)"[^>]*class="GeralXslt"/g)];
  const sections: Record<string, string | undefined> = {};
  starts.forEach((match, i) => {
    const name = match[1];
    if (name === 'DestRem') return;
    const end = i + 1 < starts.length ? starts[i + 1].index : html.length;
    sections[name] = html.slice(match.index, end);
  });
  return sections;
}

type Field = [label: string, value: string];

/** Pares "rótulo e valor" (`<label>` seguido de `<span>`), na ordem da página. */
function fieldsOf(html: string | undefined): Field[] {
  if (!html) return [];
  const fields: Field[] = [];
  for (const match of html.matchAll(/<label>([\s\S]*?)<\/label>\s*<span>([\s\S]*?)<\/span>/g)) {
    fields.push([textOf(match[1]), textOf(match[2])]);
  }
  return fields;
}

/** Primeiro valor preenchido com esse rótulo. */
function first(fields: Field[], label: string): string | null {
  const found = fields.find(([name, value]) => name === label && value !== '');
  return found ? found[1] : null;
}

// ---------- versão resumida ----------

function parseSummaryPage(html: string): Receipt | null {
  // O consumidor fica depois de "Informações gerais da Nota"; a leitura para antes dele.
  const header = /<div class="txtCenter">([\s\S]*?)<table[^>]*id="tabResult"/.exec(html)?.[1];
  const itemsHtml = /<table[^>]*id="tabResult"[^>]*>([\s\S]*?)<\/table>/.exec(html)?.[1];
  if (!header || !itemsHtml) return null;

  const store = summaryStore(header);
  const issuedAt = parseIssuedAt(textOf(/Emiss(?:ão|&#227;o|&atilde;o):\s*<\/strong>([^<]*)/.exec(html)?.[1]).replace(/\s*-.*$/, ''));
  const totalLine = (label: string) =>
    parseCents(
      textOf(
        new RegExp(`<label>\\s*${label}\\s*</label>\\s*<span class="totalNumb[^"]*">([^<]*)</span>`).exec(
          html,
        )?.[1],
      ),
    );
  const paidCents = totalLine('Valor a pagar R\\$:');
  const discountCents = totalLine('Descontos R\\$:') ?? 0;
  // Sem desconto, a página mostra só "Valor a pagar".
  const totalCents = totalLine('Valor total R\\$:') ?? paidCents;
  if (!store || !issuedAt || paidCents === null || totalCents === null) return null;

  const items: ReceiptItem[] = [];
  for (const row of itemsHtml.split(/<tr\b/).slice(1)) {
    const span = (cls: string) =>
      textOf(new RegExp(`<span class="${cls}">([\\s\\S]*?)</span>`).exec(row)?.[1]).replace(/^[^:]*:\s*/, '');
    const code = /\(Código:\s*([^)]*?)\s*\)/.exec(textOf(/<span class="RCod">([\s\S]*?)<\/span>/.exec(row)?.[1]))?.[1];
    const item = buildItem({
      name: textOf(/<span class="txtTit">([\s\S]*?)<\/span>/.exec(row)?.[1]),
      storeCode: code ?? null,
      barcode: null,
      ncm: null,
      quantity: span('Rqtd'),
      rawUnit: span('RUN'),
      total: span('valor'),
      discountCents: discountCents === 0 ? 0 : null,
    });
    if (!item) return null;
    items.push(item);
  }
  if (items.length === 0) return null;

  return { detail: 'summary', store, issuedAt, items, totalCents, discountCents, paidCents };
}

function summaryStore(header: string): ReceiptStore | null {
  const name = textOf(/class="txtTopo">([\s\S]*?)<\/div>/.exec(header)?.[1]);
  const texts = [...header.matchAll(/<div class="text">([\s\S]*?)<\/div>/g)].map((m) => textOf(m[1]));
  const cnpj = normalizeCnpj(texts.find((t) => t.startsWith('CNPJ'))?.replace(/^CNPJ:\s*/, '') ?? null);
  if (!name || !cnpj) return null;
  // "RUA X , 501 , , BAIRRO , CIDADE , SP": rua, número, complemento, bairro, cidade e estado.
  const parts = (texts.find((t) => !t.startsWith('CNPJ')) ?? '').split(',').map((p) => p.trim());
  const [street = '', number = '', , district = '', city = '', state = ''] = parts;
  return {
    name,
    cnpj,
    address: [street, number].filter(Boolean).join(', '),
    district,
    city,
    state,
    zip: null,
  };
}

// ---------- comum ----------

function buildItem(raw: {
  name: string;
  storeCode: string | null;
  barcode: string | null;
  ncm: string | null;
  quantity: string;
  rawUnit: string;
  total: string;
  discountCents: number | null;
}): ReceiptItem | null {
  const quantity = parseDecimal(raw.quantity);
  const totalCents = parseCents(raw.total);
  if (!raw.name || quantity === null || quantity <= 0 || totalCents === null) return null;
  const paidCents = totalCents - (raw.discountCents ?? 0);
  if (paidCents < 0) return null;
  return {
    name: raw.name,
    storeCode: raw.storeCode,
    barcode: raw.barcode,
    ncm: raw.ncm,
    quantity,
    unit: receiptUnit(raw.rawUnit),
    rawUnit: raw.rawUnit.toUpperCase(),
    totalCents,
    discountCents: raw.discountCents,
    paidCents,
    unitPriceCents: Math.round(totalCents / quantity),
    unitPaidCents: Math.round(paidCents / quantity),
  };
}

/** Medida da nota na medida do app. O que não se conhece vira unidade. */
export function receiptUnit(rawUnit: string): Unit {
  const unit = rawUnit.trim().toUpperCase();
  if (unit === 'KG') return 'kg';
  if (['L', 'LT', 'LTS', 'LITRO'].includes(unit)) return 'liter';
  if (['DZ', 'DUZ', 'DUZIA'].includes(unit)) return 'dozen';
  // "PT" pode ser pote; na dúvida, fica como unidade.
  if (['PC', 'PCT', 'PAC', 'PCTE', 'PACOTE', 'FD'].includes(unit)) return 'pack';
  return 'unit';
}

/** "5,640" e "1.234,5" viram número. */
function parseDecimal(text: string | null | undefined): number | null {
  const clean = (text ?? '').trim();
  if (!/^(\d{1,3}(\.\d{3})+|\d+)(,\d+)?$/.test(clean)) return null;
  return Number(clean.replace(/\./g, '').replace(',', '.'));
}

function parseCents(text: string | null | undefined): number | null {
  const value = parseDecimal(text);
  return value === null ? null : Math.round(value * 100);
}

/** "25/11/2026 20:41:59-03:00" ou "25/11/2026 20:41:59" (horário de Brasília) em ISO. */
function parseIssuedAt(text: string | null): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2}):(\d{2})\s*([+-]\d{2}:\d{2})?$/.exec((text ?? '').trim());
  if (!match) return null;
  const [, day, month, year, hour, minute, second, offset = '-03:00'] = match;
  const iso = `${year}-${month}-${day}T${hour}:${minute}:${second}${offset}`;
  return Number.isNaN(Date.parse(iso)) ? null : iso;
}

/** "2202.10.00" e "22021000" viram "22021000". */
function normalizeNcm(text: string | null): string | null {
  const clean = (text ?? '').replace(/[.\s]/g, '');
  return /^\d{8}$/.test(clean) ? clean : null;
}

function normalizeCnpj(text: string | null): string | null {
  const clean = (text ?? '').replace(/[.\-/\s]/g, '').toUpperCase();
  return /^[0-9A-Z]{12}\d{2}$/.test(clean) ? clean : null;
}

/** Texto sem marcação, com espaços normais. */
function textOf(html: string | null | undefined): string {
  return decodeEntities((html ?? '').replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (whole, code: string) => {
    if (code[0] === '#') {
      const value = code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
      return Number.isFinite(value) ? String.fromCodePoint(value) : whole;
    }
    return ENTITIES[code.toLowerCase()] ?? whole;
  });
}
