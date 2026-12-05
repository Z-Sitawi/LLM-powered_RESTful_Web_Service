import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, messageColors } from '../../assets/theme';

export function PrimaryButton({ title, onPress, loading = false, disabled = false }) {
  const inactive = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={({ pressed }) => [styles.primary, pressed && styles.primaryPressed, inactive && styles.primaryDisabled]}
    >
      {loading ? <ActivityIndicator color={colors.white} /> : <Text style={styles.primaryText}>{title}</Text>}
    </Pressable>
  );
}

export function ChipButton({ title, onPress, icon }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.chip, pressed && { backgroundColor: colors.goldLight }]}
    >
      {icon}
      <Text style={styles.chipText}>{title}</Text>
    </Pressable>
  );
}

export function Message({ message }) {
  if (!message?.text) return null;
  const c = messageColors[message.type] ?? messageColors.info;
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.message, { backgroundColor: c.bg, borderColor: c.border }]}
    >
      <Text style={{ color: c.fg, fontSize: 14 }}>{message.text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  primary: {
    minHeight: 52,
    borderRadius: 12,
    backgroundColor: colors.green,
    borderBottomWidth: 4,
    borderBottomColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
  },
  primaryPressed: { backgroundColor: colors.greenDeep },
  primaryDisabled: { backgroundColor: colors.greenDisabled },
  primaryText: { color: colors.white, fontSize: 16, fontWeight: '700' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: colors.goldWash,
  },
  chipText: { color: colors.black, fontSize: 13, fontWeight: '600' },
  message: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 13, paddingVertical: 10 },
});