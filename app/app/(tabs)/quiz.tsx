// QUIZ SCREEN — Select subject, chapter, difficulty, count then generate

import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Platform, Alert,
  ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, useAuth } from '../../lib/context';
import { getStudentProfile } from '../../lib/adaptiveEngine';
import { SUBJECTS } from '../../constants/subjects';
import { getChaptersForSubject } from '../../constants/chapters';

export default function QuizScreen() {
  const { colors } = useTheme();
  const { studentId } = useAuth();
  const [subject, setSubject] = useState<string | null>(null);
  const [chapter, setChapter] = useState<string | null>(null);
  const [difficulty, setDifficulty] = useState<'Easy' | 'Medium' | 'Hard'>('Medium');
  const [count, setCount] = useState(5);
  const [chapters, setChapters] = useState<string[]>([]);
  const [board, setBoard] = useState('ICSE');
  const [classNum, setClassNum] = useState(10);

  useEffect(() => {
    (async () => {
      if (!studentId) return;
      const profile = await getStudentProfile(studentId);
      if (profile) {
        setBoard(profile.board);
        setClassNum(profile.class);
      }
    })();
  }, [studentId]);

  useEffect(() => {
    if (subject) {
      const ch = getChaptersForSubject(subject, board, classNum);
      setChapters(ch);
      setChapter(null);
    }
  }, [subject, board, classNum]);

  const canStart = subject && chapter;

  const handleStart = () => {
    if (!canStart) return;
    router.push({
      pathname: '/screens/QuizPlayScreen',
      params: {
        subject: subject!,
        chapter: chapter!,
        difficulty,
        count: String(count),
        board,
        classNum: String(classNum),
      },
    });
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.title, { color: colors.text }]}>Take a Quiz</Text>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        Test your knowledge with AI-generated questions
      </Text>

      {/* Subject selector */}
      <Text style={[styles.label, { color: colors.textSecondary }]}>SELECT SUBJECT</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.horizontalScroll}>
        <View style={styles.pillRow}>
          {SUBJECTS.map(s => (
            <TouchableOpacity
              key={s.name}
              style={[styles.pill, {
                backgroundColor: subject === s.name ? colors.primary : colors.surface,
                borderColor: subject === s.name ? colors.primary : colors.border,
              }]}
              onPress={() => setSubject(s.name)}
            >
              <Text style={[styles.pillText, { color: subject === s.name ? colors.onPrimary : colors.text }]}>
                {s.name}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      {/* Chapter selector */}
      {subject && (
        <>
          <Text style={[styles.label, { color: colors.textSecondary }]}>TARGET CHAPTER</Text>
          <ScrollView style={[styles.chapterList, { borderColor: colors.border }]}>
            {chapters.map(ch => (
              <TouchableOpacity
                key={ch}
                style={[styles.chapterItem, {
                  backgroundColor: chapter === ch ? colors.primaryContainer : 'transparent',
                  borderBottomColor: colors.border,
                }]}
                onPress={() => setChapter(ch)}
              >
                <Text style={[styles.chapterText, { color: chapter === ch ? colors.onPrimaryContainer : colors.text }]}>
                  {ch}
                </Text>
                {chapter === ch && (
                  <Ionicons name="checkmark" size={18} color={colors.primary} />
                )}
              </TouchableOpacity>
            ))}
          </ScrollView>
        </>
      )}

      {/* Difficulty */}
      <Text style={[styles.label, { color: colors.textSecondary }]}>DIFFICULTY</Text>
      <View style={styles.diffRow}>
        {(['Easy', 'Medium', 'Hard'] as const).map(d => (
          <TouchableOpacity
            key={d}
            style={[styles.diffPill, {
              backgroundColor: difficulty === d ? colors.primary : colors.surface,
              borderColor: difficulty === d ? colors.primary : colors.border,
            }]}
            onPress={() => setDifficulty(d)}
          >
            <Text style={[styles.diffText, { color: difficulty === d ? colors.onPrimary : colors.text }]}>
              {d}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Question count */}
      <Text style={[styles.label, { color: colors.textSecondary }]}>NUMBER OF QUESTIONS</Text>
      <View style={styles.diffRow}>
        {[5, 10, 15].map(n => (
          <TouchableOpacity
            key={n}
            style={[styles.countPill, {
              backgroundColor: count === n ? colors.primary : colors.surface,
              borderColor: count === n ? colors.primary : colors.border,
            }]}
            onPress={() => setCount(n)}
          >
            <Text style={[styles.countNum, { color: count === n ? colors.onPrimary : colors.text }]}>
              {n}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Start button */}
      <TouchableOpacity
        style={[styles.startBtn, { backgroundColor: canStart ? colors.primary : colors.surfaceContainerHigh }]}
        onPress={handleStart}
        disabled={!canStart}
      >
        <Ionicons name="play" size={20} color={canStart ? colors.onPrimary : colors.textTertiary} />
        <Text style={[styles.startText, { color: canStart ? colors.onPrimary : colors.textTertiary }]}>
          Start Quiz
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 20, paddingTop: Platform.OS === 'ios' ? 60 : 48, paddingBottom: 40 },
  title: { fontSize: 28, fontWeight: '700', marginBottom: 4, letterSpacing: -0.5 },
  subtitle: { fontSize: 15, marginBottom: 24 },
  label: { fontSize: 11, fontWeight: '600', letterSpacing: 1.5, marginBottom: 10, marginTop: 20 },
  horizontalScroll: { marginBottom: 4 },
  pillRow: { flexDirection: 'row', gap: 8 },
  pill: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, borderWidth: 1 },
  pillText: { fontSize: 13, fontWeight: '500' },
  chapterList: { maxHeight: 200, borderWidth: 1, borderRadius: 12, overflow: 'hidden' },
  chapterItem: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    padding: 14, borderBottomWidth: 1,
  },
  chapterText: { fontSize: 14, flex: 1 },
  diffRow: { flexDirection: 'row', gap: 10 },
  diffPill: {
    flex: 1, paddingVertical: 14, borderRadius: 8, borderWidth: 1,
    alignItems: 'center',
  },
  diffText: { fontSize: 14, fontWeight: '600' },
  countPill: {
    width: 60, height: 60, borderRadius: 8, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center',
  },
  countNum: { fontSize: 20, fontWeight: '700' },
  startBtn: {
    marginTop: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 10, paddingVertical: 18, borderRadius: 12,
  },
  startText: { fontSize: 17, fontWeight: '700' },
});
