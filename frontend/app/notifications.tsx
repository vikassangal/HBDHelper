import React from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Header } from '../src/components/Header';
import { LoadingState, EmptyState, ErrorState } from '../src/components/States';
import { notificationApi } from '../src/api/endpoints';
import { colors, radii, spacing } from '../src/theme/tokens';
import { format } from 'date-fns';
import { formatApiError } from '../src/api/client';

export default function Notifications() {
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ['notifications'], queryFn: notificationApi.list });
  const markAll = useMutation({
    mutationFn: () => notificationApi.markAllRead(),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
  const markOne = useMutation({
    mutationFn: (id: string) => notificationApi.markRead(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const unread = (list.data || []).filter((n) => !n.read).length;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background.primary }} edges={['top', 'bottom']}>
      <Header
        title="Notifications"
        subtitle={unread ? `${unread} unread` : 'All caught up'}
        showBack
        right={unread > 0 ? <TouchableOpacity onPress={() => markAll.mutate()} testID="mark-all-read"><Text style={{ color: colors.brand.primary, fontWeight: '600' }}>Mark all</Text></TouchableOpacity> : null}
      />
      {list.isLoading ? <LoadingState /> : list.isError ? <ErrorState message={formatApiError(list.error).message} onRetry={() => list.refetch()} /> : (list.data?.length ?? 0) === 0 ? (
        <EmptyState title="No notifications yet" description="Updates about orders & reminders will show here" icon="inbox" />
      ) : (
        <FlatList
          testID="notif-list"
          data={list.data}
          keyExtractor={(n) => n.notification_id}
          contentContainerStyle={{ padding: spacing.lg }}
          ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
          refreshControl={<RefreshControl refreshing={list.isFetching} onRefresh={() => list.refetch()} />}
          renderItem={({ item }) => (
            <TouchableOpacity testID={`notif-${item.notification_id}`} onPress={() => !item.read && markOne.mutate(item.notification_id)} style={[styles.row, !item.read && styles.unread]}>
              <View style={[styles.iconBox, { backgroundColor: item.read ? colors.background.tertiary : colors.brand.primary_light }]}>
                <Feather name={item.type === 'order' ? 'shopping-bag' : item.type === 'reminder' ? 'bell' : 'info'} size={16} color={item.read ? colors.text.tertiary : colors.brand.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{item.title}</Text>
                {item.body ? <Text style={styles.body}>{item.body}</Text> : null}
                <Text style={styles.meta}>{item.created_at ? format(new Date(item.created_at), 'dd MMM, HH:mm') : ''}</Text>
              </View>
              {!item.read ? <View style={styles.dot} /> : null}
            </TouchableOpacity>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', backgroundColor: '#FFF', borderRadius: radii.md, borderWidth: 1, borderColor: colors.border.default, padding: spacing.md, alignItems: 'center' },
  unread: { borderColor: colors.brand.primary_light, backgroundColor: '#F8FBFF' },
  iconBox: { width: 36, height: 36, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  title: { fontSize: 14, fontWeight: '600', color: colors.text.primary },
  body: { fontSize: 13, color: colors.text.secondary, marginTop: 2 },
  meta: { fontSize: 11, color: colors.text.tertiary, marginTop: 4 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.brand.primary },
});
