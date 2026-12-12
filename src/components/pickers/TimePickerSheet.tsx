import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useEffect, useEffectEvent, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { formatClock, prefers12Hour } from '@/lib/dates';
import { useTheme } from '@/theme/theme';
import { space } from '@/theme/tokens';

import { Button } from '../ui/Button';
import { Sheet } from '../ui/Sheet';
import { Stepper } from '../ui/Stepper';
import { Text } from '../ui/Text';

export interface TimePickerSheetProps {
  visible: boolean;
  /** Minute of the day. */
  value: number;
  title?: string;
  /** Snap to this many minutes (5 by default). */
  step?: number;
  onChange: (minute: number) => void;
  onClose: () => void;
}

function toDate(minute: number): Date {
  const d = new Date();
  d.setHours(Math.floor(minute / 60), minute % 60, 0, 0);
  return d;
}

const fromDate = (d: Date) => d.getHours() * 60 + d.getMinutes();

/**
 * Time-of-day picker: the system dialog on Android, a spinner sheet on iOS, and steppers on web
 * (where no native picker exists).
 */
export function TimePickerSheet({ visible, value, title = 'Time', step = 5, onChange, onClose }: TimePickerSheetProps) {
  const { colors, scheme } = useTheme();
  const [draft, setDraft] = useState(value);
  const [prevVisible, setPrevVisible] = useState(visible);
  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (visible) setDraft(value);
  }

  const openAndroid = useEffectEvent(() => {
    DateTimePickerAndroid.open({
      mode: 'time',
      value: toDate(value),
      is24Hour: !prefers12Hour(),
      onChange: (event, date) => {
        if (event.type === 'set' && date) onChange(fromDate(date));
        onClose();
      },
    });
  });

  useEffect(() => {
    if (visible && Platform.OS === 'android') openAndroid();
  }, [visible]);

  if (Platform.OS === 'android') return null;

  const confirm = () => {
    onChange(draft);
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      {Platform.OS === 'ios' ? (
        <DateTimePicker
          mode="time"
          display="spinner"
          value={toDate(draft)}
          minuteInterval={step === 5 || step === 10 || step === 15 ? step : 5}
          themeVariant={scheme}
          textColor={colors.text}
          onChange={(_, date) => date && setDraft(fromDate(date))}
        />
      ) : (
        <View style={styles.web}>
          <Text variant="metric" align="center">
            {formatClock(draft)}
          </Text>
          <View style={styles.row}>
            <Text variant="subhead" tone="secondary">
              Hour
            </Text>
            <Stepper
              label="Hour"
              value={Math.floor(draft / 60)}
              min={0}
              max={23}
              onChange={(h) => setDraft(h * 60 + (draft % 60))}
            />
          </View>
          <View style={styles.row}>
            <Text variant="subhead" tone="secondary">
              Minute
            </Text>
            <Stepper
              label="Minute"
              value={draft % 60}
              min={0}
              max={60 - step}
              step={step}
              format={(m) => String(m).padStart(2, '0')}
              onChange={(m) => setDraft(Math.floor(draft / 60) * 60 + m)}
            />
          </View>
        </View>
      )}
      <Button label="Done" onPress={confirm} fullWidth />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  web: { gap: space.md, paddingVertical: space.md },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
