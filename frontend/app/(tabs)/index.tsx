import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Header } from '../../src/components/Header';
import { Card } from '../../src/components/Card';
import { LoadingState, ErrorState } from '../../src/components/States';
import { dashboardApi } from '../../src/api/endpoints';
import { useAuth } from '../../src/store/authStore';
import { colors, radii, spacing } from '../../src/theme/tokens';
import { format } from 'date-fns';
import { formatApiError } from '../../src/api/client';

export default function Dashboard() {
  const user = useAuth((s) => s.user);
  const q = useQuery({ queryKey: ['dashboard'], queryFn: dashboardApi.summary });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background.secondary }} edges={['top']}>
      <Header
        title={`Hi, ${user?.name?.split(' ')[0] || 'there'}`}
        subtitle={format(new Date(), 'EEEE, dd MMM')}
        right={
          <TouchableOpacity onPress={() => router.push('/notifications')} testID="open-notifications" hitSlop={10}>
            <Feather name="bell" size={20} color={colors.text.primary} />
          </TouchableOpacity>
        }
      />
      {q.isLoading ? <LoadingState /> : q.isError ? <ErrorState message={formatApiError(q.error).message} onRetry={() => q.refetch()} /> : (
        <ScrollView
          contentContainerStyle={{ padding: spacing.lg, paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={q.isFetching} onRefresh={() => q.refetch()} />}
          testID="dashboard-scroll"
        >
          <View style={styles.row}>
            <Metric label="Customers" value={String(q.data?.metrics.customers ?? 0)} icon="users" />
            <Metric label="Today's Orders" value={String(q.data?.metrics.today_orders ?? 0)} icon="shopping-bag" tint={colors.semantic.info} />
          </View>
          <View style={styles.row}>
            <Metric label="Pending" value={String(q.data?.metrics.pending_orders ?? 0)} icon="clock" tint={colors.semantic.warning} />
            <Metric label="Revenue Today" value={`$${(q.data?.metrics.revenue_today ?? 0).toFixed(2)}`} icon="trending-up" tint={colors.semantic.success} />
          </View>

          <View style={styles.actionsRow}>
            <ActionCard icon="zap" label="Quick Order" onPress={() => router.push('/order/quick')} testID="action-quick-order" />
            <ActionCard icon="plus-square" label="Place Order" onPress={() => router.push('/order/place')} testID="action-place-order" />
            <ActionCard icon="user-plus" label="New Customer" onPress={() => router.push('/customer/new')} testID="action-new-customer" />
            <ActionCard icon="bell" label="Reminders" onPress={() => router.push('/reminders')} testID="action-reminders" />
          </View>

          <Text style={styles.section}>Upcoming reminders</Text>
          {(q.data?.upcoming_reminders ?? []).length === 0 ? (
            <Card><Text style={styles.empty}>No upcoming reminders</Text></Card>
          ) : (
            (q.data?.upcoming_reminders ?? []).map((r) => (
              <Card key={r.reminder_id} style={{ marginBottom: spacing.sm }}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <View style={[styles.iconBubble, { backgroundColor: colors.brand.primary_light }]}><Feather name="bell" size={16} color={colors.brand.primary} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemTitle}>{r.title}</Text>
                    <Text style={styles.itemSub}>{format(new Date(r.remind_at), 'dd MMM, HH:mm')}</Text>
                  </View>
                </View>
              </Card>
            ))
          )}

          <Text style={styles.section}>Recent customers</Text>
          {(q.data?.recent_customers ?? []).length === 0 ? (
            <Card><Text style={styles.empty}>No customers yet</Text></Card>
          ) : (
            (q.data?.recent_customers ?? []).map((c) => (
              <TouchableOpacity key={c.customer_id} onPress={() => router.push({ pathname: '/customer/[id]', params: { id: c.customer_id } })}>
                <Card style={{ marginBottom: spacing.sm }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <View style={[styles.iconBubble, { backgroundColor: colors.background.tertiary }]}><Text style={{ fontWeight: '700', color: colors.text.primary }}>{c.name?.[0] || '?'}</Text></View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemTitle}>{c.name}</Text>
                      <Text style={styles.itemSub}>{c.phone || c.email || 'No contact'}</Text>
                    </View>
                    <Feather name="chevron-right" size={18} color={colors.text.tertiary} />
                  </View>
                </Card>
              </TouchableOpacity>
            ))
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function Metric({ label, value, icon, tint = colors.brand.primary }: { label: string; value: string; icon: keyof typeof Feather.glyphMap; tint?: string }) {
  return (
    <View style={[styles.metricCard]} testID={`metric-${label}`}>
      <View style={[styles.iconBubble, { backgroundColor: tint + '20' }]}><Feather name={icon} size={16} color={tint} /></View>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

function ActionCard({ icon, label, onPress, testID }: { icon: keyof typeof Feather.glyphMap; label: string; onPress: () => void; testID?: string }) {
  return (
    <TouchableOpacity onPress={onPress} style={styles.actionCard} testID={testID} activeOpacity={0.85}>
      <View style={[styles.iconBubble, { backgroundColor: colors.brand.primary_light }]}><Feather name={icon} size={18} color={colors.brand.primary} /></View>
      <Text style={styles.actionLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.md },
  metricCard: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: radii.lg, padding: spacing.lg, borderWidth: 1, borderColor: colors.border.default },
  metricValue: { fontSize: 24, fontWeight: '700', color: colors.text.primary, marginTop: spacing.sm, letterSpacing: -0.5 },
  metricLabel: { fontSize: 12, color: colors.text.secondary, marginTop: 2 },
  iconBubble: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.sm, marginBottom: spacing.lg },
  actionCard: { flexBasis: '47%', backgroundColor: '#FFFFFF', borderRadius: radii.lg, padding: spacing.lg, borderWidth: 1, borderColor: colors.border.default, flexDirection: 'row', alignItems: 'center' },
  actionLabel: { fontSize: 14, fontWeight: '600', color: colors.text.primary },
  section: { fontSize: 14, fontWeight: '700', color: colors.text.primary, marginTop: spacing.lg, marginBottom: spacing.sm, textTransform: 'uppercase', letterSpacing: 0.5 },
  itemTitle: { fontSize: 15, fontWeight: '600', color: colors.text.primary },
  itemSub: { fontSize: 12, color: colors.text.secondary, marginTop: 2 },
  empty: { color: colors.text.secondary, fontSize: 13 },
});
