import { StyleSheet, View } from 'react-native';

import { haptics } from '@/services/haptics';
import { useTheme } from '@/theme/theme';
import { space } from '@/theme/tokens';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

export interface UnderlineTab<T extends string> {
  value: T;
  label: string;
  /** Optional count shown after the label. */
  count?: number;
}

export interface UnderlineTabsProps<T extends string> {
  tabs: readonly UnderlineTab<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel: string;
  /** Equal-width tabs on a full-width rule (default) or compact text tabs. */
  layout?: 'fill' | 'inline';
}

/** Text tabs with an accent underline under the selected one. */
export function UnderlineTabs<T extends string>({ tabs, value, onChange, accessibilityLabel, layout = 'fill' }: UnderlineTabsProps<T>) {
  const { colors } = useTheme();
  const fill = layout === 'fill';
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      style={[styles.row, fill && { borderBottomWidth: 1, borderBottomColor: colors.border }, !fill && styles.inline]}>
      {tabs.map((tab) => {
        const selected = tab.value === value;
        const label = tab.count !== undefined ? `${tab.label} ${tab.count}` : tab.label;
        return (
          <PressableScale
            key={tab.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={label}
            activeScale={0.98}
            hitSlop={6}
            onPress={() => {
              if (!selected) {
                haptics.selection();
                onChange(tab.value);
              }
            }}
            style={[styles.tab, fill && styles.tabFill]}>
            <Text
              variant="callout"
              color={selected ? colors.text : colors.textTertiary}
              style={selected ? styles.selectedText : undefined}
              numberOfLines={1}>
              {tab.label}
              {tab.count !== undefined ? (
                <Text variant="callout" color={colors.textTertiary}>
                  {`  ${tab.count}`}
                </Text>
              ) : null}
            </Text>
            <View
              style={[
                styles.underline,
                fill ? styles.underlineFill : styles.underlineInline,
                { backgroundColor: selected ? (fill ? colors.accent : colors.highlight) : 'transparent' },
              ]}
            />
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  inline: { gap: space.xl },
  tab: { alignItems: 'center', paddingTop: space.sm, gap: space.sm },
  tabFill: { flex: 1 },
  selectedText: { fontWeight: '600' },
  underline: { height: 2, borderRadius: 1 },
  underlineFill: { alignSelf: 'stretch', marginBottom: -1 },
  underlineInline: { alignSelf: 'stretch', marginTop: -4 },
});
