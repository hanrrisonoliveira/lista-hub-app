import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { Txt } from '@/components/txt';
import type { Item } from '@/utils/lists/list-types';
import { UNIT_LABELS } from '@/utils/lists/units';
import { formatMoney } from '@/utils/prices/money';
import type { MatchToConfirm } from '@/utils/receipts/receipt-data';
import { colors, fonts, listColors, radius, space } from '@/utils/ui/theme';

const { solid, dark } = listColors.market;

type Props = {
  matches: MatchToConfirm<Item>[];
  /** Respostas por id do item: `true` é o mesmo produto, `false` não é. Sem resposta, pergunta de novo outra vez. */
  answers: Record<string, boolean>;
  onAnswer: (answers: Record<string, boolean>) => void;
  onDone: () => void;
  onSkip: () => void;
};

/** "É o mesmo produto?": itens da lista que parecem estar na nota, com "Sim" e "Não". */
export function MatchStep({ matches, answers, onAnswer: setAnswers, onDone, onSkip }: Props) {
  return (
    <View style={styles.container}>
      <Txt color={colors.textMuted}>Itens desta lista que parecem estar na nota. Cada um é perguntado uma vez só por loja.</Txt>

      {matches.map(({ item, line, typed }) => {
        const answer = answers[item.id];
        const price = `${formatMoney(line.unitPaidCents)}${line.unit === 'unit' ? '' : `/${UNIT_LABELS[line.unit].short}`}`;
        return (
          <View key={item.id} style={styles.card}>
            <View style={styles.row} accessible>
              <View style={styles.fill}>
                <Txt variant="item">{item.name}</Txt>
                <Txt variant="support" color={colors.textMuted}>{`Na nota: ${line.name}`}</Txt>
                {typed !== null ? (
                  <Txt variant="support" color={colors.textMuted}>{`Você digitou ${formatMoney(typed)}`}</Txt>
                ) : null}
              </View>
              <Txt variant="strong">{price}</Txt>
            </View>
            {answer === undefined ? (
              <View style={styles.choices}>
                <Button
                  label="Sim"
                  accessibilityLabel={`Sim, ${item.name} é ${line.name}`}
                  background={solid}
                  style={styles.choice}
                  onPress={() => setAnswers({ ...answers, [item.id]: true })}
                />
                <Button
                  label="Não"
                  accessibilityLabel={`Não, ${item.name} não é ${line.name}`}
                  background={colors.surface}
                  color={colors.text}
                  style={[styles.choice, styles.no]}
                  onPress={() => setAnswers({ ...answers, [item.id]: false })}
                />
              </View>
            ) : (
              <View style={styles.answered}>
                <Txt variant="support" color={answer ? colors.text : colors.textMuted} style={[styles.fill, styles.answer]}>
                  {answer
                    ? typed !== null
                      ? `Vinculado: o preço da nota substitui os ${formatMoney(typed)}`
                      : 'Vinculado: o preço vai para a lista'
                    : typed !== null
                      ? 'Não é o mesmo: fica o preço que você digitou'
                      : 'Não é o mesmo: fica sem preço desta loja'}
                </Txt>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Mudar a resposta de ${item.name}`}
                  onPress={() => {
                    const next = { ...answers };
                    delete next[item.id];
                    setAnswers(next);
                  }}
                  style={styles.change}>
                  <Txt variant="strong" color={dark}>Mudar</Txt>
                </Pressable>
              </View>
            )}
          </View>
        );
      })}

      <View style={styles.actions}>
        <Button label="Concluir" background={solid} onPress={onDone} />
        <Button label="Pular por agora" background="transparent" color={dark} onPress={onSkip} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: space.md },
  card: { gap: space.sm, padding: space.md, borderRadius: radius.card, backgroundColor: colors.surface },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  fill: { flex: 1 },
  choices: { flexDirection: 'row', gap: space.sm },
  choice: { flex: 1, minHeight: 48 },
  no: { borderWidth: 1.5, borderColor: colors.inputBorder },
  answered: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  answer: { fontFamily: fonts.semibold },
  change: { minHeight: 44, paddingHorizontal: space.xs, justifyContent: 'center' },
  actions: { gap: space.sm, marginTop: space.sm },
});
