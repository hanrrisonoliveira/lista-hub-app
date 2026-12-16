import { useLocalSearchParams } from 'expo-router';

import { ReceiptScreen } from '@/screens/receipt';

export default function ReceiptRoute() {
  const { listId } = useLocalSearchParams<{ listId?: string }>();
  return <ReceiptScreen listId={listId} />;
}
