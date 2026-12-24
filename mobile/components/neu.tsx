import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, font, inset, radius, raised, raisedPrimary, space, statusColor } from '../lib/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

// ---------- Surfaces ----------
interface NeuViewProps {
  variant?: 'raised' | 'inset' | 'flat';
  depth?: number;
  radius?: number;
  padding?: number;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

export function NeuView({ variant = 'raised', depth = 6, radius: r = radius.lg, padding = 0, style, children }: NeuViewProps) {
  return (
    <View
      style={[
        {
          backgroundColor: colors.bg,
          borderRadius: r,
          padding,
          boxShadow: variant === 'raised' ? raised(depth) : variant === 'inset' ? inset(depth) : undefined,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export const NeuCard = ({ children, style, padding = space.lg }: { children?: React.ReactNode; style?: StyleProp<ViewStyle>; padding?: number }) => (
  <NeuView padding={padding} radius={radius.lg} style={style}>
    {children}
  </NeuView>
);

// ---------- Buttons ----------
interface NeuButtonProps {
  title: string;
  onPress?: () => void;
  variant?: 'default' | 'primary' | 'danger';
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function NeuButton({ title, onPress, variant = 'default', icon, loading, disabled, small, style }: NeuButtonProps) {
  const isPrimary = variant === 'primary';
  const textColor = disabled ? colors.disabled : isPrimary ? colors.onPrimary : variant === 'danger' ? colors.danger : colors.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled || !!loading, busy: !!loading }}
      accessibilityLabel={title}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        {
          backgroundColor: isPrimary ? (disabled ? colors.disabled : colors.primary) : colors.bg,
          boxShadow: disabled ? undefined : pressed ? inset(4) : isPrimary ? raisedPrimary(5) : raised(5),
          borderColor: colors.border,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <View style={styles.buttonRow}>
          {icon ? <Ionicons name={icon} size={small ? 16 : 20} color={textColor} /> : null}
          <Text style={[styles.buttonText, small && { fontSize: 14 }, { color: textColor }]}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function IconButton({ icon, onPress, label, size = 44, color = colors.text }: { icon: IconName; onPress?: () => void; label: string; size?: number; color?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [
        { width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
        { boxShadow: pressed ? inset(3) : raised(4) },
      ]}
    >
      <Ionicons name={icon} size={size * 0.48} color={color} />
    </Pressable>
  );
}

// ---------- Inputs ----------
interface NeuInputProps extends TextInputProps {
  label?: string;
  error?: string | null;
  icon?: IconName;
  hint?: string;
}

export function NeuInput({ label, error, icon, hint, style, ...rest }: NeuInputProps) {
  return (
    <View style={{ marginBottom: space.lg }}>
      {label ? <Text style={[font.label, { marginBottom: space.sm, marginLeft: space.xs }]}>{label}</Text> : null}
      <NeuView variant="inset" depth={4} radius={radius.md} style={[styles.inputWrap, error ? { borderWidth: 1.5, borderColor: colors.danger } : null]}>
        {icon ? <Ionicons name={icon} size={20} color={colors.textMuted} style={{ marginRight: space.sm }} /> : null}
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.disabled}
          style={[styles.input, style]}
          {...rest}
        />
      </NeuView>
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text style={[font.muted, { marginTop: space.xs, marginLeft: space.xs, fontSize: 13 }]}>{hint}</Text>
      ) : null}
    </View>
  );
}

// ---------- Chips, switch, segmented ----------
export function NeuChip({ label, selected, onPress, icon }: { label: string; selected?: boolean; onPress?: () => void; icon?: IconName }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: colors.bg,
          boxShadow: selected ? inset(3) : raised(3),
        },
      ]}
    >
      {icon ? <Ionicons name={icon} size={16} color={selected ? colors.primary : colors.textMuted} style={{ marginRight: 6 }} /> : null}
      <Text style={[styles.chipText, { color: selected ? colors.primary : colors.text, fontWeight: selected ? '800' : '600' }]}>{label}</Text>
    </Pressable>
  );
}

export function NeuSwitch({ value, onValueChange, label, disabled }: { value: boolean; onValueChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled: !!disabled }}
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      style={{ opacity: disabled ? 0.5 : 1 }}
    >
      <NeuView variant="inset" depth={3} radius={radius.pill} style={{ width: 58, height: 32, justifyContent: 'center', paddingHorizontal: 4 }}>
        <View
          style={{
            width: 24,
            height: 24,
            borderRadius: 12,
            backgroundColor: value ? colors.primary : colors.bg,
            alignSelf: value ? 'flex-end' : 'flex-start',
            boxShadow: raised(2),
          }}
        />
      </NeuView>
    </Pressable>
  );
}

export function Segmented({ options, value, onChange }: { options: { key: string; label: string }[]; value: string; onChange: (k: string) => void }) {
  return (
    <NeuView variant="inset" depth={4} radius={radius.pill} padding={5} style={{ flexDirection: 'row' }}>
      {options.map((o) => {
        const active = o.key === value;
        return (
          <Pressable
            key={o.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(o.key)}
            style={[
              { flex: 1, paddingVertical: 10, borderRadius: radius.pill, alignItems: 'center', backgroundColor: colors.bg },
              active ? { boxShadow: raised(3) } : null,
            ]}
          >
            <Text style={{ fontSize: 14, fontWeight: active ? '800' : '600', color: active ? colors.primary : colors.textMuted }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </NeuView>
  );
}

// ---------- Badges ----------
export function StatusBadge({ status }: { status: string }) {
  const color = statusColor(status);
  return (
    <NeuView variant="inset" depth={2} radius={radius.pill} style={styles.badge}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color, marginRight: 6 }} />
      <Text style={{ fontSize: 12, fontWeight: '800', color }}>{status}</Text>
    </NeuView>
  );
}

export function Tag({ label, icon }: { label: string; icon?: IconName }) {
  return (
    <NeuView variant="inset" depth={2} radius={radius.pill} style={styles.badge}>
      {icon ? <Ionicons name={icon} size={12} color={colors.textMuted} style={{ marginRight: 4 }} /> : null}
      <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textMuted }}>{label}</Text>
    </NeuView>
  );
}

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionTitle}>
      <Text style={font.heading}>{title}</Text>
      {action ? (
        <Pressable onPress={onAction} accessibilityRole="link" hitSlop={8}>
          <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 14 }}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 52, borderRadius: radius.md, paddingHorizontal: space.xl, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
  buttonSmall: { minHeight: 40, paddingHorizontal: space.lg, borderRadius: radius.sm },
  buttonRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  buttonText: { fontSize: 16, fontWeight: '800' },
  inputWrap: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, minHeight: 52 },
  input: { flex: 1, fontSize: 16, color: colors.text, paddingVertical: 12 },
  error: { color: colors.danger, fontSize: 13, fontWeight: '600', marginTop: space.xs, marginLeft: space.xs },
  chip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, borderRadius: radius.pill, marginRight: space.md, marginBottom: space.md, minHeight: 40 },
  chipText: { fontSize: 14 },
  badge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 5 },
  sectionTitle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.xl, marginBottom: space.lg },
});
