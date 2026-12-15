import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ColorSwatches } from '@/components/pickers/CategoryPicker';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { ListGroup, ListRow } from '@/components/ui/ListRow';
import { Screen } from '@/components/ui/Screen';
import { Sheet } from '@/components/ui/Sheet';
import { StackHeader } from '@/components/ui/StackHeader';
import { ErrorState, LoadingState } from '@/components/ui/StateViews';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { ValidationError } from '@/data/errors';
import type { Category } from '@/domain/categories';
import { confirmAction } from '@/lib/confirm';
import { attempt } from '@/state/actionErrors';
import { addCategory, editCategory, removeCategory } from '@/state/actions';
import { useDatabase } from '@/state/database';
import { useCategories, useTasks } from '@/state/queries';
import { categoryColors, space } from '@/theme/tokens';

type Editing = { mode: 'new' } | { mode: 'edit'; category: Category } | null;

export default function CategoriesScreen() {
  const db = useDatabase();
  const categoriesQuery = useCategories();
  const tasks = useTasks().data ?? [];
  const [editing, setEditing] = useState<Editing>(null);

  const counts = new Map<string, number>();
  for (const t of tasks) if (t.categoryId && t.completedAt === null) counts.set(t.categoryId, (counts.get(t.categoryId) ?? 0) + 1);
  const categories = categoriesQuery.data;

  return (
    <Screen
      safeTop={false}
      header={<StackHeader title="Categories" right={<IconButton icon="plus" variant="pink" size={40} accessibilityLabel="New category" onPress={() => setEditing({ mode: 'new' })} />} />}>
      {categoriesQuery.error ? (
        <ErrorState message={categoriesQuery.error.message} />
      ) : !categories ? (
        <LoadingState />
      ) : categories.length === 0 ? (
        <EmptyState doodle="stones" title="No categories" message="Group tasks by area of your life or work." actionLabel="New category" onAction={() => setEditing({ mode: 'new' })} />
      ) : (
        <ListGroup footer="Deleting a category keeps its tasks; they simply become uncategorized.">
          {categories.map((c) => (
            <ListRow
              key={c.id}
              title={c.name}
              value={`${counts.get(c.id) ?? 0} open`}
              right={<View style={[styles.dot, { backgroundColor: c.color }]} />}
              onPress={() => setEditing({ mode: 'edit', category: c })}
            />
          ))}
        </ListGroup>
      )}
      <CategorySheet
        key={editing?.mode === 'edit' ? editing.category.id : 'new'}
        editing={editing}
        onClose={() => setEditing(null)}
        onSave={async (input) => {
          if (editing?.mode === 'edit') await editCategory(db, editing.category.id, input);
          else await addCategory(db, input);
          setEditing(null);
        }}
        onDelete={async (category) => {
          const ok = await confirmAction({
            title: `Delete “${category.name}”?`,
            message: 'Tasks in this category will be kept without a category.',
            confirmLabel: 'Delete',
            destructive: true,
          });
          if (!ok) return;
          if (await attempt('Could not delete category', () => removeCategory(db, category.id))) setEditing(null);
        }}
      />
    </Screen>
  );
}

function CategorySheet({
  editing,
  onClose,
  onSave,
  onDelete,
}: {
  editing: Editing;
  onClose: () => void;
  onSave: (input: { name: string; color: string }) => Promise<void>;
  onDelete: (category: Category) => Promise<void>;
}) {
  const existing = editing?.mode === 'edit' ? editing.category : null;
  const [name, setName] = useState(existing?.name ?? '');
  const [color, setColor] = useState<string>(existing?.color ?? categoryColors[0]);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      await onSave({ name, color });
      setError(undefined);
    } catch (e) {
      setError(e instanceof ValidationError ? (e.errors.name ?? e.message) : 'Could not save the category.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible={editing !== null} onClose={onClose} title={existing ? 'Edit category' : 'New category'}>
      <TextField label="Name" value={name} onChangeText={setName} error={error} maxLength={40} placeholder="e.g. Side project" />
      <Text variant="caption" tone="secondary">
        Colour
      </Text>
      <ColorSwatches value={color} onChange={setColor} />
      <Button label={existing ? 'Save changes' : 'Create category'} onPress={save} loading={busy} disabled={!name.trim()} fullWidth />
      {existing ? <Button label="Delete category" variant="danger" icon="trash" onPress={() => onDelete(existing)} fullWidth /> : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  dot: { width: 12, height: 12, borderRadius: 6, marginLeft: space.sm },
});
