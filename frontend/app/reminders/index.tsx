import React, { useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Header } from '../../src/components/Header';
import { Input } from '../../src/components/Input';
import { Button } from '../../src/components/Button';
import { LoadingState, EmptyState } from '../../src/components/States';
import { reminderApi } from '../../src/api/endpoints';
import { colors, radii, spacing } from '../../src/theme/tokens';
import { toast } from '../../src/store/toastStore';
import { formatApiError } from '../../src/api/client';
import { format, addDays, addHours } from 'date-fns';
import { scheduleLocalReminder } from '../../src/hooks/usePushNotifications';

const REPEATS = ['none', 'daily', 'weekly', 'monthly'];
const CHANNELS = ['push', 'email', 'sms'];

export default function Reminders() {
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ['reminders'], queryFn: reminderApi.list });
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [whenISO, setWhenISO] = useState(addHours(new Date(), 1).toISOString());
  const [channel, setChannel] = useState('push');
  const [repeat, setRepeat] = useState('none');

  const create = useMutation({
    mutationFn: () => reminderApi.create({ title, description: desc, remind_at: whenISO, channel, repeat: repeat === 'none' ? null : repeat }),
    onSuccess: async () => {
      await scheduleLocalReminder(title, desc || 'Reminder', whenISO);
      qc.invalidateQueries({ queryKey: ['reminders'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      setTitle(''); setDesc('');
      toast.success('Reminder created');
    },
    onError: (e) => toast.error(formatApiError(e).message),
  });
  const remove = useMutation({
    mutationFn: (id: string) => reminderApi.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['reminders'] }),
  });

  const quickWhen = [
    { label: '+1h', date: addHours(new Date(), 1) },
    { label: 'Tomorrow', date: addDays(new Date(), 1) },
    { label: 'Next week', date: addDays(new Date(), 7) },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background.primary }} edges={['top', 'bottom']}>
      <Header title="Reminders" showBack />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: spacing.lg }} keyboardShouldPersistTaps="handled">
          <Text style={styles.section}>New reminder</Text>
          <Input label="Title" value={title} onChangeText={setTitle} placeholder="e.g. Call Alice" testID="rem-title" />
          <Input label="Description" value={desc} onChangeText={setDesc} placeholder="Optional notes" testID="rem-desc" />

          <Text style={styles.fieldLabel}>When</Text>
          <View style={styles.chipRow}>
            {quickWhen.map((q) => (
              <TouchableOpacity key={q.label} onPress={() => setWhenISO(q.date.toISOString())} style={[styles.chip, whenISO === q.date.toISOString() && styles.chipActive]} testID={`when-${q.label}`}>
                <Text style={[styles.chipTxt, whenISO === q.date.toISOString() && styles.chipTxtActive]}>{q.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.dateValue}>{format(new Date(whenISO), 'EEE dd MMM yyyy, HH:mm')}</Text>

          <Text style={styles.fieldLabel}>Channel</Text>
          <View style={styles.chipRow}>
            {CHANNELS.map((c) => (
              <TouchableOpacity key={c} onPress={() => setChannel(c)} style={[styles.chip, channel === c && styles.chipActive]} testID={`ch-${c}`}>
                <Text style={[styles.chipTxt, channel === c && styles.chipTxtActive]}>{c}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.fieldLabel}>Repeat</Text>
          <View style={styles.chipRow}>
            {REPEATS.map((c) => (
              <TouchableOpacity key={c} onPress={() => setRepeat(c)} style={[styles.chip, repeat === c && styles.chipActive]} testID={`rep-${c}`}>
                <Text style={[styles.chipTxt, repeat === c && styles.chipTxtActive]}>{c}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Button title="Create reminder" icon="bell" onPress={() => create.mutate()} disabled={!title.trim()} loading={create.isPending} fullWidth testID="rem-save" />

          <Text style={[styles.section, { marginTop: spacing.xl }]}>Upcoming</Text>
          {list.isLoading ? <LoadingState /> : (list.data?.length ?? 0) === 0 ? (
            <EmptyState title="No reminders" description="Create your first reminder above" icon="bell" />
          ) : list.data!.map((r) => (
            <View key={r.reminder_id} style={styles.row} testID={`rem-row-${r.reminder_id}`}>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{r.title}</Text>
                <Text style={styles.rowSub}>{format(new Date(r.remind_at), 'dd MMM, HH:mm')} · {r.channel}{r.repeat ? ` · repeats ${r.repeat}` : ''}</Text>
              </View>
              <TouchableOpacity onPress={() => remove.mutate(r.reminder_id)} testID={`rem-del-${r.reminder_id}`}><Feather name="trash-2" size={18} color={colors.semantic.error} /></TouchableOpacity>
            </View>
          ))}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  section: { fontSize: 12, fontWeight: '700', color: colors.text.tertiary, marginBottom: spacing.sm, textTransform: 'uppercase', letterSpacing: 1 },
  fieldLabel: { fontSize: 12, fontWeight: '600', color: colors.text.secondary, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8, marginTop: 12 },
  chipRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: colors.border.default, backgroundColor: '#FFF' },
  chipActive: { backgroundColor: colors.brand.primary, borderColor: colors.brand.primary },
  chipTxt: { fontSize: 12, fontWeight: '600', color: colors.text.secondary },
  chipTxtActive: { color: '#FFF' },
  dateValue: { fontSize: 13, color: colors.text.primary, marginTop: 8, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', borderRadius: radii.md, borderWidth: 1, borderColor: colors.border.default, padding: spacing.md, marginBottom: 8 },
  rowTitle: { fontSize: 14, fontWeight: '600', color: colors.text.primary },
  rowSub: { fontSize: 12, color: colors.text.secondary, marginTop: 2 },
});
