import React from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useToastStore } from '../store/toastStore';
import { colors, radii, shadows, spacing } from '../theme/tokens';

const KIND_STYLES = {
  success: { bg: colors.semantic.success_bg, fg: colors.semantic.success, icon: 'check-circle' as const },
  error: { bg: colors.semantic.error_bg, fg: colors.semantic.error, icon: 'alert-circle' as const },
  info: { bg: colors.semantic.info_bg, fg: colors.semantic.info, icon: 'info' as const },
  warning: { bg: colors.semantic.warning_bg, fg: colors.semantic.warning, icon: 'alert-triangle' as const },
};

export function ToastViewport() {
  const items = useToastStore((s) => s.items);
  if (!items.length) return null;
  return (
    <View pointerEvents="box-none" style={styles.viewport} testID="toast-viewport">
      {items.map((t) => {
        const k = KIND_STYLES[t.kind];
        return (
          <View key={t.id} style={[styles.toast, { backgroundColor: k.bg }, shadows.lg]} testID={`toast-${t.kind}`}>
            <Feather name={k.icon} size={18} color={k.fg} />
            <Text style={[styles.text, { color: k.fg }]} numberOfLines={3}>{t.message}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  viewport: { position: 'absolute', top: 60, left: 16, right: 16, zIndex: 9999, gap: 8 },
  toast: { borderRadius: radii.md, paddingVertical: 12, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm },
  text: { marginLeft: 10, fontSize: 14, fontWeight: '500', flex: 1 },
});
