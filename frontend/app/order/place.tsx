import React, { useMemo, useState } from 'react';
import { FlatList, Modal, Platform, KeyboardAvoidingView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Header } from '../../src/components/Header';
import { Button } from '../../src/components/Button';
import { LoadingState } from '../../src/components/States';
import { customerApi, productApi, orderApi } from '../../src/api/endpoints';
import { colors, radii, spacing } from '../../src/theme/tokens';
import { toast } from '../../src/store/toastStore';
import { formatApiError } from '../../src/api/client';

export default function PlaceOrder() {
  const qc = useQueryClient();
  const customers = useQuery({ queryKey: ['customers'], queryFn: () => customerApi.list() });
  const products = useQuery({ queryKey: ['products'], queryFn: () => productApi.list() });
  const [showCustomerPicker, setShowCustomerPicker] = useState(false);
  const [customerId, setCustomerId] = useState<string | null>(null);
  const [items, setItems] = useState<Record<string, number>>({}); // product_id -> qty
  const [notes, setNotes] = useState('');

  const customerName = useMemo(() => customers.data?.find((c) => c.customer_id === customerId)?.name, [customers.data, customerId]);
  const orderItems = useMemo(() => {
    return (products.data || []).filter((p) => items[p.product_id] > 0)
      .map((p) => ({ product_id: p.product_id, name: p.name, price: p.price, qty: items[p.product_id] }));
  }, [products.data, items]);
  const total = orderItems.reduce((s, i) => s + i.price * i.qty, 0);

  const create = useMutation({
    mutationFn: () => orderApi.create({ customer_id: customerId!, items: orderItems, notes, type: 'standard' }),
    onSuccess: (o) => { qc.invalidateQueries({ queryKey: ['orders'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }); toast.success('Order placed'); router.replace({ pathname: '/order/[id]', params: { id: o.order_id } }); },
    onError: (e) => toast.error(formatApiError(e).message),
  });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background.primary }} edges={['top', 'bottom']}>
      <Header title="Place Order" showBack />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg }}>
          <TouchableOpacity onPress={() => setShowCustomerPicker(true)} style={styles.picker} testID="pick-customer">
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Customer</Text>
              <Text style={styles.value}>{customerName || 'Select a customer'}</Text>
            </View>
            <Feather name="chevron-down" size={18} color={colors.text.tertiary} />
          </TouchableOpacity>

          <Text style={[styles.label, { marginTop: spacing.lg, marginBottom: spacing.sm }]}>Products</Text>
          {products.isLoading ? <LoadingState /> : (products.data || []).map((p) => (
            <View key={p.product_id} style={styles.productRow} testID={`prod-${p.product_id}`}>
              <View style={{ flex: 1 }}>
                <Text style={styles.prodName}>{p.name}</Text>
                <Text style={styles.prodMeta}>${p.price.toFixed(2)}</Text>
              </View>
              <View style={styles.qtyControl}>
                <TouchableOpacity onPress={() => setItems({...items, [p.product_id]: Math.max(0, (items[p.product_id]||0)-1)})} style={styles.qtyBtn} testID={`prod-${p.product_id}-minus`}><Feather name="minus" size={14} color={colors.text.primary} /></TouchableOpacity>
                <Text style={styles.qty}>{items[p.product_id] || 0}</Text>
                <TouchableOpacity onPress={() => setItems({...items, [p.product_id]: (items[p.product_id]||0)+1})} style={styles.qtyBtn} testID={`prod-${p.product_id}-plus`}><Feather name="plus" size={14} color={colors.text.primary} /></TouchableOpacity>
              </View>
            </View>
          ))}

          <View style={styles.totalCard}>
            <Text style={styles.totalLabel}>Total</Text>
            <Text style={styles.totalValue} testID="order-total">${total.toFixed(2)}</Text>
          </View>

          <Button title="Confirm & Place Order" icon="check" onPress={() => create.mutate()} loading={create.isPending} disabled={!customerId || orderItems.length === 0} fullWidth testID="place-confirm" />
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={showCustomerPicker} animationType="slide" transparent onRequestClose={() => setShowCustomerPicker(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.handle} />
            <Text style={styles.modalTitle}>Select customer</Text>
            <FlatList
              data={customers.data || []}
              keyExtractor={(c) => c.customer_id}
              renderItem={({ item }) => (
                <TouchableOpacity onPress={() => { setCustomerId(item.customer_id); setShowCustomerPicker(false); }} style={styles.modalRow} testID={`pick-${item.customer_id}`}>
                  <Text style={styles.prodName}>{item.name}</Text>
                  <Text style={styles.prodMeta}>{item.phone || item.email || ''}</Text>
                </TouchableOpacity>
              )}
              ListEmptyComponent={<Text style={{ padding: 20, color: colors.text.secondary }}>No customers — add one first</Text>}
            />
            <Button title="Close" variant="secondary" onPress={() => setShowCustomerPicker(false)} fullWidth />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  picker: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', borderRadius: radii.md, borderWidth: 1, borderColor: colors.border.default, padding: spacing.md },
  label: { fontSize: 11, fontWeight: '700', color: colors.text.tertiary, textTransform: 'uppercase', letterSpacing: 1 },
  value: { fontSize: 15, fontWeight: '600', color: colors.text.primary, marginTop: 2 },
  productRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', borderRadius: radii.md, borderWidth: 1, borderColor: colors.border.default, padding: spacing.md, marginBottom: 8 },
  prodName: { fontSize: 14, fontWeight: '600', color: colors.text.primary },
  prodMeta: { fontSize: 12, color: colors.text.secondary, marginTop: 2 },
  qtyControl: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  qtyBtn: { width: 28, height: 28, borderRadius: 8, backgroundColor: colors.background.secondary, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border.default },
  qty: { fontSize: 14, fontWeight: '700', color: colors.text.primary, minWidth: 20, textAlign: 'center' },
  totalCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: colors.brand.primary_light, padding: spacing.lg, borderRadius: radii.md, marginVertical: spacing.lg },
  totalLabel: { fontSize: 14, fontWeight: '700', color: colors.brand.primary },
  totalValue: { fontSize: 22, fontWeight: '700', color: colors.brand.primary },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  modalSheet: { backgroundColor: '#FFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: spacing.lg, maxHeight: '70%' },
  handle: { width: 40, height: 4, backgroundColor: colors.border.strong, borderRadius: 2, alignSelf: 'center', marginBottom: spacing.md },
  modalTitle: { fontSize: 18, fontWeight: '700', color: colors.text.primary, marginBottom: spacing.md },
  modalRow: { padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border.subtle },
});
