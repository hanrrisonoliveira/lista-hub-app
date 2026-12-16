import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, IconButton } from '@/components/button';
import { Field } from '@/components/field';
import { showMessage, showUndo } from '@/components/toast';
import { Txt } from '@/components/txt';
import { previewMatches, saveReceiptToList, savedMessage } from '@/hooks/save-receipt';
import { useAppStore, useReceiptStore } from '@/hooks/use-app-store';
import type { Item, Prices } from '@/utils/lists/list-types';
import { limitTypedKey, parseReceiptKey, type Receipt } from '@/utils/receipts/receipt';
import {
  formatPaidDay,
  looksLikeMarket,
  type SavedReceipt,
  slotOfStore,
  storeDisplayName,
  storeIdFor,
  suggestedSlot,
} from '@/utils/receipts/receipt-data';
import type { ReceiptLoadResult } from '@/utils/receipts/receipt-steps';
import { colors, CONTENT_WIDTH, listColors, radius, space } from '@/utils/ui/theme';

import { ReceiptLoader } from './receipt-loader';
import { ReceiptSummary } from './receipt-summary';
import { ReceiptView } from './receipt-view';
import { MatchStep } from './match-step';
import { Scanner } from './scanner';
import { StoreStep } from './store-step';

type Choice = { slot: number | null; name?: string };
type Matches = ReturnType<typeof previewMatches>;

type Phase =
  | { kind: 'start'; error: string | null }
  | { kind: 'camera' }
  | { kind: 'loading'; url: string; key: string }
  | { kind: 'done'; receipt: Receipt; key: string }
  /** Loja nova (ou fora da lista): nome e coluna. `choice` volta preenchido quando a pessoa volta da etapa seguinte. */
  | { kind: 'store'; receipt: Receipt; key: string; choice?: Choice }
  /** "É o mesmo produto?". A nota ainda não foi guardada: só é guardada no fim (decidido pelo dono em 16/12/2026). */
  | { kind: 'match'; receipt: Receipt; key: string; choice: Choice; matches: Matches; viaStore: boolean }
  /** A nota já estava guardada: só a mensagem, sem buscar de novo nem mostrar os produtos. */
  | { kind: 'saved'; key: string };

const MESSAGES = {
  invalid: 'Não reconhecemos esse código. Confira se é o QR code ou a chave de acesso do cupom fiscal.',
  'not-nfce': 'Esta nota não é um cupom fiscal de compra.',
  'unsupported-state': 'Por enquanto, só lemos notas de São Paulo.',
  offline: 'Não conseguimos falar com a Fazenda. Confira a internet e tente de novo.',
  rejected: 'A Fazenda recusou a consulta agora. Tente de novo em alguns minutos.',
  unreadable: 'A Fazenda não mostrou essa nota. Confira se a chave está certa.',
} as const;

const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

/**
 * Lê uma nota fiscal pelo QR code ou pela chave de 44 números digitada.
 * Aberta pela lista de Mercado (`listId`), guarda a nota e liga a loja a uma coluna da lista.
 * Sem `listId`, é a tela de teste do Perfil: só mostra o que leu.
 */
