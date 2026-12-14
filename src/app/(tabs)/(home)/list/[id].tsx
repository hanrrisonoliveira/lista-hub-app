import { useLocalSearchParams } from 'expo-router';

import { ListScreen } from '@/screens/list';

export default function ListRoute() {
  const { id, rename } = useLocalSearchParams<{ id: string; rename?: string }>();
  return <ListScreen id={id} rename={rename} />;
}
