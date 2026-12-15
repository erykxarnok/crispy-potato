import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, Linking, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Doodle } from '@/components/ui/Doodle';
import { ListGroup, ListRow, ToggleRow } from '@/components/ui/ListRow';
import { Screen } from '@/components/ui/Screen';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { StackHeader } from '@/components/ui/StackHeader';
import { Stepper } from '@/components/ui/Stepper';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { Wordmark } from '@/components/ui/Wordmark';
import { BackupError, describeBackup, parseBackup, type BackupContents } from '@/data/backupFormat';
import { resetAllData, restoreAllData } from '@/data/backupRepo';
import { loadSettings } from '@/data/settingsRepo';
import { DEFAULT_SETTINGS, normalizeUserName, SETTING_LIMITS, USER_NAME_MAX_LENGTH, type Settings, type ThemeMode } from '@/domain/settings';
import { confirmAction, showMessage } from '@/lib/confirm';
import { formatHourLabel, formatLongDate, toDayKey } from '@/lib/dates';
import { LATEST_SCHEMA_VERSION } from '@/lib/db/migrations';
import { exportData, pickBackupText } from '@/services/backup';
import { getExactAlarmState, openExactAlarmSettings, type ExactAlarmState } from '@/services/exactAlarms';
import {
  cancelAllNotifications,
  ensureNotificationPermission,
  getPermissionState,
  syncBlockReminders,
  type PermissionState,
} from '@/services/notifications';
import { useDatabase } from '@/state/database';
import { invalidate } from '@/state/liveQuery';
import { useArchivedTasks } from '@/state/queries';
import { useSettings, useSettingsStore } from '@/state/settingsStore';
import { useTimerStore } from '@/state/timerStore';
import { useTheme } from '@/theme/theme';
import { radius, space } from '@/theme/tokens';

const THEME_OPTIONS = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const;

const WEEK_OPTIONS = [
  { value: 1, label: 'Monday' },
  { value: 0, label: 'Sunday' },
] as const;

const minutes = (n: number) => `${n} min`;

function usePermissionState(): [PermissionState | null, () => void] {
  const [state, setState] = useState<PermissionState | null>(null);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let alive = true;
    const load = () => getPermissionState().then((s) => alive && setState(s));
    load();
    // Re-check when returning from the system settings app.
    const sub = AppState.addEventListener('change', (s) => s === 'active' && load());
    return () => {
      alive = false;
      sub.remove();
    };
  }, [version]);
  return [state, () => setVersion((v) => v + 1)];
}

/** Android's "Alarms & reminders" access, re-checked whenever the app returns to the foreground. */
function useExactAlarmState(): ExactAlarmState | null {
  const [state, setState] = useState<ExactAlarmState | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => getExactAlarmState().then((s) => alive && setState(s));
    load();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && load());
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return state;
}

const PRECISE_COPY: Record<'granted' | 'denied' | 'unavailable', { value: string; subtitle: string }> = {
  granted: { value: 'On', subtitle: 'Timer alerts arrive on time' },
  denied: { value: 'Off', subtitle: 'Alerts may arrive a few minutes late. Tap to allow' },
  unavailable: { value: 'Unavailable', subtitle: 'This version of the app can’t use precise alerts' },
};

/** Optional first name for the Today greeting; saved when the field loses focus or on Done. */
function ProfileCard({ name, onSave }: { name: string; onSave: (name: string) => void }) {
  const { colors } = useTheme();
  const [draft, setDraft] = useState(name);
  // Follow outside changes (a data reset) while the field is not being edited.
  const [lastSaved, setLastSaved] = useState(name);
  if (name !== lastSaved) {
    setLastSaved(name);
    setDraft(name);
  }
  const commit = () => {
    const clean = normalizeUserName(draft);
    if (clean !== draft) setDraft(clean);
    if (clean !== name) onSave(clean);
  };
  return (
    <Card style={styles.profile}>
      <View style={styles.profileHead}>
        <View style={[styles.avatar, { backgroundColor: colors.pastel.pink.bg }]}>
          <Doodle name="faceBold" size={46} />
        </View>
        <View style={styles.profileText}>
          <Text variant="title3" numberOfLines={1}>
            {name ? `Hi, ${name}` : 'Hi there'}
          </Text>
          <Text variant="footnote" tone="secondary">
            No account needed. Everything stays on this device.
          </Text>
        </View>
      </View>
      <TextField
        label="Your name"
        placeholder="Optional"
        value={draft}
        onChangeText={setDraft}
        onBlur={commit}
        onSubmitEditing={commit}
        maxLength={USER_NAME_MAX_LENGTH}
        autoCapitalize="words"
        autoCorrect={false}
        autoComplete="given-name"
        textContentType="givenName"
        returnKeyType="done"
        accessibilityHint="Used in the greeting on Today"
      />
    </Card>
  );
}

