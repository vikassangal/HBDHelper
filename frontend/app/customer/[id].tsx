import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Header } from '../../src/components/Header';
import { LoadingState, ErrorState } from '../../src/components/States';
import { Input } from '../../src/components/Input';
import { Button } from '../../src/components/Button';
import { customerApi } from '../../src/api/endpoints';
import { colors, radii, spacing } from '../../src/theme/tokens';
import { toast } from '../../src/store/toastStore';
import { formatApiError } from '../../src/api/client';

export default function CustomerDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const isNew = id === 'new';

  const [form, setForm] = useState({ name: '', phone: '', email: '', address: '', city: '', notes: '' });
  const [memName, setMemName] = useState(''); const [memRel, setMemRel] = useState(''); const [memPhone, setMemPhone] = useState('');

  const det = useQuery({
    queryKey: ['customer', id],
    queryFn: () => customerApi.get(id!),
    enabled: !isNew,
  });

  React.useEffect(() => {
    if (det.data) setForm({
      name: det.data.name || '', phone: det.data.phone || '', email: det.data.email || '',
      address: det.data.address || '', city: det.data.city || '', notes: det.data.notes || '',
    });
  }, [det.data]);

  const create = useMutation({
    mutationFn: () => customerApi.create(form),
    onSuccess: (c) => { qc.invalidateQueries({ queryKey: ['customers'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }); toast.success('Customer added'); router.replace({ pathname: '/customer/[id]', params: { id: c.customer_id } }); },
    onError: (e) => toast.error(formatApiError(e).message),
  });
  const update = useMutation({
    mutationFn: () => customerApi.update(id!, form),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['customer', id] }); qc.invalidateQueries({ queryKey: ['customers'] }); toast.success('Saved'); },
    onError: (e) => toast.error(formatApiError(e).message),
  });
  const remove = useMutation({
    mutationFn: () => customerApi.remove(id!),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['customers'] }); toast.info('Deleted'); router.back(); },
    onError: (e) => toast.error(formatApiError(e).message),
  });
  const addMem = useMutation({
    mutationFn: () => customerApi.addMember(id!, { name: memName, relation: memRel, phone: memPhone }),
    onSuccess: () => { setMemName(''); setMemRel(''); setMemPhone(''); qc.invalidateQueries({ queryKey: ['customer', id] }); toast.success('Member added'); },
    onError: (e) => toast.error(formatApiError(e).message),
  });
  const delMem = useMutation({
    mutationFn: (mid: string) => customerApi.delMember(id!, mid),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['customer', id] }),
  });

  if (!isNew && det.isLoading) return <SafeAreaView style={{flex:1}}><LoadingState /></SafeAreaView>;
  if (!isNew && det.isError) return <SafeAreaView style={{flex:1}}><ErrorState message={formatApiError(det.error).message} onRetry={() => det.refetch()} /></SafeAreaView>;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background.primary }} edges={['top','bottom']}>
      <Header title={isNew ? 'New Customer' : (form.name || 'Customer')} showBack />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg }} keyboardShouldPersistTaps="handled">
          <Input label="Name" value={form.name} onChangeText={(v) => setForm({...form, name: v})} testID="cust-name" />
          <Input label="Phone" value={form.phone} onChangeText={(v) => setForm({...form, phone: v})} keyboardType="phone-pad" testID="cust-phone" />
          <Input label="Email" value={form.email} onChangeText={(v) => setForm({...form, email: v})} keyboardType="email-address" autoCapitalize="none" testID="cust-email" />
          <Input label="Address" value={form.address} onChangeText={(v) => setForm({...form, address: v})} testID="cust-address" />
          <Input label="City" value={form.city} onChangeText={(v) => setForm({...form, city: v})} testID="cust-city" />
          <Input label="Notes" value={form.notes} onChangeText={(v) => setForm({...form, notes: v})} multiline testID="cust-notes" />
          {isNew ? (
            <Button title="Save customer" onPress={() => create.mutate()} loading={create.isPending} fullWidth testID="cust-save" />
          ) : (
            <View style={{ gap: 12 }}>
              <Button title="Save changes" onPress={() => update.mutate()} loading={update.isPending} fullWidth testID="cust-update" />
              <Button title="Delete customer" variant="danger" icon="trash-2" testID="cust-delete"
                onPress={() => Alert.alert('Delete?', 'This cannot be undone.', [{ text: 'Cancel' }, { text: 'Delete', style: 'destructive', onPress: () => remove.mutate() }])} />
            </View>
          )}

          {!isNew && (
            <>
              <Text style={styles.section}>Members</Text>
              {(det.data?.members || []).map((m) => (
                <View key={m.member_id} style={styles.memberRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.memName}>{m.name}</Text>
                    <Text style={styles.memSub}>{m.relation || ''}{m.phone ? ` · ${m.phone}` : ''}</Text>
                  </View>
                  <TouchableOpacity onPress={() => delMem.mutate(m.member_id)} testID={`mem-del-${m.member_id}`}><Feather name="x" size={18} color={colors.semantic.error} /></TouchableOpacity>
                </View>
              ))}
              <View style={[styles.memberRow, { backgroundColor: colors.background.secondary }]}>
                <View style={{ flex: 1, gap: 6 }}>
                  <Input label="" placeholder="Name" value={memName} onChangeText={setMemName} testID="mem-name" />
                  <Input label="" placeholder="Relation (e.g. Spouse)" value={memRel} onChangeText={setMemRel} testID="mem-rel" />
                  <Input label="" placeholder="Phone" value={memPhone} onChangeText={setMemPhone} keyboardType="phone-pad" testID="mem-phone" />
                  <Button title="Add member" icon="user-plus" onPress={() => addMem.mutate()} loading={addMem.isPending} disabled={!memName.trim()} fullWidth testID="mem-add" />
                </View>
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  section: { fontSize: 12, fontWeight: '700', color: colors.text.tertiary, marginTop: spacing.lg, marginBottom: spacing.sm, textTransform: 'uppercase', letterSpacing: 1 },
  memberRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', borderRadius: radii.md, borderWidth: 1, borderColor: colors.border.default, padding: spacing.md, marginBottom: 8 },
  memName: { fontSize: 14, fontWeight: '600', color: colors.text.primary },
  memSub: { fontSize: 12, color: colors.text.secondary, marginTop: 2 },
});