export function ReceiptScreen({ listId }: { listId?: string }) {
  const insets = useSafeAreaInsets();
  const list = useAppStore((s) => (listId ? s.lists[listId] : undefined));
  const hasAccount = useAppStore((s) => s.account !== null);
  const stores = useReceiptStore((s) => s.stores);
  const saved = useReceiptStore((s) => s.receipts);
  const [phase, setPhase] = useState<Phase>(list ? { kind: 'camera' } : { kind: 'start', error: null });
  const [typed, setTyped] = useState('');
  // Pela lista, a tela leva a cor do Mercado.
  const accent = list ? listColors.market.solid : colors.brand;

  const read = (text: string) => {
    Keyboard.dismiss();
    const key = parseReceiptKey(text);
    if (!key.ok) {
      setPhase({ kind: 'start', error: MESSAGES[key.reason] });
      return;
    }
    // Já guardada na versão completa: nem busca na Fazenda. Se só o resumo foi guardado, busca para completar.
    if (list && saved[key.key]?.detail === 'tabs') {
      setPhase({ kind: 'saved', key: key.key });
      return;
    }
    setPhase({ kind: 'loading', url: key.url, key: key.key });
  };

  const loaded = (key: string) => (result: ReceiptLoadResult) => {
    if (!result.ok) return setPhase({ kind: 'start', error: MESSAGES[result.reason] });
    const old = list ? saved[key] : undefined;
    // A versão com os descontos de cada item substitui o resumo guardado antes; qualquer outra repetição só avisa.
    if (old && !(old.detail === 'summary' && result.receipt.detail === 'tabs')) setPhase({ kind: 'saved', key });
    else {
      setAnswers({});
      setPhase({ kind: 'done', receipt: result.receipt, key });
    }
  };

  // Respostas de "É o mesmo produto?", por id do item. Ficam ao voltar um passo e ao seguir de novo.
  const [answers, setAnswers] = useState<Record<string, boolean>>({});

  // A nota só é guardada aqui, no último passo; antes disso, voltar não deixa nada salvo.
  const commit = (key: string, receipt: Receipt, choice: Choice, matches: Matches) => {
    if (!list) return;
    // Vínculos e perguntas de antes, para o "Desfazer" voltar as respostas junto com a nota.
    const { links, asked } = useReceiptStore.getState();
    const result = saveReceiptToList(list.id, key, receipt, choice);
    const restore = result.status === 'saved' ? applyAnswers(list.id, result.storeId, matches, answers) : null;
    leave();
    if (result.status !== 'saved') return;
    showUndo(savedMessage(list.id, result.storeId), () => {
      restore?.();
      useReceiptStore.setState({ links, asked });
      result.undo();
      showMessage('Nota descartada.');
    });
  };

  const next = (key: string, receipt: Receipt, choice: Choice, viaStore: boolean) => {
    if (!list) return;
    const matches = previewMatches(list.id, key, receipt, choice.slot);
    if (matches.length > 0) setPhase({ kind: 'match', receipt, key, choice, matches, viaStore });
    else commit(key, receipt, choice, []);
  };

  // Um passo para trás, sem salvar. Na primeira tela, sai.
  const stepBack = (): boolean => {
    if (phase.kind === 'match') {
      const { receipt, key, choice } = phase;
      setPhase(phase.viaStore ? { kind: 'store', receipt, key, choice } : { kind: 'done', receipt, key });
      return true;
    }
    if (phase.kind === 'store') {
      setPhase({ kind: 'done', receipt: phase.receipt, key: phase.key });
      return true;
    }
    return false;
  };
  // O botão de voltar do Android também volta um passo.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', stepBack);
    return () => sub.remove();
  });

  if (phase.kind === 'camera') {
    return (
      <Scanner
        onScan={read}
        onCancel={list ? leave : () => setPhase({ kind: 'start', error: null })}
        onType={list ? () => setPhase({ kind: 'start', error: null }) : undefined}
      />
    );
  }

  // Dados da loja da nota lida, para salvar pela lista.
  const current = phase.kind === 'done' || phase.kind === 'store' || phase.kind === 'match' ? phase : null;
  const storeId = current ? storeIdFor(current.receipt.store.cnpj) : null;
  const store = storeId ? stores[storeId] : undefined;
  const storeName = store?.name ?? (current ? storeDisplayName(current.receipt.store.name) : '');
  const inList = list && storeId ? slotOfStore(list, storeId) : null;
  const market = current ? looksLikeMarket(current.receipt, store) : true;
  // Sem coluna sugerida, nada vem marcado: a pessoa escolhe, para a loja não ficar fora da lista sem querer.
  const suggestion = list && current ? (suggestedSlot(list, [storeName, current.receipt.store.name]) ?? undefined) : undefined;

  const save = (key: string, receipt: Receipt) => {
    if (inList !== null) next(key, receipt, { slot: null }, false);
    else setPhase({ kind: 'store', receipt, key });
  };

  const title =
    phase.kind === 'store'
      ? store
        ? storeName
        : 'Loja nova'
      : phase.kind === 'done'
        ? 'Nota lida'
        : phase.kind === 'match'
          ? 'É o mesmo produto?'
          : phase.kind === 'saved'
          ? 'Nota já salva'
          : 'Escanear nota fiscal';
  const back =
    phase.kind === 'store' || phase.kind === 'match'
      ? { label: 'Voltar', onPress: stepBack }
      : { label: phase.kind === 'done' && list ? 'Voltar sem salvar' : 'Voltar', onPress: leave };

  return (
    <View style={styles.screen}>
      <KeyboardAvoidingView behavior="padding" enabled={Platform.OS !== 'ios'} style={styles.fill}>
        <View style={[styles.top, { paddingTop: insets.top + space.sm }]}>
          <IconButton icon="chevron-left" label={back.label} size={30} onPress={back.onPress} />
        </View>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xl }]}>
          <Txt variant="listTitle" accessibilityRole="header">{title}</Txt>

          {!list ? (
            <View style={styles.notice}>
              <Txt variant="support">Tela de teste: os preços da nota não vão para as listas.</Txt>
            </View>
          ) : null}

          {phase.kind === 'match' ? (
            <MatchStep
              matches={phase.matches}
              answers={answers}
              onAnswer={setAnswers}
              onDone={() => commit(phase.key, phase.receipt, phase.choice, phase.matches)}
              onSkip={() => commit(phase.key, phase.receipt, phase.choice, [])}
            />
          ) : phase.kind === 'saved' ? (
            <AlreadySaved
              receipt={saved[phase.key]}
              storeName={stores[saved[phase.key]?.storeId ?? '']?.name}
              accent={accent}
              onScanAnother={() => setPhase({ kind: 'camera' })}
              onBack={leave}
            />
          ) : phase.kind === 'store' && list ? (
            <StoreStep
              list={list}
              newStore={!store}
              initialName={phase.choice?.name ?? storeName}
              legalName={phase.receipt.store.name}
              initialSlot={phase.choice ? phase.choice.slot : market ? suggestion : null}
              suggested={suggestion}
              onContinue={(choice) => next(phase.key, phase.receipt, choice, true)}
            />
          ) : phase.kind === 'done' && list ? (
            hasAccount ? (
              <ReceiptSummary
                receipt={phase.receipt}
                storeName={storeName}
                newStore={!store}
                notMarket={!market}
                onSave={() => save(phase.key, phase.receipt)}
                onDiscard={leave}
              />
            ) : (
              <>
                <Txt>Para guardar a nota e usar os preços nas listas, entre na sua conta.</Txt>
                <Button label="Entrar" background={accent} onPress={() => router.push('/login')} />
              </>
            )
          ) : phase.kind === 'done' ? (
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
              <Button label="Abrir a câmera" background={accent} onPress={() => setPhase({ kind: 'camera' })} />
              <Field
                label="Ou digite a chave de acesso"
                placeholder="44 números do rodapé do cupom"
                value={typed}
                error={phase.kind === 'start' ? phase.error : null}
                onChangeText={(text) => {
                  const digits = limitTypedKey(text);
                  setTyped(digits);
                  // Como o código do login: o último número já lê a nota. Sem tecla de enviar,
                  // que no iPhone aparecia em inglês ("search") acima do teclado numérico.
                  if (digits.length === 44 && digits !== typed) read(digits);
                  else if (phase.kind === 'start' && phase.error) setPhase({ kind: 'start', error: null });
                }}
                keyboardType="number-pad"
                maxLength={44}
                autoCorrect={false}
              />
              <Button
                label="Ler nota"
                background={colors.surface}
                color={accent}
                disabled={typed.trim() === ''}
                onPress={() => read(typed)}
              />
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {phase.kind === 'loading' ? <ReceiptLoader url={phase.url} onDone={loaded(phase.key)} /> : null}
      {phase.kind === 'loading' ? (
        <View style={styles.scrim} accessibilityViewIsModal>
          <View style={styles.waiting}>
            <ActivityIndicator size="large" color={accent} />
            <Txt variant="strong" accessibilityLiveRegion="polite">Buscando a nota na Fazenda…</Txt>
          </View>
        </View>
      ) : null}
    </View>
  );
}

