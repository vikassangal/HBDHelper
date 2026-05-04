import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { Feather } from '@expo/vector-icons';
import { Header } from '../../src/components/Header';
import { LoadingState, ErrorState, EmptyState } from '../../src/components/States';
import { eventApi } from '../../src/api/endpoints';
import { colors, radii, spacing } from '../../src/theme/tokens';
import { addMonths, endOfMonth, format, isSameDay, startOfMonth, eachDayOfInterval, getDay, parseISO } from 'date-fns';
import { formatApiError } from '../../src/api/client';

export default function Calendar() {
  const [cursor, setCursor] = useState(new Date());
  const start = startOfMonth(cursor);
  const end = endOfMonth(cursor);
  const events = useQuery({
    queryKey: ['events', format(cursor, 'yyyy-MM')],
    queryFn: () => eventApi.list(start.toISOString(), end.toISOString()),
  });

  const [selected, setSelected] = useState<Date>(new Date());
  const days = useMemo(() => eachDayOfInterval({ start, end }), [start, end]);
  const leadingBlanks = getDay(start); // 0=Sun
  const eventsByDay = useMemo(() => {
    const map: Record<string, number> = {};
    (events.data || []).forEach((e) => { const k = format(parseISO(e.start_at), 'yyyy-MM-dd'); map[k] = (map[k] || 0) + 1; });
    return map;
  }, [events.data]);
  const selectedEvents = useMemo(() => {
    const k = format(selected, 'yyyy-MM-dd');
    return (events.data || []).filter((e) => format(parseISO(e.start_at), 'yyyy-MM-dd') === k);
  }, [events.data, selected]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background.primary }} edges={['top']}>
      <Header title="Calendar" />
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }} testID="calendar-scroll">
        <View style={styles.monthHeader}>
          <TouchableOpacity testID="prev-month" onPress={() => setCursor((c) => addMonths(c, -1))}><Feather name="chevron-left" size={22} color={colors.text.primary} /></TouchableOpacity>
          <Text style={styles.monthTitle}>{format(cursor, 'MMMM yyyy')}</Text>
          <TouchableOpacity testID="next-month" onPress={() => setCursor((c) => addMonths(c, 1))}><Feather name="chevron-right" size={22} color={colors.text.primary} /></TouchableOpacity>
        </View>

        <View style={styles.weekRow}>
          {['S','M','T','W','T','F','S'].map((d, i) => <Text key={i} style={styles.weekTxt}>{d}</Text>)}
        </View>

        <View style={styles.grid}>
          {Array.from({ length: leadingBlanks }).map((_, i) => <View key={`b${i}`} style={styles.cell} />)}
          {days.map((d) => {
            const k = format(d, 'yyyy-MM-dd');
            const isSel = isSameDay(d, selected);
            const isToday = isSameDay(d, new Date());
            const count = eventsByDay[k] || 0;
            return (
              <TouchableOpacity key={k} style={[styles.cell, isSel && styles.cellActive]} onPress={() => setSelected(d)} testID={`day-${k}`}>
                <Text style={[styles.dayTxt, isToday && { color: colors.brand.primary, fontWeight: '700' }, isSel && { color: '#FFF' }]}>{format(d, 'd')}</Text>
                {count > 0 ? <View style={[styles.dot, isSel && { backgroundColor: '#FFF' }]} /> : null}
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={{ paddingHorizontal: spacing.lg, marginTop: spacing.lg }}>
          <Text style={styles.section}>{format(selected, 'EEEE, dd MMM')}</Text>
          {events.isLoading ? <LoadingState /> : events.isError ? <ErrorState message={formatApiError(events.error).message} onRetry={() => events.refetch()} /> : selectedEvents.length === 0 ? (
            <View style={{ paddingVertical: spacing.lg }}><Text style={{ color: colors.text.secondary }}>No events for this day</Text></View>
          ) : selectedEvents.map((e) => (
            <View key={e.event_id} style={styles.eventCard}>
              <View style={[styles.eventBar, { backgroundColor: e.color || colors.brand.primary }]} />
              <View style={{ flex: 1 }}>
                <Text style={styles.eventTitle}>{e.title}</Text>
                <Text style={styles.eventMeta}>{format(parseISO(e.start_at), 'HH:mm')}{e.end_at ? ` – ${format(parseISO(e.end_at), 'HH:mm')}` : ''}{e.location ? ` · ${e.location}` : ''}</Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  monthHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: spacing.lg, paddingBottom: spacing.sm },
  monthTitle: { fontSize: 18, fontWeight: '700', color: colors.text.primary },
  weekRow: { flexDirection: 'row', paddingHorizontal: spacing.lg },
  weekTxt: { flex: 1, textAlign: 'center', color: colors.text.tertiary, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: spacing.lg, marginTop: 8 },
  cell: { width: `${100/7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center', borderRadius: radii.md },
  cellActive: { backgroundColor: colors.brand.primary },
  dayTxt: { fontSize: 14, color: colors.text.primary },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: colors.brand.primary, marginTop: 2 },
  section: { fontSize: 14, fontWeight: '700', color: colors.text.primary, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
  eventCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', borderRadius: radii.md, borderWidth: 1, borderColor: colors.border.default, padding: spacing.md, marginBottom: 8, overflow: 'hidden' },
  eventBar: { width: 4, height: 36, borderRadius: 4, marginRight: spacing.md },
  eventTitle: { fontSize: 15, fontWeight: '600', color: colors.text.primary },
  eventMeta: { fontSize: 12, color: colors.text.secondary, marginTop: 2 },
});
