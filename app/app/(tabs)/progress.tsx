// PROGRESS DASHBOARD — Screen 8
// Streak, study time, mood chart, subject performance, quiz history

import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, StyleSheet, Platform, Dimensions,
} from 'react-native';
import { useTheme, useAuth } from '../../lib/context';
import { getStudentProfile, getSubjectStates, SubjectState } from '../../lib/adaptiveEngine';
import { readQuery } from '../../lib/neo4j';
import { shouldShowBurnoutAlert } from '../../lib/stressDetection';
import { CrisisCard } from '../../components/CrisisCard';
import { ScreenSkeleton } from '../../components/LoadingSkeleton';
import { SubjectColors } from '../../constants/colors';
import { Ionicons } from '@expo/vector-icons';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function ProgressScreen() {
  const { colors, isDark } = useTheme();
  const { studentId } = useAuth();
  const [loading, setLoading] = useState(true);
  const [streak, setStreak] = useState(0);
  const [studyMins, setStudyMins] = useState(0);
  const [totalQuizzes, setTotalQuizzes] = useState(0);
  const [states, setStates] = useState<SubjectState[]>([]);
  const [moodData, setMoodData] = useState<Array<{ stress: number; day: string }>>([]);
  const [showBurnout, setShowBurnout] = useState(false);
  const [quizHistory, setQuizHistory] = useState<any[]>([]);
  const [answerHistory, setAnswerHistory] = useState<any[]>([]);

  useEffect(() => {
    (async () => {
      if (!studentId) return;
      try {
        const profile = await getStudentProfile(studentId);
        setStreak(profile?.streak || 0);

        const [subStates, studyR, quizR, moodR, quizHistR, ansHistR] = await Promise.all([
          getSubjectStates(studentId),
          readQuery(
            `MATCH (s:Student {id: $studentId})-[:STUDIED]->(ss:StudySession)
             WHERE ss.date > datetime() - duration('P7D')
             RETURN sum(ss.duration_mins) AS total`,
            { studentId }
          ),
          readQuery(
            `MATCH (s:Student {id: $studentId})-[:ATTEMPTED]->(q:Quiz)
             RETURN count(q) AS count`,
            { studentId }
          ),
          readQuery(
            `MATCH (s:Student {id: $studentId})-[:LOGGED_MOOD]->(m:MoodLog)
             WHERE m.date > datetime() - duration('P7D')
             RETURN m.stress_level AS stress, m.date AS date
             ORDER BY m.date ASC`,
            { studentId }
          ),
          readQuery(
            `MATCH (s:Student {id: $studentId})-[:ATTEMPTED]->(q:Quiz)
             RETURN q.date AS date, q.subject AS subject, q.chapter AS chapter, 
                    q.score AS score, q.total AS total
             ORDER BY q.date DESC LIMIT 20`,
            { studentId }
          ),
          readQuery(
            `MATCH (s:Student {id: $studentId})-[:SUBMITTED]->(a:AnswerSubmission)
             RETURN a.date AS date, a.subject AS subject, 
                    a.marks_obtained AS obtained, a.marks_max AS max
             ORDER BY a.date DESC LIMIT 10`,
            { studentId }
          ),
        ]);

        setStates(subStates);
        setStudyMins(studyR[0]?.get('total') || 0);
        setTotalQuizzes(quizR[0]?.get('count') || 0);

        const moods = moodR.map(r => ({
          stress: r.get('stress') || 0,
          day: new Date(r.get('date')?.toString() || '').toLocaleDateString('en', { weekday: 'short' }),
        }));
        setMoodData(moods);

        setShowBurnout(shouldShowBurnoutAlert(
          moodR.map(r => ({
            stress_level: r.get('stress') || 0,
            date: r.get('date')?.toString() || '',
          }))
        ));

        setQuizHistory(quizHistR.map(r => ({
          date: new Date(r.get('date')?.toString() || '').toLocaleDateString(),
          subject: r.get('subject'),
          chapter: r.get('chapter'),
          score: r.get('score'),
          total: r.get('total'),
        })));

        setAnswerHistory(ansHistR.map(r => ({
          date: new Date(r.get('date')?.toString() || '').toLocaleDateString(),
          subject: r.get('subject'),
          obtained: r.get('obtained'),
          max: r.get('max'),
        })));
      } catch (err) {
        console.error('Progress fetch error:', err);
      } finally {
        setLoading(false);
      }
    })();
  }, [studentId]);

  if (loading) return <ScreenSkeleton />;

  const maxBar = Math.max(...states.map(s => s.weighted_avg), 100);

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.title, { color: colors.text }]}>Progress</Text>

      {/* Top stats */}
      <View style={styles.statsRow}>
        <View style={[styles.stat, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.statHeader}>
            <Ionicons name="flame-outline" size={14} color={colors.textTertiary} />
            <Text style={[styles.statLabel, { color: colors.textTertiary }]}>Streak</Text>
          </View>
          <Text style={[styles.statValue, { color: colors.text }]}>{streak}</Text>
        </View>
        <View style={[styles.stat, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.statHeader}>
            <Ionicons name="time-outline" size={14} color={colors.textTertiary} />
            <Text style={[styles.statLabel, { color: colors.textTertiary }]}>This Week</Text>
          </View>
          <Text style={[styles.statValue, { color: colors.text }]}>
            {Math.floor(studyMins / 60)}h{' '}
            <Text style={styles.statUnit}>{studyMins % 60}m</Text>
          </Text>
        </View>
        <View style={[styles.stat, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.statHeader}>
            <Ionicons name="checkmark-done-outline" size={14} color={colors.textTertiary} />
            <Text style={[styles.statLabel, { color: colors.textTertiary }]}>Quizzes</Text>
          </View>
          <Text style={[styles.statValue, { color: colors.text }]}>{totalQuizzes}</Text>
        </View>
      </View>

      {/* Burnout alert */}
      {showBurnout && <CrisisCard />}

      {/* Mood chart */}
      {moodData.length > 0 && (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Mood — Last 7 Days</Text>
          <View style={styles.moodChart}>
            {moodData.map((m, i) => {
              const height = (m.stress / 5) * 60;
              const barColor = m.stress <= 2 ? '#179C6E' : m.stress === 3 ? '#F59E0B' : '#EF4444';
              return (
                <View key={i} style={styles.moodBar}>
                  <View style={[styles.moodBarFill, { height, backgroundColor: barColor }]} />
                  <Text style={[styles.moodLabel, { color: colors.textTertiary }]}>{m.day}</Text>
                </View>
              );
            })}
          </View>
        </View>
      )}

      {/* Subject performance */}
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Subject Performance</Text>
        {states.map(s => {
          const barWidth = `${Math.max(s.weighted_avg, 5)}%`;
          const subColor = isDark
            ? SubjectColors[s.subject]?.dark || colors.primary
            : SubjectColors[s.subject]?.light || colors.primary;
          const isWeak = s.state === 'EMPIRICALLY_WEAK' || s.state === 'AVOIDED_AND_WEAK';

          return (
            <View key={s.subject} style={styles.perfRow}>
              <Text style={[styles.perfSubject, { color: colors.text }]} numberOfLines={1}>
                {s.subject}
              </Text>
              <View style={[styles.perfBarContainer, { backgroundColor: colors.surfaceContainerHighest }]}>
                <View
                  style={[styles.perfBar, { width: barWidth as any, backgroundColor: subColor }]}
                />
              </View>
              <Text style={[styles.perfPct, { color: colors.textSecondary }]}>
                {s.weighted_avg}%
              </Text>
              {isWeak && (
                <View style={[styles.weakBadge, { backgroundColor: '#EF444418' }]}>
                  <Text style={{ color: '#EF4444', fontSize: 10, fontWeight: '600' }}>Weak</Text>
                </View>
              )}
            </View>
          );
        })}
      </View>

      {/* Quiz history */}
      {quizHistory.length > 0 && (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Quiz History</Text>
          {quizHistory.map((q, i) => (
            <View key={i} style={[styles.histRow, { borderBottomColor: colors.border }]}>
              <Text style={[styles.histDate, { color: colors.textTertiary }]}>{q.date}</Text>
              <Text style={[styles.histSubject, { color: colors.text }]} numberOfLines={1}>
                {q.subject}
              </Text>
              <Text style={[styles.histScore, { color: colors.text }]}>
                {q.score}/{q.total}
              </Text>
            </View>
          ))}
        </View>
      )}

      {/* Answer grading history */}
      {answerHistory.length > 0 && (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Answer Grading History</Text>
          {answerHistory.map((a, i) => (
            <View key={i} style={[styles.histRow, { borderBottomColor: colors.border }]}>
              <Text style={[styles.histDate, { color: colors.textTertiary }]}>{a.date}</Text>
              <Text style={[styles.histSubject, { color: colors.text }]} numberOfLines={1}>
                {a.subject}
              </Text>
              <Text style={[styles.histScore, { color: colors.text }]}>
                {a.obtained}/{a.max}
              </Text>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 20, paddingTop: Platform.OS === 'ios' ? 60 : 48, paddingBottom: 32 },
  title: { fontSize: 28, fontWeight: '700', marginBottom: 20, letterSpacing: -0.5 },
  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  stat: {
    flex: 1, padding: 16, borderRadius: 12, borderWidth: 1,
  },
  statHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  statLabel: { fontSize: 11, fontWeight: '500' },
  statValue: { fontSize: 24, fontWeight: '700' },
  statUnit: { fontSize: 14, fontWeight: '400' },
  card: { borderRadius: 12, borderWidth: 1, padding: 18, marginBottom: 16 },
  cardTitle: { fontSize: 16, fontWeight: '600', marginBottom: 16 },
  moodChart: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-end', height: 80 },
  moodBar: { alignItems: 'center', gap: 4 },
  moodBarFill: { width: 20, borderRadius: 4 },
  moodLabel: { fontSize: 10 },
  perfRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 12 },
  perfSubject: { width: 90, fontSize: 13, fontWeight: '600' },
  perfBarContainer: {
    flex: 1, height: 6, borderRadius: 3, overflow: 'hidden',
  },
  perfBar: { height: 6, borderRadius: 3 },
  perfPct: { width: 36, textAlign: 'right', fontSize: 12, fontWeight: '600' },
  weakBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  histRow: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, gap: 8,
  },
  histDate: { width: 70, fontSize: 11 },
  histSubject: { flex: 1, fontSize: 13 },
  histScore: { fontSize: 14, fontWeight: '600' },
});