type AlreadySavedProps = {
  receipt: SavedReceipt | undefined;
  storeName: string | undefined;
  accent: string;
  onScanAnother: () => void;
  onBack: () => void;
};

/** A mesma nota lida de novo: diz que ela já vale e oferece ler outra. */
function AlreadySaved({ receipt, storeName, accent, onScanAnother, onBack }: AlreadySavedProps) {
  const which = receipt && storeName ? `Esta nota do ${storeName}, da compra de ${formatPaidDay(receipt.issuedAt)},` : 'Esta nota';
  return (
    <>
      <Txt>{`${which} já está salva. Os preços dela já valem nas suas listas, e não é preciso salvar de novo.`}</Txt>
      <Txt color={colors.textMuted}>Para atualizar os preços, escaneie a nota de uma compra mais recente.</Txt>
      <Button label="Escanear outra nota" background={accent} onPress={onScanAnother} />
      <Button label="Voltar para a lista" background="transparent" color={accent} onPress={onBack} />
    </>
  );
}

/**
 * Liga os produtos confirmados e guarda os "Não", para não perguntar de novo nesta loja. Sem resposta, pergunta de novo outra vez.
 * No "Sim", o preço digitado na coluna sai, e passa a valer o da nota. Devolve o que desfaz essa troca de preços.
 */
function applyAnswers(listId: string, storeId: string, matches: Matches, answers: Record<string, boolean>) {
  const { linkProduct, markAsked } = useReceiptStore.getState();
  const app = useAppStore.getState();
  const list = app.lists[listId];
  const column = list ? slotOfStore(list, storeId) : null;
  const typed: Item[] = [];
  for (const { item, line } of matches) {
    const reply = answers[item.id];
    if (reply === true) {
      linkProduct(item.name, storeId, line);
      const current = app.items[item.id];
      if (column !== null && current && current.prices[column] !== null) {
        typed.push(current);
        const prices = [...current.prices] as Prices;
        prices[column] = null;
        app.updateItem(current.id, { name: current.name, prices });
      }
    } else if (reply === false) markAsked(item.name, storeId);
  }
  return () => {
    for (const item of typed) useAppStore.getState().updateItem(item.id, { name: item.name, prices: item.prices });
  };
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
