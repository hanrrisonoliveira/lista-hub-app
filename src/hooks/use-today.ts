import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { toDay } from '@/utils/lists/due-date';

/** Data atual, atualizada quando a pessoa volta ao app em outro dia. */
export function useToday(): Date {
  const [today, setToday] = useState(() => new Date());
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setToday((old) => (toDay(old) === toDay(new Date()) ? old : new Date()));
    });
    return () => subscription.remove();
  }, []);
  return today;
}
