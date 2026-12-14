import { Screen } from '@/components/screen';
import { TypeGrid } from '@/components/type-grid';
import { createAndOpen } from '@/hooks/open-list';

export function NewListScreen() {
  return (
    <Screen title="O que você vai organizar?">
      <TypeGrid onSelect={createAndOpen} />
    </Screen>
  );
}
