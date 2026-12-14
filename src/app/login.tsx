import { useLocalSearchParams } from 'expo-router';

import { LoginScreen } from '@/screens/login';

export default function LoginRoute() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  return <LoginScreen fromWelcome={from === 'welcome'} />;
}
