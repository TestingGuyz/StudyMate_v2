// CALENDAR SCREEN — Custom events, exam dates, study plans

import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, TextInput, StyleSheet,
  Platform, Alert, Modal,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, useAuth } from '../../lib/context';
import { readQuery, writeQuery } from '../../lib/neo4j';
import { scheduleCalendarEventNotification } from '../../lib/notifications';
import { v4 as uuidv4 } from 'uuid';

interface CalendarEvent {
  id: string;
  title: string;
  description: string;
  date: string;
  type: 'exam' | 'study' | 'custom';
  color: string;
}

const EVENT_COLORS = ['#3B82F6', '#EF4444', '#F59E0B', '#8B5CF6', '#179C6E', '#EC4899'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

export default function CalendarScreen() {
  const { colors } = useTheme();
  const { studentId } = useAuth();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newType, setNewType] = useState<'exam' | 'study' | 'custom'>('custom');
  const [newColor, setNewColor] = useState(EVENT_COLORS[0]);
  const [newHour, setNewHour] = useState('09');
  const [newMinute, setNewMinute] = useState('00');

  useEffect(() => { fetchEvents(); }, [studentId]);

  const fetchEvents = async () => {
    if (!studentId) return;
    try {
      const r = await readQuery(
        `MATCH (s:Student {id: $studentId})-[:HAS_EVENT]->(e:CalendarEvent)
         RETURN e.id AS id, e.title AS title, e.description AS desc,
                e.date AS date, e.type AS type, e.color AS color
         ORDER BY e.date ASC`,
        { studentId }
      );
      setEvents(r.map(rec => ({
        id: rec.get('id'), title: rec.get('title'),
        description: rec.get('desc') || '', date: rec.get('date')?.toString() || '',
        type: rec.get('type') || 'custom', color: rec.get('color') || '#3B82F6',
      })));
    } catch {}
  };

  const addEvent = async () => {
    if (!newTitle.trim() || !studentId) return;
    const eventId = uuidv4();
    const eventDate = new Date(selectedDate);
    eventDate.setHours(parseInt(newHour), parseInt(newMinute), 0, 0);

    try {
      await writeQuery(
        `MATCH (s:Student {id: $studentId})
         CREATE (e:CalendarEvent {
           id: $eventId, title: $title, description: $desc,
           date: datetime($date), type: $type, color: $color
         })
         CREATE (s)-[:HAS_EVENT]->(e)`,
        {
          studentId, eventId, title: newTitle.trim(), desc: newDesc.trim(),
          date: eventDate.toISOString(), type: newType, color: newColor,
        }
      );
      await scheduleCalendarEventNotification(newTitle.trim(), newDesc.trim(), eventDate, eventId, 15);
      setShowAddModal(false);
      setNewTitle(''); setNewDesc('');
      fetchEvents();
    } catch (err) {
      Alert.alert('Error', 'Failed to save event');
    }
  };

  const deleteEvent = async (eventId: string) => {
    Alert.alert('Delete Event', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        try {
          await writeQuery(`MATCH (e:CalendarEvent {id: $eventId}) DETACH DELETE e`, { eventId });
          fetchEvents();
        } catch {}
      }},
    ]);
  };

  // Calendar grid logic
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = new Date();

  const calendarDays: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) calendarDays.push(null);
  for (let i = 1; i <= daysInMonth; i++) calendarDays.push(i);

  const getEventsForDate = (day: number) => {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return events.filter(e => e.date.startsWith(dateStr));
  };

  const selectedDayEvents = getEventsForDate(selectedDate.getDate());
  const isToday = (day: number) =>
    day === today.getDate() && month === today.getMonth() && year === today.getFullYear();
  const isSelected = (day: number) =>
    day === selectedDate.getDate() && month === selectedDate.getMonth() && year === selectedDate.getFullYear();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[styles.title, { color: colors.text }]}>Calendar</Text>
          <TouchableOpacity onPress={() => setShowAddModal(true)}>
            <Ionicons name="add-circle-outline" size={26} color={colors.primary} />
          </TouchableOpacity>
        </View>

        {/* Month navigation */}
        <View style={styles.monthNav}>
          <TouchableOpacity onPress={() => setCurrentDate(new Date(year, month - 1, 1))}>
            <Ionicons name="chevron-back" size={22} color={colors.text} />
          </TouchableOpacity>
          <Text style={[styles.monthLabel, { color: colors.text }]}>
            {MONTHS[month]} {year}
          </Text>
          <TouchableOpacity onPress={() => setCurrentDate(new Date(year, month + 1, 1))}>
            <Ionicons name="chevron-forward" size={22} color={colors.text} />
          </TouchableOpacity>
        </View>

        {/* Day labels */}
        <View style={styles.dayLabels}>
          {DAYS.map(d => (
            <Text key={d} style={[styles.dayLabel, { color: colors.textTertiary }]}>{d}</Text>
          ))}
        </View>

        {/* Calendar grid */}
        <View style={styles.calendarGrid}>
          {calendarDays.map((day, i) => {
            if (day === null) return <View key={`empty-${i}`} style={styles.dayCell} />;
            const dayEvents = getEventsForDate(day);
            return (
              <TouchableOpacity
                key={day}
                style={[
                  styles.dayCell,
                  isToday(day) && [styles.todayCell, { borderColor: colors.primary }],
                  isSelected(day) && [styles.selectedCell, { backgroundColor: colors.primary }],
                ]}
                onPress={() => setSelectedDate(new Date(year, month, day))}
              >
                <Text style={[
                  styles.dayNum,
                  { color: isSelected(day) ? colors.onPrimary : colors.text },
                  isToday(day) && !isSelected(day) && { color: colors.primary, fontWeight: '700' },
                ]}>{day}</Text>
                {dayEvents.length > 0 && (
                  <View style={styles.dotRow}>
                    {dayEvents.slice(0, 3).map((e, j) => (
                      <View key={j} style={[styles.eventDot, { backgroundColor: e.color }]} />
                    ))}
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Selected day events */}
        <View style={[styles.eventsSection, { borderTopColor: colors.border }]}>
          <Text style={[styles.eventsTitle, { color: colors.text }]}>
            {selectedDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
          </Text>
          {selectedDayEvents.length === 0 ? (
            <View style={[styles.emptyEvents, { backgroundColor: colors.surfaceContainer }]}>
              <Ionicons name="calendar-outline" size={32} color={colors.textTertiary} />
              <Text style={[styles.emptyText, { color: colors.textTertiary }]}>No events</Text>
              <TouchableOpacity onPress={() => setShowAddModal(true)}>
                <Text style={[styles.addLink, { color: colors.primary }]}>+ Add Event</Text>
              </TouchableOpacity>
            </View>
          ) : (
            selectedDayEvents.map(event => (
              <View key={event.id} style={[styles.eventCard, { backgroundColor: colors.surface, borderColor: colors.border, borderLeftColor: event.color }]}>
                <View style={{ flex: 1 }}>
                  <View style={styles.eventHeader}>
                    <View style={[styles.typeBadge, { backgroundColor: event.color + '20' }]}>
                      <Text style={[styles.typeBadgeText, { color: event.color }]}>{event.type}</Text>
                    </View>
                    <Text style={[styles.eventTime, { color: colors.textTertiary }]}>
                      {new Date(event.date).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                    </Text>
                  </View>
                  <Text style={[styles.eventTitle, { color: colors.text }]}>{event.title}</Text>
                  {event.description ? <Text style={[styles.eventDesc, { color: colors.textSecondary }]}>{event.description}</Text> : null}
                </View>
                <TouchableOpacity onPress={() => deleteEvent(event.id)} style={styles.deleteBtn}>
                  <Ionicons name="trash-outline" size={16} color={colors.textTertiary} />
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {/* Add Event Modal */}
      <Modal visible={showAddModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>New Event</Text>
              <TouchableOpacity onPress={() => setShowAddModal(false)}>
                <Ionicons name="close" size={24} color={colors.textTertiary} />
              </TouchableOpacity>
            </View>
            <Text style={[styles.modalDate, { color: colors.textSecondary }]}>
              {selectedDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
            </Text>

            <TextInput style={[styles.modalInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceContainerLow }]}
              placeholder="Event title" placeholderTextColor={colors.textTertiary}
              value={newTitle} onChangeText={setNewTitle} />

            <TextInput style={[styles.modalInput, styles.modalTextArea, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceContainerLow }]}
              placeholder="Description (optional)" placeholderTextColor={colors.textTertiary}
              value={newDesc} onChangeText={setNewDesc} multiline />

            {/* Time */}
            <Text style={[styles.modalLabel, { color: colors.textSecondary }]}>TIME</Text>
            <View style={styles.timeRow}>
              <TextInput style={[styles.timeInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceContainerLow }]}
                value={newHour} onChangeText={setNewHour} keyboardType="numeric" maxLength={2} />
              <Text style={[{ color: colors.text, fontSize: 20 }]}>:</Text>
              <TextInput style={[styles.timeInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceContainerLow }]}
                value={newMinute} onChangeText={setNewMinute} keyboardType="numeric" maxLength={2} />
            </View>

            {/* Type */}
            <Text style={[styles.modalLabel, { color: colors.textSecondary }]}>TYPE</Text>
            <View style={styles.typeRow}>
              {(['exam', 'study', 'custom'] as const).map(t => (
                <TouchableOpacity key={t} style={[styles.typePill, {
                  backgroundColor: newType === t ? colors.primary : colors.surfaceContainer,
                }]} onPress={() => setNewType(t)}>
                  <Text style={{ color: newType === t ? colors.onPrimary : colors.text, fontSize: 13, fontWeight: '500' }}>{t}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Color */}
            <Text style={[styles.modalLabel, { color: colors.textSecondary }]}>COLOR</Text>
            <View style={styles.colorRow}>
              {EVENT_COLORS.map(c => (
                <TouchableOpacity key={c} style={[styles.colorDot, { backgroundColor: c, borderWidth: newColor === c ? 3 : 0, borderColor: colors.text }]}
                  onPress={() => setNewColor(c)} />
              ))}
            </View>

            <TouchableOpacity style={[styles.saveBtn, { backgroundColor: newTitle.trim() ? colors.primary : colors.surfaceContainerHigh }]}
              onPress={addEvent} disabled={!newTitle.trim()}>
              <Text style={[styles.saveBtnText, { color: newTitle.trim() ? colors.onPrimary : colors.textTertiary }]}>Save Event</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 20, paddingTop: Platform.OS === 'ios' ? 60 : 40, paddingBottom: 40 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 },
  title: { fontSize: 22, fontWeight: '700' },
  monthNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  monthLabel: { fontSize: 18, fontWeight: '600' },
  dayLabels: { flexDirection: 'row', marginBottom: 8 },
  dayLabel: { flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '500' },
  calendarGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: { width: '14.28%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center', padding: 2 },
  todayCell: { borderWidth: 2, borderRadius: 8 },
  selectedCell: { borderRadius: 8 },
  dayNum: { fontSize: 14 },
  dotRow: { flexDirection: 'row', gap: 2, marginTop: 2 },
  eventDot: { width: 4, height: 4, borderRadius: 2 },
  eventsSection: { borderTopWidth: 1, paddingTop: 20, marginTop: 16 },
  eventsTitle: { fontSize: 16, fontWeight: '600', marginBottom: 12 },
  emptyEvents: { borderRadius: 12, padding: 32, alignItems: 'center', gap: 8 },
  emptyText: { fontSize: 14 },
  addLink: { fontSize: 14, fontWeight: '600', marginTop: 4 },
  eventCard: { flexDirection: 'row', borderWidth: 1, borderLeftWidth: 4, borderRadius: 12, padding: 16, marginBottom: 8 },
  eventHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  typeBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 },
  typeBadgeText: { fontSize: 10, fontWeight: '600', textTransform: 'uppercase' },
  eventTime: { fontSize: 12 },
  eventTitle: { fontSize: 15, fontWeight: '600' },
  eventDesc: { fontSize: 13, marginTop: 4, lineHeight: 20 },
  deleteBtn: { padding: 8, alignSelf: 'flex-start' },
  modalOverlay: { flex: 1, backgroundColor: '#00000060', justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  modalTitle: { fontSize: 20, fontWeight: '700' },
  modalDate: { fontSize: 14, marginBottom: 20 },
  modalLabel: { fontSize: 11, fontWeight: '600', letterSpacing: 1, marginTop: 16, marginBottom: 8 },
  modalInput: { borderWidth: 1, borderRadius: 8, padding: 12, fontSize: 15, marginBottom: 8 },
  modalTextArea: { minHeight: 60, textAlignVertical: 'top' },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  timeInput: { width: 56, borderWidth: 1, borderRadius: 8, padding: 10, fontSize: 18, textAlign: 'center', fontWeight: '600' },
  typeRow: { flexDirection: 'row', gap: 8 },
  typePill: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8 },
  colorRow: { flexDirection: 'row', gap: 10 },
  colorDot: { width: 28, height: 28, borderRadius: 14 },
  saveBtn: { marginTop: 24, paddingVertical: 16, borderRadius: 8, alignItems: 'center' },
  saveBtnText: { fontSize: 16, fontWeight: '600' },
});
