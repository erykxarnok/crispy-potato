import { StyleSheet, View } from 'react-native';

import { formatDuration } from '@/lib/dates';
import { space } from '@/theme/tokens';

import { Chip } from '../ui/Chip';
import { Stepper } from '../ui/Stepper';

const PRESETS = [15, 25, 30, 45, 60, 90, 120];

export function DurationPicker({ value, onChange }: { value: number | null; onChange: (minutes: number | null) => void }) {
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Chip label="None" selected={value === null} onPress={() => onChange(null)} />
        {PRESETS.map((m) => (
          <Chip key={m} label={formatDuration(m)} selected={value === m} onPress={() => onChange(m)} />
        ))}
      </View>
      {value !== null ? (
        <Stepper
          label="Estimated duration"
          value={value}
          min={5}
          max={480}
          step={5}
          format={formatDuration}
          onChange={onChange}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.md, alignItems: 'flex-start' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
