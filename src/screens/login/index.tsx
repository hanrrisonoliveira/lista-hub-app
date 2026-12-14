import { router, useNavigation } from 'expo-router';
import { Stack } from 'expo-router/stack';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { BackHandler } from 'react-native';

import { hasAccounts, sendCode } from '@/hooks/account';
import { useAccount } from '@/hooks/use-account';
import { finishWelcome, markWelcomeSeen } from '@/hooks/welcome';

import { CodeStep } from './code-step';
import { DoneStep } from './done-step';
import { EmailStep } from './email-step';

type Step = { name: 'email' } | { name: 'code'; sentAt: number } | { name: 'done'; broughtLists: boolean };

const help = () => router.push('/help');
const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Entrar com o código do e-mail. Só abre quando a pessoa pede, na entrada do app ou no Perfil. */
export function LoginScreen({ fromWelcome }: { fromWelcome: boolean }) {
  const navigation = useNavigation();
  const [step, setStep] = useState<Step>({ name: 'email' });
  // Ao entrar de novo, o e-mail da conta já vem preenchido.
  const [email, setEmail] = useState(() => useAccount.getState().email ?? '');
  const inCode = step.name === 'code';
  // Com a conta pronta, voltar não pode levar de novo às boas-vindas.
  const mustFinish = step.name === 'done' && fromWelcome;

  useEffect(() => {
    if (!hasAccounts) router.replace('/');
  }, []);

  // No código, voltar leva ao e-mail em vez de fechar a tela.
  useEffect(() => {
    if (!inCode && !mustFinish) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      // Com a ajuda aberta por cima, é ela que deve fechar.
      if (!navigation.isFocused()) return false;
      if (mustFinish) finishWelcome();
      else setStep({ name: 'email' });
      return true;
    });
    return () => back.remove();
  }, [inCode, mustFinish, navigation]);

  const send = async (address: string) => {
    const error = await sendCode(address);
    if (!error) {
      setEmail(address);
      setStep({ name: 'code', sentAt: Date.now() });
    }
    return error;
  };

  if (!hasAccounts) return null;
  return (
    <>
      <Stack.Screen options={{ gestureEnabled: !inCode && !mustFinish }} />
      <StatusBar style={step.name === 'done' ? 'light' : 'dark'} />
      {step.name === 'email' ? (
        <EmailStep
          initialEmail={email}
          onSend={send}
          onLeave={leave}
          onSkip={fromWelcome ? finishWelcome : leave}
          onHelp={help}
        />
      ) : null}
      {step.name === 'code' ? (
        <CodeStep
          email={email}
          sentAt={step.sentAt}
          onResend={() => send(email)}
          onChangeEmail={() => setStep({ name: 'email' })}
          onDone={(broughtLists) => {
            markWelcomeSeen();
            setStep({ name: 'done', broughtLists });
          }}
        />
      ) : null}
      {step.name === 'done' ? (
        <DoneStep
          broughtLists={step.broughtLists}
          onContinue={fromWelcome ? finishWelcome : () => router.dismissTo('/')}
          onHelp={help}
        />
      ) : null}
    </>
  );
}
