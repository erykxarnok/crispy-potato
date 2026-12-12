import { useEffect, useState } from 'react';

/**
 * Re-renders every `intervalMs` while `active`, returning the current epoch ms. The value is for
 * display only: timer state is always derived from stored timestamps, never from tick counts.
 */
export function useTicker(active: boolean, intervalMs = 250): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, intervalMs);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [active, intervalMs]);
  return now;
}
