import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Header } from '../../src/components/Header';
import { useAuth } from '../../src/store/authStore';
import { colors, radii, spacing } from '../../src/theme/tokens';
import { Button } from '../../src/components/Button';
import { toast } from '../../src/store/toastStore';

const ITEMS: { key: string; icon: keyof typeof Feather.glyphMap; label: string; route: string; testID: string }[] = [
  { key: 'reminders', icon: 'bell', label: 'Reminders', route: '/reminders', testID: 'more-reminders' },
  { key: 'notif', icon: 'inbox', label: 'Notifications', route: '/notifications', testID: 'more-notifications' },
  { key: 'place', icon: 'plus-square', label: 'Place Order', route: '/order/place', testID: 'more-place-order' },
  { key: 'quick', icon: 'zap', label: 'Quick Order', route: '/order/quick', testID: 'more-quick-order' },
];

export default function More() {
  const user = useAuth((s) => s.user);
  const logout = useAuth((s) => s.logout);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background.secondary }} edges={['top']}>
      <Header title="More" />
      <ScrollView contentContainerStyle={{ padding: spacing.lg }}>
        <View style={styles.profile} testID="profile-card">
          <View style={styles.avatar}><Text style={styles.avatarTxt}>{user?.name?.[0]?.toUpperCase() || 'U'}</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{user?.name}</Text>
            <Text style={styles.email}>{user?.email}</Text>
          </View>
          <View style={styles.rolePill}><Text style={styles.roleTxt}>{user?.role || 'user'}</Text></View>
        </View>

        <Text style={styles.section}>Quick Access</Text>
        <View style={{ gap: 8 }}>
          {ITEMS.map((it) => (
            <TouchableOpacity key={it.key} testID={it.testID} onPress={() => router.push(it.route as any)} style={styles.row} activeOpacity={0.8}>
              <View style={styles.iconBox}><Feather name={it.icon} size={18} color={colors.brand.primary} /></View>
              <Text style={styles.rowLabel}>{it.label}</Text>
              <Feather name="chevron-right" size={18} color={colors.text.tertiary} />
            </TouchableOpacity>
          ))}
        </View>

        <View style={{ marginTop: spacing.xl }}>
          <Button title="Sign out" variant="secondary" icon="log-out" onPress={async () => { await logout(); toast.info('Signed out'); }} testID="logout-btn" fullWidth />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  profile: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', borderRadius: radii.lg, padding: spacing.lg, borderWidth: 1, borderColor: colors.border.default, marginBottom: spacing.lg },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.brand.primary_light, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  avatarTxt: { fontWeight: '700', color: colors.brand.primary, fontSize: 18 },
  name: { fontSize: 16, fontWeight: '700', color: colors.text.primary },
  email: { fontSize: 13, color: colors.text.secondary, marginTop: 2 },
  rolePill: { backgroundColor: colors.background.tertiary, paddingVertical: 4, paddingHorizontal: 10, borderRadius: 999 },
  roleTxt: { fontSize: 11, fontWeight: '700', color: colors.text.secondary, textTransform: 'uppercase' },
  section: { fontSize: 12, fontWeight: '700', color: colors.text.tertiary, marginBottom: spacing.sm, textTransform: 'uppercase', letterSpacing: 1 },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', borderRadius: radii.md, borderWidth: 1, borderColor: colors.border.default, padding: spacing.md },
  iconBox: { width: 36, height: 36, borderRadius: 8, backgroundColor: colors.brand.primary_light, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  rowLabel: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.text.primary },
});
