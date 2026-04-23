import { liveQuery } from 'dexie';
import { useEffect, useState } from 'react';

export function useDexieLiveQuery<T>(queryFactory: () => Promise<T>, initialValue: T): T {
  const [value, setValue] = useState<T>(initialValue);

  useEffect(() => {
    const subscription = liveQuery(queryFactory).subscribe({
      next: (nextValue) => setValue(nextValue),
      error: (error) => console.error('[DexieLiveQuery] subscription error', error),
    });

    return () => subscription.unsubscribe();
  }, [queryFactory]);

  return value;
}
