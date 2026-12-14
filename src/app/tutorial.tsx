import { useLocalSearchParams } from 'expo-router';

import { TutorialScreen } from '@/screens/tutorial';

export default function TutorialRoute() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  return <TutorialScreen fromWelcome={from === 'welcome'} />;
}
