import { useEffect, useRef } from 'react';
import { getStorageUsage } from '@/lib/storage';
import { useToast } from '@/hooks/use-toast';

/**
 * Monitors localStorage usage and shows non-intrusive warnings
 * at 80% (caution) and 95% (critical) thresholds.
 * Checks every 60 seconds and on mount.
 */
export function useStorageWarning() {
  const { toast } = useToast();
  const lastLevel = useRef<'ok' | 'warning' | 'critical'>('ok');

  useEffect(() => {
    function check() {
      const { percentage } = getStorageUsage();
      if (percentage >= 95 && lastLevel.current !== 'critical') {
        lastLevel.current = 'critical';
        toast({
          variant: 'destructive',
          title: '⚠️ Storage Almost Full / ማከማቻ ሞልቷል',
          description:
            'Export your data now to prevent data loss. Go to Settings → Export Data. / ዳታዎን አሁን ወደ ውጭ ያስቀምጡ።',
          duration: 15000,
        });
      } else if (percentage >= 80 && percentage < 95 && lastLevel.current === 'ok') {
        lastLevel.current = 'warning';
        toast({
          title: '📦 Storage Almost Full / ማከማቻ እየሞላ ነው',
          description:
            `${percentage}% used. Consider exporting your data in Settings. / ${percentage}% ጥቅም ላይ ውሏል።`,
          duration: 8000,
        });
      } else if (percentage < 80) {
        lastLevel.current = 'ok';
      }
    }

    check();
    const interval = setInterval(check, 60_000);
    return () => clearInterval(interval);
  }, [toast]);
}
