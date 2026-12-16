import { type ComponentRef, useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import type { Receipt } from '@/utils/receipts/receipt';
import {
  DESKTOP_USER_AGENT,
  nextReceiptStep,
  OPEN_TABS_SCRIPT,
  type ReceiptLoadResult,
  receiptTimeout,
  SEND_PAGE_SCRIPT,
} from '@/utils/receipts/receipt-steps';

const TIMEOUT_MS = 30_000;

type Props = {
  /** Endereço da Fazenda, vindo de `parseReceiptKey`. */
  url: string;
  onDone: (result: ReceiptLoadResult) => void;
};

/**
 * Abre a página da nota num navegador invisível e lê o que aparece.
 * Primeiro a versão resumida, depois o clique em "Visualizar em Abas".
 */
export function ReceiptLoader({ url, onDone }: Props) {
  const web = useRef<ComponentRef<typeof WebView>>(null);
  const summary = useRef<Receipt | null>(null);
  const finished = useRef(false);

  const finish = (result: ReceiptLoadResult) => {
    if (finished.current) return;
    finished.current = true;
    onDone(result);
  };

  useEffect(() => {
    const timer = setTimeout(() => finish(receiptTimeout(summary.current)), TIMEOUT_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- um prazo por leitura
  }, []);

  const handleMessage = ({ nativeEvent }: WebViewMessageEvent) => {
    if (finished.current) return;
    const step = nextReceiptStep(nativeEvent.data, summary.current);
    if (step.kind === 'done') {
      finish(step.result);
      return;
    }
    summary.current = step.summary;
    web.current?.injectJavaScript(OPEN_TABS_SCRIPT);
  };

  return (
    <View style={styles.hidden} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <WebView
        ref={web}
        source={{ uri: url }}
        originWhitelist={['https://*']}
        // Versão para computador: só ela traz o desconto de cada item.
        userAgent={DESKTOP_USER_AGENT}
        // O HTML é lido ao fim de cada carregamento: a página do QR code e a das abas.
        onLoadEnd={() => web.current?.injectJavaScript(SEND_PAGE_SCRIPT)}
        onMessage={handleMessage}
        onError={() => finish(receiptTimeout(summary.current))}
        onHttpError={() => finish(receiptTimeout(summary.current))}
        incognito
        cacheEnabled={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // Invisível, mas com tamanho: alguns celulares não carregam um navegador de tamanho zero.
  hidden: { position: 'absolute', width: 320, height: 480, left: -1000, top: 0, opacity: 0 },
});
