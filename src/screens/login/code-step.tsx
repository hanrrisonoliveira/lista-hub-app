import { useEffect, useRef, useState } from 'react';
import { StyleSheet, type TextInputInstance, View } from 'react-native';

import { Button } from '@/components/button';
import { Txt } from '@/components/txt';
import { verifyCode } from '@/hooks/account';
import { colors, space } from '@/utils/ui/theme';

import { CODE_LENGTH, CodeInput } from './code-input';
import { EnvelopeArt } from './illustrations';
import { StepLayout } from './step-layout';

const RESEND_SECONDS = 30;

/** Segundos até poder pedir outro código. Conta pelo relógio, porque o app pode ter ficado em segundo plano. */
function useCountdown(since: number): number {
  const [now, setNow] = useState(since);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const elapsed = Math.floor(Math.max(0, now - since) / 1000);
  return Math.max(0, RESEND_SECONDS - elapsed);
}

type Props = {
  email: string;
  sentAt: number;
  /** Envia outro código. Devolve o aviso de erro, ou `null`. */
  onResend: () => Promise<string | null>;
  onChangeEmail: () => void;
  onDone: (broughtLists: boolean) => void;
};

export function CodeStep({ email, sentAt, onResend, onChangeEmail, onDone }: Props) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [waiting, setWaiting] = useState<string | null>(null);
  const busy = useRef(false);
  const input = useRef<TextInputInstance>(null);
  const seconds = useCountdown(sentAt);

  const run = async (message: string, task: () => Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    setError(null);
    setWaiting(message);
    await task();
    setWaiting(null);
    busy.current = false;
  };

  const verify = (token: string) =>
    run('Conferindo…', async () => {
      const result = await verifyCode(email, token);
      if (result.error === null) return onDone(result.broughtLists);
      setError(result.error);
      // Sem internet, o código continua valendo: fica na tela para conferir de novo.
      if (!result.wrongCode) return;
      setCode('');
      input.current?.focus();
    });

  const resend = () =>
    run('Enviando o código…', async () => {
      const failure = await onResend();
      setError(failure);
      if (failure) return;
      setCode('');
      input.current?.focus();
    });

  const change = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, CODE_LENGTH);
    setError(null);
    setCode(digits);
    if (digits.length === CODE_LENGTH && digits !== code) void verify(digits);
  };

  const blocked = seconds > 0;
  return (
    <StepLayout onBack={onChangeEmail} waiting={waiting}>
      <EnvelopeArt />
      <Txt variant="listTitle" accessibilityRole="header">Digite o código</Txt>
      <View>
        <Txt color={colors.textMuted}>
          Enviamos 6 números para <Txt variant="strong">{email}</Txt>
        </Txt>
        <Button
          label="Trocar e-mail"
          background="transparent"
          color={colors.brand}
          onPress={onChangeEmail}
          style={styles.link}
        />
      </View>
      <CodeInput ref={input} value={code} error={error} onChangeText={change} />
      {code.length === CODE_LENGTH ? <Button label="Conferir código" onPress={() => verify(code)} /> : null}
      <Button
        label={blocked ? `Reenviar em ${seconds} s` : 'Reenviar código'}
        disabled={blocked}
        background={blocked ? colors.border : colors.surface}
        color={blocked ? colors.textMuted : colors.text}
        onPress={resend}
        style={blocked ? null : styles.outline}
      />
      <Txt variant="support" color={colors.textMuted}>Não chegou? Veja também a pasta de spam.</Txt>
    </StepLayout>
  );
}

const styles = StyleSheet.create({
  link: { alignSelf: 'flex-start', minHeight: 48, paddingHorizontal: 0, paddingVertical: space.sm },
  outline: { borderWidth: 1, borderColor: colors.inputBorder },
});
