import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Field } from '@/components/field';
import { Txt } from '@/components/txt';
import { DEFAULT_STORES, type List } from '@/utils/lists/list-types';
import { colors, listColors, radius, space } from '@/utils/ui/theme';

const { solid } = listColors.market;

type Props = {
  list: List;
  /** Loja vista pela primeira vez: a pessoa dá o nome que usa. */
  newStore: boolean;
  /** Nome atual da loja (ou o sugerido pela razão social, se for nova). */
  initialName: string;
  /** Como a nota escreve ("SENDAS DISTRIBUIDORA S/A"). */
  legalName: string;
  /** Coluna marcada ao abrir; `null` = "Não colocar nesta lista"; `undefined` = nada marcado. */
  initialSlot: number | null | undefined;
  /** Coluna sugerida (`suggestedSlot`). */
  suggested: number | undefined;
  onContinue: (choice: { slot: number | null; name: string }) => void;
};

/** "Loja nova": o nome que a pessoa usa e em qual coluna da lista a loja entra. */
export function StoreStep({ list, newStore, initialName, legalName, initialSlot, suggested, onContinue }: Props) {
  const [name, setName] = useState(initialName);
  const [slot, setSlot] = useState<number | null | undefined>(initialSlot);
  const shown = name.trim() || initialName;

  const detail = (i: number) => {
    const out = list.storesInUse && !list.storesInUse[i] ? ' Volta para a comparação.' : '';
    if (i === suggested) return `Coluna ainda sem loja. Sugerida.${out}`;
    if (!list.storeIds?.[i] && list.storeNames[i] === DEFAULT_STORES[i]) return `Coluna ainda sem loja.${out}`;
    return `Trocar o ${list.storeNames[i]} pelo ${shown}.${out}`;
  };
  const options: { slot: number | null; title: string; detail: string }[] = [
    ...[0, 1, 2].map((i) => ({ slot: i, title: list.storeNames[i], detail: detail(i) })),
    { slot: null, title: 'Não colocar nesta lista', detail: 'A nota fica salva e a loja em Minhas lojas.' },
  ];

  return (
    <View style={styles.container}>
      {newStore ? (
        <>
          <Txt color={colors.textMuted}>Esta loja vai entrar em Minhas lojas. Dê o nome que você usa para ela.</Txt>
          <View style={styles.group}>
            <Field label="Nome da loja" value={name} onChangeText={setName} maxLength={60} selectTextOnFocus />
            <Txt variant="support" color={colors.textMuted}>{`Na nota: ${legalName}`}</Txt>
          </View>
        </>
      ) : null}

      <View style={styles.group} accessibilityRole="radiogroup">
        <Txt variant="cardTitle" accessibilityRole="header">
          {newStore ? 'Em qual coluna desta lista?' : `Colocar o ${shown} em qual coluna?`}
        </Txt>
        {suggested === undefined ? (
          <Txt variant="support" color={colors.textMuted}>
            As colunas já têm lojas. Escolha qual trocar, ou deixe fora desta lista: sem coluna, os preços não aparecem nela.
          </Txt>
        ) : null}
        {options.map((option) => {
          const on = option.slot === slot;
          return (
            <Pressable
              key={option.title + String(option.slot)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${option.title}. ${option.detail}`}
              onPress={() => setSlot(option.slot)}
              style={[styles.option, on && styles.optionOn]}>
              <View style={[styles.ring, on && styles.ringOn]}>{on ? <View style={styles.dot} /> : null}</View>
              <View style={styles.fill}>
                <Txt variant="item">{option.title}</Txt>
                <Txt variant="support" color={colors.textMuted}>{option.detail}</Txt>
              </View>
            </Pressable>
          );
        })}
      </View>

      <Button
        label="Continuar"
        disabled={slot === undefined}
        background={slot === undefined ? colors.border : solid}
        color={slot === undefined ? colors.textMuted : '#FFFFFF'}
        onPress={() => slot !== undefined && onContinue({ slot, name: shown })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: space.lg },
  group: { gap: space.sm },
  fill: { flex: 1 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 60,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.button,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  optionOn: { borderWidth: 2, borderColor: solid },
  ring: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.inputBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringOn: { borderColor: solid },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: solid },
});
