import { Stack } from 'expo-router/stack';

import { colors } from '@/utils/theme';

export const unstable_settings = { anchor: 'index' };

export default function HomeLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />;
}
