// Passos da leitura da nota no navegador embutido (WebView) do app.
// A Fazenda recusa pedidos que não vêm de um navegador; por isso o app abre a página como a pessoa abriria,
// na versão para computador, e lê a nota que aparece. O CPF que a página mostra fica só no celular.

import { parseReceiptPage, type Receipt, type ReceiptPageResult } from './receipt';

export type ReceiptLoadResult =
  | { ok: true; receipt: Receipt }
  /** `offline`: sem internet ou a Fazenda não respondeu. `rejected`: o firewall dela recusou. `unreadable`: página sem nota. */
  | { ok: false; reason: 'offline' | 'rejected' | 'unreadable' };

export type ReceiptStep =
  /** Pedir a versão em abas, guardando a resumida caso a outra falhe. */
  | { kind: 'open-tabs'; summary: Receipt }
  | { kind: 'done'; result: ReceiptLoadResult };

/**
 * O que fazer com a página que acabou de abrir.
 * `summary` é a versão resumida já lida, quando a página atual é a resposta do clique em "Visualizar em Abas".
 */
export function nextReceiptStep(html: string, summary: Receipt | null): ReceiptStep {
  const page: ReceiptPageResult = parseReceiptPage(html);
  if (summary) {
    // Se a versão em abas falhar, a resumida já serve.
    return { kind: 'done', result: page.ok && page.receipt.detail === 'tabs' ? page : { ok: true, receipt: summary } };
  }
  if (page.ok && page.receipt.detail === 'summary' && /name="__VIEWSTATE"/.test(html)) {
    return { kind: 'open-tabs', summary: page.receipt };
  }
  return { kind: 'done', result: page };
}

/** Resultado quando a página não abriu ou demorou demais. */
export function receiptTimeout(summary: Receipt | null): ReceiptLoadResult {
  return summary ? { ok: true, receipt: summary } : { ok: false, reason: 'offline' };
}

/**
 * Identificação de navegador de computador, como a opção "Site para computador" do Safari e do Chrome.
 * Para celular, a Fazenda manda só o resumo, sem o desconto de cada item. Decidido pelo dono em 16/12/2026.
 */
export const DESKTOP_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

/** Roda dentro da página: manda o HTML para o app. */
export const SEND_PAGE_SCRIPT = 'window.ReactNativeWebView.postMessage(document.documentElement.outerHTML); true;';
/**
 * Roda dentro da página: envia o formulário como o botão "Visualizar em Abas" faria.
 * No celular a Fazenda mostra a página sem esse botão, mas o formulário dele continua lá.
 */
export const OPEN_TABS_SCRIPT = `(function () {
  var form = document.forms[0];
  if (!form) return;
  function set(name, value) {
    var input = form.elements[name];
    if (!input) {
      input = document.createElement('input');
      input.type = 'hidden';
      input.name = name;
      form.appendChild(input);
    }
    input.value = value;
  }
  set('__EVENTTARGET', 'btnVisualizarAbas');
  set('__EVENTARGUMENT', '');
  form.submit();
})();
true;`;
