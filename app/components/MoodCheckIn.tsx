// Mood check-in component for home dashboard

import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, useAuth } from '../lib/context';
import { writeQuery } from '../lib/neo4j';
import { STRESS_SOURCES } from '../constants/subjects';
import { v4 as uuidv4 } from 'uuid';

interface MoodCheckInProps {
  onComplete: () => void;
}

const MOOD_EMOJIS = [
  { level: 1, emoji: '😊', label: 'Great' },
  { level: 2, emoji: '🙂', label: 'Good' },
  { level: 3, emoji: '😐', label: 'Okay' },
  { level: 4, emoji: '😟', label: 'Stressed' },
  { level: 5, emoji: '😰', label: 'Overwhelmed' },
];

export function MoodCheckIn({ onComplete }: MoodCheckInProps) {
  const { colors } = useTheme();
  const { studentId } = useAuth();
  const [stress, setStress] = useState<number | null>(null);
  const [source, setSource] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (stress === null || !studentId) return;
    setLoading(true);
    try {
      await writeQuery(
        `MATCH (s:Student {id: $studentId})
         CREATE (m:MoodLog {
           id: $moodId,
           stress_level: $stress,
           source: $source,
           note: $note,
           date: datetime()
         })
         CREATE (s)-[:LOGGED_MOOD]->(m)`,
        {
          studentId,
          moodId: uuidv4(),
          stress,
          source: source || '',
          note,
        }
      );
      onComplete();
    } catch (err) {
      console.error('Failed to log mood:', err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Text style={[styles.label, { color: colors.textTertiary }]}>DAILY LOG</Text>
      <Text style={[styles.title, { color: colors.text }]}>
        How are you feeling?
      </Text>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        Log your current stress level to help contextualize your learning performance today.
      </Text>

      {/* Stress emoji selector */}
      <View style={styles.emojiRow}>
        {MOOD_EMOJIS.map((m) => (
          <TouchableOpacity
            key={m.level}
            onPress={() => setStress(m.level)}
            style={[
              styles.emojiBtn,
              {
                backgroundColor: stress === m.level
                  ? m.level <= 2
                    ? '#E8FFF4'
                    : m.level === 3
                    ? '#FFF8E1'
                    : '#FFEBEE'
                  : colors.surfaceContainer,
                borderColor: stress === m.level ? (m.level <= 2 ? '#179C6E' : m.level === 3 ? '#F59E0B' : '#EF4444') : 'transparent',
                borderWidth: stress === m.level ? 2 : 0,
              },
            ]}
          >
            <Text style={styles.emoji}>{m.emoji}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Labels */}
      <View style={styles.labelRow}>
        <Text style={[styles.scaleLabel, { color: colors.textTertiary }]}>CALM</Text>
        <Text style={[styles.scaleLabel, { color: colors.textTertiary }]}>OVERWHELMED</Text>
      </View>

      {stress !== null && (
        <>
          {/* Source selector */}
          <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
            What's causing this?
          </Text>
          <View style={styles.pillRow}>
            {STRESS_SOURCES.map((s) => (
              <TouchableOpacity
                key={s}
                onPress={() => setSource(s)}
                style={[
                  styles.pill,
                  {
                    backgroundColor: source === s ? colors.primary : colors.surfaceContainer,
                    borderColor: source === s ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text style={[styles.pillText, { color: source === s ? colors.onPrimary : colors.text }]}>
                  {s}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Optional note */}
          <TextInput
            style={[styles.noteInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceContainerLow }]}
            placeholder="Add a note (optional)"
            placeholderTextColor={colors.textTertiary}
            value={note}
            onChangeText={setNote}
            multiline
          />

          {/* Submit */}
          <TouchableOpacity
            style={[styles.submitBtn, { backgroundColor: colors.primary }]}
            onPress={handleSubmit}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={colors.onPrimary} />
            ) : (
              <Text style={[styles.submitText, { color: colors.onPrimary }]}>
                Log Mood
              </Text>
            )}
          </TouchableOpacity>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 24,
    marginBottom: 16,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 1.5,
    textAlign: 'center',
    marginBottom: 8,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  emojiRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
    marginBottom: 8,
  },
  emojiBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: {
    fontSize: 26,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    marginBottom: 20,
  },
  scaleLabel: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 1,
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 12,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  pill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  pillText: {
    fontSize: 13,
    fontWeight: '500',
  },
  noteInput: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    minHeight: 60,
    marginBottom: 16,
    textAlignVertical: 'top',
  },
  submitBtn: {
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  submitText: {
    fontSize: 15,
    fontWeight: '600',
  },
});