export default function SettingsScreen() {
  const db = useDatabase();
  const router = useRouter();
  const { colors } = useTheme();
  const settings = useSettings();
  const [permission, recheckPermission] = usePermissionState();
  const exactAlarms = useExactAlarmState();
  const [busy, setBusy] = useState<'export' | 'restore' | 'reset' | null>(null);
  const archivedCount = useArchivedTasks().data?.length ?? 0;
  // On narrow phones (320 pt) the steppers move under their labels instead of squeezing them.
  const compact = useWindowDimensions().width < 360;

  const update = async (patch: Partial<Settings>) => {
    try {
      await useSettingsStore.getState().update(db, patch);
    } catch {
      showMessage('Could not save', 'Your change was not saved. Please try again.');
      return;
    }
    if ('blockReminders' in patch || 'blockReminderLeadMinutes' in patch) void syncBlockReminders(db);
    if ('timerNotifications' in patch) void useTimerStore.getState().refreshNotification();
  };

  const allowNotifications = async () => {
    await ensureNotificationPermission();
    recheckPermission();
    void syncBlockReminders(db);
    void useTimerStore.getState().refreshNotification();
  };

  const onExport = async () => {
    setBusy('export');
    try {
      const result = await exportData(db);
      if (result === 'saved') showMessage('Export saved', 'Sharing is not available, so the file was saved in the app’s documents folder.');
    } catch {
      showMessage('Export failed', 'Your data could not be exported. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  const onRestore = async () => {
    let backup: BackupContents;
    try {
      const text = await pickBackupText();
      if (text === null) return;
      backup = parseBackup(text, LATEST_SCHEMA_VERSION);
    } catch (error) {
      showMessage('Can’t restore this file', error instanceof BackupError ? error.message : 'The file could not be read. Nothing was changed.');
      return;
    }
    const exported = backup.exportedAt ? new Date(backup.exportedAt) : null;
    const saved = exported && !Number.isNaN(exported.getTime()) ? ` from ${formatLongDate(toDayKey(exported))}` : '';
    const ok = await confirmAction({
      title: 'Restore this backup?',
      message: `This backup${saved} has ${describeBackup(backup)}. Everything on this device now will be replaced by it. Export your data first if you want a copy.`,
      confirmLabel: 'Replace my data',
      destructive: true,
    });
    if (!ok) return;
    setBusy('restore');
    try {
      await restoreAllData(db, backup);
    } catch (error) {
      console.warn('Restore failed', error);
      showMessage('Restore failed', 'Some of the data in this backup is not valid, so nothing was changed.');
      setBusy(null);
      return;
    }
    try {
      await cancelAllNotifications();
      useSettingsStore.getState().hydrate(await loadSettings(db));
      await useTimerStore.getState().resetStore();
    } finally {
      invalidate('tasks', 'categories', 'blocks', 'sessions', 'settings', 'daily');
      void syncBlockReminders(db);
      setBusy(null);
    }
    showMessage('Backup restored', 'Your tasks, plans, focus history and settings are back.');
    router.dismissTo('/');
  };

  const onReset = async () => {
    const ok = await confirmAction({
      title: 'Reset all data?',
      message: 'This permanently deletes every task, time block, focus session and setting on this device. Export your data first if you want a copy.',
      confirmLabel: 'Delete everything',
      destructive: true,
    });
    if (!ok) return;
    setBusy('reset');
    try {
      await resetAllData(db);
      await cancelAllNotifications();
      useSettingsStore.getState().hydrate({ ...DEFAULT_SETTINGS });
      await useTimerStore.getState().resetStore();
      invalidate('tasks', 'categories', 'blocks', 'sessions', 'settings', 'daily');
      router.dismissTo('/');
    } catch {
      showMessage('Reset failed', 'Nothing was deleted. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  const notificationsBlocked = permission === 'denied';
  const notificationsUnsupported = permission === 'unsupported';
  const version = Constants.expoConfig?.version ?? '1.0.0';

  return (
    <Screen safeTop={false} header={<StackHeader title="Settings" />}>
      <ProfileCard name={settings.userName} onSave={(userName) => void update({ userName })} />

      <ListGroup title="Appearance">
        <View style={styles.padded}>
          <SegmentedControl
            accessibilityLabel="Theme"
            options={THEME_OPTIONS}
            value={settings.themeMode}
            onChange={(v) => void update({ themeMode: v as ThemeMode })}
          />
        </View>
      </ListGroup>

      <ListGroup title="Focus timer" footer="New lengths apply to the next session; a session in progress keeps its length.">
        <ListRow
          title="Focus"
          icon="focus"
          pastel="pink"
          showChevron={false}
          stackRight={compact}
          right={<Stepper label="Focus length" value={settings.focusMinutes} {...SETTING_LIMITS.focusMinutes} step={5} format={minutes} onChange={(v) => void update({ focusMinutes: v })} />}
        />
        <ListRow
          title="Short break"
          icon="coffee"
          pastel="mint"
          showChevron={false}
          stackRight={compact}
          right={<Stepper label="Short break length" value={settings.shortBreakMinutes} {...SETTING_LIMITS.shortBreakMinutes} format={minutes} onChange={(v) => void update({ shortBreakMinutes: v })} />}
        />
        <ListRow
          title="Long break"
          icon="coffee"
          pastel="sky"
          showChevron={false}
          stackRight={compact}
          right={<Stepper label="Long break length" value={settings.longBreakMinutes} {...SETTING_LIMITS.longBreakMinutes} step={5} format={minutes} onChange={(v) => void update({ longBreakMinutes: v })} />}
        />
        <ListRow
          title="Long break after"
          icon="reset"
          pastel="lavender"
          showChevron={false}
          stackRight={compact}
          right={
            <Stepper
              label="Focus sessions before a long break"
              value={settings.longBreakInterval}
              {...SETTING_LIMITS.longBreakInterval}
              format={(n) => `${n} sessions`}
              onChange={(v) => void update({ longBreakInterval: v })}
            />
          }
        />
      </ListGroup>

      <ListGroup title="Planner" footer="The planner timeline shows these hours; blocks outside them still appear.">
        <ListRow
          title="Day starts"
          icon="today"
          pastel="peach"
          showChevron={false}
          stackRight={compact}
          right={<Stepper label="Day starts at" value={settings.dayStartHour} {...SETTING_LIMITS.dayStartHour} format={(h) => formatHourLabel(h)} onChange={(v) => void update({ dayStartHour: v })} />}
        />
        <ListRow
          title="Day ends"
          icon="moon"
          pastel="lavender"
          showChevron={false}
          stackRight={compact}
          right={<Stepper label="Day ends at" value={settings.dayEndHour} {...SETTING_LIMITS.dayEndHour} format={(h) => (h === 24 ? 'Midnight' : formatHourLabel(h))} onChange={(v) => void update({ dayEndHour: v })} />}
        />
        <View style={[styles.padded, styles.inline]}>
          <Text variant="callout" style={styles.flex}>
            Week starts on
          </Text>
          <View style={styles.weekControl}>
            <SegmentedControl accessibilityLabel="Week starts on" options={WEEK_OPTIONS} value={settings.weekStartsOn} onChange={(v) => void update({ weekStartsOn: v as 0 | 1 })} />
          </View>
        </View>
      </ListGroup>

      <ListGroup
        title="Notifications"
        footer={
          notificationsUnsupported
            ? 'Notifications are not available on this device.'
            : exactAlarms === 'granted' || exactAlarms === 'denied'
              ? 'Alerts are scheduled on your device, so they arrive even when doFirst is closed. Android can hold notifications back for a few minutes to save battery. Allowing “Alarms & reminders” lets the end of a focus session or break arrive on time; while a session runs, the status bar shows an alarm icon. Block reminders always use normal scheduling.'
              : 'Alerts are scheduled on your device, so they arrive even when doFirst is closed.'
        }>
        {notificationsBlocked ? (
          <View style={[styles.notice, { backgroundColor: colors.warningSoft }]}>
            <Text variant="subhead" tone="warning">
              Notifications are turned off for doFirst
            </Text>
            <Text variant="footnote" tone="secondary">
              Turn them on in system settings to get timer alerts and block reminders.
            </Text>
            {Platform.OS !== 'web' ? <Button label="Open system settings" size="sm" variant="secondary" onPress={() => void Linking.openSettings()} /> : null}
          </View>
        ) : null}
        {permission === 'undetermined' ? (
          <View style={styles.padded}>
            <Button label="Allow notifications" icon="bell" variant="secondary" onPress={() => void allowNotifications()} />
          </View>
        ) : null}
        <ToggleRow
          title="Timer alerts"
          subtitle="When a focus session or break ends"
          icon="bell"
          pastel="pink"
          value={settings.timerNotifications}
          disabled={notificationsUnsupported}
          onValueChange={(v) => void update({ timerNotifications: v })}
        />
        {exactAlarms !== null && exactAlarms !== 'unsupported' ? (
          <ListRow
            title="Precise timer alerts"
            subtitle={PRECISE_COPY[exactAlarms].subtitle}
            value={PRECISE_COPY[exactAlarms].value}
            icon="clock"
            pastel="peach"
            accessibilityHint={exactAlarms === 'unavailable' ? undefined : 'Opens Android’s Alarms & reminders settings'}
            onPress={
              exactAlarms === 'unavailable'
                ? undefined
                : async () => {
                    if (!(await openExactAlarmSettings())) {
                      showMessage('Can’t open settings', 'Open Settings › Apps › doFirst › Alarms & reminders on your phone.');
                    }
                  }
            }
          />
        ) : null}
        <ToggleRow
          title="Block reminders"
          subtitle="Before a planned time block starts"
          icon="planner"
          pastel="sky"
          value={settings.blockReminders}
          disabled={notificationsUnsupported}
          onValueChange={(v) => void update({ blockReminders: v })}
        />
        {settings.blockReminders ? (
          <ListRow
            title="Remind me"
            icon="clock"
            pastel="lime"
            showChevron={false}
            stackRight={compact}
            right={
              <Stepper
                label="Minutes before a block"
                value={settings.blockReminderLeadMinutes}
                {...SETTING_LIMITS.blockReminderLeadMinutes}
                step={5}
                format={(n) => (n === 0 ? 'At start' : `${n} min before`)}
                onChange={(v) => void update({ blockReminderLeadMinutes: v })}
              />
            }
          />
        ) : null}
      </ListGroup>

      <ListGroup title="General" footer={Platform.OS === 'web' ? 'Haptic feedback is only available on phones.' : undefined}>
        <ToggleRow title="Haptic feedback" icon="bolt" pastel="lime" value={settings.hapticsEnabled} disabled={Platform.OS === 'web'} onValueChange={(v) => void update({ hapticsEnabled: v })} />
        <ListRow title="Categories" icon="tag" pastel="peach" onPress={() => router.push('/categories')} />
        <ListRow title="Archive" icon="archive" pastel="lavender" value={archivedCount ? String(archivedCount) : undefined} onPress={() => router.push('/archive')} />
        <ListRow title="Insights" icon="chart" pastel="sky" onPress={() => router.push('/analytics')} />
      </ListGroup>

      <ListGroup title="Your data" footer="doFirst keeps everything on this device. There is no account and nothing is sent anywhere.">
        <ListRow
          title={busy === 'export' ? 'Exporting…' : 'Export data'}
          subtitle="Save a JSON copy of all your data"
          icon="share"
          pastel="mint"
          onPress={busy ? undefined : () => void onExport()}
        />
        <ListRow
          title={busy === 'restore' ? 'Restoring…' : 'Restore from backup'}
          subtitle="Replace this device’s data with an export"
          icon="restore"
          pastel="sky"
          onPress={busy ? undefined : () => void onRestore()}
        />
        <ListRow
          title={busy === 'reset' ? 'Deleting…' : 'Reset all data'}
          subtitle="Delete everything and start fresh"
          icon="trash"
          destructive
          onPress={busy ? undefined : () => void onReset()}
        />
      </ListGroup>

      <View style={styles.about} accessible accessibilityLabel={`doFirst version ${version}. Do what matters. First.`}>
        <Wordmark size={20} />
        <Text variant="caption" tone="tertiary">
          Do what matters. First. · Version {version}
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  padded: { padding: space.lg },
  inline: { flexDirection: 'row', alignItems: 'center', gap: space.md, flexWrap: 'wrap' },
  flex: { flexGrow: 1 },
  weekControl: { minWidth: 190, flexGrow: 1 },
  notice: { margin: space.md, padding: space.md, borderRadius: radius.md, gap: space.xs, alignItems: 'flex-start' },
  profile: { gap: space.lg },
  profileHead: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  avatar: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  profileText: { flex: 1, gap: 2 },
  about: { alignItems: 'center', gap: space.xs, paddingVertical: space.lg },
});
