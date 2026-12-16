import { useRef, useState } from 'react';
import { Keyboard, StyleSheet, type TextInputInstance, View } from 'react-native';

import { Button } from '@/components/button';
import { Field } from '@/components/field';
import { Txt } from '@/components/txt';
import { checkEmail } from '@/utils/account/account-messages';
import { colors, space } from '@/utils/ui/theme';

import { PhonesArt } from './illustrations';
import { StepLayout } from './step-layout';

type Props = {
  initialEmail: string;
  /** Envia o código. Devolve o aviso de erro, ou `null`. */
  onSend: (email: string) => Promise<string | null>;
  onLeave: () => void;
  onSkip: () => void;
  onHelp: () => void;
};

export function EmailStep({ initialEmail, onSend, onLeave, onSkip, onHelp }: Props) {
  const [email, setEmail] = useState(initialEmail);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const input = useRef<TextInputInstance>(null);

  const submit = async () => {
    if (sending) return;
    const address = email.trim();
    const invalid = checkEmail(address);
    if (invalid) {
      setError(invalid);
      input.current?.focus();
      return;
    }
    Keyboard.dismiss();
    setError(null);
    setSending(true);
    const failure = await onSend(address);
    setSending(false);
    setError(failure);
  };

  return (
    <StepLayout onBack={onLeave} onHelp={onHelp} waiting={sending ? 'Enviando o código…' : null}>
      <PhonesArt />
      <View style={styles.text}>
        <Txt variant="listTitle" accessibilityRole="header">Guarde suas listas</Txt>
        <Txt color={colors.textMuted}>
          Com uma conta, elas não se perdem se você trocar de celular. Se for sua primeira vez, a conta é criada na hora.
        </Txt>
      </View>
      <Field
        ref={input}
        label="E-mail"
        placeholder="voce@exemplo.com"
        value={email}
        error={error}
        onChangeText={(text) => {
          setEmail(text);
          setError(null);
        }}
        onSubmitEditing={submit}
        keyboardType="email-address"
        autoComplete="email"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="send"
        submitBehavior="submit"
      />
      <Button label="Receber código" onPress={submit} />
      <Txt variant="support" color={colors.textMuted}>Sem senha para lembrar.</Txt>
      <Button label="Continuar sem conta" background="transparent" color={colors.brand} onPress={onSkip} />
    </StepLayout>
  );
}

const styles = StyleSheet.create({ text: { gap: space.sm } });
