import { useCallback, useMemo, useState } from 'react';

import { DelegateSheet } from '@/components/tasks/DelegateSheet';
import { recentDelegates, type Task } from '@/domain/tasks';
import { attempt } from '@/state/actionErrors';
import { delegate, takeBack } from '@/state/actions';
import { useToday } from '@/state/clock';
import { useDatabase } from '@/state/database';

/**
 * The delegate flow for any screen: call `open(task)` and render `sheet` once. Failures are
 * reported to the user and keep the sheet open.
 */
export function useDelegateSheet(tasks: readonly Task[] | undefined) {
  const db = useDatabase();
  const today = useToday();
  const [task, setTask] = useState<Task | null>(null);
  const [visible, setVisible] = useState(false);
  const people = useMemo(() => recentDelegates(tasks ?? []), [tasks]);

  const open = useCallback((t: Task) => {
    setTask(t);
    setVisible(true);
  }, []);

  const sheet = (
    <DelegateSheet
      visible={visible}
      task={task}
      today={today}
      people={people}
      onClose={() => setVisible(false)}
      onSave={(t, input) => attempt('Could not delegate task', () => delegate(db, t, input))}
      onTakeBack={(t) => void attempt('Could not take the task back', () => takeBack(db, t.id))}
    />
  );

  return { open, sheet };
}
