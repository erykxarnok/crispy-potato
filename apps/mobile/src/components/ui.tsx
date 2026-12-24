import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text as NativeText, View, type TextProps, type ViewProps } from 'react-native';

import { Icon, type IconName } from './Icon';
import { color, radius, space, type } from '@/theme';

type Tone = 'text' | 'muted' | 'accent' | 'danger' | 'caution' | 'onAccent';

export function Text({ variant = 'body', tone = 'text', style, ...props }: TextProps & { variant?: keyof typeof type; tone?: Tone }) {
  const isHeading = variant === 'display' || variant === 'title' || variant === 'heading';
  return <NativeText role={isHeading ? 'heading' : undefined} {...props} style={[type[variant], { color: color[tone] }, style]} />;
}

export function Card({ style, ...props }: ViewProps) {
  return <View {...props} style={[styles.card, style]} />;
}

export function Row({ style, ...props }: ViewProps) {
  return <View {...props} style={[styles.row, style]} />;
}

export function Section({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <View style={{ gap: space.m }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text variant="heading">{title}</Text>
        {action}
      </Row>
      {children}
    </View>
  );
}

interface ButtonProps {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'quiet' | 'danger';
  busy?: boolean;
  disabled?: boolean;
  icon?: IconName;
}

export function Button({ title, onPress, kind = 'primary', busy = false, disabled = false, icon }: ButtonProps) {
  const inactive = busy || disabled;
  const tint = kind === 'primary' ? color.onAccent : kind === 'danger' ? color.danger : color.text;
  return (
    <Pressable
      role="button"
      aria-disabled={inactive}
      aria-busy={busy}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [styles.button, styles[kind], (pressed || inactive) && { opacity: 0.6 }]}
    >
      {busy ? <ActivityIndicator color={tint} /> : icon ? <Icon name={icon} size={18} color={tint} /> : null}
      <Text variant="strong" style={{ color: tint, textAlign: 'center' }}>{title}</Text>
    </Pressable>
  );
}

export function Tag({ label, tone = 'muted', icon }: { label: string; tone?: Tone; icon?: IconName }) {
  return (
    <View style={styles.tag}>
      {icon ? <Icon name={icon} size={13} color={color[tone]} /> : null}
      <Text variant="label" tone={tone}>{label}</Text>
    </View>
  );
}

export function ProgressBar({ value, label }: { value: number; label: string }) {
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <View role="progressbar" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} style={styles.track}>
      <View style={[styles.fill, { width: `${percent}%` }]} />
    </View>
  );
}

export function Notice({ icon = 'alert', tone = 'caution', title, children }: { icon?: IconName; tone?: Tone; title?: string; children: ReactNode }) {
  return (
    <View style={[styles.notice, { borderLeftColor: color[tone] }]}>
      <Icon name={icon} size={20} color={color[tone]} />
      <View style={{ flex: 1, gap: space.xs }}>
        {title ? <Text variant="strong">{title}</Text> : null}
        {typeof children === 'string' ? <Text variant="small" tone="muted">{children}</Text> : children}
      </View>
    </View>
  );
}

export function Message({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <View style={{ gap: space.m, paddingVertical: space.xl, alignItems: 'flex-start' }}>
      <Text variant="heading">{title}</Text>
      <Text tone="muted">{body}</Text>
      {action}
    </View>
  );
}

export function Loading() {
  return <ActivityIndicator aria-label="Loading" color={color.accent} style={{ paddingVertical: space.xxl }} />;
}

/** One choice in a group: a radio button, or a checkbox when several can be chosen. */
export function Choice({ label, selected, onPress, multiple = false }: { label: string; selected: boolean; onPress: () => void; multiple?: boolean }) {
  return (
    <Pressable role={multiple ? 'checkbox' : 'radio'} aria-checked={selected} aria-label={label} onPress={onPress} style={[styles.choice, selected && styles.choiceOn]}>
      <Text variant="strong" tone={selected ? 'accent' : 'text'}>{label}</Text>
      {selected ? <Icon name="check" size={18} color={color.accent} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: color.surface, borderRadius: radius.m, padding: space.l, gap: space.m },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  button: { minHeight: 50, borderRadius: radius.m, paddingHorizontal: space.l, paddingVertical: space.m, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s },
  primary: { backgroundColor: color.accent },
  secondary: { backgroundColor: color.raised, borderWidth: 1, borderColor: color.line },
  quiet: { backgroundColor: 'transparent' },
  danger: { backgroundColor: 'transparent', borderWidth: 1, borderColor: color.danger },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  track: { height: 6, borderRadius: 3, backgroundColor: color.raised, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: color.accent },
  notice: { flexDirection: 'row', gap: space.m, backgroundColor: color.surface, borderRadius: radius.s, borderLeftWidth: 3, padding: space.l },
  choice: { minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.s, paddingHorizontal: space.l, paddingVertical: space.m, borderRadius: radius.m, borderWidth: 1, borderColor: color.line, backgroundColor: color.surface },
  choiceOn: { borderColor: color.accent },
});
