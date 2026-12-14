import { render } from '@testing-library/react-native';
import { act, screen } from 'expo-router/testing-library';
import { Keyboard, StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Sheet } from '@/ui/Sheet';

test('o painel sobe até o lugar mesmo se o teclado mexer nele no meio', async () => {
  jest.useFakeTimers();
  const sheet = () => (
    <SafeAreaProvider
      initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, right: 0, bottom: 0, left: 0 } }}>
      <Sheet title="Opções" onClose={() => {}}>{null}</Sheet>
    </SafeAreaProvider>
  );
  const translateY = () => StyleSheet.flatten(screen.getByTestId('sheet').props.style).transform[0].translateY;

  const { rerender } = await render(sheet());
  expect(translateY()).toBe('100%');
  await act(async () => jest.advanceTimersByTime(100));
  await rerender(sheet());
  expect(parseFloat(translateY())).toBeLessThan(100);
  await act(async () => jest.advanceTimersByTime(400));
  expect(translateY()).toBe('0%');
  jest.useRealTimers();
});

test('com o teclado aberto no iPhone, não sobra espaço abaixo do botão', async () => {
  const listeners: Record<string, (() => void)[]> = {};
  jest.spyOn(Keyboard, 'addListener').mockImplementation((name, listener) => {
    (listeners[name] ??= []).push(listener as () => void);
    return { remove: () => {} } as ReturnType<typeof Keyboard.addListener>;
  });
  const emit = (name: string) => act(async () => listeners[name].forEach((listener) => listener()));

  await render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, right: 0, bottom: 34, left: 0 },
      }}>
      <Sheet title="Adicionar item" onClose={() => {}}>{null}</Sheet>
    </SafeAreaProvider>,
  );
  expect(screen.getByTestId('sheet')).toHaveStyle({ paddingBottom: 50 });
  await emit('keyboardWillShow');
  expect(screen.getByTestId('sheet')).toHaveStyle({ paddingBottom: 12 });
  await emit('keyboardWillHide');
  expect(screen.getByTestId('sheet')).toHaveStyle({ paddingBottom: 50 });
});
