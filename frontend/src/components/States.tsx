import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, spacing } from '../theme/tokens';
import { Button } from './Button';

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <View style={styles.center} testID="loading-state">
      <ActivityIndicator color={colors.brand.primary} size="small" />
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

export function EmptyState({
  title, description, icon = 'inbox', actionLabel, onAction, testID,
}: {
  title: string; description?: string; icon?: keyof typeof import('@expo/vector-icons').Feather.glyphMap;
  actionLabel?: string; onAction?: () => void; testID?: string;
}) {
  return (
    <View style={styles.center} testID={testID || 'empty-state'}>
      <View style={styles.iconWrap}><Feather name={icon} size={32} color={colors.text.tertiary} /></View>
      <Text style={styles.title}>{title}</Text>
      {description ? <Text style={styles.desc}>{description}</Text> : null}
      {actionLabel ? <View style={{ marginTop: spacing.lg }}><Button title={actionLabel} onPress={onAction} /></View> : null}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={styles.center} testID="error-state">
      <View style={styles.iconWrap}><Feather name="alert-triangle" size={32} color={colors.semantic.error} /></View>
      <Text style={styles.title}>Something went wrong</Text>
      <Text style={styles.desc}>{message}</Text>
      {onRetry ? <View style={{ marginTop: spacing.lg }}><Button title="Try again" onPress={onRetry} variant="secondary" /></View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', padding: spacing.xl, flex: 1 },
  iconWrap: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background.secondary, marginBottom: spacing.md },
  label: { color: colors.text.secondary, marginTop: spacing.md, fontSize: 14 },
  title: { fontSize: 16, fontWeight: '600', color: colors.text.primary },
  desc: { fontSize: 13, color: colors.text.secondary, marginTop: spacing.xs, textAlign: 'center' },
});
