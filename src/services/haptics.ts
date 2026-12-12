import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import { getSettings } from '@/state/settingsStore';

const noop = () => undefined;
const enabled = () => Platform.OS !== 'web' && getSettings().hapticsEnabled;

/** Tactile feedback that respects the user's haptics preference. */
export const haptics = {
  selection() {
    if (enabled()) Haptics.selectionAsync().catch(noop);
  },
  light() {
    if (enabled()) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(noop);
  },
  medium() {
    if (enabled()) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(noop);
  },
  success() {
    if (enabled()) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(noop);
  },
  warning() {
    if (enabled()) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(noop);
  },
};
