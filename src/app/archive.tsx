import { useRouter } from 'expo-router';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ListGroup, ListRow } from '@/components/ui/ListRow';
import { Screen } from '@/components/ui/Screen';
import { StackHeader } from '@/components/ui/StackHeader';
import { ErrorState, LoadingState } from '@/components/ui/StateViews';
import { QUADRANT_INFO } from '@/domain/quadrants';
import { relativeDayPhrase, type Task } from '@/domain/tasks';
import { formatRelativeDay, toDayKey } from '@/lib/dates';
import { confirmAction, showMessage } from '@/lib/confirm';
import { attempt } from '@/state/actionErrors';
import { clearArchive, restoreTask } from '@/state/actions';
import { useToday } from '@/state/clock';
import { useDatabase } from '@/state/database';
import { useArchivedTasks } from '@/state/queries';
import { space } from '@/theme/tokens';

/** Tasks you let go of. Restore one to bring it back to your lists, or empty the archive. */
export default function ArchiveScreen() {
  const db = useDatabase();
  const router = useRouter();
  const today = useToday();
  const archived = useArchivedTasks();
  const tasks = archived.data;
  const compact = useWindowDimensions().width < 360;

  const restore = (task: Task) => void attempt('Could not restore task', () => restoreTask(db, task.id));

  const empty = async () => {
    if (!tasks?.length) return;
    const ok = await confirmAction({
      title: 'Empty the archive?',
      message: `${tasks.length} archived ${tasks.length === 1 ? 'task is' : 'tasks are'} deleted for good. Time blocks for them stay on your planner.`,
      confirmLabel: 'Delete for good',
      destructive: true,
    });
    if (!ok) return;
    let count = 0;
    if (await attempt('Could not empty the archive', async () => (count = await clearArchive(db)))) {
      showMessage('Archive emptied', `${count} ${count === 1 ? 'task was' : 'tasks were'} deleted.`);
    }
  };

  return (
    <Screen safeTop={false} header={<StackHeader title="Archive" />}>
      {archived.error ? (
        <ErrorState message={archived.error.message} />
      ) : !tasks ? (
        <LoadingState />
      ) : tasks.length === 0 ? (
        <EmptyState
          doodle="stones"
          title="Nothing archived"
          message="When a task is neither urgent nor important, let it go: it leaves your lists and waits here in case you change your mind."
        />
      ) : (
        <>
          <ListGroup footer="Archived tasks don’t appear in your lists, matrix, planner or suggestions. Restore one to bring it back.">
            {tasks.map((task) => (
              <ListRow
                key={task.id}
                title={task.title}
                subtitle={[
                  `Archived ${relativeDayPhrase(toDayKey(task.archivedAt ?? task.updatedAt), today, formatRelativeDay)}`,
                  task.quadrant ? QUADRANT_INFO[task.quadrant].label : null,
                  task.completedAt ? 'Done' : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
                onPress={() => router.push({ pathname: '/task-editor', params: { id: task.id } })}
                right={<Button label="Restore" icon="restore" size="sm" variant="soft" onPress={() => restore(task)} accessibilityLabel={`Restore ${task.title}`} />}
                stackRight={compact}
              />
            ))}
          </ListGroup>
          <View style={styles.footer}>
            <Button label="Empty archive" icon="trash" variant="danger" onPress={() => void empty()} />
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  footer: { gap: space.sm },
});
