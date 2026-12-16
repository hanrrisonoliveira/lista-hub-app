import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { type ReactNode, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, IconButton } from '@/components/button';
import { Icon } from '@/components/icon';
import { Txt } from '@/components/txt';
import { TRASH_DAYS } from '@/utils/lists/list-selectors';
import { colors, CONTENT_WIDTH, radius, space } from '@/utils/ui/theme';

import { ArchiveArt, PasteArt, PricesArt, ReorderArt } from './illustrations';

// Os nomes entre aspas são os dos botões do app. Se um botão mudar, mude aqui também.
const TOPICS: { title: string; art: ReactNode; steps: string[] }[] = [
  {
    title: 'Comparar preços em 3 supermercados',
    art: <PricesArt />,
    steps: [
      'Abra uma lista de mercado.',
      'Em um item, toque em “Informar preços”.',
      'Digite o preço de cada supermercado. O mais barato fica amarelo.',
    ],
  },
  {
    title: 'Colar uma lista recebida',
    art: <PasteArt />,
    steps: [
      'Copie a lista na conversa.',
      'No ListaHub, abra a lista e toque nos 3 pontinhos.',
      'Escolha “Colar vários itens”, cole, confira e adicione.',
    ],
  },
  {
    title: 'Mudar a ordem das tarefas',
    art: <ReorderArt />,
    steps: [
      'Na lista de tarefas, toque nos 3 pontinhos.',
      'Escolha “Mudar a ordem”. Ela aparece quando há duas ou mais tarefas para o mesmo dia ou sem data.',
      'Arraste cada tarefa para o lugar certo e toque em “Pronto”.',
    ],
  },
  {
    title: 'Arquivar ou excluir uma lista',
    art: <ArchiveArt />,
    steps: [
      'No Início, segure o dedo sobre a lista.',
      'Escolha “Arquivar” ou “Excluir lista”.',
      `Mudou de ideia? As duas ficam no Perfil. As excluídas, por ${TRASH_DAYS} dias.`,
    ],
  },
];

export function HelpScreen() {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState<string | null>(null);
  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <View style={[styles.top, { paddingTop: insets.top + space.sm }]}>
        <IconButton
          icon="chevron-left"
          label="Voltar"
          size={30}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
      </View>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xl }]}>
        <Txt variant="tabTitle" accessibilityRole="header">Como usar</Txt>
        <Txt color={colors.textMuted}>Toque em um assunto para ver o passo a passo.</Txt>
        {TOPICS.map(({ title, art, steps }) => {
          const expanded = open === title;
          return (
            <View key={title} style={styles.topic}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={title}
                accessibilityState={{ expanded }}
                onPress={() => setOpen(expanded ? null : title)}
                style={styles.heading}>
                {art}
                <Txt variant="item" style={styles.fill}>{title}</Txt>
                <Icon name={expanded ? 'chevron-up' : 'chevron-down'} color={colors.textMuted} />
              </Pressable>
              {expanded ? (
                <View style={styles.steps}>
                  {steps.map((text, i) => (
                    <View key={text} accessible style={styles.step}>
                      <Txt variant="strong" color={colors.brand}>{`${i + 1}.`}</Txt>
                      <Txt style={styles.fill}>{text}</Txt>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          );
        })}
        <Button label="Rever o tutorial" onPress={() => router.push('/tutorial')} style={styles.button} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  top: { flexDirection: 'row', paddingHorizontal: space.sm },
  content: { width: '100%', maxWidth: CONTENT_WIDTH, alignSelf: 'center', paddingHorizontal: space.xl, gap: space.md },
  topic: {
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
  heading: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  fill: { flex: 1 },
  steps: { paddingHorizontal: space.lg, paddingBottom: space.lg, gap: space.sm },
  step: { flexDirection: 'row', gap: space.sm },
  button: { marginTop: space.sm },
});
