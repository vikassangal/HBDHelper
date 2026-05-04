import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Header } from '../../src/components/Header';
import { LoadingState, ErrorState } from '../../src/components/States';
import { Button } from '../../src/components/Button';
import { orderApi } from '../../src/api/endpoints';
import { colors, radii, spacing } from '../../src/theme/tokens';
import { toast } from '../../src/store/toastStore';
import { formatApiError } from '../../src/api/client';
import { format } from 'date-fns';

export default function OrderDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const order = useQuery({ queryKey: ['order', id], queryFn: () => orderApi.get(id!) });
  const confirm = useMutation({
    mutationFn: () => orderApi.confirm(id!),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['order', id] }); qc.invalidateQueries({ queryKey: ['orders'] }); qc.invalidateQueries({ queryKey: ['notifications'] }); toast.success('Order confirmed'); },
    onError: (e) => toast.error(formatApiError(e).message),
  });
  const fulfil = useMutation({
    mutationFn: () => orderApi.update(id!, { status: 'fulfilled' }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['order', id] }); qc.invalidateQueries({ queryKey: ['orders'] }); toast.success('Marked fulfilled'); },
  });
  const cancel = useMutation({
    mutationFn: () => orderApi.update(id!, { status: 'cancelled' }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['order', id] }); qc.invalidateQueries({ queryKey: ['orders'] }); toast.info('Cancelled'); },
  });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background.primary }} edges={['top', 'bottom']}>
      <Header title={`Order ${id?.slice(-6)}`} showBack />
      {order.isLoading ? <LoadingState /> : order.isError ? <ErrorState message={formatApiError(order.error).message} onRetry={() => order.refetch()} /> : (
        <ScrollView contentContainerStyle={{ padding: spacing.lg }}>
          <View style={styles.card}>
            <Text style={styles.label}>Customer</Text>
            <Text style={styles.value}>{order.data?.customer_name}</Text>
            <Text style={[styles.label, { marginTop: 12 }]}>Status</Text>
            <Text style={[styles.value, { textTransform: 'capitalize' }]} testID="order-status">{order.data?.status}</Text>
            <Text style={[styles.label, { marginTop: 12 }]}>Placed</Text>
            <Text style={styles.value}>{order.data?.created_at ? format(new Date(order.data.created_at), 'dd MMM yyyy, HH:mm') : '—'}</Text>
            {order.data?.notes ? <><Text style={[styles.label, { marginTop: 12 }]}>Notes</Text><Text style={styles.value}>{order.data.notes}</Text></> : null}
          </View>

          <Text style={styles.section}>Items</Text>
          {order.data?.items.map((it, idx) => (
            <View key={`${it.product_id}-${idx}`} style={styles.itemRow}>
              <Text style={styles.itemName}>{it.name}</Text>
              <Text style={styles.itemMeta}>{it.qty} × ${it.price.toFixed(2)} = ${(it.qty*it.price).toFixed(2)}</Text>
            </View>
          ))}
          <View style={styles.totalCard}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalValue}>${(order.data?.total ?? 0).toFixed(2)}</Text>
          </View>

          <View style={{ gap: 10 }}>
            {order.data?.status === 'pending' && <Button title="Confirm order" icon="check" onPress={() => confirm.mutate()} loading={confirm.isPending} fullWidth testID="confirm-order" />}
            {order.data?.status === 'confirmed' && <Button title="Mark fulfilled" icon="package" onPress={() => fulfil.mutate()} loading={fulfil.isPending} fullWidth />}
            {order.data?.status !== 'cancelled' && order.data?.status !== 'fulfilled' && <Button title="Cancel order" variant="secondary" icon="x" onPress={() => cancel.mutate()} loading={cancel.isPending} fullWidth />}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#FFF', borderRadius: radii.md, borderWidth: 1, borderColor: colors.border.default, padding: spacing.lg },
  label: { fontSize: 11, fontWeight: '700', color: colors.text.tertiary, textTransform: 'uppercase', letterSpacing: 1 },
  value: { fontSize: 15, fontWeight: '600', color: colors.text.primary, marginTop: 2 },
  section: { fontSize: 12, fontWeight: '700', color: colors.text.tertiary, marginTop: spacing.lg, marginBottom: spacing.sm, textTransform: 'uppercase', letterSpacing: 1 },
  itemRow: { backgroundColor: '#FFF', borderRadius: radii.md, borderWidth: 1, borderColor: colors.border.default, padding: spacing.md, marginBottom: 6 },
  itemName: { fontSize: 14, fontWeight: '600', color: colors.text.primary },
  itemMeta: { fontSize: 12, color: colors.text.secondary, marginTop: 2 },
  totalCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.brand.primary_light, padding: spacing.lg, borderRadius: radii.md, marginVertical: spacing.lg },
  totalLabel: { fontSize: 14, fontWeight: '700', color: colors.brand.primary },
  totalValue: { fontSize: 22, fontWeight: '700', color: colors.brand.primary },
});
