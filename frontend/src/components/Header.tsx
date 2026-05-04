import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, spacing } from '../theme/tokens';
import { router } from 'expo-router';

interface HeaderProps {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  showBack?: boolean;
  testID?: string;
}

export function Header({ title, subtitle, right, showBack, testID }: HeaderProps) {
  return (
    <View style={styles.container} testID={testID}>
      <View style={styles.row}>
        {showBack ? (
          <Pressable testID="header-back" onPress={() => router.back()} style={styles.backBtn} hitSlop={12}>
            <Feather name="chevron-left" size={24} color={colors.text.primary} />
          </Pressable>
        ) : <View style={{ width: 28 }} />}
        <View style={styles.titleWrap}>
          <Text style={styles.title} numberOfLines={1}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text> : null}
        </View>
        <View style={styles.right}>{right}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: colors.background.primary, paddingHorizontal: spacing.lg, paddingTop: 8, paddingBottom: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border.subtle },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  backBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', marginRight: spacing.xs },
  titleWrap: { flex: 1 },
  title: { fontSize: 20, fontWeight: '700', color: colors.text.primary, letterSpacing: -0.2 },
  subtitle: { fontSize: 12, color: colors.text.secondary, marginTop: 2 },
  right: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
