import { StyleSheet, View } from 'react-native';

import { addDays, startOfWeek, type DayKey } from '@/lib/dates';
import { useSettings } from '@/state/settingsStore';
import { space } from '@/theme/tokens';

import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { Sheet } from '../ui/Sheet';
import { CalendarGrid } from './CalendarGrid';

export interface DatePickerSheetProps {
  visible: boolean;
  value: DayKey | null;
  today: DayKey;
  title?: string;
  allowClear?: boolean;
  onChange: (day: DayKey | null) => void;
  onClose: () => void;
}

export function DatePickerSheet({ visible, value, today, title = 'Due date', allowClear = true, onChange, onClose }: DatePickerSheetProps) {
  const { weekStartsOn } = useSettings();
  const pick = (day: DayKey | null) => {
    onChange(day);
    onClose();
  };
  const nextWeek = addDays(startOfWeek(today, weekStartsOn), 7);
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      <View style={styles.quick}>
        <Chip label="Today" selected={value === today} onPress={() => pick(today)} />
        <Chip label="Tomorrow" selected={value === addDays(today, 1)} onPress={() => pick(addDays(today, 1))} />
        <Chip label="Next week" selected={value === nextWeek} onPress={() => pick(nextWeek)} />
      </View>
      <CalendarGrid value={value} today={today} weekStartsOn={weekStartsOn} onSelect={pick} />
      {allowClear && value ? <Button label="Remove date" variant="ghost" onPress={() => pick(null)} /> : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  quick: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginBottom: space.md },
});
