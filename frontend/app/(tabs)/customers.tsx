import React, { useMemo, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Header } from '../../src/components/Header';
import { LoadingState, EmptyState, ErrorState } from '../../src/components/States';
import { customerApi } from '../../src/api/endpoints';
import { colors, radii, spacing } from '../../src/theme/tokens';
import { formatApiError } from '../../src/api/client';

export default function Customers() {
  const [q, setQ] = useState('');
  const list = useQuery({ queryKey: ['customers'], queryFn: () => customerApi.list() });
  const filtered = useMemo(() => {
    const data = list.data || [];
    if (!q.trim()) return data;
    const s = q.toLowerCase();
    return data.filter((c) => c.name?.toLowerCase().includes(s) || c.phone?.includes(q) || c.email?.toLowerCase().includes(s));
  }, [list.data, q]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background.primary }} edges={['top']}>
      <Header
        title="Customers"
        subtitle={`${filtered.length} total`}
        right={
          <TouchableOpacity testID="add-customer" onPress={() => router.push('/customer/new')} hitSlop={10}>
            <Feather name="plus" size={22} color={colors.brand.primary} />
          </TouchableOpacity>
        }
      />
      <View style={styles.searchWrap}>
        <Feather name="search" size={16} color={colors.text.tertiary} />
        <TextInput
          testID="customer-search"
          placeholder="Search by name, phone, email"
          placeholderTextColor={colors.text.tertiary}
          value={q}
          onChangeText={setQ}
          style={styles.search}
        />
      </View>

      {list.isLoading ? <LoadingState /> : list.isError ? <ErrorState message={formatApiError(list.error).message} onRetry={() => list.refetch()} /> : filtered.length === 0 ? (
        <EmptyState title="No customers" description="Tap + to add your first customer" icon="users" actionLabel="Add customer" onAction={() => router.push('/customer/new')} testID="empty-customers" />
      ) : (
        <FlatList
          testID="customer-list"
          data={filtered}
          keyExtractor={(it) => it.customer_id}
          contentContainerStyle={{ padding: spacing.lg }}
          ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
          refreshControl={<RefreshControl refreshing={list.isFetching} onRefresh={() => list.refetch()} />}
          renderItem={({ item }) => (
            <TouchableOpacity
              testID={`customer-${item.customer_id}`}
              activeOpacity={0.85}
              onPress={() => router.push({ pathname: '/customer/[id]', params: { id: item.customer_id } })}
              style={styles.row}>
              <View style={styles.avatar}><Text style={styles.avatarTxt}>{item.name?.[0]?.toUpperCase() || '?'}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.sub}>{item.phone || item.email || '—'}</Text>
              </View>
              <Feather name="chevron-right" size={18} color={colors.text.tertiary} />
            </TouchableOpacity>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  searchWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.background.secondary, marginHorizontal: spacing.lg, marginTop: spacing.sm, paddingHorizontal: 12, borderRadius: radii.md, borderWidth: 1, borderColor: colors.border.default },
  search: { flex: 1, paddingVertical: 10, marginLeft: 8, fontSize: 14, color: colors.text.primary },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', padding: spacing.md, borderRadius: radii.md, borderWidth: 1, borderColor: colors.border.default },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.brand.primary_light, alignItems: 'center', justifyContent: 'center', marginRight: spacing.md },
  avatarTxt: { fontSize: 16, fontWeight: '700', color: colors.brand.primary },
  name: { fontSize: 15, fontWeight: '600', color: colors.text.primary },
  sub: { fontSize: 12, color: colors.text.secondary, marginTop: 2 },
});
