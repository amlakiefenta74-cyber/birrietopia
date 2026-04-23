/**
 * useDataPersistence — Custom hook that handles auto-saving state to localStorage.
 * Debounces writes and provides a clean API for the AppProvider.
 */

import { useEffect, useRef } from 'react';
import { saveToStorage } from '@/lib/storage';

/**
 * Auto-save a piece of state to localStorage whenever it changes.
 * Uses a small debounce to batch rapid updates.
 */
export function useAutoSave<T>(key: string, value: T, debounceMs = 100): void {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      saveToStorage(key, value);
    }, debounceMs);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [key, value, debounceMs]);
}
