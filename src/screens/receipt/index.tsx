import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, IconButton } from '@/components/button';
import { Field } from '@/components/field';
import { Txt } from '@/components/txt';
import { parseReceiptKey, type Receipt } from '@/utils/receipts/receipt';
import type { ReceiptLoadResult } from '@/utils/receipts/receipt-steps';
import { colors, CONTENT_WIDTH, radius, space } from '@/utils/ui/theme';

import { ReceiptLoader } from './receipt-loader';
import { ReceiptView } from './receipt-view';
import { Scanner } from './scanner';

type Phase =
  | { kind: 'start'; error: string | null }
  | { kind: 'camera' }
  | { kind: 'loading'; url: string }
  | { kind: 'done'; receipt: Receipt };

const MESSAGES = {
  invalid: 'Não reconhecemos esse código. Confira se é o QR code ou a chave de acesso do cupom fiscal.',
  'not-nfce': 'Esta nota não é um cupom fiscal de compra.',
  'unsupported-state': 'Por enquanto, só lemos notas de São Paulo.',
  offline: 'Não conseguimos falar com a Fazenda. Confira a internet e tente de novo.',
  rejected: 'A Fazenda recusou a consulta agora. Tente de novo em alguns minutos.',
  unreadable: 'A Fazenda não mostrou essa nota. Confira se a chave está certa.',
} as const;

/**
 * Lê uma nota fiscal pelo QR code, por um link colado ou pela chave digitada.
 * Por enquanto só mostra o que leu: os preços ainda não vão para as listas (fase 6, etapa D).
 */
export function ReceiptScreen() {
  const insets = useSafeAreaInsets();
  const [phase, setPhase] = useState<Phase>({ kind: 'start', error: null });
  const [typed, setTyped] = useState('');

  const read = (text: string) => {
    Keyboard.dismiss();
    const key = parseReceiptKey(text);
    if (!key.ok) {
      setPhase({ kind: 'start', error: MESSAGES[key.reason] });
      return;
    }
    setPhase({ kind: 'loading', url: key.url });
  };

  const loaded = (result: ReceiptLoadResult) =>
    setPhase(result.ok ? { kind: 'done', receipt: result.receipt } : { kind: 'start', error: MESSAGES[result.reason] });

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (phase.kind === 'camera') {
    return <Scanner onScan={read} onCancel={() => setPhase({ kind: 'start', error: null })} />;
  }

  return (
    <View style={styles.screen}>
      <KeyboardAvoidingView behavior="padding" enabled={Platform.OS !== 'ios'} style={styles.fill}>
        <View style={[styles.top, { paddingTop: insets.top + space.sm }]}>
          <IconButton icon="chevron-left" label="Voltar" size={30} onPress={leave} />
        </View>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xl }]}>
          <Txt variant="listTitle" accessibilityRole="header">
            {phase.kind === 'done' ? 'Nota lida' : 'Escanear nota fiscal'}
          </Txt>

          <View style={styles.notice}>
            <Txt variant="support">Tela de teste: os preços da nota ainda não vão para as listas.</Txt>
          </View>

          {phase.kind === 'done' ? (
            <>
              <ReceiptView receipt={phase.receipt} />
              <Button
                label="Escanear outra nota"
                onPress={() => {
                  setTyped('');
                  setPhase({ kind: 'start', error: null });
                }}
              />
            </>
          ) : (
            <>
              <Txt color={colors.textMuted}>
                Leia o QR code do cupom e o app mostra os produtos e os preços que você pagou.
              </Txt>
              <Button label="Abrir a câmera" onPress={() => setPhase({ kind: 'camera' })} />
              <Field
                label="Ou cole o link ou digite a chave de acesso"
                placeholder="44 números do rodapé do cupom"
                value={typed}
                error={phase.kind === 'start' ? phase.error : null}
                onChangeText={(text) => {
                  setTyped(text);
                  if (phase.kind === 'start' && phase.error) setPhase({ kind: 'start', error: null });
                }}
                onSubmitEditing={() => read(typed)}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
                submitBehavior="blurAndSubmit"
              />
              <Button
                label="Ler nota"
                background={colors.surface}
                color={colors.brand}
                disabled={typed.trim() === ''}
                onPress={() => read(typed)}
              />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {phase.kind === 'loading' ? <ReceiptLoader url={phase.url} onDone={loaded} /> : null}
      {phase.kind === 'loading' ? (
        <View style={styles.scrim} accessibilityViewIsModal>
          <View style={styles.waiting}>
            <ActivityIndicator size="large" color={colors.brand} />
            <Txt variant="strong" accessibilityLiveRegion="polite">Buscando a nota na Fazenda…</Txt>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  fill: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.sm },
  content: { width: '100%', maxWidth: CONTENT_WIDTH, alignSelf: 'center', paddingHorizontal: space.xl, gap: space.lg },
  notice: { padding: space.md, borderRadius: radius.control, backgroundColor: colors.priceBest },
  scrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xxl,
    backgroundColor: colors.scrim,
  },
  waiting: {
    minWidth: 240,
    alignItems: 'center',
    gap: space.md,
    padding: space.xxl,
    borderRadius: radius.feature,
    backgroundColor: colors.surface,
  },
});
