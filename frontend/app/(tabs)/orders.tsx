import React, { useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Header } from '../../src/components/Header';
import { LoadingState, EmptyState, ErrorState } from '../../src/components/States';
import { orderApi, Order } from '../../src/api/endpoints';
import { colors, radii, spacing } from '../../src/theme/tokens';
import { format } from 'date-fns';
import { formatApiError } from '../../src/api/client';

const FILTERS: { key: string; label: string }[] = [
  { key: '', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'fulfilled', label: 'Fulfilled' },
];

export default function Orders() {
  const [filter, setFilter] = useState('');
  const list = useQuery({ queryKey: ['orders', filter], queryFn: () => orderApi.list(filter || undefined) });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background.primary }} edges={['top']}>
      <Header
        title="Orders"
        right={
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <TouchableOpacity testID="open-quick-order" onPress={() => router.push('/order/quick')} hitSlop={10}>
              <Feather name="zap" size={20} color={colors.brand.primary} />
            </TouchableOpacity>
            <TouchableOpacity testID="open-place-order" onPress={() => router.push('/order/place')} hitSlop={10}>
              <Feather name="plus" size={22} color={colors.brand.primary} />
            </TouchableOpacity>
          </View>
        }
      />

      <View style={styles.filterRow}>
        {FILTERS.map((f) => (
          <TouchableOpacity key={f.key || 'all'} onPress={() => setFilter(f.key)} style={[styles.chip, filter === f.key && styles.chipActive]} testID={`filter-${f.key || 'all'}`}>
            <Text style={[styles.chipTxt, filter === f.key && styles.chipTxtActive]}>{f.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {list.isLoading ? <LoadingState /> : list.isError ? <ErrorState message={formatApiError(list.error).message} onRetry={() => list.refetch()} /> : (list.data?.length ?? 0) === 0 ? (
        <EmptyState title="No orders" description="Place a new order to get started" icon="shopping-bag" actionLabel="Place order" onAction={() => router.push('/order/place')} />
      ) : (
        <FlatList
          testID="order-list"
          data={list.data}
          keyExtractor={(o) => o.order_id}
          contentContainerStyle={{ padding: spacing.lg }}
          ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
          refreshControl={<RefreshControl refreshing={list.isFetching} onRefresh={() => list.refetch()} />}
          renderItem={({ item }) => <OrderRow order={item} />}
        />
      )}
    </SafeAreaView>
  );
}

function OrderRow({ order }: { order: Order }) {
  const statusColor = order.status === 'pending' ? colors.semantic.warning : order.status === 'confirmed' ? colors.semantic.info : order.status === 'fulfilled' ? colors.semantic.success : colors.semantic.error;
  const statusBg = order.status === 'pending' ? colors.semantic.warning_bg : order.status === 'confirmed' ? colors.semantic.info_bg : order.status === 'fulfilled' ? colors.semantic.success_bg : colors.semantic.error_bg;
  return (
    <TouchableOpacity testID={`order-${order.order_id}`} activeOpacity={0.85} onPress={() => router.push({ pathname: '/order/[id]', params: { id: order.order_id } })} style={styles.orderRow}>
      <View style={{ flex: 1 }}>
        <Text style={styles.orderId}>{order.order_id}</Text>
        <Text style={styles.customer}>{order.customer_name}</Text>
        <Text style={styles.meta}>{order.items.length} item{order.items.length !== 1 ? 's' : ''} · {order.created_at ? format(new Date(order.created_at), 'dd MMM, HH:mm') : ''}</Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={styles.total}>${order.total.toFixed(2)}</Text>
        <View style={[styles.statusPill, { backgroundColor: statusBg }]}><Text style={[styles.statusTxt, { color: statusColor }]}>{order.status}</Text></View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  filterRow: { flexDirection: 'row', gap: 8, paddingHorizontal: spacing.lg, marginTop: spacing.sm, marginBottom: 4, flexWrap: 'wrap' },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: colors.border.default, backgroundColor: '#FFF' },
  chipActive: { backgroundColor: colors.brand.primary, borderColor: colors.brand.primary },
  chipTxt: { fontSize: 12, fontWeight: '600', color: colors.text.secondary },
  chipTxtActive: { color: '#FFF' },
  orderRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', padding: spacing.md, borderRadius: radii.md, borderWidth: 1, borderColor: colors.border.default },
  orderId: { fontSize: 13, color: colors.text.tertiary, fontWeight: '600' },
  customer: { fontSize: 15, fontWeight: '600', color: colors.text.primary, marginTop: 2 },
  meta: { fontSize: 12, color: colors.text.secondary, marginTop: 2 },
  total: { fontSize: 16, fontWeight: '700', color: colors.text.primary },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, marginTop: 6 },
  statusTxt: { fontSize: 11, fontWeight: '700', textTransform: 'capitalize' },
});
