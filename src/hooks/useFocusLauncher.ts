import { useRouter } from 'expo-router';
import { useCallback } from 'react';

import { useTimerStore } from '@/state/timerStore';

/**
 * Opens the Focus tab for a task. If the timer is idle it is pointed at the task and started; an
 * active session is never interrupted.
 */
export function useFocusLauncher() {
  const router = useRouter();
  return useCallback(
    async (taskId: string | null, options: { autoStart?: boolean } = {}) => {
      const store = useTimerStore.getState();
      if (store.state.status === 'idle') {
        await store.selectTask(taskId);
        if (options.autoStart ?? true) await store.start();
      }
      router.navigate('/focus');
    },
    [router],
  );
}
