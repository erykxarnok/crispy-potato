import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ValidationError } from '@/data/errors';
import type { Category } from '@/domain/categories';
import { addCategory } from '@/state/actions';
import { useDatabase } from '@/state/database';
import { useTheme } from '@/theme/theme';
import { categoryColors, radius, space } from '@/theme/tokens';

import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { Icon } from '../ui/Icon';
import { PressableScale } from '../ui/PressableScale';
import { Sheet } from '../ui/Sheet';
import { TextField } from '../ui/TextField';

export interface CategoryPickerProps {
  categories: readonly Category[];
  value: string | null;
  onChange: (id: string | null) => void;
}

export function CategoryPicker({ categories, value, onChange }: CategoryPickerProps) {
  const [creating, setCreating] = useState(false);
  return (
    <View style={styles.row}>
      <Chip label="None" selected={value === null} onPress={() => onChange(null)} />
      {categories.map((c) => (
        <Chip key={c.id} label={c.name} dotColor={c.color} selected={value === c.id} onPress={() => onChange(c.id)} />
      ))}
      <Chip label="New" icon="plus" onPress={() => setCreating(true)} accessibilityLabel="New category" />
      <CategoryFormSheet
        visible={creating}
        onClose={() => setCreating(false)}
        onCreated={(c) => {
          onChange(c.id);
          setCreating(false);
        }}
      />
    </View>
  );
}

export function ColorSwatches({ value, onChange }: { value: string; onChange: (color: string) => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.swatches} accessibilityRole="radiogroup" accessibilityLabel="Colour">
      {categoryColors.map((color) => {
        const selected = color.toUpperCase() === value.toUpperCase();
        return (
          <PressableScale
            key={color}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={`Colour ${color}`}
            onPress={() => onChange(color)}
            style={[styles.swatch, { backgroundColor: color, borderColor: selected ? colors.text : 'transparent' }]}>
            {selected ? <Icon name="check" size={16} color="#FFFFFF" strokeWidth={2.6} /> : null}
          </PressableScale>
        );
      })}
    </View>
  );
}

function CategoryFormSheet({ visible, onClose, onCreated }: { visible: boolean; onClose: () => void; onCreated: (c: Category) => void }) {
  const db = useDatabase();
  const [name, setName] = useState('');
  const [color, setColor] = useState<string>(categoryColors[0]);
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      const created = await addCategory(db, { name, color });
      setName('');
      setError(undefined);
      onCreated(created);
    } catch (e) {
      setError(e instanceof ValidationError ? (e.errors.name ?? e.message) : 'Could not save the category.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="New category">
      <TextField label="Name" value={name} onChangeText={setName} placeholder="e.g. Side project" error={error} autoFocus maxLength={40} returnKeyType="done" onSubmitEditing={save} />
      <ColorSwatches value={color} onChange={setColor} />
      <Button label="Create category" onPress={save} loading={busy} disabled={!name.trim()} fullWidth />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, paddingVertical: space.sm },
  swatch: { width: 34, height: 34, borderRadius: radius.pill, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
});
