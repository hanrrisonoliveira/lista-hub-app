import { createAndOpen } from '@/features/lists/openList';
import { TypeGrid } from '@/features/lists/TypeGrid';
import { Screen } from '@/ui/Screen';

export default function NewListScreen() {
  return (
    <Screen title="O que você vai organizar?">
      <TypeGrid onSelect={createAndOpen} />
    </Screen>
  );
}
